import type { Metadata } from "next";
import { Deck } from "@/components/Deck";
import { Arch, Collapse, Close, Cover, Gaps, Insight, Market, Model, Pain, Payout, Product, Proof, Roadmap, Speed, Traction, Trust } from "@/components/pitch/Slides";

export const metadata: Metadata = { title: "Pitch" };

export default function Pitch() {
  return <Deck slides={[Cover, Collapse, Pain, Gaps, Insight, Product, Payout, Speed, Market, Trust, Arch, Traction, Proof, Model, Roadmap, Close].map((S) => ({ node: <S /> }))} />;
}
