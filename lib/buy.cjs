/**
 * Build the swaps behind a cover purchase or sale: one transaction per step.
 *
 * Measured by simulation on devnet, one pm-AMM swap uses 628k to 728k compute
 * units, so two do not fit under Solana's 1.4M limit.
 *
 * `swap` needs the buyer's YES and NO accounts to exist whichever side is
 * bought, so both are created here if missing.
 */
const { ComputeBudgetProgram, PublicKey, Transaction } = require("@solana/web3.js");
const { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } = require("@solana/spl-token");

const CU_LIMIT = 900_000;
/** How far the fill may fall short of the quote before the swap is refused. */
const SLIPPAGE = 0.03;

const ensureAta = (payer, owner, mint) =>
  createAssociatedTokenAccountIdempotentInstruction(payer, getAssociatedTokenAddressSync(mint, owner, true), owner, mint);

/** @param step { market, side: "yes"|"no", usdcIn, tokens } in human units */
async function swapTransaction(client, owner, step, { creator, blockhash }) {
  const market = new PublicKey(step.market);
  const tx = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT }),
    ensureAta(owner, owner, client.yesMint(market)),
    ensureAta(owner, owner, client.noMint(market)),
    await client.ix.swap({
      signer: owner,
      market,
      direction: step.side === "yes" ? "usdcToYes" : "usdcToNo",
      amountIn: Math.ceil(step.usdcIn * 1e6),
      minOutput: Math.floor(step.tokens * (1 - SLIPPAGE) * 1e6),
      creatorAuthority: creator,
    }),
  );
  tx.feePayer = owner;
  tx.recentBlockhash = blockhash;
  return tx;
}

async function claimTransaction(client, owner, marketKey, { collateral, blockhash }) {
  const market = new PublicKey(marketKey);
  const tx = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    ensureAta(owner, owner, collateral),
    ensureAta(owner, owner, client.yesMint(market)),
    ensureAta(owner, owner, client.noMint(market)),
    await client.ix.claimWinnings({ signer: owner, market, collateralMint: collateral }),
  );
  tx.feePayer = owner;
  tx.recentBlockhash = blockhash;
  return tx;
}

const toBase64 = (tx) => tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");

module.exports = { CU_LIMIT, SLIPPAGE, ensureAta, swapTransaction, claimTransaction, toBase64 };
