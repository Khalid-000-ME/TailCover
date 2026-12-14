import type { Metadata } from "next";
import Link from "next/link";
import { Deck, Figures, Rows } from "@/components/Deck";
import { ArrowTile } from "@/components/ui";

export const metadata: Metadata = { title: "Pitch" };

export default function Pitch() {
  return (
    <Deck
      slides={[
        { title: <>Liquidity collapsed. <span className="text-glow">You got paid.</span></>, body: <p className="max-w-[52ch]">Cover for long-tail Solana tokens, priced by an open market.</p> },
        { title: "Small tokens die by liquidity", body: <p className="max-w-[56ch]">A developer pulls the pool, or a dump drains it. The price on screen stops mattering, because nobody is left to sell to.</p> },
        { title: "Price protection exists for SOL and BTC. The long tail has none.", body: <p className="max-w-[56ch]">Hundreds of tools warn you before you buy. Once you hold, nothing pays you.</p> },
        { title: "Pay once. Get paid at each step down.", body: <Rows rows={[["Cover $2,000", "for seven days"], ["Liquidity falls 50%", "$400 in your wallet"], ["Falls 80%", "$1,200"], ["Falls 95%", "All $2,000"]]} /> },
        { title: "You're paid before it's over", body: <p className="max-w-[56ch]">When a step is crossed, the desk buys your cover at $0.99 on the dollar in a single Solana transaction. No claim form and no waiting for expiry.</p> },
        { title: "Believers take the other side", body: <p className="max-w-[56ch]">Think the token is solid? Sell cover and earn the fee if nothing happens. We don&apos;t score tokens. The market prices them.</p> },
        { title: "One number decides everything", gecko: true, body: <p className="max-w-[56ch]">Every hour we add up every Solana pool CoinGecko lists for the token and put the hash on chain. Anyone can redo the settlement.</p> },
        { title: "Built on an engine that already runs", body: <Figures items={[["5", "markets per token, on pm-AMM"], ["1", "transaction to collect"], ["5%", "of liquidity, the most we'll cover"]]} /> },
        { title: "See one pay out", body: <div className="flex flex-wrap gap-3"><Link className="btn btn-primary" href="/demo">Open the demo<ArrowTile /></Link><Link className="btn btn-ghost" href="/markets">See the markets</Link></div> },
      ]}
    />
  );
}
