import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: v("ink"), surface: v("surface"), raised: v("raised"), edge: "var(--edge)", strong: "var(--edge-strong)",
        text: v("text"), dim: v("dim"), faint: v("faint"), brand: v("brand"), glow: v("glow"), char: v("char"), pay: v("pay"), warn: v("warn"),
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], mono: ["var(--font-mono)", "ui-monospace", "monospace"] },
      borderRadius: { card: "20px", frame: "28px", ctl: "11px" },
      maxWidth: { page: "1160px" },
    },
  },
} satisfies Config;
