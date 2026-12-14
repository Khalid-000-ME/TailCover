import { ImageResponse } from "next/og";
import { exampleLiquidity } from "@/components/landing/curve";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Tailcover: Liquidity collapsed. You got paid.";
const N = 22;
export default function OG() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#08080a", color: "#f5f2ef" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 620, padding: 64 }}>
        <div style={{ fontSize: 34 }}>Tailcover</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 82, lineHeight: 1.02, letterSpacing: -3 }}><span>Liquidity</span><span>collapsed.</span><span style={{ color: "#ffb48a" }}>You got paid.</span></div>
        <div style={{ fontSize: 26, color: "#aca7ac" }}>Cover for long-tail Solana tokens</div>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", width: 580, height: 630 }}>
        {Array.from({ length: N }, (_, i) => <div key={i} style={{ width: 580 / N, height: exampleLiquidity((i + 0.5) / N) * 540, background: "linear-gradient(90deg, #f0643a, #5c2412)" }} />)}
      </div>
    </div>,
    size,
  );
}
