import fs from "node:fs";
import path from "node:path";
import { route } from "@/lib/api";
import * as store from "@/lib/store.cjs";
import { coverSold, deskRoom, remember } from "@/lib/quote.cjs";
import { loadCatalog } from "@/lib/catalog.cjs";
import { CONFIG } from "@/config/runtime.cjs";
import type { EpochView } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Counts every reading recorded on disk, one JSON line each. */
function countReadings() {
  const root = path.join(CONFIG.dataDir, "readings");
  let n = 0;
  for (const d of fs.existsSync(root) ? fs.readdirSync(root) : [])
    for (const f of fs.readdirSync(path.join(root, d))) n += fs.readFileSync(path.join(root, d, f), "utf8").split("\n").filter(Boolean).length;
  return n;
}

/** Headline figures for the whole platform. */
export const GET = () =>
  route(() =>
    remember("stats", 20_000, async () => {
      const epochs = store.loadEpochs() as EpochView[];
      const open = epochs.filter((e) => e.status === "open" && !e.demo);
      const sold = await Promise.all(open.map((e) => coverSold(e).catch(() => 0)));
      const cat = loadCatalog();
      const now = new Date();
      const next = new Date(now);
      next.setUTCMinutes(5, 0, 0);
      if (next <= now) next.setUTCHours(next.getUTCHours() + 1);
      return {
        openMarkets: open.length * 5,
        tokensOpen: open.length,
        coverOutstanding: sold.reduce((a, b) => a + b, 0),
        deskRoom: await deskRoom().catch(() => null),
        baselineUsd: open.reduce((a, e) => a + e.L0, 0),
        tracked: cat?.tokens.length ?? 0,
        coverable: cat?.tokens.filter((t: { eligible: boolean }) => t.eligible).length ?? 0,
        readings: countReadings(),
        settled: epochs.filter((e) => e.status === "settled").length,
        nextReadingAt: next.toISOString(),
      };
    }),
  );
