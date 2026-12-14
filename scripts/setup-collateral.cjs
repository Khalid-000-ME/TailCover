#!/usr/bin/env node
/**
 * Create the test USDC that markets pay in. Run once: npm run setup:collateral
 *
 * pm-AMM accepts any SPL mint as collateral. The keeper is the mint authority,
 * so it can seed pools, fill the desk and fund visitors without a faucet.
 */
const { ComputeBudgetProgram, Keypair, PublicKey, SystemProgram } = require("@solana/web3.js");
const spl = require("@solana/spl-token");
const { PROTOCOL_DAO } = require("@pm-amm/sdk");
const { connection, keeperKey, deskKey, send } = require("../lib/chain.cjs");
const { CONFIG } = require("../config/runtime.cjs");

const DESK_START = 50_000;

async function main() {
  const c = connection();
  const keeper = keeperKey();
  const sol = (await c.getBalance(keeper.publicKey)) / 1e9;
  console.error(`keeper ${keeper.publicKey.toBase58()} on ${CONFIG.rpcUrl}: ${sol} SOL`);
  if (sol < 0.05) throw new Error("The keeper needs at least 0.05 SOL. Get some at https://faucet.solana.com");

  const mint = Keypair.generate();
  const dao = new PublicKey(PROTOCOL_DAO);
  const deskPk = deskKey().publicKey;
  const ata = (o) => spl.getAssociatedTokenAddressSync(mint.publicKey, o, true);
  /* The program pays half of each swap fee to its DAO, so that account must exist. */
  const owners = [...new Map([keeper.publicKey, deskPk, dao].map((k) => [k.toBase58(), k])).values()];
  const sig = await send(
    [
      ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 }),
      SystemProgram.createAccount({ fromPubkey: keeper.publicKey, newAccountPubkey: mint.publicKey, space: spl.MINT_SIZE, lamports: await spl.getMinimumBalanceForRentExemptMint(c), programId: spl.TOKEN_PROGRAM_ID }),
      spl.createInitializeMint2Instruction(mint.publicKey, 6, keeper.publicKey, null),
      ...owners.map((o) => spl.createAssociatedTokenAccountIdempotentInstruction(keeper.publicKey, ata(o), o, mint.publicKey)),
      spl.createMintToInstruction(mint.publicKey, ata(deskPk), keeper.publicKey, BigInt(DESK_START) * 1_000_000n),
    ],
    [keeper, mint],
  );
  console.error(`created in ${sig}; the desk holds ${DESK_START} test USDC`);
  console.error("Add this line to .env.local:");
  console.log(`COLLATERAL_MINT=${mint.publicKey.toBase58()}`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
