import { z } from "zod";
import { PublicKey } from "@solana/web3.js";
import { address, body, refuse, route } from "@/lib/api";
import * as chain from "@/lib/chain.cjs";
import { buildQuote } from "@/lib/quote.cjs";
import { swapTransaction, toBase64 } from "@/lib/buy.cjs";
import type { Quote } from "@/lib/types";

export const dynamic = "force-dynamic";

const Body = z.object({
  mint: z.string().optional(), epochId: z.string().optional(), side: z.enum(["buy", "sell"]), notionalUsd: z.number(), wallet: z.string(),
  /** What the buyer was shown. A fee more than 5% above it is refused. */
  maxFeeUsd: z.number().optional(),
  /** Finish a purchase that stopped part way: build only these steps. */
  only: z.array(z.number()).optional(),
});

/** The unsigned swaps for a purchase, one per step, priced at this moment. */
export const POST = (req: Request) =>
  route(async () => {
    const b = await body(req, Body);
    const owner = new PublicKey(address(b.wallet, "wallet address"));
    const quote = (await buildQuote(b as never)) as unknown as Quote;
    if (!quote.live) refuse("Cover isn't open for this token yet.", "no_epoch", 409);
    if (quote.blockedReason) refuse(quote.blockedReason, "blocked", 409);
    if (b.maxFeeUsd && quote.feeUsd > b.maxFeeUsd * 1.05) refuse("The price moved. Check the new one and try again.", "price_moved", 409);
    const steps = quote.steps.filter((s) => !s.skip && (!b.only || b.only.includes(s.k)));
    const cost = steps.reduce((t, s) => t + s.costUsd, 0);
    if ((await chain.usdcBalance(owner)) < cost) refuse(`This wallet has less than the $${cost.toFixed(2)} this costs.`, "low_balance", 409);

    const client = chain.readClient();
    const { blockhash, lastValidBlockHeight } = await chain.connection().getLatestBlockhash("confirmed");
    const creator = chain.keeperKey().publicKey;
    const txs = await Promise.all(steps.map(async (s) => ({ k: s.k, tx: toBase64(await swapTransaction(client, owner, { market: s.market!, side: s.side, usdcIn: s.costUsd, tokens: s.tokens }, { creator, blockhash })) })));
    return { quote, txs, blockhash, lastValidBlockHeight };
  });
