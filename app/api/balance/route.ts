import { PublicKey } from "@solana/web3.js";
import { address, route } from "@/lib/api";
import * as chain from "@/lib/chain.cjs";

export const dynamic = "force-dynamic";

export const GET = (req: Request) =>
  route(async () => {
    const owner = new PublicKey(address(new URL(req.url).searchParams.get("wallet"), "wallet address"));
    const [lamports, usdc] = await Promise.all([chain.connection().getBalance(owner), chain.usdcBalance(owner)]);
    return { sol: lamports / 1e9, usdc };
  });
