"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useRecent } from "@/lib/recent";
import type { Suggestion } from "@/lib/search";

const PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

type Option = Suggestion & { recent?: boolean };

/**
 * Search by ticker or company name. Clicking the empty box shows recently viewed companies;
 * typing shows suggestions. Arrow keys move, Enter opens, Escape closes.
 */
export function TickerSearch({ showRecent = true, palette = false, onGo }: { showRecent?: boolean; palette?: boolean; onGo?: () => void }) {
  const router = useRouter();
  const listId = useId();
  const { items: recent, clear } = useRecent();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  // In the pop-up the list is part of the panel, so it starts open and stays open.
  const [open, setOpen] = useState(palette);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);

  const query = value.trim();
  const options: Option[] = query ? results : showRecent ? recent.map((r) => ({ symbol: r.symbol, name: r.name, recent: true })) : [];
  const listOpen = open && (options.length > 0 || (query.length > 0 && !searching));

  // Ask the server for suggestions a moment after typing stops.
  useEffect(() => {
    if (!query) {
      setResults([]);
      setSearching(false);
      return;
    }
    const n = ++seq.current;
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { headers: { accept: "application/json" } });
        const json = (await res.json().catch(() => null)) as { results?: Suggestion[] } | null;
        if (n !== seq.current) return;
        const list = Array.isArray(json?.results) ? json.results : [];
        setResults(list);
        // Highlight the exact ticker if it is there, otherwise the best match.
        const exact = list.findIndex((s) => s.symbol === query.toUpperCase());
        setActive(list.length ? (exact >= 0 ? exact : 0) : -1);
      } catch {
        if (n === seq.current) setResults([]);
      } finally {
        if (n === seq.current) setSearching(false);
      }
    }, 220);
    return () => window.clearTimeout(t);
  }, [query]);

  const go = (symbol: string) => {
    setOpen(false);
    onGo?.();
    router.push(`/company/${encodeURIComponent(symbol)}`);
  };

  const submit = () => {
    const pick = options[active];
    if (listOpen && pick) return go(pick.symbol);
    const t = query.toUpperCase();
    if (!t) return setError("Type a company name or a ticker like AAPL.");
    if (PATTERN.test(t)) return go(t);
    setError(searching ? "Still searching…" : "No company found by that name. Try its ticker, like AAPL.");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
      className={palette ? "palette-form" : undefined}
    >
      <div className="searchbox">
      <div className="search">
        <input
          className="input find"
          data-search={palette ? undefined : true}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
            setOpen(true);
            setActive(-1);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            if (!palette) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              if (!options.length) return;
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((i) => (i + step + options.length) % options.length);
            } else if (e.key === "Escape" && !palette) {
              setOpen(false);
            }
          }}
          placeholder="Apple or AAPL"
          role="combobox"
          aria-label="Company name or ticker symbol"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={listOpen && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={`${listId}-err`}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
        <button className="btn" type="submit">{palette ? "Open" : "Read the brief"}</button>
      </div>
      {listOpen ? (
        <div className="suggest">
          {!query ? (
            <div className="suggest-head">
              <span>Recently viewed</span>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={clear}>Clear</button>
            </div>
          ) : null}
          <ul id={listId} role="listbox" aria-label={query ? "Suggestions" : "Recently viewed"}>
            {options.map((o, i) => (
              <li
                key={o.symbol}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? "on" : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(o.symbol)}
              >
                {o.recent ? (
                  <svg className="suggest-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
                ) : null}
                <b>{o.symbol}</b>
                <span>{o.name}</span>
              </li>
            ))}
          </ul>
          {query && !searching && options.length === 0 ? (
            <p className="suggest-empty">
              {PATTERN.test(query.toUpperCase()) ? `No matches. Press Enter to try the ticker ${query.toUpperCase()}.` : "No companies match that name."}
            </p>
          ) : null}
        </div>
      ) : null}
      </div>
      <p className="err" id={`${listId}-err`} role="alert">{error}</p>
    </form>
  );
}
