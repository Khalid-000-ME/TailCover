/**
 * The example collapse drawn on the landing page: liquidity as a share of its
 * baseline over seven days. Illustrative, and labelled so wherever it shows.
 */
const KNOTS: [number, number][] = [[0, 1], [0.08, 1.03], [0.16, 0.97], [0.25, 1.01], [0.34, 0.93], [0.42, 0.9], [0.5, 0.78], [0.55, 0.62], [0.6, 0.46], [0.66, 0.38], [0.72, 0.31], [0.78, 0.17], [0.85, 0.12], [0.92, 0.07], [1, 0.035]];

export function exampleLiquidity(t: number): number {
  const i = Math.max(1, KNOTS.findIndex(([x]) => x >= t));
  const [x0, y0] = KNOTS[i - 1];
  const [x1, y1] = KNOTS[i];
  const u = Math.min(1, Math.max(0, (t - x0) / (x1 - x0)));
  return y0 + (y1 - y0) * u * u * (3 - 2 * u);
}

export const STEPS = [50, 65, 80, 90, 95] as const;
/** When the example first crosses each step. */
export const CROSSES = STEPS.map((k) => {
  for (let t = 0; t <= 1; t += 0.001) if (exampleLiquidity(t) <= 1 - k / 100) return t;
  return 1;
});
