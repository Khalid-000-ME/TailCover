import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { PublicKey } from "@solana/web3.js";

/** Run a handler; known refusals keep their message, anything else is logged and hidden. */
export async function route(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json(await fn());
  } catch (e) {
    const err = e as Error & { code?: string; status?: number };
    if (err.status) return NextResponse.json({ error: err.message, code: err.code ?? "error" }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Something went wrong on our side. Try again in a moment.", code: "internal" }, { status: 500 });
  }
}

export function refuse(message: string, code: string, status = 400): never {
  throw Object.assign(new Error(message), { code, status });
}

export async function body<T extends z.ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) refuse("That request is missing something.", "bad_request");
  return parsed.data;
}

/** A base58 address, or a 400. */
export function address(value: string | null, what = "address"): string {
  try {
    return new PublicKey(value ?? "").toBase58();
  } catch {
    refuse(`That isn't a valid Solana ${what}.`, "bad_address");
  }
}
