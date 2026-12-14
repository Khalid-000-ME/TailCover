/**
 * Liquidity readings: what every payout is decided from.
 *
 * A reading is the sum of `reserve_in_usd` over all of a token's Solana pools,
 * hashed in a canonical form. Drawdowns are compared in whole cents, the same
 * precision that is hashed, so anyone can redo the settlement and agree.
 */
const fs = require("node:fs");
const { file, withLock } = require("./store.cjs");
const { sha256Hex, byAddress, cents, hashReading } = require("./canonical.cjs");
const { STEPS } = require("./pricing-core.cjs");

const readingsFile = (epochId) => {
  const i = epochId.lastIndexOf(":");
  const safe = (s) => s.replace(/[^\w.-]/g, "_");
  return file("readings", safe(epochId.slice(0, i)), `${safe(epochId.slice(i + 1))}.jsonl`);
};

function loadReadings(epochId) {
  let text;
  try {
    text = fs.readFileSync(readingsFile(epochId), "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

function appendReading(r) {
  const f = readingsFile(r.epochId);
  fs.mkdirSync(require("node:path").dirname(f), { recursive: true });
  fs.appendFileSync(f, JSON.stringify(r) + "\n");
}

/** Note the memo transaction on a stored reading. */
const setMemo = (epochId, canonicalHash, memoTx) =>
  withLock(`readings-${epochId}`, () => {
    const f = readingsFile(epochId);
    const rows = loadReadings(epochId).map((r) => (r.canonicalHash === canonicalHash ? { ...r, memoTx } : r));
    const tmp = `${f}.tmp`;
    fs.writeFileSync(tmp, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
    fs.renameSync(tmp, f);
  });

/** Assemble and hash a reading from parsed pools. Validity is judged separately. */
function buildReading({ mint, epochId, takenAt, pools, pageCount, bodies, rawHash, source }) {
  const rows = pools.map((p) => ({ address: p.address, dex: p.dex, reserveUsd: p.reserveUsd })).sort(byAddress);
  const r = {
    mint,
    epochId,
    takenAt,
    pools: rows,
    totalReserveUsd: Number(rows.reduce((s, p) => s + p.reserveUsd, 0).toFixed(2)),
    pageCount,
    nullPools: pools.filter((p) => p.reserveMissing).length,
    rawHash: rawHash ?? sha256Hex(bodies.join("")),
    source,
    valid: true,
  };
  return { ...r, canonicalHash: hashReading(r) };
}

/**
 * Is this reading fit to settle on?
 *
 * A sudden zero is either a real collapse or an API fault, so it only counts
 * when the token endpoint answers too and also shows next to no liquidity.
 */
function judge(reading, { previous, token }) {
  if (reading.nullPools > 0.5 * reading.pools.length) {
    return { valid: false, invalidReason: `${reading.nullPools} of ${reading.pools.length} pools had no reserve value` };
  }
  if (cents(reading.totalReserveUsd) === 0 && (!previous || previous.totalReserveUsd > 1000)) {
    if (!token) return { valid: false, invalidReason: "zero liquidity, and the token endpoint did not answer" };
    if (token.totalReserveUsd > 1000) {
      return { valid: false, invalidReason: "zero liquidity, but the token endpoint still reports some" };
    }
  }
  return { valid: true };
}

/** Read every pool of a token now and judge the result. Never throws on API failure. */
async function takeReading({ mint, epochId, previous, cg }) {
  const takenAt = new Date().toISOString();
  let got;
  try {
    got = await cg.fetchAllPools(mint);
  } catch (e) {
    const r = buildReading({ mint, epochId, takenAt, pools: [], pageCount: 0, bodies: [], source: cg.source() });
    return { ...r, valid: false, invalidReason: `request failed: ${e.message}` };
  }
  const reading = buildReading({ mint, epochId, takenAt, ...got, source: cg.source() });
  const token = cents(reading.totalReserveUsd) === 0 ? await cg.fetchTokenFresh(mint).catch(() => null) : null;
  return { ...reading, ...judge(reading, { previous, token }) };
}

/* ---- drawdown, in whole cents ---- */

function drawdown(L0, L) {
  const base = cents(L0);
  if (base <= 0) return 0;
  return Math.min(1, Math.max(0, (base - cents(L)) / base));
}

/** Has liquidity fallen at least k% from the baseline? Integer arithmetic, so 50.00% counts. */
const reached = (L0, L, k) => cents(L0) > 0 && (cents(L0) - cents(L)) * 100 >= k * cents(L0);

const inEpoch = (epoch) => (r) => r.valid && r.takenAt >= epoch.openedAt && r.takenAt <= epoch.expiresAt;

/** Deepest drawdown over an epoch's valid readings, and the reading that set it. */
function maxDrawdown(epoch, readings) {
  let worst = null;
  for (const r of readings.filter(inEpoch(epoch))) {
    if (!worst || cents(r.totalReserveUsd) < cents(worst.totalReserveUsd)) worst = r;
  }
  return { D: worst ? drawdown(epoch.L0, worst.totalReserveUsd) : 0, reading: worst };
}

/** First reading to reach each step, or null. */
function crossings(epoch, readings) {
  const valid = readings.filter(inEpoch(epoch)).sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  return STEPS.map((k) => valid.find((r) => reached(epoch.L0, r.totalReserveUsd, k))?.takenAt ?? null);
}

module.exports = { readingsFile, loadReadings, appendReading, setMemo, buildReading, judge, takeReading, drawdown, reached, maxDrawdown, crossings, inEpoch };
