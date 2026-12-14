import fs from "node:fs";
import { route } from "@/lib/api";
import * as store from "@/lib/store.cjs";
import * as chain from "@/lib/chain.cjs";
import { source } from "@/lib/sources/coingecko.cjs";

export const dynamic = "force-dynamic";

function callsToday(): number {
  try {
    const day = new Date().toISOString().slice(0, 10);
    return fs.readFileSync(store.file("runtime", "cg-calls.log"), "utf8").split("\n").filter((l) => l.startsWith(day)).length;
  } catch {
    return 0;
  }
}

export const GET = () =>
  route(async () => {
    const keeper = store.readJson(store.file("runtime", "health.json"), null);
    return { source: source(), coingeckoCallsToday: callsToday(), keeperConfigured: chain.hasKeeper(), keeperLagSeconds: keeper ? Math.round((Date.now() - Date.parse(keeper.at)) / 1000) : null, keeper };
  });
