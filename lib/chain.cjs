/**
 * Everything that touches Solana from the server side: keys, the pm-AMM
 * client, pool state and memos. Shared by the keeper and the API routes.
 */
const fs = require("node:fs");
const path = require("node:path");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction, TransactionInstruction } = require("@solana/web3.js");
const { getAssociatedTokenAddressSync, getMint } = require("@solana/spl-token");
const { PmAmmClient } = require("@pm-amm/sdk");
const { i80f48ToNumber, priceFromReserves } = require("@pm-amm/sdk/math");
const { CONFIG, assertDevnet } = require("../config/runtime.cjs");
const { sendAndWait } = require("./confirm.cjs");
const pricing = require("./pricing-core.cjs");

const bs58mod = require("bs58");
const bs58 = bs58mod.default ?? bs58mod;

const PROGRAM_ID = new PublicKey(CONFIG.pmAmmProgramId);
const COLLATERAL = new PublicKey(CONFIG.collateralMint);
const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

let conn;
const connection = () => {
  assertDevnet();
  return (conn ??= new Connection(CONFIG.rpcUrl, { commitment: "confirmed", disableRetryOnRateLimit: true, fetch: patientFetch }));
};

/** The public devnet RPC limits bursts, so wait and ask again, up to about 30 seconds. */
async function patientFetch(url, init) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, init);
    if (res.status !== 429 || i >= 6) return res;
    await new Promise((r) => setTimeout(r, Math.min(8000, 500 * 2 ** i) * (0.75 + Math.random() / 2)));
  }
}

/** base58, a JSON array, or a path to a solana-keygen file. */
function parseSecret(value, name) {
  const v = value.trim();
  try {
    if (v.startsWith("[")) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(v)));
    if (v.endsWith(".json")) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(path.resolve(process.cwd(), v), "utf8"))));
    return Keypair.fromSecretKey(bs58.decode(v));
  } catch {
    /* Never echo the value: it is a secret key. */
    throw new Error(`${name} is not a valid secret key`);
  }
}
const hasKeeper = () => Boolean(process.env.KEEPER_SECRET_KEY);
function keeperKey() {
  if (!hasKeeper()) throw new Error("KEEPER_SECRET_KEY is not set");
  return parseSecret(process.env.KEEPER_SECRET_KEY, "KEEPER_SECRET_KEY");
}
const deskKey = () => (process.env.DESK_SECRET_KEY ? parseSecret(process.env.DESK_SECRET_KEY, "DESK_SECRET_KEY") : keeperKey());

const readClient = () => PmAmmClient.readOnly(connection(), PROGRAM_ID, COLLATERAL);
const signingClient = (kp) =>
  PmAmmClient.fromProvider(new AnchorProvider(connection(), new Wallet(kp), { commitment: "confirmed" }), PROGRAM_ID, COLLATERAL);

/**
 * A pool's live price and depth.
 *
 * The program shrinks both reserves together as expiry nears and keeps the
 * price. So the price is read with the liquidity at the last accrual, the
 * moment the stored reserves were right, and the depth with the time left now.
 */
function poolState(market, nowSecs = Date.now() / 1000) {
  const l0 = i80f48ToNumber(market.lZero);
  const end = market.endTs.toNumber();
  const lAt = (t) => l0 * Math.sqrt(Math.max(end - t, 1));
  const stored = lAt(Math.min(market.lastAccrualTs.toNumber(), end));
  return {
    price: priceFromReserves(i80f48ToNumber(market.reserveYes), i80f48ToNumber(market.reserveNo), stored),
    L: pricing.toHuman(lAt(nowSecs)),
    resolved: market.resolved,
  };
}

async function fetchPools(markets) {
  const client = readClient();
  return Promise.all(
    markets.map(async (m) => {
      const acc = await client.fetchMarket(new PublicKey(m));
      if (!acc) throw new Error(`market ${m} not found on chain`);
      return poolState(acc);
    }),
  );
}

/** Raw balances of several mints for one wallet, in one call. Missing accounts are 0. */
async function balancesOf(owner, mints) {
  const atas = mints.map((m) => getAssociatedTokenAddressSync(new PublicKey(m), owner, true));
  const out = [];
  for (let i = 0; i < atas.length; i += 100) {
    const infos = await connection().getMultipleAccountsInfo(atas.slice(i, i + 100));
    for (const a of infos) out.push(a ? a.data.readBigUInt64LE(64) : 0n);
  }
  return out;
}

const usdcBalance = async (owner) => pricing.toHuman(Number((await balancesOf(owner, [COLLATERAL]))[0]));

/** YES tokens of a step in customers' hands: supply less what our own wallets hold. */
async function outstandingYes(yesMint) {
  const ours = new Map([keeperKey(), deskKey()].map((k) => [k.publicKey.toBase58(), k.publicKey]));
  const [mint, ...held] = await Promise.all([
    getMint(connection(), new PublicKey(yesMint)),
    ...[...ours.values()].map((k) => balancesOf(k, [yesMint])),
  ]);
  return Math.max(0, pricing.toHuman(Number(mint.supply - held.reduce((s, b) => s + b[0], 0n))));
}

/** Send instructions from a server wallet. Resends until confirmed or expired. */
async function send(instructions, signers) {
  const c = connection();
  const tx = new Transaction().add(...instructions);
  const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash("confirmed");
  tx.feePayer = signers[0].publicKey;
  tx.recentBlockhash = blockhash;
  tx.sign(...signers);
  return submit(tx.serialize(), { blockhash, lastValidBlockHeight });
}

const submit = (raw, { lastValidBlockHeight }) => sendAndWait(connection(), raw, bs58.encode(Transaction.from(raw).signature), lastValidBlockHeight);

async function memo(text, signer = keeperKey()) {
  const ix = new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: signer.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") });
  return send([ComputeBudgetProgram.setComputeUnitLimit({ units: 80_000 }), ix], [signer]);
}

module.exports = {
  PROGRAM_ID, COLLATERAL, bs58, connection, hasKeeper, keeperKey, deskKey, readClient, signingClient,
  poolState, fetchPools, balancesOf, usdcBalance, outstandingYes, send, submit, memo,
};
