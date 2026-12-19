"use client";

import { usePathname, useRouter } from "next/navigation";
import { announceNav } from "@/lib/nav";
import { useEffect, useId, useRef, useState } from "react";
import { COMPARE_MAX, compareCommand, compareLink, matchPages, resolveName, splitNames, type PageLink } from "@/lib/palette";
import { useRecent } from "@/lib/recent";
import type { Suggestion } from "@/lib/search";

const TICKER = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

/** A company chosen for comparing. A name typed faster than the search answers waits as "finding" until its ticker is known. */
type Pick = { key: number; text: string; symbol: string | null; name: string };
type Row = { kind: "page"; page: PageLink } | { kind: "company"; symbol: string; name: string; recent?: boolean };

/** Suggestions for what was typed. Null when the search could not be reached or refused, which is not the same as "no matches". */
async function lookup(q: string): Promise<Suggestion[] | null> {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { results?: Suggestion[] } | null;
    return Array.isArray(json?.results) ? json.results : null;
  } catch {
    return null;
  }
}

const DOWN = "Search isn't answering right now. Try again in a moment.";

/**
 * The inside of the search pop-up. Type a company to open its brief, a page's name to go there,
 * or "compare" and then two to four companies with commas between them.
 */
export function Palette({ showRecent, onClose }: { showRecent: boolean; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const listId = useId();
  const { items: recent, clear } = useRecent();
  const [mode, setMode] = useState<"search" | "compare">("search");
  const [value, setValue] = useState("");
  const [picks, setPicks] = useState<Pick[]>([]);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [resultsFor, setResultsFor] = useState("");
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(-1);
  const [note, setNote] = useState("");
  const [wantGo, setWantGo] = useState(false);
  const [wantOpen, setWantOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const nextKey = useRef(1);
  const input = useRef<HTMLInputElement>(null);

  const query = value.trim();
  const comparing = mode === "compare";
  const chosen = picks.filter((p) => p.symbol !== null);
  const finding = picks.some((p) => p.symbol === null);
  const full = picks.length >= COMPARE_MAX;

  // Ask the server for suggestions a moment after typing stops.
  useEffect(() => {
    if (!query) {
      seq.current++; // an answer still on its way belongs to text that has since been cleared
      setResults([]);
      setResultsFor("");
      setSearching(false);
      return;
    }
    const n = ++seq.current;
    setSearching(true);
    const t = window.setTimeout(async () => {
      const list = await lookup(query);
      if (n !== seq.current) return;
      setResults(list ?? []);
      setFailed(list === null);
      setResultsFor(query);
      setSearching(false);
    }, 220);
    return () => window.clearTimeout(t);
  }, [query]);

  const taken = new Set(chosen.map((p) => p.symbol));
  const companies: Row[] = (query ? results : showRecent ? recent.map((r) => ({ symbol: r.symbol, name: r.name, recent: true })) : [])
    .filter((c) => !comparing || !taken.has(c.symbol))
    .map((c) => ({ kind: "company", ...c }));
  const pages: Row[] = comparing ? [] : matchPages(query).map((page) => ({ kind: "page", page }));
  const rows = full && comparing ? [] : [...pages, ...companies];

  // The company suggestions on screen are for what is typed now (not for something typed a moment ago).
  const fresh = !query || (!searching && resultsFor === query);
  // Without arrow keys the highlight sits on a page whose whole name was typed, else the exact ticker
  // (so DASH is DoorDash, not the dashboard), else the first row.
  const exactPage = rows.findIndex((r) => r.kind === "page" && r.page.words.includes(query.toLowerCase()));
  const exact = rows.findIndex((r) => r.kind === "company" && r.symbol === query.toUpperCase());
  const fallback = !query || !rows.length ? -1 : exactPage >= 0 ? exactPage : exact >= 0 ? exact : 0;
  const cur = active >= 0 && active < rows.length ? active : fallback;

  const go = (href: string) => {
    onClose();
    announceNav(href);
    router.push(href);
  };

  const addPick = (c: { symbol: string; name: string }) =>
    setPicks((prev) => (prev.some((p) => p.symbol === c.symbol) || prev.length >= COMPARE_MAX ? prev : [...prev, { key: nextKey.current++, text: c.name, symbol: c.symbol, name: c.name }]));

  /** A name that could not be added: say so, and do not go on to compare without it. */
  const miss = (text: string) => {
    setNote(text);
    setWantGo(false);
  };

  /**
   * Adds a typed name. If the search has not answered for it yet, it waits as a chip and fills in when the answer comes.
   * Returns false when the name was turned away straight away.
   */
  const addTyped = (text: string): boolean => {
    const typed = text.trim();
    if (!typed) return true;
    if (picks.length >= COMPARE_MAX) {
      miss(`${COMPARE_MAX} is the most that fit side by side.`);
      return false;
    }
    if (!searching && resultsFor === typed) {
      if (failed) {
        miss(DOWN);
        return false;
      }
      const row = rows[cur];
      const hit = row?.kind === "company" ? row : resolveName(typed, results);
      if (hit) {
        addPick(hit);
        return true;
      }
      miss(`No company found for “${typed}”.`);
      return false;
    }
    const key = nextKey.current++;
    setPicks((prev) => (prev.length >= COMPARE_MAX ? prev : [...prev, { key, text: typed, symbol: null, name: typed }]));
    void lookup(typed).then((list) => {
      const hit = list ? resolveName(typed, list) : null;
      if (!hit) miss(list ? `No company found for “${typed}”.` : DOWN);
      setPicks((prev) =>
        !hit || prev.some((p) => p.symbol === hit.symbol)
          ? prev.filter((p) => p.key !== key)
          : prev.map((p) => (p.key === key ? { ...p, symbol: hit.symbol, name: hit.name } : p)),
      );
    });
    return true;
  };

  const startCompare = () => {
    setMode("compare");
    setNote("");
    // On a company's page, comparing starts with that company.
    const here = pathname.match(/^\/company\/([^/]+)$/);
    const symbol = here ? decodeURIComponent(here[1]).toUpperCase() : "";
    if (TICKER.test(symbol) && !picks.length) addPick({ symbol, name: recent.find((r) => r.symbol === symbol)?.name ?? symbol });
  };

  const change = (raw: string) => {
    let text = raw;
    let nowComparing = comparing;
    setNote("");
    setWantGo(false);
    setWantOpen(false);
    if (!nowComparing) {
      const rest = compareCommand(raw);
      if (rest !== null) {
        startCompare();
        nowComparing = true;
        text = rest;
      }
    }
    if (nowComparing) {
      const { done, rest } = splitNames(text);
      done.forEach(addTyped);
      text = rest;
    }
    setValue(text);
    setActive(-1);
  };

  // Enter in compare mode means "compare these": it waits for any name still being looked up, then goes.
  useEffect(() => {
    if (!wantGo || finding) return;
    setWantGo(false);
    const href = compareLink(chosen.map((p) => p.symbol as string));
    if (href) return go(href);
    setNote((n) => n || (chosen.length === 1 ? "Add one more company to compare." : "Type two companies with a comma between them."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantGo, finding, picks]);

  const choose = (row: Row) => {
    if (row.kind === "page") {
      if (row.page.id !== "compare") return go(row.page.href);
      startCompare();
    } else if (!comparing) {
      return go(`/company/${encodeURIComponent(row.symbol)}`);
    } else {
      addPick(row);
    }
    setValue("");
    setActive(-1);
    input.current?.focus();
  };

  /** Enter outside compare mode: open the highlighted row, or the ticker that was typed. */
  const openBest = () => {
    const row = rows[cur];
    if (row) return choose(row);
    const t = query.toUpperCase();
    if (!t) return setNote("Type a company name or a ticker like AAPL.");
    if (failed) return setNote(DOWN);
    if (/^[A-Z]{1,5}([.-][A-Z]{1,2})?$/.test(t)) return go(`/company/${encodeURIComponent(t)}`);
    setNote("No company found by that name. Try its ticker, like AAPL.");
  };

  // Enter pressed before the suggestions caught up with the typing: open the best match once they arrive.
  useEffect(() => {
    if (!wantOpen || !fresh) return;
    setWantOpen(false);
    openBest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantOpen, fresh]);

  const submit = () => {
    setNote("");
    if (comparing) {
      const row = rows[cur];
      let ok = true;
      if (query) ok = addTyped(query);
      else if (row?.kind === "company") addPick(row);
      setValue("");
      setActive(-1);
      if (ok) setWantGo(true);
      return;
    }
    // A row picked with the arrow keys or a page whose name was typed is opened now; a suggested company waits for fresh results.
    const picked = active >= 0 && active < rows.length ? rows[active] : exactPage >= 0 ? rows[exactPage] : null;
    if (picked) return choose(picked);
    if (!fresh) {
      setNote("Searching…");
      return setWantOpen(true);
    }
    openBest();
  };

  const hint =
    note ||
    (!comparing
      ? "Tip: type compare, then two companies with a comma between them."
      : chosen.length >= COMPARE_MAX
        ? `Press Enter to compare these ${COMPARE_MAX}.`
        : chosen.length >= 2
          ? `Press Enter to compare these ${chosen.length}, or add up to ${COMPARE_MAX - chosen.length} more.`
          : chosen.length === 1
            ? "Add one more company, then press Enter."
            : "Type two companies with a comma between them, like Apple, Coca-Cola.");

  return (
    <form
      className="palette-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="search pal-box" onClick={() => input.current?.focus()}>
        <div className="pal-line">
          {comparing ? <span className="pal-mode">Compare</span> : null}
          {picks.map((p) => (
            <span key={p.key} className={p.symbol ? "pal-pick" : "pal-pick finding"} title={p.symbol ? p.name : undefined}>
              {p.symbol ?? `${p.text}…`}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPicks((prev) => prev.filter((x) => x.key !== p.key))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
              </button>
            </span>
          ))}
          <input
            ref={input}
            className="input find"
            value={value}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (!rows.length) return;
                const step = e.key === "ArrowDown" ? 1 : -1;
                const next = cur < 0 ? (step > 0 ? 0 : rows.length - 1) : (cur + step + rows.length) % rows.length;
                setActive(next);
                // The list scrolls on a short window: keep the highlighted row in sight.
                document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
              } else if (e.key === "Backspace" && value === "" && comparing) {
                e.preventDefault();
                setNote("");
                if (picks.length) setPicks((prev) => prev.slice(0, -1));
                else setMode("search");
              } else if (e.key === "," && comparing && !query && active >= 0 && rows[active]?.kind === "company") {
                e.preventDefault(); // a comma on a highlighted company adds it
                choose(rows[active]);
              }
            }}
            placeholder={!comparing ? "Search a company, or type compare" : picks.length ? (full ? "" : "Add another company") : "Apple, Coca-Cola"}
            role="combobox"
            aria-label={comparing ? "Companies to compare, separated by commas" : "Company name, ticker symbol or page"}
            aria-expanded={rows.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={cur >= 0 ? `${listId}-${cur}` : undefined}
            aria-describedby={`${listId}-hint`}
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
        </div>
        <button className="btn" type="submit">{comparing ? "Compare" : "Open"}</button>
      </div>
      <div className="suggest">
        {!query && rows.length ? (
          <div className="suggest-head">
            <span>Recently viewed</span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { clear(); input.current?.focus(); }}>Clear</button>
          </div>
        ) : null}
        <ul id={listId} role="listbox" aria-label={comparing ? "Companies to add" : "Results"}>
          {rows.map((r, i) => (
            <li
              key={r.kind === "page" ? `page-${r.page.id}` : r.symbol}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === cur}
              className={i === cur ? "on" : undefined}
              onMouseDown={(e) => e.preventDefault()}
              // Only a pointer that actually moves picks a row: one that happens to be resting where the list appears does not.
              onMouseMove={() => { if (cur !== i) setActive(i); }}
              onClick={() => choose(r)}
            >
              {r.kind === "page" ? (
                <>
                  <svg className="suggest-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" /></svg>
                  <b className="pal-page">{r.page.label}</b>
                  <span>{r.page.hint}</span>
                </>
              ) : (
                <>
                  {r.recent ? (
                    <svg className="suggest-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
                  ) : null}
                  <b>{r.symbol}</b>
                  <span>{r.name}</span>
                </>
              )}
            </li>
          ))}
        </ul>
        {query && !searching && rows.length === 0 && !full ? <p className="suggest-empty">No companies match that name.</p> : null}
      </div>
      <p className={note ? "pal-hint warn" : "pal-hint"} id={`${listId}-hint`} role="status">{hint}</p>
    </form>
  );
}
