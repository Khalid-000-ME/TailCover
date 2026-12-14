import type { Metadata } from "next";
import { Page } from "@/components/ui";

export const metadata: Metadata = { title: "Architecture" };

const PARTS = [
  ["Pricing core", "One file prices quotes, market seeds, the 15% guard and the rebalancer's targets. The server, the keeper and the tests all run it.", "lib/pricing-core.cjs"],
  ["Readings", "Fetches every pool page, checks validity, hashes a canonical form and writes the hash to a Solana memo.", "lib/readings.cjs"],
  ["Desk", "Builds an offer for crossed steps, verifies the signed message is unchanged, co-signs and sends.", "lib/desk.cjs"],
  ["Keeper", "Opens epochs at 00:00, reads at :05, rebalances at :20 and settles at :40, all UTC.", "keeper/"],
];

export default function Architecture() {
  return (
    <Page title="Architecture" intro="One keeper, one server, and a pm-AMM program that Tailcover uses unchanged.">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="overflow-x-auto rounded-frame bg-[#faf9f7] p-3 sm:p-6"><img src="/architecture.svg" alt="The browser asks the server for quotes and signs desk offers. The server and keeper read pools from CoinGecko. The keeper writes hashes to Solana memos and opens and resolves pm-AMM markets." className="w-full min-w-[760px]" /></div>
      <p className="mt-3 text-sm text-faint">Orange is the path of an early payout.</p>
      <dl className="mt-12 grid gap-x-12 gap-y-8 sm:grid-cols-2">{PARTS.map(([t, d, f]) => <div key={t} className="border-t border-edge pt-5"><dt className="display text-lg">{t}</dt><dd className="mt-2 text-dim">{d}<span className="num mt-2 block text-sm text-faint">{f}</span></dd></div>)}</dl>
    </Page>
  );
}
