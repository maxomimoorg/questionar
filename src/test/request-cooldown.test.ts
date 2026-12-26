import { afterEach, describe, expect, it, vi } from "vitest";
import { afterRequest, currentWindow, limitedRequest, remainingSeconds, requestDelaySeconds, REQUEST_LIMIT_KEY, REQUEST_WINDOW_MS } from "@/lib/request-cooldown";

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
describe("global connection request wait", () => {
  it.each([[1,1],[10,8],[29,540],[30,600],[40,1200],[50,1800]])("after request %i waits %i seconds", (n, expected) => expect(requestDelaySeconds(n)).toBe(expected));
  it("blocks until the deadline and resets the entire window after 24 hours", () => {
    const first = afterRequest(null, 10000);
    expect(remainingSeconds(first, 10000)).toBe(1);
    expect(remainingSeconds(first, 11000)).toBe(0);
    const late = { startedAt: 10000, count: 50, nextAt: 10000 + REQUEST_WINDOW_MS + 9999 };
    expect(currentWindow(late, 10000 + REQUEST_WINDOW_MS)).toBeNull();
    expect(remainingSeconds(late, 10000 + REQUEST_WINDOW_MS)).toBe(0);
    expect(afterRequest(late, 10000 + REQUEST_WINDOW_MS).count).toBe(1);
  });
  it("blocks before calling the sender, including a persisted window after refresh", async () => {
    const now = Date.now();
    localStorage.setItem(REQUEST_LIMIT_KEY, JSON.stringify({ startedAt: now, count: 29, nextAt: now + 540000 }));
    const send = vi.fn(async () => "sent" as const);
    expect(await limitedRequest(send)).toBe("blocked");
    expect(send).not.toHaveBeenCalled();
  });
  it("counts only successful requests and prevents concurrent sends", async () => {
    const now = Date.now();
    localStorage.setItem(REQUEST_LIMIT_KEY, JSON.stringify({ startedAt: now, count: 9, nextAt: now - 1 }));
    expect(await limitedRequest(async () => "failed")).toBe("failed");
    expect(JSON.parse(localStorage.getItem(REQUEST_LIMIT_KEY)!).count).toBe(9);
    let finish!: (v: "sent") => void;
    const pending = limitedRequest(() => new Promise(resolve => { finish = resolve; }));
    const second = vi.fn(async () => "sent" as const);
    expect(await limitedRequest(second)).toBe("blocked");
    expect(second).not.toHaveBeenCalled();
    finish("sent");
    expect(await pending).toBe("sent");
    const stored = JSON.parse(localStorage.getItem(REQUEST_LIMIT_KEY)!);
    expect(stored.count).toBe(10);
    expect(stored.nextAt - Date.now()).toBeGreaterThan(7000);
  });
});
