import { PublicKey } from "@solana/web3.js";
import { address, route } from "@/lib/api";
import { CONFIG } from "@/config/runtime.cjs";
import * as chain from "@/lib/chain.cjs";
import * as store from "@/lib/store.cjs";
import { drawdown, loadReadings } from "@/lib/readings.cjs";
import { crossedSteps } from "@/lib/desk.cjs";
import type { EpochView, Position, ReadingView } from "@/lib/types";

export const dynamic = "force-dynamic";

const usd = (raw: bigint) => Number(raw) / 1e6;

/** A position is the tokens in the wallet, so it is always read from chain. */
export const GET = (req: Request) =>
  route(async () => {
    const wallet = address(new URL(req.url).searchParams.get("wallet"), "wallet address");
    const epochs = (store.loadEpochs() as (EpochView & { refunds?: { holder: string; amount: number }[] })[]).filter((e) => Date.now() - Date.parse(e.expiresAt) < 45 * 86_400_000);
    const raw = (await chain.balancesOf(new PublicKey(wallet), epochs.flatMap((e) => e.steps.flatMap((s) => [s.yesMint, s.noMint])))) as bigint[];

    return epochs
      .map((epoch, i): Position => {
        const last = (loadReadings(epoch.epochId) as ReadingView[]).filter((r) => r.valid).at(-1);
        const crossed = new Set((crossedSteps(epoch as never) as { k: number }[]).map((s) => s.k));
        const steps = epoch.steps.map((s, j) => ({ k: s.k, yes: usd(raw[i * 10 + j * 2]), no: usd(raw[i * 10 + j * 2 + 1]), crossed: crossed.has(s.k), resolved: s.resolved ?? null }));
        const sum = (f: (s: (typeof steps)[number]) => number) => steps.reduce((t, s) => t + f(s), 0);
        const refundedUsd = (epoch.refunds ?? []).filter((r) => r.holder === wallet).reduce((t, r) => t + r.amount, 0);
        return {
          epoch, steps, refundedUsd,
          liquidityUsd: last?.totalReserveUsd ?? epoch.L0, readAt: last?.takenAt ?? null, drawdown: last ? drawdown(epoch.L0, last.totalReserveUsd) : 0,
          coverUsd: sum((s) => s.yes), soldUsd: sum((s) => s.no),
          collectableUsd: epoch.steps.some((s) => s.resolved) ? 0 : sum((s) => (s.crossed ? s.yes : 0)) * CONFIG.deskBuybackPrice,
          claimableUsd: sum((s) => (s.resolved === "YES" ? s.yes : s.resolved === "NO" ? s.no : 0)),
          challengeEndsAt: epoch.status === "settling" && epoch.settledAt ? new Date(Date.parse(epoch.settledAt) + CONFIG.challengeHours * 3.6e6).toISOString() : null,
        };
      })
      .filter((p) => p.coverUsd > 0.000001 || p.soldUsd > 0.000001 || p.refundedUsd > 0)
      .sort((a, b) => b.epoch.openedAt.localeCompare(a.epoch.openedAt));
  });
