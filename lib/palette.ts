import type { Suggestion } from "./search";

/** A page the search pop-up can jump to when its name is typed. */
export type PageLink = { id: "compare" | "dashboard" | "portfolio" | "glossary" | "settings"; label: string; hint: string; href: string; words: readonly string[] };

export const PAGE_LINKS: readonly PageLink[] = [
  { id: "compare", label: "Compare", hint: "Put two to four companies side by side", href: "/compare", words: ["compare", "cmp", "vs", "versus"] },
  { id: "dashboard", label: "Dashboard", hint: "Search and your watchlist", href: "/dashboard", words: ["dashboard", "home", "watchlist"] },
  { id: "portfolio", label: "Portfolio", hint: "Your holdings and how they are spread", href: "/portfolio", words: ["portfolio", "holdings"] },
  { id: "glossary", label: "Glossary", hint: "Every term in plain English", href: "/glossary", words: ["glossary", "terms", "words", "dictionary"] },
  { id: "settings", label: "Settings", hint: "Currency, theme and what you see", href: "/settings", words: ["settings", "preferences", "theme", "currency"] },
];

/** The compare page shows at most this many companies. */
export const COMPARE_MAX = 4;

/**
 * Pages whose name the typed text spells or is starting to spell. Three letters are needed
 * for a partial match, so the first letters of a company's name do not bring up pages.
 */
export function matchPages(query: string): PageLink[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return PAGE_LINKS.filter((p) => p.words.some((w) => w === q || (q.length >= 3 && w.startsWith(q))));
}

/** "compare apple, ko" gives "apple, ko". Null when the text is not the compare command followed by a space. */
export function compareCommand(value: string): string | null {
  const m = value.match(/^\s*(?:compare|cmp|vs|versus)[\s:]+(.*)$/i);
  return m ? m[1] : null;
}

/** Splits "apple, ko, mic" into the names that are finished and the one still being typed. Commas, semicolons and "vs" all separate. */
export function splitNames(text: string): { done: string[]; rest: string } {
  const parts = text.split(/[,;\n]|\s+(?:vs\.?|versus)\s+/i);
  const rest = parts.pop() ?? "";
  return { done: parts.map((s) => s.trim()).filter(Boolean), rest: rest.replace(/^\s+/, "") };
}

/** Short enough to be a ticker the search did not list (like BRK.B), but not a misspelt name like "microsft". */
const LOOKS_LIKE_TICKER = /^[A-Z]{1,5}([.-][A-Z]{1,2})?$/;

/** The company a typed name most likely means: its exact ticker, else the best suggestion, else the text itself if it looks like a ticker. */
export function resolveName(text: string, results: Suggestion[]): { symbol: string; name: string } | null {
  const t = text.trim().toUpperCase();
  const hit = results.find((r) => r.symbol === t) ?? results[0];
  if (hit) return { symbol: hit.symbol, name: hit.name };
  return LOOKS_LIKE_TICKER.test(t) ? { symbol: t, name: t } : null;
}

/** The compare page's address for these tickers, or null with fewer than two different ones. */
export function compareLink(symbols: string[]): string | null {
  const unique = [...new Set(symbols)].slice(0, COMPARE_MAX);
  return unique.length >= 2 ? `/compare?t=${unique.map(encodeURIComponent).join(",")}` : null;
}
