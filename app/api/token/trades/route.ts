import { address, route } from "@/lib/api";
import * as cg from "@/lib/sources/coingecko.cjs";

export const dynamic = "force-dynamic";

/** The latest trades in the token's deepest pool, newest first. */
export const GET = (req: Request) =>
  route(async () => {
    const mint = address(new URL(req.url).searchParams.get("mint"), "token address");
    const pools = (await cg.getPools(mint)) as { address: string; reserveUsd: number }[];
    const pool = pools.sort((a, b) => b.reserveUsd - a.reserveUsd)[0];
    if (!pool) return { trades: [], attribution: "Data by CoinGecko" };
    const j = await cg.getCached(`/networks/solana/pools/${pool.address}/trades`, 12_000);
    type T = { attributes: { block_timestamp: string; tx_hash: string; kind: string; volume_in_usd: string; from_token_address: string; price_to_in_usd: string; price_from_in_usd: string } };
    const trades = ((j.data ?? []) as T[]).slice(0, 30).map(({ attributes: a }) => {
      /* A buy gives up the other token for this one. */
      const buy = a.from_token_address !== mint;
      return { at: a.block_timestamp, tx: a.tx_hash, side: buy ? "buy" : "sell", usd: Number(a.volume_in_usd) || 0, priceUsd: Number(buy ? a.price_to_in_usd : a.price_from_in_usd) || 0 };
    });
    return { pool: pool.address, trades, attribution: "Data by CoinGecko" };
  });
