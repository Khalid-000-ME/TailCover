/**
 * When too few readings exist to settle a step honestly, its buyers get their
 * money back. pm-AMM has no void, so the keeper pays each holder what they
 * spent, then the step resolves NO so the refunded tokens can't also pay.
 */
const { PublicKey } = require("@solana/web3.js");
const { TOKEN_PROGRAM_ID, createTransferInstruction, getAssociatedTokenAddressSync } = require("@solana/spl-token");
const chain = require("../lib/chain.cjs");
const store = require("../lib/store.cjs");
const { netPaid } = require("../lib/settlement.cjs");
const { ensureAta } = require("../lib/buy.cjs");
const { ensureUsdc } = require("../lib/epochs.cjs");

/** Customer wallets holding a step's YES tokens. Pool vaults are off the curve. */
async function findHolders(yesMint, ours) {
  const accounts = await chain.connection().getProgramAccounts(TOKEN_PROGRAM_ID, { filters: [{ dataSize: 165 }, { memcmp: { offset: 0, bytes: yesMint } }] });
  return accounts
    .map(({ pubkey, account }) => ({ tokenAccount: pubkey, owner: new PublicKey(account.data.subarray(32, 64)), amount: account.data.readBigUInt64LE(64) }))
    .filter((h) => h.amount > 0n && PublicKey.isOnCurve(h.owner.toBytes()) && !ours.has(h.owner.toBase58()));
}

/** What a holder spent on a step, from their USDC changes in its transactions. */
async function feePaid(owner, tokenAccount) {
  const c = chain.connection();
  const deltas = [];
  for (const s of await c.getSignaturesForAddress(tokenAccount, { limit: 1000 })) {
    if (s.err) continue;
    const tx = await c.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
    if (!tx?.meta) throw new Error(`could not read ${s.signature}`);
    const of = (list) => list?.find((b) => b.mint === chain.COLLATERAL.toBase58() && b.owner === owner.toBase58())?.uiTokenAmount.uiAmount ?? 0;
    deltas.push(of(tx.meta.postTokenBalances) - of(tx.meta.preTokenBalances));
  }
  return netPaid(deltas);
}

async function refundSteps(epoch, steps, log) {
  const keeper = chain.keeperKey();
  const ours = new Set([keeper, chain.deskKey()].map((k) => k.publicKey.toBase58()));
  const paid = new Set((epoch.refunds ?? []).map((r) => r.key));
  const owed = [];
  for (const s of steps) {
    for (const h of await findHolders(s.yesMint, ours)) {
      const key = `${s.k}:${h.owner.toBase58()}`;
      if (!paid.has(key)) owed.push({ key, k: s.k, owner: h.owner, amount: await feePaid(h.owner, h.tokenAccount) });
    }
  }
  /* Know the whole bill before paying anyone. */
  await ensureUsdc(keeper.publicKey, owed.reduce((s, o) => s + o.amount, 0));
  for (const o of owed) {
    if (o.amount <= 0) continue;
    const ata = (w) => getAssociatedTokenAddressSync(chain.COLLATERAL, w, true);
    const tx = await chain.send([ensureAta(keeper.publicKey, o.owner, chain.COLLATERAL), createTransferInstruction(ata(keeper.publicKey), ata(o.owner), keeper.publicKey, BigInt(Math.round(o.amount * 1e6)))], [keeper]);
    await store.updateEpoch(epoch.epochId, (e) => void (e.refunds = [...(e.refunds ?? []), { key: o.key, k: o.k, holder: o.owner.toBase58(), amount: o.amount, tx }]));
    log(`refunded ${o.amount} USDC to ${o.owner.toBase58()} for -${o.k}%  ${tx}`);
  }
}

module.exports = { findHolders, feePaid, refundSteps };
