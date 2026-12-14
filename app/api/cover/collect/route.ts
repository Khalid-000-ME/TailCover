import { z } from "zod";
import { address, body, route } from "@/lib/api";
import { acceptOffer, buildOffer } from "@/lib/desk.cjs";

export const dynamic = "force-dynamic";

const Ask = z.object({ wallet: z.string(), epochId: z.string(), step: z.number().optional() });
const Accept = z.object({ signedTx: z.string(), nonce: z.string().uuid() });

/** First call gets the desk's offer, second hands it back signed. No step means every crossed one. */
export const POST = (req: Request) =>
  route(async () => {
    const b = await body(req, z.union([Accept, Ask]));
    if ("nonce" in b) return acceptOffer(b);
    return buildOffer({ ...b, wallet: address(b.wallet, "wallet address") } as never);
  });
