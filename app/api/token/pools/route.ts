import { address, route } from "@/lib/api";
import * as cg from "@/lib/sources/coingecko.cjs";

export const dynamic = "force-dynamic";

/** The token's pools, largest first: where its liquidity sits. */
export const GET = (req: Request) =>
  route(async () => {
    const mint = address(new URL(req.url).searchParams.get("mint"), "token address");
    const pools = (await cg.getPools(mint)) as { address: string; name: string; dex: string; reserveUsd: number; volume24h: number; createdAt: string | null }[];
    const total = pools.reduce((s, p) => s + p.reserveUsd, 0);
    return {
      totalUsd: total, count: pools.length,
      pools: pools.sort((a, b) => b.reserveUsd - a.reserveUsd).slice(0, 12).map(({ address, name, dex, reserveUsd, volume24h, createdAt }) => ({ address, name, dex, reserveUsd, volume24h, createdAt, share: total ? reserveUsd / total : 0 })),
      attribution: "Data by CoinGecko",
    };
  });
