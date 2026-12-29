import {
  useRef,
  useState,
  useEffect,
  useMemo,
  useId,
  useCallback,
} from "react";
import CurrencyList from "./CurrencyList";
import { CurrencyMap } from "../types";

type Props = {
  "aria-label": string;
  selected: string;
  setSelected: (code: string) => void;
  mergeObject: CurrencyMap;
  popularCurrencies: string[];
  othersCurrencies: string[];
  left: boolean;
};

export default function CurrencySelect({
  selected,
  mergeObject,
  popularCurrencies,
  setSelected,
  othersCurrencies,
  left,
  "aria-label": ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const id = useId();
  const searchId = `${id}-currency-search`;
  const listboxId = `${id}-currency-listbox`;

  const normalizedQuery = query.trim().toLowerCase();

  const filterCurrencies = useCallback(
    (currencies: string[]) =>
      currencies.filter((code) => {
        const name = mergeObject[code]?.name?.toLowerCase() ?? "";

        return (
          code.toLowerCase().includes(normalizedQuery) ||
          name.includes(normalizedQuery)
        );
      }),
    [normalizedQuery, mergeObject],
  );

  const itemsP = useMemo(
    () => filterCurrencies(popularCurrencies),
    [popularCurrencies, filterCurrencies],
  );

  const itemsO = useMemo(
    () => filterCurrencies(othersCurrencies),
    [othersCurrencies, filterCurrencies],
  );

  const filtered = useMemo(() => [...itemsP, ...itemsO], [itemsP, itemsO]);

  // Helper to close and reset internal search state
  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setHighlightedIndex(-1);
    setQuery("");
    if (restoreFocus) triggerRef.current?.focus();
  };

  // Helper to open and initialize search state
  const openMenu = (fromEnd = false) => {
    setOpen(true);
    const currentIndex = filtered.indexOf(selected);
    setHighlightedIndex(fromEnd ? filtered.length - 1 : Math.max(currentIndex, 0));
  };

  // Focus input when opened
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  // Scroll active descendant into view
  useEffect(() => {
    if (highlightedIndex >= 0 && filtered[highlightedIndex]) {
      document
        .getElementById(`${listboxId}-option-${filtered[highlightedIndex]}`)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [highlightedIndex, filtered, listboxId]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        closeMenu();
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setHighlightedIndex((i) => filtered.length ? Math.min(i + 1, filtered.length - 1) : -1);
        }
        break;

      case "ArrowUp":
        e.preventDefault();
        if (open) {
          setHighlightedIndex((i) => filtered.length ? Math.max(i - 1, 0) : -1);
        }
        break;

      case "Enter":
        if (open && highlightedIndex >= 0 && filtered[highlightedIndex]) {
          e.preventDefault();
          setSelected(filtered[highlightedIndex]);
          closeMenu(true);
        }
        break;

      case "Escape":
        if (open) {
          e.preventDefault();
          closeMenu(true);
        }
        break;

      // Tab and Shift+Tab use the normal focus order; blur closes the popup.
    }
  };

  const activeDescendantId =
    open && highlightedIndex >= 0 && filtered[highlightedIndex]
      ? `${listboxId}-option-${filtered[highlightedIndex]}`
      : undefined;

  return (
    <div
      ref={containerRef}
      className="min-w-fit relative inline-block"
      onBlur={(event) => {
        if (event.relatedTarget === triggerRef.current ||
            !event.currentTarget.contains(event.relatedTarget as Node | null)) {
          closeMenu();
        }
      }}
    >
      <button
        type="button"
        ref={triggerRef}
        aria-label={`${ariaLabel}: ${selected}, ${mergeObject[selected]?.name ?? selected}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onMouseDown={(event) => { if (open) event.preventDefault(); }}
        onClick={() => (open ? closeMenu(true) : openMenu())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openMenu(event.key === "ArrowUp");
          }
        }}
        className="flex min-w-fit cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-300 bg-surface p-2 dark:border-zinc-700 dark:bg-neutral-800"
      >
        <div className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full">
          <img
            src={`https://flagcdn.com/${mergeObject[selected]?.flag}.svg`}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover"
          />
        </div>

        <span className="w-8 text-preset-4 text-text dark:text-neutral-50">
          {selected}
        </span>

        <img
          src="/images/chevron-down.svg"
          alt=""
          aria-hidden="true"
          className={`h-4 w-4 invert transition dark:invert-0 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`currency-popup absolute top-15 ${
            left ? "z-30 -right-4" : "z-20 -right-4"
          } overflow-x-hidden w-75 rounded-xl border 
          
          border-zinc-700 bg-[#1b1d24] p-2`}
        >
          <label htmlFor={searchId} className="sr-only">
            Search currencies
          </label>

          <input
            ref={inputRef}
            id={searchId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeDescendantId}
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightedIndex(0); // Reset index to top when search query changes
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search currencies..."
            className="w-full rounded border border-zinc-600 bg-transparent px-3 py-3 text-preset-5 text-gray-200 focus:border-gray-400 focus:outline-none"
          />

          <div className="sr-only" role="status" aria-atomic="true">
            {filtered.length === 0
              ? "No matching currencies found."
              : `${filtered.length} currencies available.`}
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label="Currencies"
            className="scrollbar m-0 max-h-80 overflow-y-auto  
            overflow-x-hidden
            pt-2 pb-4"
          >
            {filtered.length === 0 && (
              <li
                role="option"
                aria-selected="false"
                aria-disabled="true"
                className="px-4 py-2 text-gray-400"
              >
                No results found
              </li>
            )}

            {itemsP.length > 0 && (
              <li role="group" aria-label="Popular Currencies">
                <div
                  aria-hidden="true"
                  className="flex justify-between border-b border-gray-700 px-4 py-2 uppercase text-xs font-semibold text-gray-400"
                >
                  <span>Popular</span>
                  <span>{itemsP.length}</span>
                </div>
                <ul role="presentation">
                  <CurrencyList
                    idPrefix={listboxId}
                    items={itemsP}
                    selected={selected}
                    highlightedIndex={highlightedIndex}
                    mergeObject={mergeObject}
                    onSelect={(code) => {
                      setSelected(code);
                      closeMenu(true);
                    }}
                  />
                </ul>
              </li>
            )}

            {itemsO.length > 0 && (
              <li role="group" aria-label="Other Currencies">
                <div
                  aria-hidden="true"
                  className="mt-2 flex justify-between border-b border-gray-700 px-4 py-2 uppercase text-xs font-semibold text-gray-400"
                >
                  <span>Other currencies</span>
                  <span>{itemsO.length}</span>
                </div>
                <ul role="presentation">
                  <CurrencyList
                    idPrefix={listboxId}
                    items={itemsO}
                    startIndex={itemsP.length}
                    selected={selected}
                    highlightedIndex={highlightedIndex}
                    mergeObject={mergeObject}
                    onSelect={(code) => {
                      setSelected(code);
                      closeMenu(true);
                    }}
                  />
                </ul>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
