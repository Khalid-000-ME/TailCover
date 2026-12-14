import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Page } from "@/components/ui";
import * as pricing from "@/lib/pricing-core.cjs";

export const metadata: Metadata = { title: "How it works" };

const Code = ({ children }: { children: ReactNode }) => <pre className="num my-5 overflow-x-auto rounded-ctl border border-edge bg-surface p-5 text-[0.86rem] leading-7 text-text">{children}</pre>;
const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} className="scroll-mt-28 border-t border-edge py-12 first:border-0 first:pt-0"><h2 className="display mb-5 text-2xl sm:text-3xl">{title}</h2><div className="max-w-[68ch] space-y-4 text-dim [&_strong]:font-medium [&_strong]:text-text">{children}</div></section>
);

const FLOW = [["Reading", "Every hour, sum every Solana pool of the token"], ["Crossing", "Compare with the baseline; 50, 65, 80, 90, 95% are the steps"], ["Payout", "The desk buys your cover for that step at $0.99 per $1"], ["Settlement", "At expiry, the deepest fall decides every step"]];
const INPUTS: [string, keyof typeof pricing.COEF, string][] = [["Total liquidity", "liquidity", "log10 of dollars"], ["Age of the oldest pool", "age", "log10 of hours"], ["Number of pools", "pools", "over $500, up to 10"], ["Share in the biggest pool", "topShare", "0 to 1"], ["Hourly volatility", "vol", "7 days, up to 0.5"], ["Volume against liquidity", "turnover", "log10, up to 2"], ["Net selling", "sellImb", "last 300 trades"]];
const RISKS = [
  ["One keeper", "A single operator takes the readings. Every reading is hashed on Solana and public, and settlement waits six hours for challenges. Several independent readers come next."],
  ["A developer could buy cover, then pull their pool", "Total payout per token is capped at 5% of its baseline liquidity, and demand for cover raises its price."],
  ["Liquidity can move", "Readings add up every pool CoinGecko lists, so a move between them isn't a collapse. A move to a venue CoinGecko doesn't list would look like one."],
  ["The cause doesn't matter", "Heavy selling drains a pool too. This covers liquidity, not a developer's behaviour."],
  ["Prices start from judgement", "The model's weights are set by hand, not fitted to past collapses. Trading corrects them."],
  ["If CoinGecko goes down", "Failed readings are retried and never counted. If over half are missing, steps that weren't crossed are refunded."],
  ["Devnet only", "Unaudited, with test USDC. It isn't insurance or financial advice."],
];

export default function HowItWorks() {
  return (
    <Page title="How it works" intro="A token's cover is five yes-or-no markets on one number: how far its liquidity falls.">
      <ol className="mb-16 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
        {FLOW.map(([t, d], i) => <li key={t} className="card p-6"><span className="num text-glow">{i + 1}</span><h3 className="display mt-8 text-lg">{t}</h3><p className="mt-2 text-dim">{d}</p></li>)}
      </ol>
      <Section id="liquidity" title="The number">
        <p>Liquidity is the dollar reserve of every Solana pool that holds the token, added up, from CoinGecko. When an epoch opens, that sum becomes the <strong>baseline</strong>. Everyone in the epoch shares it.</p>
        <Code>{"L(t) = sum of reserve_in_usd over all pools\nd(t) = 1 − L(t) / L0\nD    = the deepest d(t) in the epoch"}</Code>
        <p>Comparisons are made in whole cents on the same figures that are hashed. A fall of 50.00% pays and 49.99% doesn&apos;t.</p>
      </Section>
      <Section id="steps" title="Five steps">
        <p>Each step is a pm-AMM market asking whether the deepest fall reaches that level. YES pays 1 USDC. Your cover is split evenly, so $2,000 of cover pays $400 at each step.</p>
        <div className="overflow-x-auto"><table className="table-clean min-w-[480px]"><thead><tr><th>Falls</th>{pricing.STEPS.map((k) => <th key={k} className="text-right">{k}%</th>)}</tr></thead><tbody className="num text-text"><tr><td className="font-sans text-dim">Paid in total</td>{pricing.STEPS.map((k) => <td key={k} className="text-right">${pricing.payoutAt(2000, k / 100).toLocaleString("en-US")}</td>)}</tr></tbody></table></div>
      </Section>
      <Section id="pricing" title="The price">
        <p>A model sets each market&apos;s opening price from seven CoinGecko figures. After that, buyers and sellers move it. An hourly rebalancer trades against drifts of more than 5% from the model.</p>
        <div className="overflow-x-auto"><table className="table-clean min-w-[480px]"><thead><tr><th>Input</th><th>Measured as</th><th className="text-right">Weight</th></tr></thead><tbody>{INPUTS.map(([n, k, m]) => <tr key={k}><td className="text-text">{n}</td><td>{m}</td><td className="num text-right text-text">{pricing.COEF[k] > 0 ? "+" : "−"}{Math.abs(pricing.COEF[k]).toFixed(2)}</td></tr>)}</tbody></table></div>
        <Code>{`z   = ${pricing.COEF.intercept} + sum of weight × input\np50 = sigmoid(z), kept between 1% and 85%\n\np65 = ${pricing.LADDER[1]} × p50    p80 = ${pricing.LADDER[2]} × p50\np90 = ${pricing.LADDER[3]} × p50    p95 = ${pricing.LADDER[4]} × p50`}</Code>
        <p>Deep steps stay close to the first because collapses tend to be total: a pulled pool goes to almost nothing. Later in an epoch, the price also allows for the time left and any fall so far.</p>
        <p>You pay what the pools charge, including pm-AMM&apos;s 2% fee. If any step costs over 15% more than the model&apos;s fair value, the purchase is blocked.</p>
      </Section>
      <Section id="early" title="Paid before expiry">
        <p>Once a step is crossed its answer can&apos;t change, because the deepest fall only gets deeper. But pm-AMM markets resolve only after they expire. So a desk buys your YES for that step at $0.99 and waits in your place.</p>
        <p>The server writes the transaction, your wallet signs it, and the server checks it is unchanged before adding the desk&apos;s signature. Your cover and the USDC move together or not at all.</p>
      </Section>
      <Section id="settlement" title="Settlement">
        <p>At expiry the keeper publishes the deepest fall, the reading that set it and every hash, then waits six hours. After that it resolves all five markets, and each winning token claims 1 USDC.</p>
        <p>Each reading&apos;s hash is in a Solana memo. The readings page shows <strong>how to recompute one</strong> yourself.</p>
      </Section>
      <Section id="risks" title="What can go wrong">
        <dl className="space-y-6">{RISKS.map(([t, d]) => <div key={t}><dt className="font-medium text-text">{t}</dt><dd className="mt-1">{d}</dd></div>)}</dl>
        <p className="pt-4"><Link href="/architecture" className="link">See the architecture</Link></p>
      </Section>
    </Page>
  );
}
