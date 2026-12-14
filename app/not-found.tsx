import { Empty, Page } from "@/components/ui";
export default function NotFound() {
  return <Page><Empty title="This page doesn't exist" action={{ href: "/markets", label: "See open markets" }} /></Page>;
}
