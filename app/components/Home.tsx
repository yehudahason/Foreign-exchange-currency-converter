"use client";
import Image from "next/image";
import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Suspense } from "react";
import { useLocalStorage } from "../utils/useLocalStorage";
import Chart from "./Chart";
import type {
  ExchangeRate,
  Rates,
  ChartRange,
  Changes,
  Pairs,
  LogsItems,
} from "../types";
import { useQuery } from "@tanstack/react-query";
import { compareRate } from "../fetchMethods/compareRates";

import { useBaseRates } from "../fetchMethods/useBaseRates";
import { downsample } from "../utils/downsample";
import Header from "./Header";
import NavBar from "./NavBar";
import ChangeBar from "./ChangeBar";
import Favorite from "./Favorite";
import Logs from "./Logs";
import TopCompareBar from "./TopCompareBar";
import { formatBerlinTime } from "../utils/formatBerlinTime";
import CompareBottom from "./CompareBottom";
import Footer from "./Footer";

export default function Home() {
  //Search params
  const searchParams = useSearchParams();
  const router = useRouter();
  const baseRate = searchParams.get("baseRate") ?? "USD";
  const quoteRate = searchParams.get("quoteRate") ?? "EUR";
  const moneyRate = searchParams.get("amount") ?? "1";
  //BaseRate =selected
  const [selected, setSelected] = useState<string>(baseRate);
  //QuoteRate = selected2
  const [selected2, setSelected2] = useState<string>(quoteRate);
  //Chart period
  const [time, setTime] = useState<ChartRange>("1W");
  //Send Money
  const [money, setMoney] = useState<number>(+moneyRate);
  // Tab selector
  const [active, setActive] = useState("history");

  const [favorites, setFavorites] = useLocalStorage<Pairs>("favorites", [
    { base: "USD", quote: "EUR" },
  ]);
  //Sync search params
  const [logs, setLogs] = useLocalStorage<LogsItems>("logs", []);
  const [dark, SetDark] = useState<boolean>(true);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  //Sync Params with URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("baseRate", selected);
    params.set("quoteRate", selected2);
    params.set("amount", money.toString());

    router.replace(`?${params.toString()}`, { scroll: false });
  }, [selected, selected2, money, router]);
  // Rate to Calculate
  const rate = useMemo(
    () => ({ base: selected, quotes: selected2, time }) as Rates,
    [selected, selected2, time],
  );

  //Now CET date
  const formatted = formatBerlinTime();

  //today USD  banner rates
  const { data: todayrates, error, isPending, isError } = useBaseRates("USD");

  //The Choosen rate
  const {
    data,
    isPending: ratesLoading,
    isError: isRatesError,
  } = useQuery({
    queryKey: ["rates", rate],
    queryFn: () => compareRate(rate.time, rate),
  });

  //Setting for Times
  const rates = useMemo(() => {
    if (!data) return [];

    if (rate.time === "1D") {
      return data.slice(-2);
    } else if (rate.time === "5Y" || rate.time === "1Y") {
      return downsample(data, 180);
    } else {
      return data;
    }
  }, [data, rate.time]);

  //Changes
  const changes = useMemo<Changes>(() => {
    if (ratesLoading || rates.length === 0) {
      return {
        open: 0,
        last: 0,
        change: 0,
        percent: 0,
      };
    }

    const first = rates[0].rate;
    const last = rates[rates.length - 1].rate;
    const percent = first !== 0 ? ((last - first) / first) * 100 : 0;

    return {
      open: first,
      last,
      change: last - first,
      percent,
    };
  }, [ratesLoading, rates]);

  //Unique  years ticks for chart display 3y and 5y
  const ticks = useMemo(() => {
    if (!ratesLoading) {
      if (rate.time !== "3Y" && rate.time !== "5Y") return undefined;

      const seen = new Set<number>();

      return rates
        .filter((item: ExchangeRate) => {
          const year = new Date(item.date).getUTCFullYear();

          if (seen.has(year)) return false;
          seen.add(year);
          return true;
        })
        .map((item: ExchangeRate) => item.date);
    }
  }, [rate, rates, ratesLoading]);

  //Reset function
  const reset = () => {
    setSelected("USD");
    setSelected2("EUR");
    setMoney(1);
    setTime("1W");
    setActive("history");
    router.replace("/");
  };

  return (
    <Suspense fallback={<div role="status">Loading...</div>}>
      <a href="#main-content" className="skip-link">Skip to currency converter</a>
      <Header
        reset={reset}
        isPending={isPending}
        isError={isError}
        error={error}
        todayrates={todayrates ?? []}
        setDark={SetDark}
        dark={dark}
      />
      <main id="main-content" tabIndex={-1} className="  dark:bg-neutral-900 bg-bg relative min-h-screen flex flex-col items-center w-full mx-auto gap-4 sm:p-6 px-2 py-6">
        <TopCompareBar
          selected={selected}
          setSelected={setSelected}
          selected2={selected2}
          setSelected2={setSelected2}
          ratesLoading={ratesLoading}
          changes={changes}
          rate={rate}
          money={+money}
          setMoney={setMoney}
          favorites={favorites}
          setFavorites={setFavorites}
          setLogs={setLogs}
          isRatesError={isRatesError}
        />

        <NavBar
          logs={logs}
          setActive={setActive}
          active={active}
          favorites={favorites}
        />

        <>
          <div
            className="w-full flex items-center-center flex-col"
            id="history-panel"
            role="tabpanel"
            tabIndex={0}
            aria-labelledby="history-tab"
            hidden={active !== "history"}
          >
            <ChangeBar rate={rate} setTime={setTime} changes={changes} unavailable={ratesLoading || isRatesError || !rates.length} />
            <div className="dark:bg-neutral-900 bg-surface rounded-3xl  h-fit mx-auto max-w-6xl  w-full border border-gray-300 dark:border-gray-800  sm:p-5 p-3 shadow-xl text-text dark:text-amber-200">
              <div className="flex justify-between">
                <h2 className="text-preset-3-medium  tracking-wider text-text dark:text-white">
                  {rate.base}/{rate.quotes}
                </h2>

                <div className="dark:text-zinc-300 text-text ml-4 text-preset-5 flex  gap-3 items-center">
                  {ratesLoading || isRatesError || !rates.length ? "Unavailable" : changes.last}
                  <div className="size-1 rounded-full bg-zinc-300" />
                  {formatted}
                </div>
              </div>
              {ratesLoading ? (
                <span role="status" className="flex h-[20rem] flex-col items-center-safe justify-center">
                  {" "}
                  <Image
                    src="/spinner.png"
                    alt=""
                    aria-hidden="true"
                    width={160}
                    height={160}
                    className="animate-spin"
                  />
                  <span className="sr-only">Loading historical exchange rates</span>
                </span>
              ) : isRatesError ? (
                <p className="text-center">Historical rates could not be loaded.</p>
              ) : rates.length === 0 ? (
                <p role="status" className="text-center">No historical exchange rates available.</p>
              ) : (
                <>
                  <Chart dark={dark} ticks={ticks} data={rates} range={rate.time} />
                  <details className="mt-3 text-text dark:text-neutral-200">
                    <summary className="cursor-pointer w-fit underline text-preset-4">View chart data</summary>
                    <table className="w-full mt-3 text-left text-preset-4">
                      <caption className="sr-only">Historical exchange rates: {rate.base} to {rate.quotes}, {rate.time}</caption>
                      <thead><tr><th scope="col">Date (UTC)</th><th scope="col">Rate</th></tr></thead>
                      <tbody>
                        {rates.map((item: ExchangeRate) => (
                          <tr key={item.date}>
                            <th scope="row" className="font-normal py-1"><time dateTime={item.date}>{item.date}</time></th>
                            <td>{item.rate}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                </>
              )}
            </div>
          </div>
        </>

        <div
          className="w-full flex justify-center"
          id="compare-panel"
          role="tabpanel"
            tabIndex={0}
          aria-labelledby="compare-tab"
          hidden={active !== "compare"}
        >
          <CompareBottom
            setFavorites={setFavorites}
            money={+money}
            rate={rate}
            favorites={favorites}
            selected={selected}
          />
        </div>

        <div
          className="w-full flex justify-center"
          id="favorites-panel"
          role="tabpanel"
            tabIndex={0}
          aria-labelledby="favorites-tab"
          hidden={active !== "favorites"}
        >
          <Favorite setFavorites={setFavorites} favorites={favorites} />
        </div>

        <div
          className="w-full flex justify-center"
          id="log-panel"
          role="tabpanel"
            tabIndex={0}
          aria-labelledby="log-tab"
          hidden={active !== "log"}
        >
          <Logs dark={dark} logs={logs ?? []} setLogs={setLogs} />
        </div>
      </main>
      <Footer />
    </Suspense>
  );
}
