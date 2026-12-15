/** One source for the name, the tagline and the links that carry them. */
export const BRAND = {
  name: "Tailcover",
  tagline: "Don't predict the rug. Get paid by it.",
  summary:
    "Pay a small fee to cover a long-tail Solana token. If its liquidity collapses across all its pools, USDC lands in your wallet.",
  repo: "https://github.com/Khalid-000-ME/TailCover",
  coingecko: "https://www.coingecko.com/en/api",
} as const;

export const SOLSCAN = process.env.NEXT_PUBLIC_SOLSCAN_BASE ?? "https://solscan.io";
export const CLUSTER = process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet";
export const txUrl = (sig: string) => `${SOLSCAN}/tx/${sig}?cluster=${CLUSTER}`;
export const accountUrl = (a: string) => `${SOLSCAN}/account/${a}?cluster=${CLUSTER}`;
/** Covered tokens live on mainnet, so their links never carry the cluster. */
export const mainnetTokenUrl = (mint: string) => `${SOLSCAN}/token/${mint}`;
