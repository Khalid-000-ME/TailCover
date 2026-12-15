import { address, refuse, route } from "@/lib/api";
import * as cg from "@/lib/sources/coingecko.cjs";

export const dynamic = "force-dynamic";

const FRAMES = { "1d": "minute?aggregate=15&limit=96", "7d": "hour?aggregate=1&limit=168", "30d": "hour?aggregate=4&limit=180" } as const;

/** Price candles from the token's deepest pool. */
export const GET = (req: Request) =>
  route(async () => {
    const q = new URL(req.url).searchParams;
    const mint = address(q.get("mint"), "token address");
    const tf = (q.get("tf") ?? "7d") as keyof typeof FRAMES;
    if (!FRAMES[tf]) refuse("Choose 1d, 7d or 30d.", "bad_request");
    const pools = (await cg.getPools(mint)) as { address: string; reserveUsd: number; isBase: (m: string) => boolean }[];
    const pool = pools.filter((p) => p.isBase(mint)).sort((a, b) => b.reserveUsd - a.reserveUsd)[0];
    if (!pool) refuse("No pool to chart.", "no_pool", 404);
    const j = await cg.getCached(`/networks/solana/pools/${pool.address}/ohlcv/${FRAMES[tf]}&currency=usd`, 60_000);
    const candles = ((j.data?.attributes?.ohlcv_list ?? []) as number[][]).map(([t, o, h, l, c, v]) => ({ t: t * 1000, o, h, l, c, v })).reverse();
    return { tf, pool: pool.address, candles, attribution: "Data by CoinGecko" };
  });
