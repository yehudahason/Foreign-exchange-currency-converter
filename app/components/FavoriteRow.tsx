import { StarIcon } from "@heroicons/react/24/solid";
import { formatSigned } from "../utils/formatSigned";

type CompareRowProps = {
  choosenRate?: number;
  fbase: string;
  fquote: string;
  percentChange?: number;
  loading: boolean;
  onRemove: () => void;
};

export function FavoriteRow({
  fbase,
  fquote,
  choosenRate,
  percentChange,
  onRemove,
  loading,
}: CompareRowProps) {
  return (
    <li className="flex items-center justify-between rounded-2xl shadow-lg dark:bg-[#1e1e1f] bg-surface-2 sm:px-5 px-1 py-4 transition hover:border-zinc-700">
      {/* Left */}
      <div className="flex items-center gap-2">
        <h3 className="flex items-center gap-2 text-preset-4 tracking-widest text-text dark:text-white">
          {fbase}
        <img
          className="w-3"
          src="/images/icon-arrow-right.svg"
          alt=""
          aria-hidden="true"
        />
          {" "}<span className="sr-only">to </span>{fquote}
        </h3>
      </div>

      {/* Right */}
      <div className="flex items-center sm:gap-6 gap-3">
        <div className="text-right mr-4">
          {choosenRate === undefined || percentChange === undefined ? (
            <p className="text-text-secondary dark:text-zinc-400">{loading ? "Loading…" : "Rate unavailable"}</p>
          ) : (<>
          <div
            className="mt-1 break-all text-right text-preset-3 dark:text-white text-text"
          >
            <span className="sr-only">Exchange rate: 1 {fbase} equals </span>{choosenRate.toPrecision(4)}<span className="sr-only"> {fquote}</span>
          </div>
          <span
            className={`flex gap-1 items-center justify-end text-preset-4 mt-2 text-right    ${percentChange >= 0 ? " dark:text-green-500 text-green-700" : "dark:text-red-500 text-red-700"}`}
          >
            <img
              src="/images/chevron-down.svg"
              alt=""
              aria-hidden="true"
              className={`max-w-5 ${percentChange >= 0 ? "rotate-180 green" : "red"}`}
            />
            <span>
              {formatSigned(+percentChange.toFixed(3))}%
            </span>
          </span>
          </>)}
        </div>

        <button
          type="button"
          aria-label={`Remove ${fbase} to ${fquote} from favorites`}
          onClick={onRemove}
          className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1e1e1f] flex hover:cursor-pointer h-11 w-11 items-center justify-center rounded-xl border transition border-lime-700 text-lime-700 dark:border-lime-400 dark:text-lime-400`}
        >
          <StarIcon aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
}
