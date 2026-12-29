import Image from "next/image";

import Times from "./Times";
import { formatSigned } from "../utils/formatSigned";
import type { Changes, Rates } from "../types";
import { ChartRange } from "../types";

type ChangesProps = {
  changes: Changes;
  unavailable: boolean;
  setTime: (time: ChartRange) => void;
  rate: Rates;
};
export default function ChangeBar({ changes, setTime, rate, unavailable }: ChangesProps) {
  return (
    <div className="mb-4 flex lg:flex-row  mx-auto  flex-col lg:items-center items-start  w-full max-w-6xl text-preset-4  dark:text-zinc-300  text-text gap-6 justify-between">
      <dl className="grid grid-cols-2 md:grid-cols-4 lg:w-[70%] uppercase  text-xl w-full px-2  gap-6">
        <div className="flex gap-1   flex-col justify-center items-start dark:bg-zinc-900 bg-surface shadow rounded-xl py-1 px-5">
          <dt> Open </dt>
          <dd>{unavailable ? "—" : changes.open.toFixed(4)}</dd>
        </div>
        <div className="flex gap-1 shadow flex-col justify-center items-start dark:bg-zinc-900 bg-surface rounded-xl py-2 px-5">
          <dt>Last</dt>
          <dd>{unavailable ? "—" : changes.last.toFixed(4)}</dd>
        </div>

        <div className="flex gap-1 shadow flex-col justify-center items-start dark:bg-zinc-900 bg-surface rounded-xl py-2 px-5">
          <dt>Change</dt>
          <dd
            className={`flex w-4 gap-1  text-preset-2 ${changes.change >= 0 ? "dark:text-green-500 text-green-700" : "dark:text-red-500 text-red-700"}`}
          >
            {unavailable ? "—" : formatSigned(+changes.change.toFixed(4))}
          </dd>
        </div>
        <div className="flex gap-1 shadow  min-w-[8.5rem] flex-col justify-center items-start dark:bg-zinc-900 bg-surface rounded-xl py-2 sm:px-4 px-2 ">
          <dt>% CHANGE</dt>

          <dd
            className={`flex text-preset-2 w-6 gap-1  ${changes.change >= 0 ? "dark:text-green-500 text-green-700" : "dark:text-red-500 text-red-700"}`}
          >
            <Image
              src="/images/chevron-down.svg"
              alt=""
              className={`max-w-5 ${changes.change >= 0 ? "rotate-180 green" : "red"}`}
              width={20}
              height={16}
            />
            {unavailable ? "—" : `${formatSigned(+changes.percent.toFixed(4))}%`}
          </dd>
        </div>
      </dl>
      <Times setTime={setTime} rate={rate} />
    </div>
  );
}
