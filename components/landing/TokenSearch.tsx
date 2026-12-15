"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowTile } from "@/components/ui";
import { TokenIcon } from "@/components/TokenIcon";
import { compactUsd } from "@/lib/format";

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
type Found = { mint: string; symbol: string; name: string; imageUrl: string | null; liquidityUsd: number };

/** Find a token by name, symbol, address or a pasted link. */
export function TokenSearch({ id = "mint" }: { id?: string }) {
  const router = useRouter();
  const list = useId();
  const [value, setValue] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const pasted = value.trim().split(/[/?#\s]/).filter((s) => MINT.test(s)).at(-1);

  useEffect(() => {
    const q = value.trim();
    if (pasted || q.length < 2) return setFound([]);
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal }).then((r) => (r.ok ? r.json() : [])).then((x: Found[]) => (setFound(x), setActive(-1), setOpen(true)), () => null);
    }, 220);
    return () => (clearTimeout(t), ctl.abort());
  }, [value, pasted]);

  const go = (mint: string) => {
    setOpen(false);
    router.push(`/token/${mint}`);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pasted) go(pasted);
    else if (found[Math.max(0, active)]) go(found[Math.max(0, active)].mint);
    else setError(true);
  };
  const keys = (e: KeyboardEvent) => {
    if (!found.length) return;
    if (e.key === "ArrowDown") (e.preventDefault(), setOpen(true), setActive((a) => (a + 1) % found.length));
    if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => (a <= 0 ? found.length - 1 : a - 1)));
    if (e.key === "Escape") setOpen(false);
  };
  const showing = open && found.length > 0;

  return (
    <form onSubmit={submit} className="relative w-full max-w-[30rem]" noValidate>
      <div className={`flex items-center gap-2 rounded-2xl border bg-ink/70 p-1.5 backdrop-blur-md transition-colors focus-within:border-glow ${error ? "border-warn" : "border-strong"}`}>
        <label htmlFor={id} className="sr-only">Token name or address</label>
        <input id={id} value={value} onChange={(e) => (setValue(e.target.value), setError(false))} onKeyDown={keys} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Search a token or paste its address" autoComplete="off" spellCheck={false} role="combobox" aria-expanded={showing} aria-controls={list} aria-activedescendant={active >= 0 ? `${list}-${active}` : undefined} aria-invalid={error}
          className="min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] outline-none placeholder:text-faint" />
        <button type="submit" className="btn btn-primary shrink-0">Get a price<ArrowTile /></button>
      </div>
      {showing ? (
        <ul id={list} role="listbox" className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-strong bg-surface/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {found.map((t, i) => (
            <li key={t.mint} id={`${list}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(t.mint)} onMouseEnter={() => setActive(i)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${i === active ? "bg-raised" : ""}`}>
                <TokenIcon src={t.imageUrl} symbol={t.symbol} className="h-8 w-8" />
                <span className="min-w-0"><span className="block font-medium">{t.symbol}</span><span className="block truncate text-xs text-faint">{t.name}</span></span>
                <span className="num ml-auto text-sm text-dim">{compactUsd(t.liquidityUsd)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-sm text-warn">No token found. Try its symbol, or paste its address.</p> : null}
    </form>
  );
}
