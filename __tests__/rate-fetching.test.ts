import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compareRate } from "../app/fetchMethods/compareRates";
import { fetchFavoritePairs } from "../app/fetchMethods/fetchFavoritesPairs";
import { getBaseData } from "../app/fetchMethods/getBaseData";
import { GET } from "../app/api/rates/route";
import type { ChartRange, ExchangeRate } from "../app/types";

const rate = (quote: string, value: number, base = "USD"): ExchangeRate => ({
  date: "2026-07-15", base, quote, rate: value,
});
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-07-15T12:00:00Z"));
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("historical rates", () => {
  it.each<[ChartRange, string]>([
    ["1D", "2026-07-08"], ["1W", "2026-07-08"], ["1M", "2026-06-15"],
    ["3M", "2026-04-15"], ["1Y", "2025-07-15"], ["3Y", "2023-07-15"], ["5Y", "2021-07-15"],
  ])("requests the correct date for %s", async (time, from) => {
    const data = [rate("EUR", 0.8)];
    fetchMock.mockResolvedValueOnce(Response.json(data));
    expect(await compareRate(time, { base: "USD", quotes: "EUR", time })).toEqual(data);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `/api/rates?base=USD&quote=EUR&from=${from}`, { cache: "no-store" },
    );
  });

  it("rejects failed requests", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(compareRate("1W", { base: "USD", quotes: "EUR", time: "1W" }))
      .rejects.toThrow("Failed to fetch rates");
  });
});

describe("market and comparison rates", () => {
  it("joins previous rates by currency, computes changes and orders moving currencies first", async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      rate("ZMW", 5), rate("JPY", 100), rate("EUR", 0.8), rate("GBP", 0.5),
      rate("CAD", 1.5), rate("AFN", 10),
    ])).mockResolvedValueOnce(Response.json([
      rate("GBP", 1), rate("JPY", 100), rate("EUR", 0.4), rate("ZMW", 4), rate("AFN", 5),
    ]));
    const result = await getBaseData();
    expect(result.map(({ currency }) => currency)).toEqual(["EUR", "GBP", "AFN", "ZMW", "JPY", "CAD"]);
    expect(result[0]).toEqual({ currency: "EUR", rate: 0.8, previous: 0.4, percentChange: 100 });
    expect(result[1].percentChange).toBe(-50);
    expect(result.at(-1)).toEqual({ currency: "CAD", rate: 1.5, previous: 1.5, percentChange: 0 });
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.frankfurter.dev/v2/rates?base=USD", { cache: "no-store" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://api.frankfurter.dev/v2/rates?base=USD&date=2026-07-14", { cache: "no-store" });
  });

  it.each(["today", "previous"])("rejects when %s rates fail", async (which) => {
    const ok = Response.json([]);
    const error = new Response(null, { status: 503 });
    fetchMock.mockResolvedValueOnce(which === "today" ? error : ok)
      .mockResolvedValueOnce(which === "today" ? ok : error);
    await expect(getBaseData("EUR")).rejects.toThrow(/Failed to fetch.*503/);
    expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringContaining("base=EUR"), { cache: "no-store" });
  });
});

describe("favorite histories", () => {
  it("fetches all pairs and preserves their order", async () => {
    const first = [rate("EUR", 0.8)];
    const second = [rate("USD", 1.25, "EUR")];
    fetchMock.mockResolvedValueOnce(Response.json(first)).mockResolvedValueOnce(Response.json(second));
    expect(await fetchFavoritePairs([{ base: "USD", quote: "EUR" }, { base: "EUR", quote: "USD" }]))
      .toEqual([first, second]);
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.frankfurter.dev/v2/rates?from=2026-07-08&base=USD&quotes=EUR", { cache: "no-store" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://api.frankfurter.dev/v2/rates?from=2026-07-08&base=EUR&quotes=USD", { cache: "no-store" });
  });

  it("makes no requests for an empty list", async () => {
    expect(await fetchFavoritePairs([])).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects with the failed pair in the error", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(fetchFavoritePairs([{ base: "USD", quote: "EUR" }])).rejects.toThrow("Failed to fetch USD/EUR");
  });
});

describe("rates API route", () => {
  const request = () => new Request("http://localhost/api/rates?base=USD&quote=EUR&from=2026-07-08");

  it("forwards parameters and returns upstream JSON", async () => {
    const data = [rate("EUR", 0.8)];
    fetchMock.mockResolvedValueOnce(Response.json(data));
    const result = await GET(request());
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual(data);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "https://api.frankfurter.dev/v2/rates?from=2026-07-08&base=USD&quotes=EUR",
      { cache: "no-store" },
    );
  });

  it("preserves upstream JSON error status", async () => {
    const data = { error: "Invalid currency" };
    fetchMock.mockResolvedValueOnce(Response.json(data, { status: 422 }));
    const result = await GET(request());
    expect(result.status).toBe(422);
    expect(await result.json()).toEqual(data);
  });

  it("returns 502 if the upstream request rejects", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network error"));
    const result = await GET(request());
    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({ error: "Upstream API request failed" });
  });

  it("returns 502 for malformed JSON", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{broken", { headers: { "content-type": "application/json" } }));
    const result = await GET(request());
    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({ error: "Upstream API returned invalid response" });
  });

  it("returns 502 for non-JSON upstream responses", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>Error</html>", { headers: { "content-type": "text/html" } }));
    const result = await GET(request());
    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({ error: "Upstream API returned invalid response" });
  });
});
