import { timeAgo } from "../utils/timeAgo";

type LogsRowProps = {
  dark: boolean;
  quote: string;
  base: string;
  amount: number;
  rate: number;
  date: Date;
  index: number;
  onRemove: () => void;
};

export function LogsRow({
  onRemove,
  quote,
  base,
  amount,
  rate,
  date,
  index,
  dark,
}: LogsRowProps) {
  return (
    <li className="flex items-center justify-between rounded-2xl shadow-lg dark:bg-[#1e1e1f] bg-surface-2 sm:px-5 px-1 py-4 transition ">
      {/* Left */}
      <div className="flex items-center sm:gap-3 gap-1">
        <time dateTime={new Date(date).toISOString()} className="dark:text-neutral-200 text-text-secondary text-preset-4">
          <span aria-hidden="true">{timeAgo(date)}</span>
          <span className="sr-only">{new Date(date).toLocaleString("en-GB")}</span>
        </time>
        <h3 className="flex items-center gap-1 text-preset-4 tracking-widest text-text dark:text-white">
          {base}
          <img className="w-3" src="/images/icon-arrow-right.svg" alt="" />
          {" "}<span className="sr-only">to </span>
          {quote}
        </h3>
      </div>

      {/* Right */}
      <div className="flex items-center sm:gap-6 gap-1">
        <div className="text-right grid sm:grid-cols-2 grid-cols-1 sm:gap-4 gap-1 place-content-center place-items-center">
          <div className=" break-all sm:text-preset-3 text-preset-5 dark:text-white text-text">
            <span className="sr-only">Sent {base}: </span>{amount.toFixed(2)}
          </div>
          <div className=" sm:text-preset-3 text-preset-5 text-lime-700 dark:text-lime-400">
            <span className="sr-only">Received {quote}: </span>{rate.toFixed(2)}
          </div>
        </div>

        <button
          type="button"
          aria-label={`Delete conversion ${index + 1}: ${amount.toFixed(2)} ${base} to ${rate.toFixed(2)} ${quote}`}
          onClick={onRemove}
          className={`hover:cursor-pointer flex h-11 w-11 items-center justify-center rounded-xl border transitionborder-zinc-700 dark:text-zinc-400 text-text hover:border-zinc-500`}
        >
          <img
            className="w-5"
            src={`/images/icon-delete${dark ? "-filled" : ""}.svg`}
            alt=""
          />
        </button>
      </div>
    </li>
  );
}
