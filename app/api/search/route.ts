import { route } from "@/lib/api";
import * as cg from "@/lib/sources/coingecko.cjs";

export const dynamic = "force-dynamic";

type Found = { mint: string; symbol: string; name: string; imageUrl: string | null; liquidityUsd: number };

/** Solana tokens by name or symbol, best known first. */
export const GET = (req: Request) =>
  route(async () => {
    const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
    if (q.length < 2) return [];
    const j = await cg.getCached(`/search/pools?query=${encodeURIComponent(q)}&network=solana&include=base_token`, 60_000);
    const tokens = new Map((j.included ?? []).map((t: { id: string; attributes: { address: string; name: string; symbol: string; image_url: string } }) => [t.id, t.attributes]));
    const out = new Map<string, Found>();
    for (const d of j.data ?? []) {
      const t = tokens.get(d.relationships?.base_token?.data?.id) as { address: string; name: string; symbol: string; image_url: string } | undefined;
      if (!t) continue;
      const have = out.get(t.address);
      const liquidityUsd = (have?.liquidityUsd ?? 0) + (Number(d.attributes.reserve_in_usd) || 0);
      out.set(t.address, { mint: t.address, symbol: t.symbol, name: t.name, imageUrl: t.image_url && t.image_url !== "missing.png" ? t.image_url : null, liquidityUsd });
    }
    return [...out.values()].sort((a, b) => b.liquidityUsd - a.liquidityUsd).slice(0, 8);
  });
