import { z } from "zod";
import { body, refuse, route } from "@/lib/api";
import { CONFIG } from "@/config/runtime.cjs";
import * as chain from "@/lib/chain.cjs";
import * as store from "@/lib/store.cjs";
import { listReplays, loadReplay, openEpoch } from "@/lib/epochs.cjs";
import type { EpochView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const PER_DAY = Number(process.env.DEMOS_PER_DAY ?? 12);
const demos = () => (store.loadEpochs() as EpochView[]).filter((e) => e.demo).sort((a, b) => b.openedAt.localeCompare(a.openedAt));
const live = () => demos().find((e) => e.status === "open" && Date.parse(e.expiresAt) > Date.now());

export const GET = () =>
  route(async () => ({
    enabled: CONFIG.demoMode && chain.hasKeeper(),
    stepSeconds: CONFIG.demoStepSeconds,
    epoch: live() ?? demos()[0] ?? null,
    /* The recorded curve itself, so the page can show what will be replayed. */
    replays: (listReplays() as { name: string; symbol: string; mint: string; label: string; reconstructed?: boolean; readings: { takenAt: string; pools: { reserveUsd: number }[] }[] }[]).map((r) => ({
      name: r.name, symbol: r.symbol, mint: r.mint, label: r.label, reconstructed: Boolean(r.reconstructed),
      points: r.readings.map((x) => ({ takenAt: x.takenAt, totalReserveUsd: x.pools.reduce((s, p) => s + p.reserveUsd, 0) })),
    })),
    attribution: "Data by CoinGecko",
  }));

const Body = z.discriminatedUnion("action", [z.object({ action: z.literal("start"), replay: z.string().regex(/^[\w-]+$/) }), z.object({ action: z.literal("play"), epochId: z.string() })]);

/** Open a demo epoch, or start feeding it the recorded readings. */
export const POST = (req: Request) =>
  route(async () => {
    const b = await body(req, Body);
    if (!CONFIG.demoMode || !chain.hasKeeper()) refuse("Demo mode is off on this server.", "demo_off", 503);
    if (b.action === "play") {
      const e = store.getEpoch(b.epochId);
      if (!e?.demo) refuse("That demo doesn't exist.", "no_epoch", 404);
      return store.updateEpoch(b.epochId, (x: EpochView) => void (x.demo!.playing = true));
    }
    const open = live();
    if (open && open.demo!.cursor < open.demo!.length) return open;
    if (demos().filter((e) => Date.now() - Date.parse(e.openedAt) < 86_400_000).length >= PER_DAY) refuse("Today's demo runs are used up.", "rate_limited", 429);
    const replay = loadReplay(b.replay);
    if (!replay) refuse("That recording doesn't exist.", "no_replay", 404);
    return openEpoch(replay.mint, { replay });
  });
