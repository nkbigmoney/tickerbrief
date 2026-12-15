/** One share in today's biggest moves. `pct` is the day's change in percent (12.5 means +12.5%). Prices are in US dollars. */
export type Mover = { symbol: string; name: string; price: number; pct: number };
export type Movers = { up: Mover[]; down: Mover[] };

/** Shares under this price are left out: the raw lists are otherwise full of penny stocks. */
export const MOVER_MIN_PRICE = 5;
/** How many rises and how many falls are shown. */
export const MOVER_COUNT = 5;

const SYMBOL = /^[A-Z]{1,5}$/;

/** The New York Stock Exchange and Nasdaq only: no over-the-counter shares, no NYSE American or Arca listings. */
function mainExchange(exchange: string): boolean {
  return exchange === "NYSE" || exchange.startsWith("NASDAQ");
}

function toNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim()) return Number(v.replace(/[%+,\s]/g, ""));
  return NaN;
}

/**
 * The provider's list of biggest rises or falls, cleaned: main US exchanges only, $5 or more,
 * no duplicates, no impossible moves, sorted biggest first.
 */
export function pickMovers(raw: unknown, direction: "up" | "down", limit = MOVER_COUNT): Mover[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Mover[] = [];
  for (const r of raw) {
    if (typeof r !== "object" || r === null) continue;
    const o = r as Record<string, unknown>;
    const symbol = typeof o.symbol === "string" ? o.symbol.trim().toUpperCase() : "";
    const exchange = typeof o.exchange === "string" ? o.exchange.trim().toUpperCase() : "";
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 120) : "";
    const price = toNum(o.price);
    const pct = toNum(o.changesPercentage);
    if (!SYMBOL.test(symbol) || !mainExchange(exchange) || !name || seen.has(symbol)) continue;
    if (!(price >= MOVER_MIN_PRICE) || !Number.isFinite(pct)) continue;
    if (direction === "up" ? !(pct > 0) : !(pct < 0 && pct > -100)) continue;
    // A one-day rise of more than 1,000% is almost always a data error or a share consolidation.
    if (pct > 1000) continue;
    seen.add(symbol);
    out.push({ symbol, name, price, pct });
  }
  out.sort((a, b) => (direction === "up" ? b.pct - a.pct : a.pct - b.pct));
  return out.slice(0, limit);
}

/** "+12.4%" or "−3.1%", with a true minus sign. */
export function fmtMove(pct: number): string {
  return `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct).toFixed(1)}%`;
}
