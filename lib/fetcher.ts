"use client";
import { useCallback, useEffect, useState } from "react";

export class ApiError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

export async function api<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("Couldn't reach Tailcover. Check your connection.", "offline");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new ApiError(json?.error ?? "Something went wrong. Try again in a moment.", json?.code ?? "unknown");
  return json as T;
}

/** GET a URL, optionally on a timer. Keeps the last good data when a refresh fails. */
export function useApi<T>(url: string | null, everyMs?: number) {
  const [state, set] = useState<{ url: string | null; data: T | null; error: ApiError | null }>({ url: null, data: null, error: null });
  const reload = useCallback(async () => {
    if (!url) return;
    try {
      const data = await api<T>(url);
      set({ url, data, error: null });
    } catch (e) {
      set((s) => ({ url, data: s.url === url ? s.data : null, error: e as ApiError }));
    }
  }, [url]);
  useEffect(() => {
    reload();
    if (!everyMs) return;
    const t = setInterval(() => document.visibilityState === "visible" && reload(), everyMs);
    return () => clearInterval(t);
  }, [reload, everyMs]);
  const current = state.url === url;
  return { data: current ? state.data : null, error: current ? state.error : null, loading: Boolean(url) && (!current || (!state.data && !state.error)), reload };
}
