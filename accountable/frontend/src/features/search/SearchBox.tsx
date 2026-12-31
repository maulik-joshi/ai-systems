import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import type { SearchResult, SearchResults } from "./types";

const groups: { key: keyof SearchResults; label: string; path: string }[] = [
  { key: "organizations", label: "Organizations", path: "/organizations" },
  { key: "contacts", label: "Contacts", path: "/contacts" },
  { key: "deals", label: "Deals", path: "/deals" },
];

export function SearchBox() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({
    organizations: [],
    contacts: [],
    deals: [],
  });
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const id = ++requestId.current;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api
        .get<SearchResults>(`/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        .then((nextResults) => {
          if (id === requestId.current) setResults(nextResults);
        })
        .catch((reason: unknown) => {
          if (controller.signal.aborted || id !== requestId.current) return;
          setError(reason instanceof Error ? reason.message : "Search failed");
        });
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, []);

  function openResult(result: SearchResult, path: string) {
    setQuery("");
    setResults({ organizations: [], contacts: [], deals: [] });
    navigate(`${path}/${result.id}`);
  }

  const hasResults = groups.some(({ key }) => results[key].length > 0);
  const options = useMemo(
    () =>
      groups.flatMap(({ key, path }) =>
        results[key].map((result) => ({ result, path })),
      ),
    [results],
  );
  return (
    <div className="search-box" ref={boxRef}>
      <label className="sr-only" htmlFor="global-search">
        Search organizations, contacts and deals
      </label>
      <input
        id="global-search"
        value={query}
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          setError("");
          setResults({ organizations: [], contacts: [], deals: [] });
          setOpen(Boolean(value.trim()));
          setActiveIndex(-1);
        }}
        onFocus={() => {
          if (query.trim()) setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
          } else if (event.key === "ArrowDown" && options.length) {
            event.preventDefault();
            setOpen(true);
            setActiveIndex((index) => (index + 1) % options.length);
          } else if (event.key === "ArrowUp" && options.length) {
            event.preventDefault();
            setOpen(true);
            setActiveIndex(
              (index) => (index - 1 + options.length) % options.length,
            );
          } else if (
            event.key === "Enter" &&
            activeIndex >= 0 &&
            options[activeIndex]
          ) {
            event.preventDefault();
            openResult(options[activeIndex].result, options[activeIndex].path);
          }
        }}
        aria-controls="global-search-results"
        aria-activedescendant={
          activeIndex >= 0 ? `search-result-${activeIndex}` : undefined
        }
        placeholder="Search organizations, contacts and deals"
        autoComplete="off"
      />
      {open && query.trim() && (
        <div
          id="global-search-results"
          className="search-results"
          role="listbox"
          aria-label="Search results"
        >
          {error && <p className="search-empty">{error}</p>}
          {!error && !hasResults && <p className="search-empty">No matches</p>}
          {!error &&
            groups.map(({ key, label, path }) =>
              results[key].length ? (
                <section key={key} aria-label={label}>
                  <p className="search-group">{label}</p>
                  {results[key].map((result) => {
                    const index = options.findIndex(
                      (option) =>
                        option.result.id === result.id && option.path === path,
                    );
                    return (
                      <button
                        type="button"
                        className="search-result"
                        key={result.id}
                        role="option"
                        id={`search-result-${index}`}
                        aria-selected={activeIndex === index}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => openResult(result, path)}
                      >
                        {result.name}
                      </button>
                    );
                  })}
                </section>
              ) : null,
            )}
        </div>
      )}
    </div>
  );
}
