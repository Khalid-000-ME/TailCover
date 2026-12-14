/**
 * The rules that decide whether an epoch waits, settles or refunds.
 * Pure: no chain, files or clock, so the tests can pin every boundary.
 */
const { STEPS } = require("./pricing-core.cjs");
const { maxDrawdown, crossings, inEpoch } = require("./readings.cjs");

/** Below this share of expected readings, uncrossed steps are refunded. */
const MIN_COVERAGE = 0.5;

/** The outcome of an expired epoch, from its readings alone. */
function settle(epoch, readings, intervalMs = 3_600_000) {
  const { D, reading } = maxDrawdown(epoch, readings);
  const at = crossings(epoch, readings);
  const valid = readings.filter(inEpoch(epoch));
  /* Retries must not count twice: one valid reading per slot. */
  const start = Date.parse(epoch.openedAt);
  const slots = new Set(valid.map((r) => Math.floor((Date.parse(r.takenAt) - start) / intervalMs)));
  const expected = Math.max(1, Math.floor((Date.parse(epoch.expiresAt) - start) / intervalMs));
  const coverage = Math.min(1, slots.size / expected);
  const refund = !epoch.demo && coverage < MIN_COVERAGE;
  return {
    maxDrawdown: D,
    decidedBy: reading ? { takenAt: reading.takenAt, totalReserveUsd: reading.totalReserveUsd, canonicalHash: reading.canonicalHash, memoTx: reading.memoTx } : null,
    coverage,
    /* A crossed step is certain however many readings are missing. */
    outcomes: STEPS.map((k, i) => ({ k, outcome: at[i] ? "YES" : refund ? "REFUND" : "NO", crossedAt: at[i] })),
    readingHashes: valid.map((r) => r.canonicalHash),
  };
}

/** What the keeper should do with an epoch right now. */
function nextAction(epoch, nowMs, challengeMs) {
  if (epoch.status === "settled") return "done";
  if (nowMs < Date.parse(epoch.expiresAt)) return "wait";
  if (epoch.status === "open") return "write";
  return nowMs >= Date.parse(epoch.settledAt) + challengeMs ? "resolve" : "challenge";
}

/** What a holder paid for a step: USDC out less USDC back, never negative. */
const netPaid = (deltas) => Math.max(0, Math.round(deltas.reduce((s, d) => s - d, 0) * 1e6) / 1e6);

module.exports = { MIN_COVERAGE, settle, nextAction, netPaid };
