import { useEffect, useState } from "react";

export const REQUEST_LIMIT_KEY = "questionar.requestWindow";
export const REQUEST_WINDOW_MS = 24 * 60 * 60 * 1000;
export type RequestWindow = { startedAt: number; count: number; nextAt: number };
type KV = Pick<Storage, "getItem" | "setItem">;
let fallback: RequestWindow | null = null;
let sending = false;

/** Delay AFTER the nth successfully queued request, in seconds. */
export function requestDelaySeconds(n: number): number {
  if (n < 1) return 0;
  return n < 30 ? Math.round(540 ** ((n - 1) / 28)) : (n - 20) * 60;
}
export function currentWindow(value: RequestWindow | null, now: number): RequestWindow | null {
  return value && now >= value.startedAt && now - value.startedAt < REQUEST_WINDOW_MS ? value : null;
}
export function remainingSeconds(value: RequestWindow | null, now: number): number {
  const active = currentWindow(value, now);
  return active ? Math.max(0, Math.ceil((active.nextAt - now) / 1000)) : 0;
}
export function afterRequest(value: RequestWindow | null, now: number): RequestWindow {
  const active = currentWindow(value, now);
  const count = (active?.count ?? 0) + 1;
  return { startedAt: active?.startedAt ?? now, count, nextAt: now + requestDelaySeconds(count) * 1000 };
}
function storage(): KV | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}
export function loadRequestWindow(kv = storage()): RequestWindow | null {
  try {
    const raw = kv?.getItem(REQUEST_LIMIT_KEY);
    if (!raw) return fallback;
    const v = JSON.parse(raw) as RequestWindow;
    return Number.isSafeInteger(v.count) && v.count >= 1 && Number.isFinite(v.startedAt) && Number.isFinite(v.nextAt) ? v : null;
  } catch { return fallback; }
}
export function formatRequestWait(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : "", rest || (!hours && !minutes) ? `${rest}s` : ""].filter(Boolean).join(" ");
}
export type RequestResult = "sent" | "offline" | "failed" | "blocked";
/** Same gate for manual handles and QR requests/retries. No receiver-specific limits. */
export async function limitedRequest(send: () => Promise<"sent" | "offline" | "failed">): Promise<RequestResult> {
  const run = async (): Promise<RequestResult> => {
    if (sending || remainingSeconds(loadRequestWindow(), Date.now()) > 0) return "blocked";
    sending = true;
    window.dispatchEvent(new Event("questionar-request-window"));
    try {
      const result = await send();
      if (result === "sent") {
        fallback = afterRequest(loadRequestWindow(), Date.now());
        try { storage()?.setItem(REQUEST_LIMIT_KEY, JSON.stringify(fallback)); } catch { /* retain in memory */ }
      }
      return result;
    } finally {
      sending = false;
      window.dispatchEvent(new Event("questionar-request-window"));
    }
  };
  // Serializes the check and send across tabs when Web Locks is available.
  return navigator.locks ? navigator.locks.request("questionar-send-request", run) : run();
}
export function useRequestWait() {
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const update = () => { setWait(remainingSeconds(loadRequestWindow(), Date.now())); setBusy(sending); };
    update();
    const timer = setInterval(update, 1000);
    window.addEventListener("storage", update);
    window.addEventListener("questionar-request-window", update);
    return () => { clearInterval(timer); window.removeEventListener("storage", update); window.removeEventListener("questionar-request-window", update); };
  }, []);
  return { wait, busy };
}
