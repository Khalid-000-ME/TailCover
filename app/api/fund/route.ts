import { z } from "zod";
import { ComputeBudgetProgram, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { createMintToInstruction, createTransferInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { address, body, refuse, route } from "@/lib/api";
import * as chain from "@/lib/chain.cjs";
import * as store from "@/lib/store.cjs";
import { ensureAta } from "@/lib/buy.cjs";
import { canMint } from "@/lib/epochs.cjs";

export const dynamic = "force-dynamic";

/* Enough for five steps: ten token accounts of rent, and fees. */
const SOL = 0.03;
const LOW_SOL = 0.025;
const USDC = 1_000;
/* Without mint authority the app shares out what it has. */
const USDC_SCARCE = 25;
const PER_DAY = Number(process.env.FUND_PER_DAY ?? 60);
const LOG = () => store.file("runtime", "funded.json");

/** Give a new browser wallet devnet SOL and test USDC. Once a day per wallet. */
export const POST = (req: Request) =>
  route(async () => {
    const wallet = address((await body(req, z.object({ wallet: z.string() }))).wallet, "wallet address");
    if (!chain.hasKeeper()) refuse("This server can't hand out test funds yet.", "no_keeper", 503);
    const owner = new PublicKey(wallet);
    const keeper = chain.keeperKey();
    const c = chain.connection();

    return store.withLock("fund", async () => {
      const recent = Object.fromEntries(Object.entries(store.readJson(LOG(), {}) as Record<string, number>).filter(([, t]) => Date.now() - t < 86_400_000));
      const [lamports, usdc] = await Promise.all([c.getBalance(owner), chain.usdcBalance(owner)]);
      const needsSol = lamports < LOW_SOL * LAMPORTS_PER_SOL;
      if (!needsSol && usdc >= 100) return { funded: false, sol: 0, usdc: 0 };
      if (recent[wallet]) refuse("This wallet was topped up in the last day.", "rate_limited", 429);
      if (Object.keys(recent).length >= PER_DAY) refuse("Today's test funds are used up.", "rate_limited", 429);

      const minted = await canMint();
      const amount = usdc < 100 ? (minted ? USDC : USDC_SCARCE) : 0;
      const ata = (o: PublicKey) => getAssociatedTokenAddressSync(chain.COLLATERAL, o);
      const raw = BigInt(amount) * 1_000_000n;
      const signature = await chain.send(
        [
          ComputeBudgetProgram.setComputeUnitLimit({ units: 80_000 }),
          ...(needsSol ? [SystemProgram.transfer({ fromPubkey: keeper.publicKey, toPubkey: owner, lamports: SOL * LAMPORTS_PER_SOL })] : []),
          ...(amount
            ? [
                ensureAta(keeper.publicKey, owner, chain.COLLATERAL),
                minted ? createMintToInstruction(chain.COLLATERAL, ata(owner), keeper.publicKey, raw) : createTransferInstruction(ata(keeper.publicKey), ata(owner), keeper.publicKey, raw),
              ]
            : []),
        ],
        [keeper],
      );
      store.writeJson(LOG(), { ...recent, [wallet]: Date.now() });
      return { funded: true, signature, sol: needsSol ? SOL : 0, usdc: amount };
    });
  });
