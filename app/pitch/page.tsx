import type { Metadata } from "next";
import Link from "next/link";
import { Deck } from "@/components/Deck";
import { Architecture, Big, CollapseVisual, Compare, Gaps, Flow, Ladder, Live, Needs, Pains, Road, Stack } from "@/components/PitchVisuals";
import { ArrowTile } from "@/components/ui";

export const metadata: Metadata = { title: "Pitch" };

export default function Pitch() {
  return (
    <Deck
      slides={[
        { title: <>Liquidity collapsed. <span className="text-glow">You got paid.</span></>, body: <p className="max-w-[52ch]">Tailcover is cover for long-tail Solana tokens, priced by an open market and settled on CoinGecko data anyone can check.</p> },

        { kicker: "The problem", title: "Small tokens don't die by price. They die by liquidity.", body: <p className="max-w-[44ch]">A developer pulls the pool, or one dump drains it. The chart still shows a price, but nobody is left to sell to.</p>, visual: <CollapseVisual />, gecko: true },
        {
          kicker: "Pain points", title: "Holding a long-tail token today", visual: (
            <Pains items={[
              ["No exit when the pool goes", "Once liquidity is pulled, every holder is stuck at once."],
              ["Price alerts fire too late", "A price without depth behind it can't be sold."],
              ["Scanners stop at the buy", "Hundreds of tools warn before you buy. Nothing pays after."],
              ["No hedge exists", "Options and perps list SOL and BTC, never the long tail."],
              ["Insurance is slow", "Claims, committees and weeks of waiting, if it pays at all."],
            ]} />
          ),
        },
        {
          kicker: "Current solutions", title: "Where today's tools fall short", visual: (
            <Gaps rows={[
              ["Rug scanners", "Flag risky contracts before you buy.", "Stop at the buy. Nothing pays once the pool goes."],
              ["Price alerts, stop-losses", "Sell when the price drops.", "With no liquidity left, there's nobody to sell to."],
              ["Liquidity locks", "Lock one pool for a while.", "One pool only. Dumps, other pools and unlocks aren't covered."],
              ["Options and perps", "Hedge price moves.", "Listed for SOL, BTC and majors, never the long tail."],
              ["DeFi insurance", "Covers hacks of named protocols.", "Claim votes take weeks. Liquidity collapse isn't covered."],
            ]} />
          ),
        },
        {
          kicker: "What's needed", title: "Protection built for how these tokens fail", visual: (
            <Needs items={[
              ["Triggers on liquidity", "Measured across every pool, not one price feed."],
              ["Pays the moment it happens", "Not at expiry, not after a claim."],
              ["Priced by a market", "No one scoring tokens. Buyers and sellers set the fee."],
              ["Settles on open data", "Every number hashed on chain, so anyone can redo it."],
            ]} />
          ),
        },
        { kicker: "What Tailcover is", title: "Pay once. Get paid at each step down.", body: <p className="max-w-[44ch]">Cover any long-tail Solana token for seven days. When its total liquidity falls 50, 65, 80, 90 or 95%, a fifth of your cover is yours.</p>, visual: <Ladder /> },
        {
          kicker: "Paid early", title: "You're paid before it's over", body: <p className="max-w-[40ch]">A crossed step can't uncross, so there's no reason to wait for expiry.</p>, visual: (
            <Flow steps={[
              ["A reading crosses a step", "Hourly, liquidity summed over every pool is compared with the baseline."],
              ["The desk makes an offer", "Your YES for that step, at $0.99 per $1, in one transaction."],
              ["You sign, the desk co-signs", "Cover and USDC move together or not at all."],
            ]} />
          ),
        },
        { kicker: "Two sides", title: "Believers take the other side", body: <p className="max-w-[44ch]">Think a token is solid? Sell cover and earn the fee when nothing happens. Five pm-AMM markets per token set the price in the open.</p>, visual: <Compare /> },

        { kicker: "Architecture", title: "One keeper, one server, an unchanged AMM", body: <p className="max-w-[40ch]">pm-AMM runs the markets as deployed. Tailcover adds readings, pricing and a desk around it.</p>, visual: <Architecture /> },
        {
          kicker: "The oracle", title: "One number decides everything", gecko: true, visual: (
            <Flow steps={[
              ["Fetch every pool", "CoinGecko onchain API, every page of every Solana pool for the token."],
              ["Sum and hash", "Reserves added up in whole cents, canonical JSON, SHA-256."],
              ["Write it to Solana", "One memo per reading. Settlement publishes the deepest fall and every hash."],
            ]} />
          ),
        },
        {
          kicker: "Under the hood", title: "Built to be checked", body: <p className="max-w-[40ch]">One pricing file runs in the server, the keeper and the tests. Quotes match the deployed program to 0.000003 tokens.</p>, visual: (
            <Stack groups={[
              ["Chain", ["Solana", "pm-AMM", "SPL Token", "Memo program", "Anchor"]],
              ["Data", ["CoinGecko onchain API", "pools", "OHLCV", "trades", "token prices"]],
              ["App", ["Next.js 15", "React 19", "Tailwind", "motion", "zod", "vitest"]],
              ["Ops", ["Keeper on cron", "pm2", "hashed readings on disk"]],
            ]} />
          ),
        },

        { kicker: "Live now", title: "Running on devnet today", body: <p className="max-w-[40ch]">These figures come from the running app as you watch.</p>, visual: <Live /> },
        { kicker: "Proof", title: "A full cycle, every transaction on Solscan", body: <p className="max-w-[42ch]">Markets opened, cover bought, a step crossed, collected early, settled and claimed.</p>, visual: <Big items={[["$27.06", "paid for $100 of cover"], ["$19.80", "collected early, one transaction"], ["$20.00", "claimed at settlement"], ["80", "tokens tracked, live prices"]]} /> },
        { kicker: "Model", title: "Where the money comes from", visual: <Big items={[["1¢", "kept on every dollar the desk pays early"], ["2%", "pm-AMM trading fee on markets we seed"], ["5%", "of liquidity, the most we'll cover per token"], ["7 days", "per epoch, so fees recur every week"]]} /> },
        {
          kicker: "Roadmap", title: "From devnet to every long-tail token", visual: (
            <Road items={[
              ["Now", ["Devnet markets for 8 tokens", "80 tokens tracked live", "Early payout desk"]],
              ["Next", ["Mainnet with real USDC", "Vaults for cover sellers", "Wallet alerts at each step"]],
              ["Later", ["Cover from inside wallets and DEXs", "More chains CoinGecko lists", "Portfolio cover in one buy"]],
            ]} />
          ),
        },
        { title: "See one pay out", body: <div className="flex flex-wrap gap-3"><Link className="btn btn-primary" href="/demo">Open the demo<ArrowTile /></Link><Link className="btn btn-ghost" href="/markets">See the markets</Link></div> },
      ]}
    />
  );
}
