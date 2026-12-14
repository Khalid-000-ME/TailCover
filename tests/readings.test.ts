import { describe, expect, it } from "vitest";
import * as r from "../lib/readings.cjs";
import { hashReading, canonicalReading } from "../lib/canonical.cjs";
import { fetchAllPools, parsePool } from "../lib/sources/coingecko.cjs";
import { eligibility, hourlyVol, sellImbalance } from "../lib/features.cjs";

const pool = (address: string, reserve: unknown) => ({ attributes: { address, name: address, reserve_in_usd: reserve, pool_created_at: "2026-01-01T00:00:00Z", volume_usd: { h24: "10" } }, relationships: { dex: { data: { id: "orca" } }, base_token: { data: { id: "solana_M" } } } });
const base = { mint: "M", epochId: "M:2026-12-14", takenAt: "2026-12-14T00:00:00.000Z", pageCount: 1, bodies: ["x"], source: "test" };
const parsed = (xs: [string, unknown][]) => xs.map(([a, v]) => parsePool(pool(a, v)));

describe("canonical form", () => {
  it("hashes the same whatever order the pools came in", () => {
    const a = r.buildReading({ ...base, pools: parsed([["B", "2"], ["A", "1"]]) } as never);
    const b = r.buildReading({ ...base, pools: parsed([["A", "1"], ["B", "2"]]) } as never);
    expect(a.canonicalHash).toBe(b.canonicalHash);
  });
  it("has no whitespace and two decimals", () => {
    const a = r.buildReading({ ...base, pools: parsed([["B", "2.005"], ["A", "1"]]) } as never);
    expect(canonicalReading(a)).toBe('{"v":1,"mint":"M","takenAt":"2026-12-14T00:00:00.000Z","pools":[["A","1.00"],["B","2.00"]],"total":"3.00"}');
    expect(hashReading(a)).toBe(a.canonicalHash);
  });
});

describe("parsing", () => {
  it("reads string reserves, and counts missing ones as zero", () => {
    const a = r.buildReading({ ...base, pools: parsed([["A", "183080.3404"], ["B", null], ["C", "oops"]]) } as never);
    expect(a.totalReserveUsd).toBe(183080.34);
    expect(a.nullPools).toBe(2);
  });
  it("walks pages until one is short, and counts a repeated pool once", async () => {
    const full = Array.from({ length: 20 }, (_, i) => pool(`P${i}`, "1"));
    const pages = [full, [pool("P19", "1"), pool("Q", "1")]];
    const got = await fetchAllPools("M", async () => JSON.stringify({ data: pages.shift() }));
    expect(got.pageCount).toBe(2);
    expect(got.pools).toHaveLength(21);
  });
});

describe("validity", () => {
  const reading = (xs: [string, unknown][]) => r.buildReading({ ...base, pools: parsed(xs) } as never);
  const previous = { totalReserveUsd: 50_000 };
  it("rejects when most pools have no reserve", () => {
    expect(r.judge(reading([["A", null], ["B", null], ["C", "5"]]), { previous, token: null }).valid).toBe(false);
  });
  it("rejects a sudden zero the token endpoint can't confirm", () => {
    expect(r.judge(reading([]), { previous, token: null }).valid).toBe(false);
    expect(r.judge(reading([]), { previous, token: { totalReserveUsd: 48_000 } }).valid).toBe(false);
  });
  it("accepts a confirmed zero", () => {
    expect(r.judge(reading([]), { previous, token: { totalReserveUsd: 12 } }).valid).toBe(true);
  });
  it("marks a failed request invalid instead of throwing", async () => {
    const cg = { source: () => "t", fetchAllPools: async () => { throw new Error("503"); } };
    const got = await r.takeReading({ mint: "M", epochId: "M:x", previous, cg } as never);
    expect(got.valid).toBe(false);
  });
});

describe("drawdown", () => {
  it("counts exactly 50.00% and not a cent less", () => {
    expect(r.reached(10_000, 5_000, 50)).toBe(true);
    expect(r.reached(10_000, 5_000.01, 50)).toBe(false);
    expect(r.reached(0.1 + 0.2, 0.15, 50)).toBe(true);
  });
  it("stays between 0 and 1", () => {
    expect(r.drawdown(100, 250)).toBe(0);
    expect(r.drawdown(100, 0)).toBe(1);
  });
});

describe("features", () => {
  it("measures selling whichever side of the pool the token is on", () => {
    expect(sellImbalance([{ usd: 75, from: "M" }, { usd: 25, from: "SOL" }] as never, "M")).toBeCloseTo(0.5);
  });
  it("needs three candles for a volatility", () => {
    expect(hourlyVol([[0, 0, 0, 0, 1], [0, 0, 0, 0, 1]])).toBeNull();
    expect(hourlyVol([[0, 0, 0, 0, 1], [0, 0, 0, 0, 1], [0, 0, 0, 0, 1]])).toBe(0);
  });
  it("turns away stablecoins, thin tokens and new ones", () => {
    const now = Date.parse("2026-01-02T00:00:00Z");
    const ok = parsed([["A", "20000"]]);
    expect(eligibility("M", ok, now).eligible).toBe(true);
    expect(eligibility("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", ok, now).eligible).toBe(false);
    expect(eligibility("M", parsed([["A", "9999"]]), now).eligible).toBe(false);
    expect(eligibility("M", ok, now - 20 * 3.6e6).eligible).toBe(false);
  });
});
