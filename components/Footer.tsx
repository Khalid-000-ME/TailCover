"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND } from "@/config/brand";
import { Attribution } from "./ui";

export function Footer() {
  const path = usePathname();
  if (path === "/pitch" || path === "/deck") return null;
  return (
    <footer className="overflow-hidden border-t border-edge">
      <div className="mx-auto flex w-[min(1160px,calc(100%-2rem))] flex-wrap items-center gap-x-7 gap-y-3 py-7 text-sm text-dim">
        <Link href="/how-it-works" className="hover:text-text">How it works</Link>
        <Link href="/architecture" className="hover:text-text">Architecture</Link>
        <Link href="/pitch" className="hover:text-text">Pitch</Link>
        <Link href="/deck" className="hover:text-text">Technical deck</Link>
        <a href={BRAND.repo} target="_blank" rel="noreferrer" className="hover:text-text">GitHub</a>
        <Attribution className="sm:ml-auto" />
      </div>
      <p aria-hidden="true" className="display select-none whitespace-nowrap text-center text-[17.5vw] leading-[0.78] tracking-[-0.06em] text-raised">Tailcover</p>
      <p className="mx-auto w-[min(1160px,calc(100%-2rem))] pb-8 pt-10 text-sm text-faint">Devnet only and unaudited. Cover priced by an open market, not insurance and not financial advice.</p>
    </footer>
  );
}
