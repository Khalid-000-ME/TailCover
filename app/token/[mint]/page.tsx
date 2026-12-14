import type { Metadata } from "next";
import { TokenView } from "@/components/TokenView";

export const metadata: Metadata = { title: "Cover a token" };

export default async function TokenPage({ params }: { params: Promise<{ mint: string }> }) {
  return <TokenView mint={(await params).mint} />;
}
