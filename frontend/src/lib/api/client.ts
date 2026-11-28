import { useRoom } from "@/lib/store";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

// Typed fetch with a mock fallback: if the API, Postgres, Kafka or Spark is down,
// the UI keeps working on the in-browser dataset and flags itself as offline.
export async function api<T>(path: string, mock: () => T | Promise<T>, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = (await res.json()) as T;
    useRoom.getState().setOffline(false);
    return data;
  } catch {
    useRoom.getState().setOffline(true);
    return mock();
  } finally {
    clearTimeout(timer);
  }
}
