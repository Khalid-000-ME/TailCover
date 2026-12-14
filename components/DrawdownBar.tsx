import { STEP_KS } from "@/lib/types";
import { pct } from "@/lib/format";

/** How far liquidity has fallen, against the five steps. */
export function DrawdownBar({ now, deepest }: { now: number; deepest: number }) {
  return (
    <div>
      <div className="relative h-3 rounded-full bg-ink" role="img" aria-label={`Liquidity is ${pct(now)} below baseline; the deepest fall was ${pct(deepest)}`}>
        <div className="absolute inset-y-0 left-0 rounded-full bg-brand/30" style={{ width: `${deepest * 100}%` }} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-brand transition-[width] duration-700" style={{ width: `${now * 100}%` }} />
        {STEP_KS.map((k) => <span key={k} className={`absolute -inset-y-1 w-0.5 ${deepest >= k / 100 ? "bg-pay" : "bg-text/35"}`} style={{ left: `${k}%` }} />)}
      </div>
      <div className="num relative mt-2 h-5 text-xs text-faint" aria-hidden="true">
        {STEP_KS.map((k) => <span key={k} className={`absolute -translate-x-1/2 ${k === 90 ? "-ml-1" : k === 95 ? "ml-2" : ""} ${deepest >= k / 100 ? "text-pay" : ""}`} style={{ left: `${k}%` }}>{k}</span>)}
      </div>
    </div>
  );
}
