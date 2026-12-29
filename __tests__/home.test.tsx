import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChartProps, ExchangeRate } from "../app/types";
import Home from "../app/components/Home";

const { replace, params } = vi.hoisted(() => ({
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
const router = { replace };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => params,
}));

// Recharts needs real element dimensions; inspect the data passed to it instead.
vi.mock("../app/components/Chart", () => ({
  default: ({ data, range }: ChartProps) => (
    <div data-testid="chart" data-range={range}>
      {data.map(({ rate }) => rate).join(",")}
    </div>
  ),
}));

function history(base: string, quote: string): ExchangeRate[] {
  const latest = base === "EUR" && quote === "USD" ? 1.25 : quote === "EUR" ? 0.8 : 2;
  return [
    { date: "2026-07-01", base, quote, rate: latest / 2 },
    { date: "2026-07-02", base, quote, rate: Number((latest * 0.75).toFixed(5)) },
    { date: "2026-07-03", base, quote, rate: latest },
  ];
}

function mockRates(input: RequestInfo | URL) {
  const url = new URL(String(input), "http://localhost");
  const base = url.searchParams.get("base") ?? "USD";
  const quote = url.searchParams.get("quote") ?? url.searchParams.get("quotes");
  if (quote) return Promise.resolve(Response.json(history(base, quote)));

  const previous = url.searchParams.has("date");
  return Promise.resolve(Response.json(
    ["USD", "EUR", "GBP", "JPY"]
      .filter((code) => code !== base)
      .map((code) => {
        const records = history(base, code);
        return records[previous ? 1 : 2];
      }),
  ));
}

let client: QueryClient;
function renderHome() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <Home />
    </QueryClientProvider>,
  );
}

async function waitForConversion(label: string, amount: string) {
  expect(await screen.findByLabelText(label)).toHaveTextContent(amount);
}

beforeEach(() => {
  replace.mockClear();
  for (const key of [...params.keys()]) params.delete(key);
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(mockRates));
});

afterEach(() => {
  cleanup();
  client?.clear();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
});

describe("currency converter dashboard", () => {
  it("converts the default pair, then recalculates and syncs edited amounts to the URL", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");

    fireEvent.change(screen.getByRole("spinbutton", { name: /^Send amount in / }), { target: { value: "123.45" } });

    await waitForConversion("123.45 USD equals 98.76 EUR", "98.76");
    expect(replace).toHaveBeenLastCalledWith("?baseRate=USD&quoteRate=EUR&amount=123.45", { scroll: false });
  });

  it("starts from shared URL parameters and fetches the reversed pair when swapped", async () => {
    params.set("baseRate", "USD");
    params.set("quoteRate", "EUR");
    params.set("amount", "10");
    renderHome();
    await waitForConversion("10 USD equals 8.00 EUR", "8.00");

    fireEvent.click(screen.getByRole("button", { name: "Swap currencies" }));
    await waitForConversion("10 EUR equals 12.50 USD", "12.50");
    expect(screen.getByRole("button", { name: /^Send currency:/ })).toHaveTextContent("EUR");
    expect(screen.getByRole("button", { name: /^Receive currency:/ })).toHaveTextContent("USD");
    expect(replace).toHaveBeenLastCalledWith("?baseRate=EUR&quoteRate=USD&amount=10", { scroll: false });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/api/rates?base=EUR&quote=USD"), { cache: "no-store" });
  });

  it("searches a currency by name, selects it, and recalculates", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    fireEvent.click(screen.getByRole("button", { name: /^Receive currency:/ }));
    const search = screen.getByRole("combobox", { name: "Search currencies" });
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: "  British Pound  " } });
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("British Pound");
    fireEvent.keyDown(search, { key: "Enter" });

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await waitForConversion("1 USD equals 2.00 GBP", "2.00");
  });

  it("keeps the selected currency when searching has no matches or Escape is pressed", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    const trigger = screen.getByRole("button", { name: /^Receive currency:/ });
    fireEvent.click(trigger);
    const search = screen.getByRole("combobox", { name: "Search currencies" });
    fireEvent.change(search, { target: { value: "not-a-currency" } });
    expect(screen.getByText("No results found")).toBeInTheDocument();
    fireEvent.keyDown(search, { key: "Enter" });
    expect(trigger).toHaveTextContent("EUR");
    fireEvent.keyDown(search, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(screen.getByRole("combobox", { name: "Search currencies" })).toHaveValue("");
  });

  it("shows a loading message and prevents logging before rates arrive", async () => {
    let resolveRates!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { resolveRates = resolve; });
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) =>
      String(input).startsWith("/api/rates") ? pending : mockRates(input),
    ));
    renderHome();
    expect(screen.getByText("Calculating conversion...")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Log Conversion" }));
    expect(localStorage.getItem("logs")).toBeNull();
    resolveRates(Response.json(history("USD", "EUR")));
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    expect(screen.queryByText("Calculating conversion...")).not.toBeInTheDocument();
  });

  it("converts a zero amount without treating it as the default amount", async () => {
    params.set("amount", "0");
    renderHome();
    await waitForConversion("0 USD equals 0.00 EUR", "0.00");
    expect(screen.getByRole("spinbutton", { name: /^Send amount in / })).toHaveValue(0);
  });

  it("shows the latest two rates for 1D and calculates their change", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    expect(screen.getByTestId("chart")).toHaveTextContent("0.4,0.6,0.8");
    fireEvent.click(screen.getByRole("button", { name: "1D" }));
    await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("0.6,0.8"));
    expect(screen.getByTestId("chart")).toHaveAttribute("data-range", "1D");
    const panel = screen.getByRole("tabpanel", { name: "HISTORY" });
    expect(within(panel).getByText("+33.3333%")).toBeInTheDocument();
  });

  it("logs conversions, restores them from local storage, deletes one and clears all", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");

    const log = screen.getByRole("button", { name: "Log Conversion" });
    fireEvent.click(log);
    fireEvent.change(screen.getByRole("spinbutton", { name: /^Send amount in / }), { target: { value: "10" } });
    fireEvent.click(log);

    const saved = JSON.parse(localStorage.getItem("logs")!);
    expect(saved).toMatchObject([
      { base: "USD", quote: "EUR", amount: 1, rate: 0.8 },
      { base: "USD", quote: "EUR", amount: 10, rate: 8 },
    ]);

    cleanup();
    client.clear();
    renderHome();
    fireEvent.click(screen.getByRole("tab", { name: /LOG/ }));
    const list = screen.getByRole("list", { name: "List of all Logs" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText("8.00")).toBeInTheDocument();
    fireEvent.click(within(list).getAllByRole("button", { name: /^Delete conversion/ })[0]);
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).queryByText("0.80")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear Logs" }));
    expect(within(list).getByText("No conversions logged yet")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("logs")!)).toEqual([]);
  });

  it("pins and unpins pairs across the converter and favorites tab", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    const favorite = screen.getByRole("button", { name: "Favorite USD to EUR" });
    expect(favorite).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(favorite);
    expect(screen.getByRole("button", { name: "Favorite USD to EUR" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Favorite USD to EUR" }));

    fireEvent.click(screen.getByRole("tab", { name: /FAVORITES/ }));
    const panel = screen.getByRole("tabpanel", { name: /FAVORITES/ });
    expect(await within(panel).findByText("0.8000")).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Remove USD to EUR from favorites" }));
    expect(within(panel).getByText("No pinned pairs yet")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("favorites")!)).toEqual([]);
  });

  it("compares the send amount across currencies and pins a comparison result", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    fireEvent.change(screen.getByRole("spinbutton", { name: /^Send amount in / }), { target: { value: "10" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Select section" }), { target: { value: "compare" } });

    const panel = screen.getByRole("tabpanel", { name: "COMPARE" });
    const list = within(panel).getByRole("list", { name: "List of Top Currenicies" });
    expect(within(list).queryByRole("heading", { name: "USD" })).not.toBeInTheDocument();
    const gbp = within(list).getByRole("heading", { name: "GBP" }).closest("li")!;
    expect(await within(gbp).findByText("20.00")).toBeInTheDocument();
    fireEvent.click(within(gbp).getByRole("button", { name: "Favorite USD to GBP" }));
    expect(within(gbp).getByRole("button", { name: "Favorite USD to GBP" })).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem("favorites")!)).toContainEqual({ base: "USD", quote: "GBP" });
  });

  it("shows an error if the conversion request fails and does not log an unavailable rate", async () => {
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) =>
      String(input).startsWith("/api/rates")
        ? Promise.resolve(new Response(null, { status: 503 }))
        : mockRates(input),
    ));
    renderHome();
    expect(await screen.findByText("Could not fetch try again later..")).toHaveAttribute("role", "alert");
    fireEvent.click(screen.getByRole("button", { name: "Log Conversion" }));
    expect(localStorage.getItem("logs")).toBeNull();
  });

  it("switches the theme and resets the dashboard to defaults", async () => {
    params.set("baseRate", "EUR");
    params.set("quoteRate", "USD");
    params.set("amount", "5");
    renderHome();
    await waitForConversion("5 EUR equals 6.25 USD", "6.25");
    expect(document.documentElement).toHaveClass("dark");
    fireEvent.click(screen.getByRole("button", { name: "Change to light mode" }));
    expect(document.documentElement).not.toHaveClass("dark");

    fireEvent.click(screen.getByRole("tab", { name: "COMPARE" }));
    fireEvent.click(screen.getByRole("link", { name: "Home page" }));
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    expect(screen.getByRole("tab", { name: "HISTORY" })).toHaveAttribute("aria-selected", "true");
    expect(replace).toHaveBeenCalledWith("/");
  });
});

describe("keyboard and screen reader accessibility", () => {
  it("exposes a skip link and supports roving tab focus, arrows, Home and End", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    expect(screen.getByRole("link", { name: "Skip to currency converter" })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");

    const historyTab = screen.getByRole("tab", { name: "HISTORY" });
    const compareTab = screen.getByRole("tab", { name: "COMPARE" });
    const logTab = screen.getByRole("tab", { name: /^LOG/ });
    historyTab.focus();
    expect(historyTab).toHaveAttribute("tabindex", "0");
    expect(compareTab).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(historyTab, { key: "ArrowRight" });
    expect(compareTab).toHaveFocus();
    expect(compareTab).toHaveAttribute("aria-selected", "true");
    expect(historyTab).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tabpanel", { name: "COMPARE" })).toHaveAttribute("tabindex", "0");
    expect(document.getElementById("history-panel")).toHaveAttribute("hidden");

    fireEvent.keyDown(compareTab, { key: "End" });
    expect(logTab).toHaveFocus();
    fireEvent.keyDown(logTab, { key: "ArrowRight" });
    expect(historyTab).toHaveFocus();
    fireEvent.keyDown(historyTab, { key: "ArrowLeft" });
    expect(logTab).toHaveFocus();
    fireEvent.keyDown(logTab, { key: "Home" });
    expect(historyTab).toHaveFocus();
    expect(screen.getByRole("tab", { name: "HISTORY" })).toHaveAttribute("aria-selected", "true");
  });

  it("announces currency names, connects the active option, and restores trigger focus on selection", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    const trigger = screen.getByRole("button", { name: "Receive currency: EUR, Euro" });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const search = screen.getByRole("combobox", { name: "Search currencies" });
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
    const eur = screen.getByRole("option", { name: "EUR – Euro" });
    expect(eur).toHaveAttribute("aria-selected", "true");
    expect(search).toHaveAttribute("aria-activedescendant", eur.id);
    fireEvent.keyDown(search, { key: "ArrowDown" });
    const gbp = screen.getByRole("option", { name: "GBP – British Pound" });
    expect(search).toHaveAttribute("aria-activedescendant", gbp.id);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAccessibleName("Receive currency: GBP, British Pound");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await waitForConversion("1 USD equals 2.00 GBP", "2.00");

    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const reopened = screen.getByRole("combobox", { name: "Search currencies" });
    fireEvent.keyDown(reopened, { key: "Escape" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("lets Tab leave the currency popup without stealing focus back", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    const trigger = screen.getByRole("button", { name: /^Send currency:/ });
    fireEvent.click(trigger);
    const search = screen.getByRole("combobox", { name: "Search currencies" });
    const next = screen.getByRole("button", { name: "Swap currencies" });
    fireEvent.keyDown(search, { key: "Tab" });
    // jsdom does not implement native Tab traversal; simulate its resulting focus change.
    act(() => next.focus());
    expect(next).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("announces conversion results and log confirmation, and labels the selected chart range", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    expect(screen.getByText("1 USD equals 0.80 EUR")).toHaveAttribute("role", "status");
    fireEvent.click(screen.getByRole("button", { name: "Log Conversion" }));
    expect(screen.getByText("Conversion logged: 1 USD equals 0.80 EUR.").closest('[role="status"]')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1W" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "1D" }));
    expect(screen.getByRole("button", { name: "1D" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "1W" })).toHaveAttribute("aria-pressed", "false");
    await screen.findByText("View chart data");
    fireEvent.click(screen.getByText("View chart data"));
    const table = screen.getByRole("table", { name: /Historical exchange rates: USD to EUR, 1D/ });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByRole("columnheader", { name: "Date (UTC)" })).toBeInTheDocument();
  });

  it("moves focus after deleting logs and after clearing the remaining list", async () => {
    localStorage.setItem("logs", JSON.stringify([
      { base: "USD", quote: "EUR", amount: 1, rate: 0.8, date: "2026-07-15T12:00:00Z" },
      { base: "GBP", quote: "USD", amount: 10, rate: 12, date: "2026-07-15T12:00:01Z" },
    ]));
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    fireEvent.click(screen.getByRole("tab", { name: /^LOG/ }));
    const first = screen.getByRole("button", { name: /^Delete conversion 1: 1.00 USD/ });
    first.focus();
    fireEvent.click(first);
    expect(screen.getByRole("button", { name: /^Delete conversion 1: 10.00 GBP/ })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Clear Logs" }));
    expect(screen.getByRole("heading", { name: "Conversion log" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Clear Logs" })).toBeDisabled();
  });

  it("keeps favorites removable and preserves focus through rate refetches", async () => {
    localStorage.setItem("favorites", JSON.stringify([{ base: "USD", quote: "EUR" }, { base: "USD", quote: "GBP" }]));
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    fireEvent.click(screen.getByRole("tab", { name: /^FAVORITES/ }));
    const panel = screen.getByRole("tabpanel", { name: /^FAVORITES/ });
    const first = within(panel).getByRole("button", { name: "Remove USD to EUR from favorites" });
    first.focus();
    fireEvent.click(first);
    const second = within(panel).getByRole("button", { name: "Remove USD to GBP from favorites" });
    expect(second).toHaveFocus();
    await within(panel).findByText("2.000");
    expect(second).toHaveFocus();
    fireEvent.click(second);
    expect(within(panel).getByRole("heading", { name: "Pinned Pairs" })).toHaveFocus();
  });

  it("keeps the market ticker keyboard accessible without a pause button", async () => {
    renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    const ticker = screen.getByRole("region", { name: "Latest market rates" });
    expect(ticker).toHaveAttribute("tabindex", "0");
    ticker.focus();
    expect(ticker).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Pause market ticker" })).not.toBeInTheDocument();
  });

  it("passes automated WCAG semantic checks for the dashboard and open currency popup", async () => {
    const { container } = renderHome();
    await waitForConversion("1 USD equals 0.80 EUR", "0.80");
    const { default: axe } = await import("axe-core");
    const scan = () => axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      // jsdom has no layout or real rendered colors.
      rules: { "color-contrast": { enabled: false } },
    });
    const dashboard = await scan();
    expect(dashboard.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /^Receive currency:/ }));
    const popup = await scan();
    expect(popup.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
    const search = screen.getByRole("combobox", { name: "Search currencies" });
    fireEvent.change(search, { target: { value: "not-a-currency" } });
    expect((await scan()).violations.map(({ id }) => id)).toEqual([]);
    fireEvent.keyDown(search, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Log Conversion" }));
    for (const tab of [/^COMPARE/, /^FAVORITES/, /^LOG/]) {
      fireEvent.click(screen.getByRole("tab", { name: tab }));
      const result = await scan();
      expect(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
    }
  }, 15000);
});
