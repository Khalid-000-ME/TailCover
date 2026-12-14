"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, Menu, Wallet, X } from "lucide-react";
import { Wordmark } from "./Logo";
import { useWallet } from "./WalletProvider";
import { short, usd } from "@/lib/format";

const LINKS = [
  { href: "/markets", label: "Markets" },
  { href: "/cover", label: "My cover" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/demo", label: "Demo" },
];

/** No bar over the hero; a detached floating one once you scroll, or off the landing page. */
export function Navbar() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > window.innerHeight * 0.55);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [path]);
  if (path === "/pitch" || path === "/deck") return null;
  const bar = path !== "/" || scrolled || open;

  return (
    <header className={`fixed inset-x-0 top-0 z-50 flex justify-center transition-[padding] duration-300 ${bar ? "pt-3" : "pt-6 sm:pt-8"}`}>
      <nav aria-label="Main" className={`relative rounded-2xl border px-4 py-2 transition-[background-color,border-color,box-shadow,width] duration-300 ${bar ? "w-[min(1160px,calc(100%-2rem))] border-edge bg-surface/80 shadow-[0_12px_40px_rgb(0_0_0/0.45)] backdrop-blur-xl" : "w-[calc(100%-2.5rem)] border-transparent sm:w-[calc(100%-4.5rem)]"}`}>
        <div className="flex items-center gap-4 md:gap-10">
          <Link href="/" aria-label="Tailcover home" className="py-2"><Wordmark /></Link>
          <div className="hidden items-center gap-7 md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined} className={`py-2 text-[0.93rem] transition-colors hover:text-text ${path.startsWith(l.href) ? "text-text" : "text-dim"}`}>{l.label}</Link>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <WalletMenu />
            <button type="button" className="grid h-11 w-11 place-items-center md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open ? (
          <div className="border-t border-edge py-2 md:hidden">
            {LINKS.map((l) => <Link key={l.href} href={l.href} className="block rounded-lg px-2 py-3 text-dim hover:text-text">{l.label}</Link>)}
          </div>
        ) : null}
      </nav>
    </header>
  );
}

function WalletMenu() {
  const w = useWallet();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    w.refresh();
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setNote(null);
    await fn().catch((e: Error) => setNote(e.message));
    setBusy(false);
  };
  const copy = async (what: string, text: string | null) => {
    if (!text) return;
    await navigator.clipboard.writeText(text).then(() => setCopied(what), () => setNote("Copying is blocked in this browser."));
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn btn-ghost px-3.5 text-sm">
        <Wallet className="h-4 w-4" />
        <span className="num">{w.address ? short(w.address) : "Wallet"}</span>
      </button>
      {open ? (
        <div className="card absolute right-0 top-[calc(100%+10px)] w-[300px] p-5 shadow-2xl">
          <p className="text-sm text-dim">{w.kind === "phantom" ? "Phantom" : "Browser wallet"}, on devnet</p>
          <p className="figure mt-1 text-2xl">{w.usdc === null ? "…" : usd(w.usdc, 2)}</p>
          <p className="num text-sm text-dim">{w.sol === null ? "…" : `${w.sol.toFixed(4)} SOL`}</p>
          <button type="button" disabled={busy} onClick={() => act(w.fund)} className="btn btn-primary mt-4 w-full">{busy ? "Working…" : "Get test funds"}</button>
          <div className="mt-3 grid gap-1 text-sm">
            <button type="button" onClick={() => copy("address", w.address)} className="flex min-h-[40px] items-center justify-between text-dim hover:text-text">Copy address {copied === "address" ? <Check className="h-4 w-4 text-pay" /> : <Copy className="h-4 w-4" />}</button>
            {w.kind === "browser" ? (
              <>
                <button type="button" onClick={() => copy("key", w.exportKey())} className="flex min-h-[40px] items-center justify-between text-dim hover:text-text">Copy secret key {copied === "key" ? <Check className="h-4 w-4 text-pay" /> : <Copy className="h-4 w-4" />}</button>
                <button type="button" onClick={() => act(w.usePhantom)} className="min-h-[40px] text-left text-dim hover:text-text">Use Phantom</button>
              </>
            ) : (
              <button type="button" onClick={w.useBrowser} className="min-h-[40px] text-left text-dim hover:text-text">Use the browser wallet</button>
            )}
          </div>
          {note ? <p role="alert" className="mt-2 text-sm text-warn">{note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
