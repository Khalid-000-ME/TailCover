import { expect, test } from "vitest";
import { sendAndWait, sendBatch } from "../lib/confirm.cjs";

const raw = new Uint8Array();
const ok = { confirmationStatus: "confirmed", err: null };
const rpc = (over: object) => ({ sendRawTransaction: async () => "", getBlockHeight: async () => 1, getSignatureStatuses: async (s: string[]) => ({ value: s.map(() => ok) }), ...over });
const limited = () => Promise.reject(new Error("429 Too Many Requests"));

test("rate limits are waited out, not treated as failure", async () => {
  let sends = 0, checks = 0;
  const c = rpc({ sendRawTransaction: () => (sends++ ? Promise.resolve("") : limited()), getSignatureStatuses: async (s: string[]) => (checks++ < 4 ? limited() : { value: s.map(() => (sends > 1 ? ok : null)) }) });
  /* The first send never left, so it must be sent again. */
  c.getBlockHeight = async () => 1;
  await expect(sendAndWait(c, raw, "a", 100, { every: 1 })).resolves.toBe("a");
  expect(sends).toBeGreaterThan(1);
});

test("a failed transaction and an expired one both throw", async () => {
  await expect(sendAndWait(rpc({ getSignatureStatuses: async () => ({ value: [{ err: { Custom: 1 } }] }) }), raw, "a", 100, { every: 1 })).rejects.toThrow("failed");
  await expect(sendAndWait(rpc({ getSignatureStatuses: async () => ({ value: [null] }), getBlockHeight: async () => 101 }), raw, "a", 100, { every: 1 })).rejects.toThrow("expired");
});

test("a batch shares one status call and reports each result once", async () => {
  let checks = 0;
  const seen: [number, boolean][] = [];
  const c = rpc({ getSignatureStatuses: async (s: string[]) => (checks++, { value: s.map((x) => (x === "b" ? { err: "no" } : ok)) }) });
  await sendBatch(c, ["a", "b", "c"].map((signature) => ({ raw, signature })), 100, (i: number, e: Error | null) => seen.push([i, !e]), { every: 1 });
  expect(seen).toEqual([[0, true], [1, false], [2, true]]);
  expect(checks).toBe(1);
});
