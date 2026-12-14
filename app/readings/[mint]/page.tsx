import type { Metadata } from "next";
import { ReadingsView } from "@/components/ReadingsView";

export const metadata: Metadata = { title: "Readings" };
export default async function ReadingsPage({ params, searchParams }: { params: Promise<{ mint: string }>; searchParams: Promise<{ epoch?: string }> }) {
  return <ReadingsView mint={(await params).mint} epochId={(await searchParams).epoch} />;
}
