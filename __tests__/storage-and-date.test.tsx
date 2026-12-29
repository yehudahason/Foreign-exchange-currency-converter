import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLocalStorage } from "../app/utils/useLocalStorage";
import { useToday } from "../app/utils/useToday";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useLocalStorage", () => {
  it("restores persisted data and falls back on malformed JSON", () => {
    localStorage.setItem("saved", JSON.stringify([1, 2]));
    const { result } = renderHook(() => useLocalStorage<number[]>("saved", []));
    expect(result.current[0]).toEqual([1, 2]);
    act(() => {
      localStorage.setItem("saved", "{broken");
      window.dispatchEvent(new StorageEvent("storage", { key: "saved" }));
    });
    expect(result.current[0]).toEqual([]);
  });

  it("synchronizes multiple hook instances and cross-tab storage updates", () => {
    const a = renderHook(() => useLocalStorage("counter", 0));
    const b = renderHook(() => useLocalStorage("counter", 0));
    act(() => a.result.current[1](5));
    expect(b.result.current[0]).toBe(5);
    act(() => {
      localStorage.setItem("counter", "7");
      window.dispatchEvent(new StorageEvent("storage", { key: "counter", newValue: "7" }));
    });
    expect(a.result.current[0]).toBe(7);
    expect(b.result.current[0]).toBe(7);
  });

  it("does not lose consecutive functional updates before React rerenders", () => {
    const { result } = renderHook(() => useLocalStorage("counter", 0));
    act(() => {
      const set = result.current[1];
      set((prev) => prev + 1);
      set((prev) => prev + 1);
    });
    expect(result.current[0]).toBe(2);
    expect(localStorage.getItem("counter")).toBe("2");
  });
});

describe("useToday", () => {
  it("updates at each UTC midnight and clears its timer on unmount", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-15T23:59:59Z"));
    const { result, unmount } = renderHook(() => useToday());
    expect(result.current).toBe("2026-07-15");
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe("2026-07-16");
    act(() => vi.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(result.current).toBe("2026-07-17");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
