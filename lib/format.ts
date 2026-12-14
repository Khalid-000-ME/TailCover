export const usd = (n: number, digits = n !== 0 && Math.abs(n) < 100 ? 2 : 0) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });
export const compactUsd = (n: number) => (Math.abs(n) < 1000 ? usd(n, 0) : `$${n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}`);
export const price = (n: number) => (n === 0 ? "$0" : n >= 1 ? usd(n, 2) : `$${n.toLocaleString("en-US", { maximumSignificantDigits: 4, maximumFractionDigits: 12 })}`);
export const pct = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`;
export const short = (s: string, n = 4) => (s.length > 2 * n + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);
export const age = (h: number) => (h < 48 ? `${Math.round(h)}h` : h < 24 * 60 ? `${Math.round(h / 24)} days` : h < 24 * 730 ? `${Math.round(h / 730)} months` : `${Math.floor(h / 8760)} years`);
/** UTC, so two people comparing a reading see the same time. */
export const when = (iso: string) => `${new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
export function until(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((Date.parse(iso) - now) / 60_000));
  return m >= 2880 ? `${Math.round(m / 1440)} days` : m >= 120 ? `${Math.round(m / 60)} hours` : `${m} min`;
}
