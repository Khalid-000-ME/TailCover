#!/usr/bin/env node
/**
 * The keeper.
 *
 *   npm run keeper                     run on schedule (UTC)
 *   npm run keeper:once                every job once, then exit
 *   node keeper/index.cjs --job openEpochs
 */
const { CONFIG } = require("../config/runtime.cjs");
const jobs = require("./jobs.cjs");
const { log } = jobs;

const at = (minute, hour) => (d) => d.getUTCMinutes() === minute && (hour === undefined || d.getUTCHours() === hour);
const SCHEDULE = [
  ["openEpochs", at(0, 0)],
  ["takeReadings", at(5)],
  ["rebalance", at(20)],
  ["settleEpochs", at(40)],
  ["refreshCatalog", (d) => d.getUTCMinutes() === 50 && d.getUTCHours() % 6 === 0],
  ["health", (d) => d.getUTCMinutes() % 5 === 0],
];

const running = new Set();
async function run(name) {
  if (running.has(name)) return log(`${name} is still running, skipped`);
  running.add(name);
  try {
    await jobs[name]();
  } catch (e) {
    log(`! ${name}: ${e.message}`);
  } finally {
    running.delete(name);
  }
}

async function main() {
  const i = process.argv.indexOf("--job");
  if (i > 0) {
    if (!SCHEDULE.some(([n]) => n === process.argv[i + 1])) throw new Error(`jobs: ${SCHEDULE.map(([n]) => n).join(", ")}`);
    return run(process.argv[i + 1]);
  }
  if (process.argv.includes("--once")) {
    for (const [name] of SCHEDULE) await run(name);
    return;
  }
  const { keeperKey } = require("../lib/chain.cjs");
  log(`keeper ${keeperKey().publicKey.toBase58()} on ${CONFIG.rpcUrl}${CONFIG.demoMode ? ", demo mode" : ""}`);
  await run("openEpochs");
  await run("settleEpochs");
  await run("health");
  /* A fresh catalog on start if the last one is over six hours old. */
  const built = require("../lib/catalog.cjs").loadCatalog().builtAt;
  if (!built || Date.now() - Date.parse(built) > 6 * 3.6e6) run("refreshCatalog");
  let last = "";
  setInterval(() => {
    const now = new Date();
    const minute = now.toISOString().slice(0, 16);
    if (minute === last) return;
    last = minute;
    for (const [name, due] of SCHEDULE) if (due(now)) run(name);
  }, 5_000);
  if (CONFIG.demoMode) {
    setInterval(() => run("demoTick"), CONFIG.demoStepSeconds * 1000);
    /* A demo lasts an hour or less: settle it as soon as it ends, not at :40. */
    setInterval(() => {
      const due = require("../lib/store.cjs").loadEpochs().some((e) => e.demo && e.status !== "settled" && Date.parse(e.expiresAt) < Date.now());
      if (due) run("settleEpochs");
    }, 20_000);
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
