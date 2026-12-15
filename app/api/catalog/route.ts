import { route } from "@/lib/api";
import { loadCatalog } from "@/lib/catalog.cjs";
import * as store from "@/lib/store.cjs";

export const dynamic = "force-dynamic";

export const GET = () =>
  route(async () => {
    const c = loadCatalog();
    return { builtAt: c.builtAt, tokens: (c.tokens as { mint: string }[]).map((t) => ({ ...t, epochId: store.currentEpoch(t.mint)?.epochId ?? null })), attribution: "Data by CoinGecko" };
  });
