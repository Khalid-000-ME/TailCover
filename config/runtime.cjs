/**
 * Runtime config shared by the app, the keeper and the tests.
 *
 * pm-AMM has the same program id on devnet and mainnet-beta, so everything
 * here refuses to start unless the RPC is devnet (or a local validator).
 */
require("./env.cjs").loadEnv();
const path = require("node:path");

const num = (name, fallback) => {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number, got "${v}"`);
  return n;
};

const CONFIG = {
  rpcUrl: process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
  pmAmmProgramId: process.env.PMAMM_PROGRAM_ID || "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y",
  /** Devnet test USDC, 6 decimals. pm-AMM accepts any SPL mint as collateral. */
  collateralMint: process.env.COLLATERAL_MINT || "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ",

  dataDir: path.resolve(process.cwd(), process.env.DATA_DIR || "./data"),
  demoMode: process.env.DEMO_MODE === "true",

  epochDays: num("EPOCH_DAYS", 7),
  /** Days between new epochs for one token. 1 opens a new cohort every day. */
  epochEveryDays: num("EPOCH_EVERY_DAYS", 7),
  challengeHours: num("CHALLENGE_HOURS", 6),
  demoEpochMinutes: num("DEMO_EPOCH_MINUTES", 60),
  demoStepSeconds: num("DEMO_STEP_SECONDS", 30),

  minLiquidityUsd: num("MIN_LIQUIDITY_USD", 10_000),
  minPoolAgeHours: num("MIN_POOL_AGE_HOURS", 6),
  oiCapFraction: num("OI_CAP_FRACTION", 0.05),
  minNotional: 10,
  maxNotional: 5_000,

  deskBuybackPrice: num("DESK_BUYBACK_PRICE", 0.99),
  /** Pool depth, as a multiple of the largest cover one step may sell. */
  seedDepth: num("SEED_DEPTH", 25),
  /** Most test USDC to put in one step's pool. 0 means no limit. */
  maxSeedUsdc: num("MAX_SEED_USDC", 0),
  rebalanceDailyUsdc: num("REBALANCE_DAILY_USDC", 5_000),
};

function assertDevnet(rpcUrl = CONFIG.rpcUrl) {
  const url = String(rpcUrl).toLowerCase();
  if (!url.includes("devnet") && !/\/\/(localhost|127\.0\.0\.1)[:/]/.test(url)) {
    throw new Error(`Refusing to start: ${rpcUrl} is not a devnet RPC. pm-AMM uses real USDC on mainnet.`);
  }
}
assertDevnet();

module.exports = { CONFIG, assertDevnet };
