import type { Metadata, Viewport } from "next";
import { Geist_Mono, Mona_Sans } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/config/brand";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/motion";
import { WalletProvider } from "@/components/WalletProvider";

/* Mona Sans: its expanded cut sets headlines, its normal width everything else. */
const sans = Mona_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const viewport: Viewport = { themeColor: "#08080a" };
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: `${BRAND.name}: liquidity cover for long-tail Solana tokens`, template: `%s · ${BRAND.name}` },
  description: BRAND.summary,
  applicationName: BRAND.name,
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }], apple: "/apple-icon" },
  openGraph: { title: BRAND.tagline, description: BRAND.summary, siteName: BRAND.name, type: "website" },
  twitter: { card: "summary_large_image", title: BRAND.tagline, description: BRAND.summary },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="font-sans">
        <WalletProvider>
          <SmoothScroll />
          <Navbar />
          {children}
          <Footer />
        </WalletProvider>
      </body>
    </html>
  );
}
