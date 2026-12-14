import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { BRAND, accountUrl, txUrl } from "@/config/brand";
import { short } from "@/lib/format";

export function ArrowTile() {
  return <span className="btn-tile"><ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} /></span>;
}

/** Required wherever CoinGecko data is shown. */
export function Attribution({ className = "" }: { className?: string }) {
  return (
    <a href={BRAND.coingecko} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-2 text-sm text-dim hover:text-text ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brands/coingecko.png" alt="" className="h-4 w-4" />
      Data by CoinGecko
    </a>
  );
}

export function Page({ title, intro, children, aside }: { title?: ReactNode; intro?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <main className="mx-auto w-[min(1160px,calc(100%-2rem))] pb-24 pt-28 sm:pt-32">
      {title ? (
        <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="display title-type">{title}</h1>
            {intro ? <p className="mt-4 max-w-[62ch] text-dim">{intro}</p> : null}
          </div>
          {aside}
        </header>
      ) : null}
      {children}
      <Attribution className="mt-12" />
    </main>
  );
}

export function TxLink({ sig, children }: { sig: string; children?: ReactNode }) {
  return (
    <a href={txUrl(sig)} target="_blank" rel="noreferrer" className="link num inline-flex items-center gap-1 text-sm">
      {children ?? short(sig)} <ArrowUpRight className="h-3.5 w-3.5" aria-label="on Solscan" />
    </a>
  );
}
export function AccountLink({ address }: { address: string }) {
  return (
    <a href={accountUrl(address)} target="_blank" rel="noreferrer" className="link num inline-flex items-center gap-1 text-sm">
      {short(address)} <ArrowUpRight className="h-3.5 w-3.5" aria-label="on Solscan" />
    </a>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="card px-6 py-14 text-center">
      <p className="text-lg font-medium">{title}</p>
      {children ? <p className="mx-auto mt-2 max-w-md text-dim">{children}</p> : null}
      {action ? <Link href={action.href} className="btn btn-primary mt-6">{action.label}<ArrowTile /></Link> : null}
    </div>
  );
}

export function Notice({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "plain" }) {
  return <p role="status" className={`rounded-ctl border px-4 py-3 text-sm ${tone === "warn" ? "border-warn/35 bg-warn/10 text-warn" : "border-edge bg-raised text-dim"}`}>{children}</p>;
}

export function DemoBanner({ symbol, reconstructed }: { symbol: string; reconstructed?: boolean }) {
  return (
    <div className="mb-6 rounded-ctl bg-warn px-4 py-3 text-sm font-medium text-char" role="note">
      {reconstructed ? `Demo replay for ${symbol}, reconstructed from CoinGecko price history. Not live readings. Devnet USDC.` : `Demo replay of recorded CoinGecko readings for ${symbol}. Devnet USDC.`}
    </div>
  );
}
