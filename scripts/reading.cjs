#!/usr/bin/env node
/** Print one live reading: node scripts/reading.cjs <mint> */
const cg = require("../lib/sources/coingecko.cjs");
const { takeReading } = require("../lib/readings.cjs");
const { computeFeatures, eligibility } = require("../lib/features.cjs");
const pricing = require("../lib/pricing-core.cjs");

(async () => {
  const mint = process.argv[2];
  if (!mint) throw new Error("usage: npm run reading -- <mint>");
  const r = await takeReading({ mint, epochId: `${mint}:manual`, cg });
  const pools = await cg.getPools(mint);
  const features = await computeFeatures(mint, pools, cg);
  console.log(JSON.stringify({ ...r, pools: `${r.pools.length} pools` }, null, 2));
  console.log({ ...eligibility(mint, pools), features, fair: pricing.fairSteps(features), feePct: pricing.fairFee(100, pricing.fairSteps(features)) });
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
