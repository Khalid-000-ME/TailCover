export type StepK = 50 | 65 | 80 | 90 | 95;
export const STEP_KS: StepK[] = [50, 65, 80, 90, 95];

export type TokenSummary = {
  mint: string; name: string; symbol: string; imageUrl: string | null; priceUsd: number; liquidityUsd: number; pools: number;
  oldestPoolAgeHours: number; eligible: boolean; reason: string | null; epochId: string | null;
  /** The model's price for seven days of cover, as a % of the amount. */
  coverPct: number | null; readAt: string; attribution: string;
};

export type QuoteStep = { k: StepK; side: "yes" | "no"; tokens: number; marketP?: number; fairP: number; execP: number; costUsd: number; cumPayoutUsd: number; skip: boolean; market?: string };
export type Quote = {
  live: boolean; side: "buy" | "sell"; mint: string; epochId: string | null; openedAt?: string; expiresAt: string | null; demo: boolean;
  L0: number; L: number; drawdown: number; notionalUsd: number; steps: QuoteStep[]; feeUsd: number; feePct: number; maxGainUsd?: number;
  features: { L0: number; ageH: number; nPools: number; topShare: number; vol: number; turnover: number; sellImb: number };
  guardOk: boolean; capacityRemainingUsd: number; blockedReason: string | null; attribution: string;
};

export type EpochStep = { k: StepK; market: string; yesMint: string; noMint: string; seedP: number; createTx?: string; crossedAt?: string; resolved?: "YES" | "NO"; resolveTx?: string | null; price?: number };
export type EpochView = {
  epochId: string; mint: string; symbol: string; name?: string; imageUrl?: string | null; openedAt: string; expiresAt: string; L0: number;
  baselineReadingHash: string; steps: EpochStep[]; maxDrawdown: number; status: "open" | "settling" | "settled"; settledAt?: string;
  demo?: { replay: string; cursor: number; playing: boolean; length: number; reconstructed?: boolean };
};

export type ReadingView = {
  takenAt: string; recordedAt?: string; totalReserveUsd: number; pools: { address: string; dex: string; reserveUsd: number }[];
  pageCount: number; nullPools: number; rawHash: string; canonicalHash: string; memoTx?: string; valid: boolean; invalidReason?: string; source: string;
};

export type Settlement = {
  hash: string; memoTx: string; settledAt: string;
  body: {
    maxDrawdown: number; coverage: number; L0: number;
    decidedBy: { takenAt: string; totalReserveUsd: number; canonicalHash: string; memoTx?: string } | null;
    outcomes: { k: StepK; outcome: "YES" | "NO" | "REFUND"; crossedAt: string | null }[];
  };
};

export type Position = {
  epoch: EpochView; drawdown: number; liquidityUsd: number; readAt: string | null;
  steps: { k: StepK; yes: number; no: number; crossed: boolean; resolved: "YES" | "NO" | null }[];
  coverUsd: number; soldUsd: number; collectableUsd: number; claimableUsd: number; refundedUsd: number; challengeEndsAt: string | null;
};
