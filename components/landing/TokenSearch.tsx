"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowTile } from "@/components/ui";

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function TokenSearch({ id = "mint" }: { id?: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const go = (e: FormEvent) => {
    e.preventDefault();
    /* A pasted explorer or DEX link works too: take the address out of it. */
    const mint = value.trim().split(/[/?#\s]/).filter((s) => MINT.test(s)).at(-1);
    if (mint) router.push(`/token/${mint}`);
    else setError(true);
  };
  return (
    <form onSubmit={go} className="w-full max-w-[30rem]" noValidate>
      <div className={`flex items-center gap-2 rounded-2xl border bg-ink/70 p-1.5 backdrop-blur-md transition-colors focus-within:border-glow ${error ? "border-warn" : "border-strong"}`}>
        <label htmlFor={id} className="sr-only">Token address</label>
        <input id={id} value={value} onChange={(e) => (setValue(e.target.value), setError(false))} placeholder="Paste a token address" autoComplete="off" spellCheck={false} aria-invalid={error} aria-describedby={error ? `${id}-err` : undefined} className="num min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-faint" />
        <button type="submit" className="btn btn-primary shrink-0">Get a price<ArrowTile /></button>
      </div>
      {error ? <p id={`${id}-err`} role="alert" className="mt-2 text-sm text-warn">That isn&apos;t a Solana token address. It should be 32 to 44 letters and digits.</p> : null}
    </form>
  );
}
