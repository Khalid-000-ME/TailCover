#!/usr/bin/env node
/**
 * The whole product on devnet, once, printing every signature:
 *
 *   npm run e2e                 # about 10 minutes, about 0.2 devnet SOL, 0.14 of it for markets
 *   npm run e2e -- zk256 10     # which replay, and minutes until expiry
 *
 * Opens five markets, buys $100 of cover, replays a collapse, collects the
 * first step early, waits for expiry, settles and claims the rest. Needs a
 * KEEPER_SECRET_KEY with devnet SOL and a COLLATERAL_MINT from
 * `npm run setup:collateral`. Don't run it beside a keeper on the same data.
 */
const [name = "zk256", minutes = "8"] = process.argv.slice(2);
process.env.DEMO_MODE = "true";
process.env.DEMO_EPOCH_MINUTES = minutes;

const assert = require("node:assert/strict");
const { ComputeBudgetProgram, Keypair, SystemProgram, Transaction } = require("@solana/web3.js");
const { createMintToInstruction, createTransferInstruction, getAssociatedTokenAddressSync } = require("@solana/spl-token");
const { CONFIG } = require("../config/runtime.cjs");
const chain = require("../lib/chain.cjs");
const store = require("../lib/store.cjs");
const { openEpoch, recordReading, replayReading, loadReplay, canMint, ensureUsdc } = require("../lib/epochs.cjs");
const { buildQuote } = require("../lib/quote.cjs");
const { swapTransaction, claimTransaction, ensureAta } = require("../lib/buy.cjs");
const { acceptOffer, buildOffer } = require("../lib/desk.cjs");
const { earlyPayouts, settleEpochs } = require("../keeper/jobs.cjs");

const COVER = 100;
const signatures = [];
const note = (what, sig) => {
  signatures.push([what, sig]);
  console.log(`${what}\n  https://solscan.io/tx/${sig}?cluster=devnet`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const near = (got, want, what, by = 0.01) => assert(Math.abs(got - want) <= by, `${what}: expected ${want}, got ${got}`);

async function main() {
  const replay = loadReplay(name);
  if (!replay) throw new Error(`no data/replays/${name}.json`);
  const keeper = chain.keeperKey();
  const buyer = Keypair.generate();
  const me = buyer.publicKey;
  const usdc = () => chain.usdcBalance(me);
  console.log(`keeper ${keeper.publicKey.toBase58()}\nbuyer  ${me.toBase58()} (throwaway)\n`);

  const epoch = await openEpoch(replay.mint, { replay });
  for (const s of epoch.steps) note(`open market -${s.k}%`, s.createTx);

  const quote = await buildQuote({ epochId: epoch.epochId, notionalUsd: COVER, side: "buy" });
  assert(!quote.blockedReason, quote.blockedReason);
  const stake = Math.ceil(quote.feeUsd * 1.1 * 1e6);
  const ata = (o) => getAssociatedTokenAddressSync(chain.COLLATERAL, o);
  const mints = await canMint();
  if (!mints) await ensureUsdc(keeper.publicKey, stake / 1e6);
  const fund = await chain.send(
    [
      ComputeBudgetProgram.setComputeUnitLimit({ units: 80_000 }),
      SystemProgram.transfer({ fromPubkey: keeper.publicKey, toPubkey: me, lamports: 30_000_000 }),
      ensureAta(keeper.publicKey, me, chain.COLLATERAL),
      mints ? createMintToInstruction(chain.COLLATERAL, ata(me), keeper.publicKey, stake) : createTransferInstruction(ata(keeper.publicKey), ata(me), keeper.publicKey, stake),
    ],
    [keeper],
  );
  note("fund buyer", fund);

  const client = chain.readClient();
  const start = await usdc();
  for (const s of quote.steps) {
    const tx = await swapTransaction(client, me, { market: s.market, side: s.side, usdcIn: s.costUsd, tokens: s.tokens }, { creator: keeper.publicKey });
    note(`buy $${s.tokens} at -${s.k}% for $${s.costUsd.toFixed(4)}`, await chain.send(tx.instructions, [buyer]));
  }
  near(start - (await usdc()), quote.feeUsd, "fee paid");
  const held = async () => (await chain.balancesOf(me, epoch.steps.map((s) => s.yesMint))).map((b) => Number(b) / 1e6);
  (await held()).forEach((h, i) => near(h, COVER / 5, `cover at -${epoch.steps[i].k}%`, 0.2));

  /* Play the curve. Collect once, as soon as the first step is crossed. */
  let collected = 0;
  for (let i = 1; i < replay.readings.length; i++) {
    const r = await recordReading(replayReading(epoch.epochId, replay, i));
    await earlyPayouts(epoch.epochId);
    console.log(`reading ${i + 1}/${replay.readings.length} $${r.totalReserveUsd}  memo ${r.memoTx ?? "failed"}`);
    if (collected || !store.getEpoch(epoch.epochId).steps[0].crossedAt) continue;
    const offer = await buildOffer({ wallet: me.toBase58(), epochId: epoch.epochId, step: 50 });
    const tx = Transaction.from(Buffer.from(offer.unsignedTx, "base64"));
    tx.partialSign(buyer);
    const before = await usdc();
    const paid = await acceptOffer({ nonce: offer.nonce, signedTx: tx.serialize({ requireAllSignatures: false }).toString("base64") });
    note(`collect -50% early, $${paid.usdcPaid.toFixed(2)}`, paid.signature);
    near((await usdc()) - before, paid.usdcPaid, "early payout");
    collected = paid.usdcPaid;
  }
  assert(collected > 0, "the replay never crossed 50% before the markets expired");

  const wait = Date.parse(epoch.expiresAt) - Date.now() + 5_000;
  if (wait > 0) {
    console.log(`\nwaiting ${Math.ceil(wait / 1000)}s for expiry`);
    await sleep(wait);
  }
  for (let tries = 0; store.getEpoch(epoch.epochId).status !== "settled"; tries++) {
    assert(tries < 20, "settlement did not finish");
    await settleEpochs();
    await sleep(3_000);
  }
  const done = store.getEpoch(epoch.epochId);
  for (const s of done.steps) if (s.resolveTx) note(`resolve -${s.k}% ${s.resolved}`, s.resolveTx);

  let claimed = 0;
  const left = await held();
  for (const [i, s] of done.steps.entries()) {
    if (s.resolved !== "YES" || !left[i]) continue;
    const before = await usdc();
    const tx = await claimTransaction(client, me, s.market, { collateral: chain.COLLATERAL });
    note(`claim -${s.k}%`, await chain.send(tx.instructions, [buyer]));
    near((await usdc()) - before, left[i], "claim");
    claimed += left[i];
  }
  store.writeJson(store.file("runtime", "e2e.json"), { at: new Date().toISOString(), epochId: epoch.epochId, collateral: CONFIG.collateralMint, signatures });
  console.log(`\npassed: paid $${quote.feeUsd.toFixed(2)}, collected $${collected.toFixed(2)} early and $${claimed.toFixed(2)} at settlement`);
}

main().catch((e) => {
  console.error(`failed: ${e.stack ?? e.message}`);
  process.exit(1);
});
