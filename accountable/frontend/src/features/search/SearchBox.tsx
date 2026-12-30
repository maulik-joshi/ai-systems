import { useEffect, useState } from "react";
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

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    const timer = window.setTimeout(() => {
      void api
        .get<SearchResults>(`/search?q=${encodeURIComponent(trimmed)}`)
        .then(setResults)
        .catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : "Search failed");
        });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [query]);

  function openResult(result: SearchResult, path: string) {
    setQuery("");
    setResults({ organizations: [], contacts: [], deals: [] });
    navigate(`${path}/${result.id}`);
  }

  const hasResults = groups.some(({ key }) => results[key].length > 0);
  return (
    <div className="search-box">
      <label className="sr-only" htmlFor="global-search">
        Search organizations, contacts and deals
      </label>
      <input
        id="global-search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setError("");
        }}
        placeholder="Search organizations, contacts and deals"
        autoComplete="off"
      />
      {query.trim() && (
        <div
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
                  {results[key].map((result) => (
                    <button
                      type="button"
                      className="search-result"
                      key={result.id}
                      role="option"
                      aria-selected={false}
                      onClick={() => openResult(result, path)}
                    >
                      {result.name}
                    </button>
                  ))}
                </section>
              ) : null,
            )}
        </div>
      )}
    </div>
  );
}
