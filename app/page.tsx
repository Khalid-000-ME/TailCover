import { Hero } from "@/components/landing/Hero";
import { TokenRail } from "@/components/landing/TokenRail";
import { Collapse } from "@/components/landing/Collapse";
import { Proof } from "@/components/landing/Proof";
import { Sides } from "@/components/landing/Sides";
import { Compare } from "@/components/landing/Compare";

export default function Home() {
  return (
    <main>
      <Hero />
      <TokenRail />
      <Collapse />
      <Proof />
      <Sides />
      <Compare />
    </main>
  );
}
