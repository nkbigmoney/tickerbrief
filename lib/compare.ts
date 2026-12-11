import type { PricePoint, PriceRange } from "./prices";

const DAY = 86_400_000;
const time = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** One company's price history, with the colour slot it keeps wherever it appears on the page. */
export type Series = { symbol: string; name: string; slot: number; points: PricePoint[] };

export type Indexed = {
  /** One row per day: the date under `d`, then each ticker's change since the start, in percent. */
  rows: Record<string, number | string>[];
  start: string;
  end: string;
  /** Where each company ended up, biggest rise first. */
  ends: { symbol: string; name: string; slot: number; change: number }[];
};

/**
 * Share prices of different sizes cannot share an axis, so each is turned into its change
 * since a common starting day. Every line then starts at zero on the same date.
 * Returns null unless at least two companies have enough history.
 */
export function indexSeries(series: Series[], range: PriceRange): Indexed | null {
  const usable = series.filter((s) => s.points.length >= 10);
  if (usable.length < 2) return null;
  const end = usable.map((s) => s.points[s.points.length - 1].d).sort().pop() as string;
  const from = time(end) - (range === "1y" ? 365 : 5 * 365 + 1) * DAY;
  const cut = usable
    .map((s) => ({ ...s, pts: s.points.filter((x) => time(x.d) >= from && x.p > 0) }))
    .filter((s) => s.pts.length >= 2);
  if (cut.length < 2) return null;

  // The latest of the first dates, so no line starts part-way across the chart.
  const start = cut.map((s) => s.pts[0].d).sort().pop() as string;
  const dates = [...new Set(cut.flatMap((s) => s.pts.map((x) => x.d)))].filter((d) => d >= start).sort();
  if (dates.length < 2) return null;

  const at = cut.map((s) => {
    let i = 0;
    while (i + 1 < s.pts.length && s.pts[i + 1].d <= start) i++;
    return i;
  });
  const base = cut.map((s, k) => s.pts[at[k]].p);
  const rows = dates.map((d) => {
    const row: Record<string, number | string> = { d };
    cut.forEach((s, k) => {
      // A company with no trade that day keeps its last price.
      while (at[k] + 1 < s.pts.length && s.pts[at[k] + 1].d <= d) at[k]++;
      row[s.symbol] = +((s.pts[at[k]].p / base[k] - 1) * 100).toFixed(2);
    });
    return row;
  });
  const last = rows[rows.length - 1];
  const ends = cut
    .map((s) => ({ symbol: s.symbol, name: s.name, slot: s.slot, change: last[s.symbol] as number }))
    .sort((a, b) => b.change - a.change);
  return { rows, start, end: dates[dates.length - 1], ends };
}

/** A tidy axis: round bounds that contain the data, and evenly spaced ticks between them. */
export function niceScale(min: number, max: number, target = 5): { lo: number; hi: number; ticks: number[] } {
  const span = Math.max(max - min, 1e-9);
  const raw = span / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
}

/**
 * Move labels apart so none overlap: each ends up at least `gap` from its neighbours
 * and inside [top, bottom], as close to where it wanted to be as that allows.
 * Takes and returns positions in the same order.
 */
export function spread(wanted: number[], top: number, bottom: number, gap: number): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  let prev = -Infinity;
  for (const o of order) {
    o.y = Math.max(o.y, top, prev + gap);
    prev = o.y;
  }
  let next = Infinity;
  for (const o of [...order].reverse()) {
    o.y = Math.min(o.y, bottom, next - gap);
    next = o.y;
  }
  const out = new Array<number>(wanted.length);
  for (const o of order) out[o.i] = o.y;
  return out;
}
