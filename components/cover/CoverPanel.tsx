"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { ApiError, api } from "@/lib/fetcher";
import { age, pct, usd, until } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { useWallet, type TxState } from "@/components/WalletProvider";
import { ArrowTile, Attribution, Notice, TxLink } from "@/components/ui";
import { Count } from "@/components/motion";

type Side = "buy" | "sell";
const PRESETS = [100, 500, 2000];

/** Get cover / Sell cover. One panel, two sides of the same five markets. */
export function CoverPanel({ mint, epochId, symbol, onChange }: { mint: string; epochId?: string; symbol: string; onChange?: () => void }) {
  const w = useWallet();
  const [side, setSide] = useState<Side>("buy");
  const [text, setText] = useState("500");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [stage, setStage] = useState<"idle" | "funding" | "building" | "sending" | "done" | "partial">("idle");
  const [opening, setOpening] = useState(false);
  const [progress, setProgress] = useState<Record<number, { state: TxState; sig?: string }>>({});
  const [round, setRound] = useState(0);
  const amount = Number(text);
  const busy = stage === "funding" || stage === "building" || stage === "sending";

  useEffect(() => void w.refresh(), [w.refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Quote as the amount changes, and every 20 s while it sits there. */
  useEffect(() => {
    if (busy || stage === "partial") return;
    if (!(amount >= 10 && amount <= 5000)) {
      setQuote(null);
      setError(new ApiError("Choose an amount from $10 to $5,000.", "bad_amount"));
      return;
    }
    let stale = false;
    const get = () =>
      api<Quote>("/api/quote", { mint, epochId, notionalUsd: amount, side }).then(
        (q) => !stale && (setQuote(q), setError(null)),
        (e: ApiError) => !stale && (setQuote(null), setError(e)),
      );
    const first = setTimeout(get, 300);
    const again = setInterval(get, 20_000);
    return () => {
      stale = true;
      clearTimeout(first);
      clearInterval(again);
    };
  }, [amount, side, mint, epochId, busy, stage, round]);

  async function submit(only?: number[]) {
    if (!quote || !w.address) return;
    setError(null);
    try {
      if (w.sol !== null && w.usdc !== null && (w.sol < 0.023 || w.usdc < quote.feeUsd) && !only) {
        setStage("funding");
        /* An already-funded wallet is refused: carry on and let the balance check speak. */
        await w.fund().catch(() => undefined);
      }
      setStage("building");
      const batch = await api<{ txs: { k: number; tx: string }[]; blockhash: string; lastValidBlockHeight: number }>("/api/cover/build", { mint, epochId: quote.epochId, side, notionalUsd: amount, wallet: w.address, maxFeeUsd: quote.feeUsd, only });
      setProgress((p) => ({ ...p, ...Object.fromEntries(batch.txs.map((t) => [t.k, { state: "waiting" as const }])) }));
      setStage("sending");
      const landed = await w.sendAll(batch, (k, state, sig) => setProgress((p) => ({ ...p, [k]: { state, sig } })));
      setStage(Object.keys(landed).length === batch.txs.length ? "done" : "partial");
      onChange?.();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError((e as Error).message || "Your wallet didn't sign.", "wallet"));
      setStage(only ? "partial" : "idle");
    }
  }

  async function open() {
    setOpening(true);
    setError(null);
    try {
      await api("/api/epochs", { mint });
      setRound((r) => r + 1);
      onChange?.();
    } catch (e) {
      setError(e as ApiError);
    }
    setOpening(false);
  }

  const reset = () => {
    setStage("idle");
    setProgress({});
    setRound((r) => r + 1);
  };
  const missing = Object.entries(progress).filter(([, p]) => p.state === "failed").map(([k]) => Number(k));
  const term = quote?.expiresAt ? until(quote.expiresAt) : "7 days";

  if (stage === "done") {
    return (
      <section className="card p-6">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-pay text-char"><Check className="h-5 w-5" strokeWidth={3} /></span>
        <h2 className="display mt-5 text-2xl">{side === "buy" ? `${usd(amount, 0)} of ${symbol} covered` : `You sold ${usd(amount, 0)} of cover`}</h2>
        <p className="mt-2 text-dim">{side === "buy" ? "If liquidity crosses a step, collect from My cover." : "If nothing happens by expiry, claim your stake and the fee from My cover."}</p>
        <Steps progress={progress} />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/cover" className="btn btn-primary">My cover<ArrowTile /></Link>
          <button type="button" className="btn btn-ghost" onClick={reset}>Add more</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card p-5 sm:p-6">
      <div role="tablist" aria-label="Side" className="grid grid-cols-2 gap-1 rounded-ctl bg-ink p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button key={s} role="tab" type="button" aria-selected={side === s} disabled={busy || stage === "partial"} onClick={() => (setSide(s), setQuote(null), setError(null))} className={`min-h-[42px] rounded-lg text-[0.93rem] font-medium transition-colors ${side === s ? "bg-raised text-text" : "text-dim hover:text-text"}`}>
            {s === "buy" ? "Get cover" : "Sell cover"}
          </button>
        ))}
      </div>

      <label className="mt-6 block text-sm text-dim" htmlFor="amount">{side === "buy" ? "Amount to cover" : "Cover to sell"}</label>
      <div className="mt-2 flex items-center gap-2 border-b border-strong pb-2 focus-within:border-glow">
        <span className="figure text-3xl text-faint">$</span>
        <input id="amount" inputMode="decimal" type="number" min={10} max={5000} value={text} disabled={busy || stage === "partial"} onChange={(e) => setText(e.target.value)} className="figure w-full bg-transparent text-3xl outline-none" />
        {PRESETS.map((p) => (
          <button key={p} type="button" disabled={busy || stage === "partial"} onClick={() => setText(String(p))} className={`num min-h-[36px] rounded-lg px-2 text-sm ${amount === p ? "text-glow" : "text-faint hover:text-text"}`}>{p >= 1000 ? `${p / 1000}k` : p}</button>
        ))}
      </div>

      {quote ? <QuoteView quote={quote} term={term} symbol={symbol} /> : !error ? <div className="mt-6 grid gap-3" aria-label="Pricing"><div className="skeleton h-12 w-2/3" /><div className="skeleton h-36" /></div> : null}

      <div className="mt-5 grid gap-3" aria-live="polite">
        {error ? <Notice>{error.message}</Notice> : null}
        {quote?.blockedReason ? <Notice>{quote.blockedReason}</Notice> : null}
        {Object.keys(progress).length ? <Steps progress={progress} /> : null}
        {quote && !quote.live ? (
          <>
            <Notice tone="plain">This is the model&apos;s estimate. The market sets the real price once cover opens for {symbol}.</Notice>
            <button type="button" className="btn btn-primary w-full" disabled={opening} onClick={open}>{opening ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Opening five markets</> : <>Open cover for {symbol}<ArrowTile /></>}</button>
          </>
        ) : stage === "partial" ? (
          <>
            <Notice>{missing.length} of {Object.keys(progress).length} steps didn&apos;t go through. The others are yours.</Notice>
            <button type="button" className="btn btn-primary w-full" onClick={() => submit(missing)}>Finish the rest</button>
            <button type="button" className="btn btn-ghost w-full" onClick={reset}>Leave it there</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary w-full" disabled={busy || !quote || Boolean(quote.blockedReason) || !w.address} onClick={() => submit()}>
            {busy ? <><LoaderCircle className="h-4 w-4 animate-spin" /> {stage === "funding" ? "Getting test funds" : stage === "building" ? "Preparing" : "Confirming on Solana"}</> : side === "buy" ? <>Cover {usd(amount || 0, 0)} for {term}<ArrowTile /></> : <>Sell {usd(amount || 0, 0)} of cover<ArrowTile /></>}
          </button>
        )}
      </div>
      <Attribution className="mt-5" />
    </section>
  );
}

function QuoteView({ quote, term, symbol }: { quote: Quote; term: string; symbol: string }) {
  const f = quote.features;
  const buy = quote.side === "buy";
  const taken = quote.steps.filter((s) => !s.skip);
  return (
    <>
      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-dim">{buy ? "Fee" : "You stake"}</p>
          <p className="figure text-3xl"><Count value={quote.feeUsd} format={(n) => usd(n, 2)} /></p>
        </div>
        <div className="text-right">
          <p className="text-sm text-dim">{buy ? "Of the amount" : "Most you can earn"}</p>
          <p className="figure text-xl">{buy ? `${quote.feePct.toFixed(2)}%` : usd(quote.maxGainUsd ?? 0, 2)}</p>
        </div>
      </div>
      {buy ? (
        <table className="table-clean mt-5 text-sm">
          <thead><tr><th className="!pl-0">Liquidity falls</th><th className="text-right">Price</th><th className="!pr-0 text-right">You&apos;re paid in total</th></tr></thead>
          <tbody className="num">
            {quote.steps.map((s) => <tr key={s.k}><td className="!pl-0">{s.k}%</td><td className="text-right text-dim">{(s.execP * 100).toFixed(1)}¢</td><td className="!pr-0 text-right">{usd(s.cumPayoutUsd, 0)}</td></tr>)}
          </tbody>
        </table>
      ) : (
        <table className="table-clean mt-5 text-sm">
          <thead><tr><th className="!pl-0">You lose this stake if liquidity falls</th><th className="!pr-0 text-right">Stake</th></tr></thead>
          <tbody className="num">
            {taken.map((s) => <tr key={s.k}><td className="!pl-0">past {s.k}%</td><td className="!pr-0 text-right">{usd(s.costUsd, 2)}</td></tr>)}
          </tbody>
          {taken.length < quote.steps.length ? <tfoot><tr><td colSpan={2} className="!px-0 text-faint">{quote.steps.filter((s) => s.skip).map((s) => `${s.k}%`).join(", ")} left out: priced so low there is nothing to earn after fees.</td></tr></tfoot> : null}
        </table>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-y-1 text-sm">
        <dt className="text-dim">Ends in</dt><dd className="num text-right">{term}</dd>
        {buy && quote.live ? <><dt className="text-dim">Cover left</dt><dd className="num text-right">{usd(Math.floor(quote.capacityRemainingUsd), 0)}</dd></> : null}
      </dl>
      <details className="group mt-4 border-t border-edge pt-4 text-sm">
        <summary className="cursor-pointer text-dim hover:text-text">How this price is set</summary>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1.5">
          {[
            ["Liquidity, all pools", usd(f.L0, 0)], ["Oldest pool", age(f.ageH)], ["Pools over $500", String(f.nPools)], ["Share in the biggest pool", pct(f.topShare, 0)],
            ["Hourly volatility", pct(f.vol)], ["24h volume / liquidity", `${f.turnover.toFixed(2)}×`], ["Net selling, last 300 trades", pct(f.sellImb, 0)],
          ].map(([k, v]) => <div key={k} className="contents"><dt className="text-dim">{k}</dt><dd className="num text-right">{v}</dd></div>)}
        </dl>
        <p className="mt-3 text-faint">From CoinGecko onchain pools. These seed the {symbol} markets; trading moves them from there. <Link className="link" href="/how-it-works#pricing">The formula</Link></p>
      </details>
    </>
  );
}

function Steps({ progress }: { progress: Record<number, { state: TxState; sig?: string }> }) {
  return (
    <ol className="mt-2 grid gap-1 text-sm">
      {Object.entries(progress).map(([k, p]) => (
        <li key={k} className="flex min-h-[32px] items-center gap-3">
          {p.state === "done" ? <Check className="h-4 w-4 text-pay" /> : p.state === "failed" ? <X className="h-4 w-4 text-warn" /> : <LoaderCircle className={`h-4 w-4 text-faint ${p.state === "sending" ? "animate-spin" : ""}`} />}
          <span className="num">−{k}%</span>
          <span className="ml-auto text-dim">{p.sig ? <TxLink sig={p.sig} /> : p.state === "failed" ? "Didn't go through" : p.state === "sending" ? "Confirming" : "Waiting"}</span>
        </li>
      ))}
    </ol>
  );
}
