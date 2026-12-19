/**
 * Reads the "positions" or "holdings" CSV file that brokers let you download
 * (Fidelity, Schwab, Vanguard, E*TRADE, Merrill and most others) into holdings.
 * Runs in the browser: the file never leaves the user's computer.
 */

export type Imported = { symbol: string; shares: number; cost: number | null };
export type Skipped = { line: number; text: string; reason: string };
export type ImportResult = { holdings: Imported[]; skipped: Skipped[]; error: string | null };

const SYMBOL = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;
export const MAX_FILE_BYTES = 1_000_000;

/** Splits CSV text into rows of cells. Handles quotes, doubled quotes, CRLF, and tab or semicolon separators. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^﻿/, "");
  const firstLines = body.split(/\r?\n/).slice(0, 20).join("\n");
  const count = (ch: string) => firstLines.split(ch).length - 1;
  const sep = count("\t") > count(",") ? "\t" : count(";") > count(",") ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && body[i + 1] === "\n") i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

const SYMBOL_COLS = ["symbol", "ticker", "tickersymbol", "securitysymbol", "symbolcusip", "instrument", "stocksymbol"];
const SHARE_COLS = ["quantity", "qty", "qtyquantity", "shares", "sharesquantity", "quantityshares", "units", "shareqty", "position"];
const UNIT_COST_COLS = ["averagecostbasis", "averagecost", "avgcost", "avgcostbasis", "costpershare", "costbasispershare", "unitcost", "averageprice", "avgprice", "pricepaid", "purchaseprice", "averagepurchaseprice"];
const TOTAL_COST_COLS = ["costbasistotal", "costbasis", "totalcost", "totalcostbasis", "costbasisdollars", "adjustedcostbasis"];

const find = (header: string[], names: string[]) => {
  const keys = header.map(key);
  for (const n of names) {
    const at = keys.indexOf(n);
    if (at >= 0) return at;
  }
  return -1;
};

/** "$1,234.50", "(12)", "1 234,5" -> a number; blanks and dashes -> null. */
export function parseAmount(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  let s = raw.trim().replace(/[$€£¥\s"']/g, "");
  if (!s || /^(-+|n\/?a|--)$/i.test(s)) return null;
  const negative = /^\(.*\)$/.test(s) || s.startsWith("-");
  s = s.replace(/[()+-]/g, "");
  // "1.234,56" or "1234,5" written the European way.
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^\d+,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? (negative ? -n : n) : null;
}

/** "BRK/B", "brk b", "AAPL*" -> "BRK.B", "BRK.B", "AAPL". Null for anything that is not a stock ticker. */
export function cleanSymbol(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/\*+$/, "").replace(/[/\s]+/g, ".");
  // Brokers list bonds and CDs by their 9-character CUSIP code ("91282CJL6"), which would pass as a ticker.
  // So would a date ("2026-01-15"). A ticker has a letter in it, and is never nine characters ending in a digit.
  if (!/[A-Z]/.test(s) || /^[A-Z0-9]{8}\d$/.test(s)) return null;
  return SYMBOL.test(s) ? s : null;
}

const looksLikeCash = (cells: string[]) =>
  cells.some((c) => /\*\*$/.test(c.trim())) || /cash|money market|pending|total|sweep|core position/i.test(cells.join(" "));

/** Reads a broker's CSV export. Rows for the same ticker in several accounts are added together. */
export function importHoldings(text: string): ImportResult {
  if (text.length > MAX_FILE_BYTES) return { holdings: [], skipped: [], error: "That file is too big. A positions export is usually well under 1 MB." };
  const rows = parseCsv(text);
  const headerAt = rows.slice(0, 30).findIndex((r) => find(r, SYMBOL_COLS) >= 0 && find(r, SHARE_COLS) >= 0);
  if (headerAt < 0) {
    return { holdings: [], skipped: [], error: "Could not find a Symbol column and a Quantity (or Shares) column. Download the positions or holdings export from your broker and try that file." };
  }
  const header = rows[headerAt];
  const iSym = find(header, SYMBOL_COLS);
  const iQty = find(header, SHARE_COLS);
  const iUnit = find(header, UNIT_COST_COLS);
  const iTotal = find(header, TOTAL_COST_COLS);

  const merged = new Map<string, { shares: number; paid: number; costKnown: boolean }>();
  const skipped: Skipped[] = [];
  for (let r = headerAt + 1; r < rows.length; r++) {
    const cells = rows[r];
    if (cells.every((c) => c === "")) continue;
    const line = r + 1;
    const text = cells.filter(Boolean).slice(0, 3).join(", ").slice(0, 60);
    const raw = cells[iSym] ?? "";
    const symbol = cleanSymbol(raw);
    const shares = parseAmount(cells[iQty]);
    if (!symbol || shares === null) {
      // Notes, totals and disclaimers at the bottom of the file are expected; report only rows that look like positions.
      if (raw && (shares !== null || looksLikeCash(cells))) skipped.push({ line, text, reason: looksLikeCash(cells) ? "cash or a total, not a stock" : "not a stock ticker (options, bonds and funds with long codes are left out)" });
      continue;
    }
    if (looksLikeCash(cells) && /\*\*$/.test(raw.trim())) {
      skipped.push({ line, text, reason: "cash or a total, not a stock" });
      continue;
    }
    if (shares <= 0) {
      skipped.push({ line, text, reason: shares < 0 ? "a short position" : "zero shares" });
      continue;
    }
    let unit = iUnit >= 0 ? parseAmount(cells[iUnit]) : null;
    if ((unit === null || unit <= 0) && iTotal >= 0) {
      const total = parseAmount(cells[iTotal]);
      unit = total !== null && total > 0 ? total / shares : null;
    }
    const m = merged.get(symbol) ?? { shares: 0, paid: 0, costKnown: true };
    m.shares += shares;
    if (unit !== null && unit > 0) m.paid += unit * shares;
    else m.costKnown = false;
    merged.set(symbol, m);
  }

  const holdings = [...merged.entries()].map(([symbol, m]) => ({
    symbol,
    shares: +m.shares.toFixed(6),
    cost: m.costKnown && m.paid > 0 ? +(m.paid / m.shares).toFixed(4) : null,
  }));
  return {
    holdings,
    skipped,
    error: holdings.length ? null : "No stock holdings were found in that file.",
  };
}

/**
 * Combines imported holdings with what is already in the portfolio.
 * "add": imported tickers replace matching ones and the rest are kept. "replace": only the imported ones.
 * Anything past the limit is left out and listed in `dropped`.
 */
export function mergeImport<T extends { symbol: string }>(existing: T[], incoming: T[], mode: "add" | "replace", max: number) {
  const base = mode === "replace" ? [] : existing.filter((e) => !incoming.some((i) => i.symbol === e.symbol));
  const all = [...base, ...incoming];
  return { list: all.slice(0, max), dropped: all.slice(max).map((h) => h.symbol) };
}
