import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTutorialAttention } from "@/lib/tutorial-attention";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("tutorial first-opening attention", () => {
  it("stops onboarding attention without stopping header attention", () => {
    const onboarding = renderHook(() => useTutorialAttention("onboarding"));
    expect(onboarding.result.current.needsAttention).toBe(true);
    act(() => onboarding.result.current.markOpened());
    expect(onboarding.result.current.needsAttention).toBe(false);
    const header = renderHook(() => useTutorialAttention("header"));
    expect(header.result.current.needsAttention).toBe(true);
  });

  it("remembers header opening across remounts without marking onboarding", () => {
    const header = renderHook(() => useTutorialAttention("header"));
    act(() => header.result.current.markOpened());
    header.unmount();
    const returning = renderHook(() => useTutorialAttention("header"));
    expect(returning.result.current.needsAttention).toBe(false);
    const onboarding = renderHook(() => useTutorialAttention("onboarding"));
    expect(onboarding.result.current.needsAttention).toBe(true);
  });

  it("stops for this visit even when storage is disabled", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("disabled"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("disabled"); });
    const hook = renderHook(() => useTutorialAttention("onboarding"));
    expect(hook.result.current.needsAttention).toBe(true);
    act(() => hook.result.current.markOpened());
    expect(hook.result.current.needsAttention).toBe(false);
  });
});