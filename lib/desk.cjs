/**
 * Early payout. Once a reading crosses a step its market is certain to resolve
 * YES, but pm-AMM only resolves after expiry. So the desk buys the holder's YES
 * now, and holds it to expiry itself.
 *
 * The server builds the offer, the holder signs it, the server checks it is
 * unchanged, adds the desk's signature and sends it. YES and USDC change hands
 * in the same transaction. The desk pays the network fee.
 */
const { randomUUID } = require("node:crypto");
const { PublicKey, Transaction } = require("@solana/web3.js");
const { createTransferInstruction, getAssociatedTokenAddressSync } = require("@solana/spl-token");
const { CONFIG } = require("../config/runtime.cjs");
const chain = require("./chain.cjs");
const store = require("./store.cjs");
const { crossings, loadReadings } = require("./readings.cjs");
const { ensureAta } = require("./buy.cjs");
const { Rejected } = require("./quote.cjs");

const LEDGER = () => store.file("runtime", "desk-ledger.json");
/** A blockhash lives a little longer than this, so a late signature is refused here, not on chain. */
const OFFER_LIFE_MS = 60_000;

const changeLedger = (fn) =>
  store.withLock("desk-ledger", () => {
    const all = store.readJson(LEDGER(), []);
    const out = fn(all);
    /* Keep what was paid; drop offers nobody took. */
    store.writeJson(LEDGER(), all.filter((o) => o.status !== "offered" || Date.now() - o.at < 10 * OFFER_LIFE_MS));
    return out;
  });

/** Steps the stored readings have crossed. Recomputed, never taken from the client. */
function crossedSteps(epoch) {
  const at = crossings(epoch, loadReadings(epoch.epochId));
  return epoch.steps.filter((_, i) => at[i]);
}

async function buildOffer({ wallet, epochId, step }) {
  const epoch = store.getEpoch(epochId);
  if (!epoch) throw new Rejected("That epoch doesn't exist.", "no_epoch", 404);
  if (epoch.steps.some((s) => s.resolved)) throw new Rejected("This epoch has settled. Claim the full $1 instead.", "settled");
  const crossed = crossedSteps(epoch).filter((s) => !step || s.k === step);
  if (!crossed.length) throw new Rejected("Liquidity hasn't crossed that step.", "not_crossed");

  const owner = new PublicKey(wallet);
  const desk = chain.deskKey();
  if (owner.equals(desk.publicKey)) throw new Rejected("The desk can't buy from itself.", "bad_wallet", 400);
  const raw = await chain.balancesOf(owner, crossed.map((s) => s.yesMint));
  const held = crossed.map((s, i) => ({ ...s, raw: raw[i] })).filter((s) => s.raw > 0n);
  const tokens = held.reduce((s, x) => s + x.raw, 0n);
  const payRaw = (tokens * BigInt(Math.round(CONFIG.deskBuybackPrice * 10_000))) / 10_000n;
  if (payRaw === 0n) throw new Rejected("This wallet holds no cover on a crossed step.", "nothing_held");
  if ((await chain.usdcBalance(desk.publicKey)) * 1e6 < Number(payRaw)) {
    throw new Rejected("The desk is short of funds. Your cover still pays the full $1 at expiry.", "desk_short", 503);
  }

  const usdc = chain.COLLATERAL;
  const tx = new Transaction();
  for (const h of held) {
    const mint = new PublicKey(h.yesMint);
    tx.add(ensureAta(desk.publicKey, desk.publicKey, mint), createTransferInstruction(getAssociatedTokenAddressSync(mint, owner), getAssociatedTokenAddressSync(mint, desk.publicKey), owner, h.raw));
  }
  tx.add(ensureAta(desk.publicKey, owner, usdc), createTransferInstruction(getAssociatedTokenAddressSync(usdc, desk.publicKey), getAssociatedTokenAddressSync(usdc, owner), desk.publicKey, payRaw));
  tx.feePayer = desk.publicKey;
  const { blockhash, lastValidBlockHeight } = await chain.connection().getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;

  const nonce = randomUUID();
  const usdcPaid = Number(payRaw) / 1e6;
  await changeLedger((all) => all.push({ nonce, at: Date.now(), status: "offered", wallet, epochId, steps: held.map((h) => h.k), tokens: Number(tokens) / 1e6, usdcPaid, message: tx.serializeMessage().toString("base64"), lastValidBlockHeight }));
  return { unsignedTx: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"), nonce, usdcPaid, steps: held.map((h) => h.k) };
}

/** Is this signed transaction exactly the offer we made, signed by its holder? */
function checkSigned(signedTx, offer) {
  let tx;
  try {
    tx = Transaction.from(Buffer.from(signedTx, "base64"));
  } catch {
    throw new Rejected("That isn't a valid transaction.", "bad_tx", 400);
  }
  if (tx.serializeMessage().toString("base64") !== offer.message) throw new Rejected("This isn't the transaction the desk offered.", "changed_tx", 400);
  const mine = tx.signatures.find((s) => s.publicKey.toBase58() === offer.wallet);
  if (!mine?.signature || !tx.verifySignatures(false)) throw new Rejected("The transaction isn't signed by your wallet.", "not_signed", 400);
  return tx;
}

async function acceptOffer({ signedTx, nonce }) {
  /* Taken under the lock, so one offer can never be sent twice. */
  const { tx, offer, signature } = await changeLedger((all) => {
    const offer = all.find((o) => o.nonce === nonce);
    if (!offer || offer.status !== "offered" || Date.now() - offer.at > OFFER_LIFE_MS) throw new Rejected("This offer has expired. Collect again for a fresh one.", "expired", 410);
    const tx = checkSigned(signedTx, offer);
    tx.partialSign(chain.deskKey());
    offer.status = "sending";
    offer.signature = chain.bs58.encode(tx.signature);
    return { tx, offer, signature: offer.signature };
  });
  try {
    await chain.submit(tx.serialize(), { blockhash: tx.recentBlockhash, lastValidBlockHeight: offer.lastValidBlockHeight });
  } catch (e) {
    /* A timeout is not a failure: ask the chain before saying nothing was paid. */
    const st = (await chain.connection().getSignatureStatuses([signature], { searchTransactionHistory: true }).catch(() => null))?.value[0];
    if (!st || st.err) {
      await changeLedger((all) => Object.assign(all.find((o) => o.nonce === nonce), { status: "failed" }));
      console.error(`collect ${signature}: ${e.message}`);
      throw new Rejected("The payout didn't go through. Check your balance, then try again.", "send_failed", 502);
    }
  }
  await changeLedger((all) => Object.assign(all.find((o) => o.nonce === nonce), { status: "paid" }));
  return { signature, usdcPaid: offer.usdcPaid, steps: offer.steps };
}

const loadLedger = () => store.readJson(LEDGER(), []);

module.exports = { OFFER_LIFE_MS, crossedSteps, buildOffer, checkSigned, acceptOffer, loadLedger };
