"use client";

import Link from "next/link";
import { useApi } from "@/lib/fetcher";
import { compactUsd, when } from "@/lib/format";
import type { TokenSummary } from "@/lib/types";
import { TokenIcon } from "@/components/TokenIcon";
import { Attribution } from "@/components/ui";
import { FocusLines } from "@/components/motion";
import { motion } from "motion/react";
import { useReduced } from "@/components/motion/useReduced";

export function TokenRail() {
  const { data } = useApi<TokenSummary[]>("/api/tokens/curated", 60_000);
  const reduce = useReduced();
  const tokens = data?.filter((t) => t.eligible) ?? [];
  if (data && !tokens.length) return null;
  const oldest = tokens.map((t) => t.readAt).sort()[0];
  return (
    <section className="mx-auto w-[min(1160px,calc(100%-2rem))] py-24 sm:py-32" aria-labelledby="tokens">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="tokens" className="display title-type"><FocusLines lines={["Same cover.", "Very different prices."]} /></h2>
        <p className="max-w-[34ch] text-dim">We don&apos;t score tokens. The market prices them.</p>
      </div>
      <ul className="mt-12 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(data ? tokens : Array.from({ length: 4 }, () => null)).map((t, i) => (
          <motion.li key={t?.mint ?? i} initial={reduce ? false : { opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -8% 0px" }} transition={reduce ? { duration: 0 } : { duration: 0.6, delay: (i % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}>
            {t ? (
              <Link href={`/token/${t.mint}`} className="card group block h-full p-5 transition-colors hover:border-glow/60">
                <span className="flex items-center gap-3"><TokenIcon src={t.imageUrl} symbol={t.symbol} /><span className="min-w-0"><span className="block truncate font-medium">{t.symbol}</span><span className="block truncate text-sm text-faint">{t.name}</span></span></span>
                <span className="figure mt-9 block text-[2rem] leading-none transition-colors group-hover:text-glow">{t.coverPct === null ? "–" : `${t.coverPct.toFixed(t.coverPct < 10 ? 1 : 0)}%`}</span>
                <span className="mt-1 block text-sm text-dim">for 7 days of cover</span>
                <span className="mt-5 flex justify-between border-t border-edge pt-3 text-sm text-dim"><span className="num">{compactUsd(t.liquidityUsd)}</span><span>{t.pools} {t.pools === 1 ? "pool" : "pools"}</span></span>
              </Link>
            ) : <div className="skeleton h-[248px]" />}
          </motion.li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-faint"><Attribution />{oldest ? <span>Model price, read {when(oldest)}</span> : null}</div>
    </section>
  );
}
