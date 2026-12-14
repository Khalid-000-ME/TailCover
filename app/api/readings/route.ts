import { refuse, route } from "@/lib/api";
import * as store from "@/lib/store.cjs";
import { loadReadings } from "@/lib/readings.cjs";
import type { EpochView, ReadingView } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Every reading of an epoch, with hashes. Raw CoinGecko responses are never served. */
export const GET = (req: Request) =>
  route(async () => {
    const q = new URL(req.url).searchParams;
    const mint = q.get("mint");
    const all = (store.loadEpochs() as EpochView[]).filter((e) => e.mint === mint || e.epochId === q.get("epochId")).sort((a, b) => b.openedAt.localeCompare(a.openedAt));
    const epoch = q.get("epochId") ? all.find((e) => e.epochId === q.get("epochId")) : all.find((e) => !e.demo);
    if (!epoch) {
      if (q.get("epochId")) refuse("That epoch doesn't exist.", "no_epoch", 404);
      return { epoch: null, epochs: [], readings: [], settlement: null, attribution: "Data by CoinGecko" };
    }
    return {
      epoch,
      epochs: all.filter((e) => Boolean(e.demo) === Boolean(epoch.demo)).map(({ epochId, openedAt, expiresAt, status }) => ({ epochId, openedAt, expiresAt, status })),
      readings: loadReadings(epoch.epochId) as ReadingView[],
      settlement: store.readJson(store.file("settlements", `${epoch.epochId.replace(/[^\w.-]/g, "_")}.json`), null),
      attribution: "Data by CoinGecko",
    };
  });
