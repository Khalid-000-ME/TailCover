import { describe, expect, it } from "vitest";
import * as p from "../lib/pricing-core.cjs";
import { estimateSwapOutput } from "@pm-amm/sdk/math";

const deep = { L0: 1_250_000, ageH: 24 * 700, nPools: 10, topShare: 0.2, vol: 0.01, turnover: 0.1, sellImb: 0 };
const thin = { L0: 12_000, ageH: 10, nPools: 1, topShare: 1, vol: 0.25, turnover: 4, sellImb: 0.2 };

describe("model", () => {
  it("follows the spec's formula", () => {
    const f = { L0: 84210.55, ageH: 312, nPools: 7, topShare: 0.62, vol: 0.08, turnover: 1.4, sellImb: 0.12 };
    const z = 1.2 - 0.55 * Math.log10(84210.55) - 0.6 * Math.log10(313) - 0.7 + 0.8 * 0.62 + 0.32 + 0.25 * Math.log10(2.4) + 0.9 * 0.12;
    expect(p.baseHazard(f)).toBeCloseTo(1 / (1 + Math.exp(-z)), 10);
  });
  it("clamps the first step to 1%..85%", () => {
    expect(p.baseHazard({ ...deep, L0: 1e9, ageH: 1e6 })).toBe(0.01);
    expect(p.baseHazard({ L0: 1, ageH: 0, nPools: 0, topShare: 1, vol: 9, turnover: 1e9, sellImb: 1 })).toBe(0.85);
  });
  it("never prices a deeper step above a shallower one", () => {
    for (const f of [deep, thin])
      for (const drawdown of [0, 0.1, 0.35, 0.49, 0.6, 0.94])
        for (const timeLeft of [1, 0.5, 0.01, 0]) {
          const s = p.fairSteps(f, { drawdown, timeLeft });
          for (let i = 1; i < 5; i++) expect(s[i]).toBeLessThanOrEqual(s[i - 1]);
          expect(s[4]).toBeGreaterThanOrEqual(0.005);
        }
  });
  it("is exactly the ladder at the open", () => {
    expect(p.fairSteps(thin)).toEqual(p.ladder(p.baseHazard(thin)));
  });
  it("costs more once liquidity has started to fall, less as time runs out", () => {
    const open = p.fairSteps(thin)[0];
    expect(p.fairSteps(thin, { drawdown: 0.4 })[0]).toBeGreaterThan(open);
    expect(p.fairSteps(thin, { timeLeft: 0.2 })[0]).toBeLessThan(open);
  });
  it("treats crossed steps as certain, even after a recovery", () => {
    expect(p.fairSteps(thin, { drawdown: 0.1, maxDrawdown: 0.7 }).slice(0, 2)).toEqual([1, 1]);
  });
  it("prices an old deep token under 3% and a fresh thin one over 10%", () => {
    const pct = (f: typeof deep) => p.fairFee(100, p.fairSteps(f)) / 0.98;
    expect(pct(deep)).toBeLessThan(3);
    expect(pct(thin)).toBeGreaterThan(10);
  });
});

describe("fee, payout and guard", () => {
  it("sums a fifth of the cover at each step's price", () => {
    expect(p.fairFee(2000, [0.1, 0.08, 0.06, 0.04, 0.02])).toBeCloseTo(400 * 0.3, 10);
  });
  it("pays in five equal parts", () => {
    expect([0.4999, 0.5, 0.65, 0.8, 0.9, 0.95].map((d) => p.payoutAt(2000, d))).toEqual([0, 400, 800, 1200, 1600, 2000]);
  });
  it("trips just past 15% over fair", () => {
    expect(p.overGuard(0.115, 0.1)).toBe(false);
    expect(p.overGuard(0.1151, 0.1)).toBe(true);
  });
});

describe("pm-AMM curve", () => {
  it("agrees with the SDK's swap estimate", () => {
    for (const price of [0.01, 0.06, 0.3, 0.7]) {
      const L = 8000, u = p.cdfInv(price);
      const y = L * (u * p.cdf(u) + Math.exp((-u * u) / 2) / Math.sqrt(2 * Math.PI));
      for (const side of ["yes", "no"] as const) {
        const q = p.costToBuy({ price, L, tokens: 400, side });
        const out = estimateSwapOutput(y - L * u, y, L, q.usdcIn * (1 - p.FEE_RATE), side).output;
        expect(out).toBeCloseTo(400, 1);
      }
    }
  });
  it("costs more than the spot price and moves it the right way", () => {
    const q = p.costToBuy({ price: 0.1, L: 1000, tokens: 50 });
    expect(q.execP).toBeGreaterThan(0.1);
    expect(q.priceAfter).toBeGreaterThan(0.1);
    expect(p.costToBuy({ price: 0.1, L: 1000, tokens: 50, side: "no" }).priceAfter).toBeLessThan(0.1);
  });
  it("finds the trade that brings a pool back to target", () => {
    expect(p.tradeTo({ price: 0.1, target: 0.06, L: 1000 }).side).toBe("no");
    expect(p.tradeTo({ price: 0.06, target: 0.1, L: 1000 }).side).toBe("yes");
  });
  it("leaves room under the guard at the default depth", () => {
    for (const price of [0.01, 0.05, 0.3]) {
      const tokens = 1000;
      expect(p.overGuard(p.costToBuy({ price, L: 25 * tokens, tokens }).execP, price)).toBe(false);
    }
  });
});
