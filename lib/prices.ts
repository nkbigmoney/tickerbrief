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

/** A date as a number for a chart's time axis, so a month is the same width wherever it falls. */
export const dayMs = (d: string): number => Date.parse(`${d}T00:00:00Z`);

/**
 * Marks for a time axis: the first day of every Nth month between two dates, with N chosen
 * to give at most about `target` marks. Returned as times, to match `dayMs`.
 */
export function monthTicks(from: string, to: string, target = 7): number[] {
  const a = dayMs(from);
  const b = dayMs(to);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return [];
  const first = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)) - 1;
  const last = Number(to.slice(0, 4)) * 12 + Number(to.slice(5, 7)) - 1;
  const step = [1, 2, 3, 6, 12, 24, 60].find((s) => (last - first) / s <= target) ?? 120;
  const out: number[] = [];
  for (let m = first; m <= last; m++) {
    if (m % step !== 0) continue;
    const t = Date.UTC(Math.floor(m / 12), m % 12, 1);
    if (t >= a && t <= b) out.push(t);
  }
  return out;
}

/** Change from the first to the last point, e.g. 0.12 for +12%. */
export function priceChange(points: PricePoint[]): number | null {
  if (points.length < 2 || !(points[0].p > 0)) return null;
  return points[points.length - 1].p / points[0].p - 1;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2022-01-03" becomes "3 Jan 2022". */
export function fmtDay(d: string): string {
  return `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1] ?? ""} ${d.slice(0, 4)}`;
}

/** The time between two dates in everyday words: "9 days", "6 weeks", "7 months", "2.5 years". */
export function spanWords(from: string, to: string): string {
  const days = Math.max(0, Math.round((time(to) - time(from)) / DAY));
  if (days < 14) return `${days} day${days === 1 ? "" : "s"}`;
  if (days < 61) return `${Math.round(days / 7)} weeks`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `${months} months`;
  const years = days / 365.25;
  return `${Number.isInteger(+years.toFixed(1)) ? years.toFixed(0) : years.toFixed(1)} years`;
}

/** The last closing price on or shortly before a date. Null when the history has nothing within `within` days. */
export function priceOn(points: PricePoint[], date: string, within = 10): PricePoint | null {
  let hit: PricePoint | null = null;
  for (const x of points) {
    if (x.d > date) break;
    hit = x;
  }
  return hit && time(date) - time(hit.d) <= within * DAY ? hit : null;
}

export type Fall = {
  /** How far the price fell from the high to the low, e.g. -0.34. */
  drop: number;
  peak: PricePoint;
  trough: PricePoint;
  /** The first close back at the earlier high. Null if the price has not got there yet. */
  recovered: PricePoint | null;
  /** Where the latest price stands against that high, e.g. -0.12. Zero or more once recovered. */
  gap: number;
};

/**
 * The biggest fall from a high to a later low across the history. Older prices are weekly,
 * so a sharp dip that reversed within a week can be understated.
 */
export function biggestFall(points: PricePoint[]): Fall | null {
  if (points.length < 20) return null;
  let peak = points[0];
  let worst: { drop: number; peak: PricePoint; at: number } | null = null;
  points.forEach((x, i) => {
    if (x.p > peak.p) peak = x;
    const drop = x.p / peak.p - 1;
    if (drop < (worst ? worst.drop : 0)) worst = { drop, peak, at: i };
  });
  const w = worst as { drop: number; peak: PricePoint; at: number } | null;
  if (!w || w.drop > -0.02) return null;
  const recovered = points.slice(w.at + 1).find((x) => x.p >= w.peak.p) ?? null;
  return { drop: w.drop, peak: w.peak, trough: points[w.at], recovered, gap: points[points.length - 1].p / w.peak.p - 1 };
}

export type YearRange = {
  low: PricePoint;
  high: PricePoint;
  last: PricePoint;
  /** Where the latest price sits between the year's low (0) and high (1). */
  position: number;
};

/** The lowest and highest close of the last twelve months, and where the latest price sits between them. */
export function yearRange(points: PricePoint[]): YearRange | null {
  const year = inRange(points, "1y");
  if (year.length < 20) return null;
  let low = year[0];
  let high = year[0];
  for (const x of year) {
    if (x.p < low.p) low = x;
    if (x.p > high.p) high = x;
  }
  const last = year[year.length - 1];
  return { low, high, last, position: high.p > low.p ? (last.p - low.p) / (high.p - low.p) : 0.5 };
}

export type Growth = {
  from: PricePoint;
  to: PricePoint;
  /** What one unit of money became, e.g. 2.84. Share price only: dividends are not counted. */
  multiple: number;
  years: number;
  /** The steady yearly change that would give the same result. Null for spans under a year. */
  perYear: number | null;
};

/** What money put in at the start of the history would be worth at the end, on the share price alone. */
export function growthSince(points: PricePoint[]): Growth | null {
  if (points.length < 20) return null;
  const from = points[0];
  const to = points[points.length - 1];
  const years = (time(to.d) - time(from.d)) / (365.25 * DAY);
  if (!(from.p > 0) || !(years > 0.25)) return null;
  const multiple = to.p / from.p;
  return { from, to, multiple, years, perYear: years >= 1 ? Math.pow(multiple, 1 / years) - 1 : null };
}
