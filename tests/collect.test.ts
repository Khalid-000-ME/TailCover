import { describe, expect, it } from "vitest";
import { Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { checkSigned } from "../lib/desk.cjs";

const desk = Keypair.generate();
const holder = Keypair.generate();
const blockhash = Keypair.generate().publicKey.toBase58();

function offerOf(lamports: number, to: PublicKey = holder.publicKey) {
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: holder.publicKey, toPubkey: desk.publicKey, lamports: 1 }),
    SystemProgram.transfer({ fromPubkey: desk.publicKey, toPubkey: to, lamports }),
  );
  tx.feePayer = desk.publicKey;
  tx.recentBlockhash = blockhash;
  return tx;
}
const wire = (tx: Transaction) => tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
const offer = { wallet: holder.publicKey.toBase58(), message: offerOf(100).serializeMessage().toString("base64") };

describe("collect", () => {
  it("accepts the offer, signed unchanged", () => {
    const tx = offerOf(100);
    tx.partialSign(holder);
    expect(() => checkSigned(wire(tx), offer as never)).not.toThrow();
  });
  it("rejects a bigger payout", () => {
    const tx = offerOf(1_000_000);
    tx.partialSign(holder);
    expect(() => checkSigned(wire(tx), offer as never)).toThrow(/isn't the transaction/);
  });
  it("rejects a payout sent elsewhere", () => {
    const tx = offerOf(100, Keypair.generate().publicKey);
    tx.partialSign(holder);
    expect(() => checkSigned(wire(tx), offer as never)).toThrow(/isn't the transaction/);
  });
  it("rejects an unsigned or badly signed one", () => {
    expect(() => checkSigned(wire(offerOf(100)), offer as never)).toThrow(/isn't signed/);
    const tx = offerOf(100);
    tx.addSignature(holder.publicKey, Buffer.alloc(64, 7));
    expect(() => checkSigned(wire(tx), offer as never)).toThrow(/isn't signed/);
  });
  it("rejects junk", () => {
    expect(() => checkSigned("bm9wZQ==", offer as never)).toThrow(/valid transaction/);
  });
});
