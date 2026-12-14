import { address, route } from "@/lib/api";
import { tokenSummary } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export const GET = (req: Request) => route(() => tokenSummary(address(new URL(req.url).searchParams.get("mint"), "token address")));
