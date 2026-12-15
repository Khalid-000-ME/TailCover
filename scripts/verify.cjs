#!/usr/bin/env node
/**
 * Recompute every stored reading's hash and check it against its Solana memo.
 *   npm run verify            all covered tokens
 *   npm run verify -- <mint>  one token
 * Needs no keys: it reads data/ and public devnet RPC only.
 */
const fs = require("node:fs");
const path = require("node:path");
const { Connection } = require("@solana/web3.js");
const { hashReading } = require("../lib/canonical.cjs");

const rpc = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
const conn = new Connection(rpc, "confirmed");
const root = path.join(__dirname, "..", "data", "readings");
const only = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function memoOf(sig) {
  for (let i = 0; i < 5; i++) {
    try {
      const tx = await conn.getTransaction(sig, { maxSupportedTransactionVersion: 0 });
      return (tx?.meta?.logMessages || []).join("\n");
    } catch {
      await sleep(800 * (i + 1));
    }
  }
  return "";
}

(async () => {
  const mints = fs.readdirSync(root).filter((m) => m !== "demo" && (!only || m === only));
  let ok = 0, bad = 0, unsent = 0; // unsent: invalid readings
  for (const mint of mints) {
    const rows = fs.readdirSync(path.join(root, mint))
      .flatMap((f) => fs.readFileSync(path.join(root, mint, f), "utf8").split("\n").filter(Boolean).map(JSON.parse));
    for (const r of rows) {
      const hash = hashReading(r);
      const local = hash === r.canonicalHash;
      if (!r.valid) { unsent++; continue; } // failed fetches are kept for the record, never memoed, never counted
      const onChain = (await memoOf(r.memoTx)).includes(hash);
      if (local && onChain) ok++;
      else { bad++; console.log(`MISMATCH ${mint} ${r.takenAt} local=${local} memo=${onChain} ${r.memoTx || "no memo"}`); }
      await sleep(120);
    }
    console.log(`${mint}: ${rows.length} readings checked`);
  }
  console.log(`\n${ok} readings match their Solana memo, ${bad} do not, ${unsent} were invalid fetches that never count.`);
  process.exit(bad ? 1 : 0);
})();
