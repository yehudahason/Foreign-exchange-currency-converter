import { describe, expect, it } from "vitest";
import { downsample } from "../app/utils/downsample";
import { formatSigned } from "../app/utils/formatSigned";
import { mapFavoritePairs } from "../app/utils/mapFavoritePairs";
import type { ExchangeRate } from "../app/types";

describe("downsample", () => {
  it("keeps short data and empty histories unchanged", () => {
    const values = [1, 2, 3];
    expect(downsample(values, 3)).toBe(values);
    expect(downsample([], 10)).toEqual([]);
  });
  it("preserves endpoints and order without exceeding the requested point count", () => {
    const values = Array.from({ length: 360 }, (_, i) => i);
    const sampled = downsample(values, 180);
    expect(sampled.length).toBeLessThanOrEqual(180);
    expect(sampled[0]).toBe(0);
    expect(sampled.at(-1)).toBe(359);
    expect(sampled).toEqual([...new Set(sampled)].sort((a, b) => a - b));
    expect(values).toHaveLength(360);
  });
  it("handles a single requested point and a zero point limit", () => {
    expect(downsample([1, 2, 3], 1)).toEqual([3]);
    expect(downsample([1, 2, 3], 0)).toEqual([]);
  });
});

describe("formatSigned", () => {
  it.each([[5.5, "+5.5"], [-3.2, "-3.2"], [0, "0"]])("formats %s as %s", (value, expected) => {
    expect(formatSigned(value)).toBe(expected);
  });
});

describe("mapFavoritePairs", () => {
  const pair = (base: string, quote: string, rates: number[]): ExchangeRate[] =>
    rates.map((rate, i) => ({ base, quote, rate, date: `2026-07-${10 + i}` }));

  it("uses the latest two observations, ignoring older rates and incomplete histories", () => {
    const data = [
      pair("USD", "EUR", [10, 0.4, 0.8]),
      pair("EUR", "GBP", [2, 1]),
      pair("USD", "JPY", [0, 150]),
      pair("GBP", "USD", [1]),
      [],
    ];
    expect(mapFavoritePairs(data)).toEqual([
      { base: "USD", quote: "EUR", rate: 0.8, percentChange: 100 },
      { base: "EUR", quote: "GBP", rate: 1, percentChange: -50 },
      { base: "USD", quote: "JPY", rate: 150, percentChange: 0 },
    ]);
  });
  it("handles no favorite pairs", () => expect(mapFavoritePairs([])).toEqual([]));
});
