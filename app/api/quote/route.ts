import { z } from "zod";
import { address, body, refuse, route } from "@/lib/api";
import { buildQuote } from "@/lib/quote.cjs";

export const dynamic = "force-dynamic";

const Body = z.object({ mint: z.string().optional(), epochId: z.string().optional(), notionalUsd: z.number(), side: z.enum(["buy", "sell"]).default("buy") });

export const POST = (req: Request) =>
  route(async () => {
    const q = await body(req, Body);
    if (!q.epochId && !q.mint) refuse("Name a token.", "bad_request");
    return buildQuote({ ...q, mint: q.mint ? address(q.mint, "token address") : undefined } as never);
  });
