import { ImageResponse } from "next/og";
import { exampleLiquidity } from "@/components/landing/curve";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Tailcover: Don't predict the rug. Get paid by it.";
const N = 22;
export default function OG() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#07080c", color: "#f1f3f8" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 620, padding: 64 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34 }}><svg width="44" height="44" viewBox="0 0 32 32" fill="none"><path d="M4.5 8.5C13 8.5 12.5 23 21 23" stroke="#3f6bff" strokeWidth="3.6" strokeLinecap="round" /><circle cx="26" cy="23" r="3.6" fill="#c9f26b" /></svg>Tailcover</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 82, lineHeight: 1.02, letterSpacing: -3 }}><span>Don't predict</span><span>the rug.</span><span style={{ color: "#c9f26b" }}>Get paid by it.</span></div>
        <div style={{ fontSize: 26, color: "#a6abb8" }}>Cover for long-tail Solana tokens</div>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", width: 580, height: 630 }}>
        {Array.from({ length: N }, (_, i) => <div key={i} style={{ width: 580 / N, height: exampleLiquidity((i + 0.5) / N) * 540, background: "linear-gradient(90deg, #3f6bff, #16245c)" }} />)}
      </div>
    </div>,
    size,
  );
}
