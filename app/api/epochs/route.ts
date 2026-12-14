import { z } from "zod";
import { address, body, refuse, route } from "@/lib/api";
import * as store from "@/lib/store.cjs";
import * as chain from "@/lib/chain.cjs";
import { remember } from "@/lib/quote.cjs";
import { openEpoch } from "@/lib/epochs.cjs";
import type { EpochView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Epochs with each step's live price. `status=open` leaves out finished ones. */
export const GET = (req: Request) =>
  route(async () => {
    const status = new URL(req.url).searchParams.get("status");
    const all = (store.loadEpochs() as EpochView[]).filter((e) => !status || e.status === status);
    const markets = all.filter((e) => e.status === "open").flatMap((e) => e.steps.map((s) => s.market));
    const prices = await remember(`prices:${markets.length}:${markets.at(-1)}`, 20_000, async () => {
      const pools = (await chain.fetchPools(markets)) as { price: number }[];
      return new Map(markets.map((m, i) => [m, pools[i].price]));
    }).catch(() => null);
    return all.map((e) => ({ ...e, steps: e.steps.map((s) => ({ ...s, price: prices?.get(s.market) })) }));
  });

/** Opening an epoch spends the keeper's SOL, so strangers can only ask so often. */
const PER_TOKEN_MS = 3_600_000;
const PER_DAY = Number(process.env.ON_DEMAND_EPOCHS_PER_DAY ?? 5);

export const POST = (req: Request) =>
  route(async () => {
    const mint = address((await body(req, z.object({ mint: z.string() }))).mint, "token address");
    const open = store.currentEpoch(mint);
    if (open) return open;
    if (!chain.hasKeeper()) refuse("This server has no keeper key yet, so it can't open markets.", "no_keeper", 503);
    const asked = store.loadRequests() as Record<string, number>;
    if (Date.now() - (asked[mint] ?? 0) < PER_TOKEN_MS) refuse("Someone asked for this token within the hour. Check back shortly.", "rate_limited", 429);
    if (Object.values(asked).filter((t) => Date.now() - t < 86_400_000).length >= PER_DAY) refuse("Today's new tokens are used up. Pick one that's already open.", "rate_limited", 429);
    await store.requestToken(mint);
    return openEpoch(mint);
  });
