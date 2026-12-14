import { describe, expect, it } from "vitest";
import { settle, nextAction, netPaid } from "../lib/settlement.cjs";
import { crossings } from "../lib/readings.cjs";

const open = Date.parse("2026-12-14T00:00:00.000Z");
const iso = (h: number) => new Date(open + h * 3.6e6).toISOString();
const epoch = { epochId: "M:d", L0: 10_000, openedAt: iso(0), expiresAt: iso(168), status: "open" };
const at = (h: number, usd: number, valid = true) => ({ takenAt: iso(h), totalReserveUsd: usd, valid, canonicalHash: `h${h}`, pools: [] });
const hourly = (f: (h: number) => number) => Array.from({ length: 168 }, (_, h) => at(h, f(h)));
const outcomes = (rs: unknown[], e = epoch) => settle(e, rs as never).outcomes.map((o: { outcome: string }) => o.outcome);

describe("settle", () => {
  it("uses the deepest valid reading, even if liquidity came back", () => {
    const s = settle(epoch, hourly((h) => (h === 40 ? 3_000 : 9_000)) as never);
    expect(s.maxDrawdown).toBeCloseTo(0.7);
    expect(s.outcomes.map((o: { outcome: string }) => o.outcome)).toEqual(["YES", "YES", "NO", "NO", "NO"]);
    expect(s.decidedBy?.takenAt).toBe(iso(40));
  });
  it("splits 49.99% from 50.00%", () => {
    expect(outcomes(hourly(() => 5_001))[0]).toBe("NO");
    expect(outcomes(hourly(() => 5_000))[0]).toBe("YES");
  });
  it("ignores invalid readings and ones outside the epoch", () => {
    const rs = [...hourly(() => 9_000), at(50, 0, false), at(169, 0)];
    expect(outcomes(rs)).toEqual(["NO", "NO", "NO", "NO", "NO"]);
  });
  it("refunds uncrossed steps when readings are missing, but still pays crossed ones", () => {
    expect(outcomes([at(0, 10_000), at(5, 4_000)])).toEqual(["YES", "REFUND", "REFUND", "REFUND", "REFUND"]);
  });
  it("doesn't let retries in one hour stand in for missing hours", () => {
    expect(settle(epoch, Array.from({ length: 100 }, (_, i) => at(3 + i / 1000, 9_000)) as never).coverage).toBeLessThan(0.01);
  });
});

describe("crossings", () => {
  it("marks each step once, at its first crossing, and never un-crosses", () => {
    const rs = [at(0, 10_000), at(1, 4_000), at(2, 9_500), at(3, 4_500)];
    expect(crossings(epoch, rs as never)).toEqual([iso(1), null, null, null, null]);
  });
});

describe("nextAction", () => {
  const sixH = 6 * 3.6e6;
  it("waits, writes, holds the challenge window, then resolves", () => {
    const end = open + 168 * 3.6e6;
    expect(nextAction(epoch, end - 1, sixH)).toBe("wait");
    expect(nextAction(epoch, end, sixH)).toBe("write");
    const settling = { ...epoch, status: "settling", settledAt: iso(168) };
    expect(nextAction(settling, end + sixH - 1, sixH)).toBe("challenge");
    expect(nextAction(settling, end + sixH, sixH)).toBe("resolve");
    expect(nextAction({ ...settling, status: "settled" }, end * 2, sixH)).toBe("done");
  });
});

it("refunds what was spent less what was sold back", () => {
  expect(netPaid([-10, 4])).toBe(6);
  expect(netPaid([-1, 4])).toBe(0);
});
