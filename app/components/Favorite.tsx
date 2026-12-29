import { useLayoutEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { FavoriteRow } from "./FavoriteRow";
import { Pairs } from "../types";
import { useQuery } from "@tanstack/react-query";
import { useToday } from "../utils/useToday";
import { useMemo } from "react";
import { fetchFavoritePairs } from "../fetchMethods/fetchFavoritesPairs";
import { mapFavoritePairs } from "../utils/mapFavoritePairs";

type CompareListProps = {
  favorites: Pairs;
  setFavorites: Dispatch<SetStateAction<Pairs>>;
};
export default function Favorite({
  favorites,
  setFavorites,
}: CompareListProps) {
  const today = useToday();
  const favoritesKey = useMemo(
    () =>
      favorites
        .map(({ base, quote }) => `${base}-${quote}`)
        .sort()
        .join(","),
    [favorites],
  );

  const { data: pairs = [], isPending, isError } = useQuery({
    queryKey: ["favorite-pairs", today, favoritesKey],
    queryFn: () => fetchFavoritePairs(favorites),
    enabled: favorites.length > 0,
    select: mapFavoritePairs,
  });

  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<number | null>(null);

  function removeFavorite(index: number) {
    const { base, quote } = favorites[index];
    pendingFocus.current = index;
    setFavorites((previous) =>
      previous.filter((pair) => pair.base !== base || pair.quote !== quote),
    );
  }

  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("button");
    if (buttons?.length) {
      buttons[Math.min(pendingFocus.current, buttons.length - 1)].focus();
    } else {
      headingRef.current?.focus();
    }
    pendingFocus.current = null;
  }, [favorites]);

  return (
    <section className="rounded-3xl min-h-[11rem] w-full max-w-6xl border border-gray-300 dark:border-gray-800 dark:bg-[#151515] bg-surface sm:p-6 p-2 shadow-lg">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <h2 ref={headingRef} tabIndex={-1} className="flex flex-col gap-2 sm:flex-row">
          <span className=" sm:text-preset-3-medium px-2 text-preset-5 uppercase tracking-[0.3em] text-text dark:text-white">
            Pinned Pairs
          </span>
        </h2>

        <span role="status" aria-atomic="true" className="text-preset-5 uppercase tracking-[0.25em] dark:text-zinc-400 text-text-secondary">
          {favorites.length} Pairs
        </span>
      </div>

      {isError && <p role="alert" className="text-amber-800 dark:text-amber-300 py-2">Failed to load exchange rates. Please try again.</p>}
      {isPending && favorites.length > 0 && <p role="status" className="text-text dark:text-neutral-200 py-2">Loading pinned exchange rates…</p>}
      <ul ref={listRef} aria-label="List of all Choosen favorites" className="space-y-4">
        {favorites.map(({ base, quote }, index) => {
          const item = pairs.find((pair) => pair.base === base && pair.quote === quote);
          return (
            <FavoriteRow
              key={base + quote}
              fbase={base}
              fquote={quote}
              onRemove={() => removeFavorite(index)}
              choosenRate={item?.rate}
              percentChange={item?.percentChange}
              loading={isPending}
            />
          );
        })}
        {favorites.length === 0 && (
          <li className="flex flex-col items-center gap-4">
            <h3 className=" text-center text-preset-3-medium dark:text-neutral-100 text-text">
              No pinned pairs yet
            </h3>
            <p className="max-w-[28rem] text-center text-preset-4 dark:text-gray-400 text-gray-700">
              Pin a pair to track its rate here. Tap the star icon on any
              conversion or comparison row.
            </p>
          </li>
        )}
      </ul>
    </section>
  );
}
