import { route } from "@/lib/api";
import { curated } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export const GET = () => route(curated);
