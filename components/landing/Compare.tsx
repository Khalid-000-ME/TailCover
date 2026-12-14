import { Check, Minus } from "lucide-react";
import { Reveal } from "@/components/motion";

const ROWS: [string, boolean, boolean, boolean][] = [
  ["Works for any long-tail token", true, false, true],
  ["Pays you when it goes wrong", false, true, true],
  ["Covers liquidity, not just price", false, false, true],
  ["Built for people who hold the token", true, false, true],
  ["Priced by an open market", false, false, true],
];
const Cell = ({ yes }: { yes: boolean }) => (yes ? <Check className="mx-auto h-5 w-5 text-pay" strokeWidth={2.6} aria-label="Yes" /> : <Minus className="mx-auto h-5 w-5 text-faint" aria-label="No" />);

export function Compare() {
  return (
    <section className="mx-auto w-[min(1160px,calc(100%-2rem))] pb-28 sm:pb-36" aria-labelledby="compare">
      <Reveal>
        <h2 id="compare" className="display title-type">A warning isn&apos;t a payout.</h2>
        <div className="card mt-12 overflow-x-auto rounded-frame p-2 sm:p-4">
          <table className="table-clean min-w-[620px]">
            <thead><tr><th scope="col"><span className="sr-only">What it does</span></th><th scope="col" className="!whitespace-normal text-center">Tools that warn you</th><th scope="col" className="!whitespace-normal text-center">SOL and BTC price cover</th><th scope="col" className="text-center !text-glow">Tailcover</th></tr></thead>
            <tbody>{ROWS.map(([name, a, b, c]) => <tr key={name}><th scope="row" className="!whitespace-normal border-t border-edge !text-[0.97rem] !text-text">{name}</th><td><Cell yes={a} /></td><td><Cell yes={b} /></td><td className="bg-brand/[0.07]"><Cell yes={c} /></td></tr>)}</tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}
