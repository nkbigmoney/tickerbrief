/** One closing share price. `d` is an ISO date (YYYY-MM-DD). */
export type PricePoint = { d: string; p: number };

export type PriceRange = "1y" | "5y";

const DAY = 86_400_000;
const time = (d: string) => Date.parse(`${d}T00:00:00Z`);

/**
 * Keep the history small enough to send to the browser: every trading day for the
 * last 13 months, then one point a week (the last close of each week) before that.
 * Bad rows are dropped and the result is sorted oldest first.
 */
export function thinPrices(raw: PricePoint[]): PricePoint[] {
  const clean = raw
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.d) && Number.isFinite(r.p) && r.p > 0)
    .sort((a, b) => a.d.localeCompare(b.d));
  const unique = clean.filter((r, i) => i === 0 || r.d !== clean[i - 1].d);
  if (!unique.length) return [];
  const cut = time(unique[unique.length - 1].d) - 396 * DAY;
  const out: PricePoint[] = [];
  for (let i = 0; i < unique.length; i++) {
    const r = unique[i];
    const t = time(r.d);
    if (t >= cut) {
      out.push(r);
      continue;
    }
    // Weeks counted from a Monday, so each point is the week's last close.
    const week = Math.floor((t / DAY + 3) / 7);
    const next = unique[i + 1];
    if (!next || Math.floor((time(next.d) / DAY + 3) / 7) !== week || time(next.d) >= cut) out.push(r);
  }
  return out;
}

/** The points within the range, counted back from the latest one. */
export function inRange(points: PricePoint[], range: PriceRange): PricePoint[] {
  if (!points.length) return [];
  const last = time(points[points.length - 1].d);
  const from = last - (range === "1y" ? 365 : 5 * 365 + 1) * DAY;
  return points.filter((x) => time(x.d) >= from);
}

/** Change from the first to the last point, e.g. 0.12 for +12%. */
export function priceChange(points: PricePoint[]): number | null {
  if (points.length < 2 || !(points[0].p > 0)) return null;
  return points[points.length - 1].p / points[0].p - 1;
}
