/** A search suggestion: enough to show and to open the company's brief. */
export type Suggestion = { symbol: string; name: string; exchange?: string };

/** What a search box may send: letters, digits, spaces and a little punctuation, at most 40 characters. */
export function cleanQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const q = raw.trim().replace(/\s+/g, " ");
  return q.length >= 1 && q.length <= 40 && /^[\p{L}\p{N} .,&'!\-]+$/u.test(q) ? q : null;
}

/** Lower-case, with punctuation turned into spaces, so "Coca-Cola" and "coca cola" compare equal. */
const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9&]+/g, " ").trim();

/**
 * Rank a list of [ticker, name, other names] against what the user typed.
 * Exact ticker first, then ticker starts, then a word of the name starting with the query, then anywhere in the name.
 */
export function rankLocal(query: string, list: readonly (readonly [string, string, string?])[], limit = 8): Suggestion[] {
  const q = fold(query);
  const upper = query.trim().toUpperCase();
  if (!q) return [];
  const scored: [number, number, Suggestion][] = [];
  list.forEach(([symbol, name, aliases = ""], i) => {
    const n = fold(name);
    const words = `${n} ${fold(aliases)}`.split(" ");
    let score = -1;
    if (symbol === upper) score = 0;
    else if (symbol.startsWith(upper)) score = 1;
    else if (n.startsWith(q)) score = 2;
    else if (words.some((w) => w.startsWith(q)) || `${n} ${fold(aliases)}`.includes(` ${q}`)) score = 3;
    else if (q.length >= 3 && n.replace(/ /g, "").includes(q.replace(/ /g, ""))) score = 4;
    if (score >= 0) scored.push([score, i, { symbol, name }]);
  });
  return scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, limit).map((s) => s[2]);
}

/** Join two suggestion lists, dropping repeats of the same ticker. */
export function mergeSuggestions(first: Suggestion[], second: Suggestion[], limit = 8): Suggestion[] {
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const s of [...first, ...second]) {
    if (seen.has(s.symbol)) continue;
    seen.add(s.symbol);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}
