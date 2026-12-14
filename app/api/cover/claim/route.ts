import { z } from "zod";
import { PublicKey } from "@solana/web3.js";
import { address, body, refuse, route } from "@/lib/api";
import * as chain from "@/lib/chain.cjs";
import * as store from "@/lib/store.cjs";
import { claimTransaction, toBase64 } from "@/lib/buy.cjs";
import type { EpochView } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Unsigned claims, one per step this wallet won. */
export const POST = (req: Request) =>
  route(async () => {
    const b = await body(req, z.object({ wallet: z.string(), epochId: z.string() }));
    const owner = new PublicKey(address(b.wallet, "wallet address"));
    const epoch = store.getEpoch(b.epochId) as EpochView | undefined;
    if (!epoch) refuse("That epoch doesn't exist.", "no_epoch", 404);
    const done = epoch.steps.filter((s) => s.resolved);
    const held = (await chain.balancesOf(owner, done.map((s) => (s.resolved === "YES" ? s.yesMint : s.noMint)))) as bigint[];
    const won = done.filter((_, i) => held[i] > 0n);
    if (!won.length) refuse("There is nothing to claim here.", "nothing_held", 409);
    const client = chain.readClient();
    const { blockhash, lastValidBlockHeight } = await chain.connection().getLatestBlockhash("confirmed");
    const txs = await Promise.all(won.map(async (s) => ({ k: s.k, tx: toBase64(await claimTransaction(client, owner, s.market, { collateral: chain.COLLATERAL, blockhash })) })));
    return { txs, blockhash, lastValidBlockHeight };
  });
