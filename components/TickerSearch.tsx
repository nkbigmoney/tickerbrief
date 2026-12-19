"use client";

import { useRouter } from "next/navigation";
import { announceNav } from "@/lib/nav";
import { useEffect, useId, useRef, useState } from "react";
import { useRecent } from "@/lib/recent";
import type { Suggestion } from "@/lib/search";

const PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

type Option = Suggestion & { recent?: boolean };

/**
 * Search by ticker or company name. Clicking the empty box shows recently viewed companies;
 * typing shows suggestions. Arrow keys move, Enter opens, Escape closes.
 */
export function TickerSearch({ showRecent = true }: { showRecent?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const { items: recent, clear } = useRecent();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(-1);
  // Enter was pressed while suggestions were still on their way: open the best one once they arrive.
  const [wantOpen, setWantOpen] = useState(false);
  const seq = useRef(0);

  const query = value.trim();
  const options: Option[] = query ? results : showRecent ? recent.map((r) => ({ symbol: r.symbol, name: r.name, recent: true })) : [];
  const listOpen = open && (options.length > 0 || (query.length > 0 && !searching));

  // Ask the server for suggestions a moment after typing stops.
  useEffect(() => {
    if (!query) {
      seq.current++; // an answer still on its way belongs to text that has since been cleared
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
    const href = `/company/${encodeURIComponent(symbol)}`;
    announceNav(href);
    router.push(href);
  };

  const submit = () => {
    const pick = options[active];
    // Clicking the button takes focus off the box, which closes the list. The highlighted suggestion still counts.
    if (pick && (listOpen || query)) return go(pick.symbol);
    const t = query.toUpperCase();
    if (!t) return setError("Type a company name or a ticker like AAPL.");
    // "nvidia" looks like a ticker too. Wait for the suggestions rather than opening a company called NVIDIA.
    if (searching) {
      setWantOpen(true);
      return setError("Searching…");
    }
    if (PATTERN.test(t)) return go(t);
    setError("No company found by that name. Try its ticker, like AAPL.");
  };

  useEffect(() => {
    if (!wantOpen || searching) return;
    setWantOpen(false);
    setError("");
    submit();
    // Runs when the search settles; submit reads the suggestions from that same render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantOpen, searching]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
    >
      <div className="searchbox">
      <div className="search">
        <input
          className="input find"
          data-search
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
            setOpen(true);
            setActive(-1);
            setWantOpen(false);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              if (!options.length) return;
              const step = e.key === "ArrowDown" ? 1 : -1;
              // With nothing highlighted yet, Up starts from the bottom row and Down from the top.
              setActive((i) => (i < 0 ? (step > 0 ? 0 : options.length - 1) : (i + step + options.length) % options.length));
            } else if (e.key === "Escape") {
              // Dismissing the suggestions means "take what I typed", so nothing stays highlighted.
              setOpen(false);
              setActive(-1);
              setWantOpen(false);
            }
          }}
          placeholder="Apple or AAPL"
          role="combobox"
          aria-label="Company name or ticker symbol"
          aria-expanded={listOpen}
          aria-controls={listOpen ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={listOpen && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={`${listId}-err`}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
        <button className="btn" type="submit">Read the brief</button>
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
                // Only a pointer that actually moves picks a row: one that happens to be resting where the list appears does not.
                onMouseMove={() => { if (active !== i) setActive(i); }}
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
