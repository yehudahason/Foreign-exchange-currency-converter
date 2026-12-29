import type { Dispatch, SetStateAction } from "react";
import { StarIcon } from "@heroicons/react/24/solid";
import { StarIcon as StarOutline } from "@heroicons/react/24/outline";
import { Pairs } from "../types";
type CompareRowProps = {
  flag: string;
  code: string;
  name: string;
  amount?: number;
  choosenRate?: number;
  loading: boolean;
  isFavorite: boolean;
  setFavorites: Dispatch<SetStateAction<Pairs>>;
  selected: string;
};

export function CompareBottomRow({
  flag,
  code,
  name,
  choosenRate,
  isFavorite,
  amount,
  loading,
  setFavorites,
  selected,
}: CompareRowProps) {
  const toggleFavorite = (currency: string) => {
    setFavorites((prev) => {
      const exists = prev.some(
        ({ base, quote }) => base === selected && quote === currency,
      );

      return exists
        ? prev.filter(
            ({ base, quote }) => !(base === selected && quote === currency),
          )
        : [...prev, { base: selected, quote: currency }];
    });
  };
  return (
    <div className="flex items-center justify-between rounded-2xl shadow-lg dark:bg-[#1e1e1f] bg-surface-2 sm:px-5 px-1 py-4 transition ">
      {/* Left */}
      <div className="flex items-center sm:gap-4 gap-2">
        <div className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full shadow">
          <img
            src={`https://flagcdn.com/${flag}.svg`}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover "
          />
        </div>

        <div>
          <h3 className="text-preset-4 mb-2 tracking-widest dark:text-white text-text">
            {code}
          </h3>

          <p className=" text-preset-5 overflow-hidden tracking-wide dark:text-zinc-400 text-text-secondary">
            {name}
          </p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center sm:gap-6 gap-1">
        <div className="text-right">
          {amount === undefined || choosenRate === undefined ? (
            <p className="text-text-secondary dark:text-zinc-400">{loading ? "Loading…" : "Rate unavailable"}</p>
          ) : (<>
          <div className="mt-1 break-all text-preset-3 text-text dark:text-white">
            <span className="sr-only">Receive {code}: </span>{amount.toFixed(2)}
          </div>
          <div className="mt-2 text-sm text-text-secondary dark:text-zinc-400">
            <span className="sr-only">Rate per {selected}: </span><span aria-hidden="true">@ </span>{choosenRate.toFixed(2)}
          </div>
          </>)}
        </div>

        <button
          type="button"
          aria-pressed={isFavorite}
          aria-label={`Favorite ${selected} to ${code}`}
          onClick={() => toggleFavorite(code)}
          className={` focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1e1e1f] flex hover:cursor-pointer h-11 w-11 items-center justify-center rounded-xl border transition ${
            isFavorite
              ? "border-lime-700 text-lime-700 dark:border-lime-400 dark:text-lime-400"
              : "border-zinc-500 text-zinc-600 dark:text-zinc-400 hover:border-zinc-500"
          }`}
        >
          {isFavorite ? (
            <StarIcon aria-hidden="true" className="h-5 w-5" />
          ) : (
            <StarOutline aria-hidden="true" className="h-5 w-5" />
          )}
        </button>
      </div>
    </div>
  );
}
