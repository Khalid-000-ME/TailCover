import type { Metadata } from "next";
import { CoverView } from "@/components/cover/CoverView";

export const metadata: Metadata = { title: "My cover" };
export default function CoverPage() {
  return <CoverView />;
}
