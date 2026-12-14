import type { Metadata } from "next";
import { Deck, Rows } from "@/components/Deck";

export const metadata: Metadata = { title: "Technical deck" };
const Code = ({ children }: { children: string }) => <pre className="num overflow-x-auto rounded-2xl border border-edge bg-ink p-6 text-[0.95rem] leading-8 text-text">{children}</pre>;

export default function TechnicalDeck() {
  return (
    <Deck
      slides={[
        { title: "Five binary markets on one onchain number", body: <p className="max-w-[56ch]">How Tailcover prices, pays and settles liquidity cover with pm-AMM and CoinGecko.</p> },
        { title: "The reading", gecko: true, body: <Code>{"L(t) = sum of reserve_in_usd over every Solana pool\nd(t) = 1 − L(t) / L0\nhash = sha256(canonical {mint, time, pools, total})\nmemo = tailcover:v1:{epoch}:{time}:{hash}"}</Code> },
        { title: "The markets", body: <Rows rows={[["Question", "Will the deepest fall reach k% this epoch?"], ["Steps", "50, 65, 80, 90, 95"], ["Payout", "1 USDC per YES"], ["Your cover", "One fifth of the amount in each"]]} /> },
        { title: "The opening price", gecko: true, body: <Code>{"z   = 1.2 − 0.55·log L − 0.60·log age − 0.10·pools\n    + 0.80·top share + 4.0·vol + 0.25·turnover\n    + 0.90·net selling\np50 = sigmoid(z), then 0.72, 0.52, 0.40, 0.33 of it"}</Code> },
        { title: "Exact quotes, not estimates", body: <><Code>{"tokens out = L_eff × Δu        u = Φ⁻¹(price)\ncost       = y(u + Δu) − y(u)   y = L_eff(uΦ(u) + φ(u))"}</Code><p className="mt-6 max-w-[60ch] text-base">Checked against the deployed program by simulation: ten swaps on five live markets, all within 0.000003 tokens.</p></> },
        { title: "Early payout without touching the program", body: <Rows rows={[["Why", "pm-AMM resolves only after expiry, but a crossed step is already certain"], ["Offer", "Server builds YES to desk, USDC to holder"], ["Check", "Signed message must match the offer byte for byte"], ["Send", "Desk co-signs. Both legs land or neither does"]]} /> },
        { title: "Limits", body: <Rows rows={[["Open interest", "Total payout capped at 5% of baseline liquidity"], ["Price guard", "No step sold over 15% above fair value"], ["Desk", "Never sells more than it could buy back"], ["Bad data", "Failed readings never count; over half missing means refunds"]]} /> },
        { title: "Settlement anyone can redo", body: <p className="max-w-[58ch]">The deepest fall, the reading that set it and every hash are published. Six hours later all five markets resolve.</p> },
      ]}
    />
  );
}
