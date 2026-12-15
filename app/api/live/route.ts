import { route } from "@/lib/api";
import { quotes, epochLiquidity } from "@/lib/live.cjs";
import { loadCatalog } from "@/lib/catalog.cjs";
import * as store from "@/lib/store.cjs";

export const dynamic = "force-dynamic";

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Live prices for the listed tokens, or for the whole catalog. `epochs=1` adds each open epoch's liquidity now. */
export const GET = (req: Request) =>
  route(async () => {
    const q = new URL(req.url).searchParams;
    const asked = (q.get("mints") ?? "").split(",").filter((m) => MINT.test(m)).slice(0, 100);
    const all = [...new Set([...(loadCatalog().tokens as { mint: string }[]).map((t) => t.mint), ...(store.loadEpochs() as { mint: string; demo?: unknown }[]).filter((e) => !e.demo).map((e) => e.mint)])];
    const mints = asked.length ? asked : all.slice(0, 400);
    const [prices, epochs] = await Promise.all([quotes(mints), q.get("epochs") ? epochLiquidity() : Promise.resolve(undefined)]);
    return { at: new Date().toISOString(), prices, epochs, attribution: "Data by CoinGecko" };
  });
