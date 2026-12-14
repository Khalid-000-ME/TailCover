/**
 * The one canonical form of a reading, shared by the keeper, the server and
 * anyone checking a hash. Same reading in, same bytes out.
 */
const { createHash } = require("node:crypto");

const sha256Hex = (input) => createHash("sha256").update(input).digest("hex");

const byAddress = (a, b) => (a.address < b.address ? -1 : a.address > b.address ? 1 : 0);

/** Dollars to whole cents, and back to the two-decimal string that is hashed. */
const cents = (usd) => Math.round(Number(usd.toFixed(2)) * 100);

function canonicalReading({ mint, takenAt, pools, totalReserveUsd }) {
  return JSON.stringify({
    v: 1,
    mint,
    takenAt,
    pools: [...pools].sort(byAddress).map((p) => [p.address, p.reserveUsd.toFixed(2)]),
    total: totalReserveUsd.toFixed(2),
  });
}

const hashReading = (r) => sha256Hex(canonicalReading(r));

module.exports = { sha256Hex, byAddress, cents, canonicalReading, hashReading };
