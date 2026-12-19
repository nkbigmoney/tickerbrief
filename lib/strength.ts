import type { CompanyData, Tone } from "./types";
import type { Metrics } from "./metrics";

export type StrengthPart = {
  id: string;
  label: string;
  /** Exact points, with fractions. Used for the bars and for comparing measures. */
  points: number;
  max: number;
  /** Whole points to print. Rounded together, so the printed parts always add up to the printed total. */
  shown: number;
};

export type Strength = {
  /** 0 to 100, or null when too few measures could be calculated. */
  score: number | null;
  label: string;
  tone: Tone;
  parts: StrengthPart[];
};

/**
 * Round a list of points to whole numbers that still add up to the rounded total.
 * Rounding each one on its own can be off by one: 7.4 + 3.4 + 4.4 is 15, but 7 + 3 + 4 is 14.
 */
function wholePoints(points: number[]): number[] {
  const out = points.map(Math.floor);
  let left = Math.round(points.reduce((a, b) => a + b, 0)) - out.reduce((a, b) => a + b, 0);
  const byFraction = points.map((p, i) => ({ i, frac: p - Math.floor(p) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of byFraction) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/** 0 at `zero`, 1 at `full`, straight line in between. Works in either direction. */
const ramp = (v: number, zero: number, full: number): number => Math.min(1, Math.max(0, (v - zero) / (full - zero)));

/**
 * "Buy strength": one 0-100 number that rolls the six scorecard measures together
 * at today's share price. Business quality is worth 80 points and price 20.
 * It is a rule-of-thumb summary of past results, not a forecast or a recommendation.
 */
export function buildStrength(c: CompanyData, m: Metrics): Strength {
  const last = c.years[c.years.length - 1];
  const parts: StrengthPart[] = [];
  const add = (id: string, label: string, max: number, share: number) => parts.push({ id, label, max, points: share * max, shown: 0 });

  // Sales growth: shrinking 5% a year scores nothing, growing 15% scores full marks.
  if (m.revenueGrowth !== null) add("growth", "Sales growth", 20, ramp(m.revenueGrowth, -0.05, 0.15));

  // Profit margin: break-even scores nothing, keeping $20 of every $100 scores full marks.
  if (m.netMargin !== null) add("margin", "Profit margin", 20, ramp(m.netMargin, 0, 0.2));

  // Price: paying $12 or less per $1 of profit scores full marks, $45 or more scores nothing.
  if (m.pe !== null) add("pe", "Price for the profit", 20, ramp(m.pe, 45, 12));
  else if (last && last.eps <= 0 && last.revenue > 0) add("pe", "Price for the profit", 20, 0);

  // Debt: no debt scores full marks, debt of 2.5x equity (or negative equity) scores nothing.
  if (last && last.equity <= 0 && last.totalAssets > 0) add("de", "Debt load", 15, 0);
  else if (m.debtToEquity !== null) add("de", "Debt load", 15, ramp(m.debtToEquity, 2.5, 0));

  // Short-term cushion: $0.50 per $1 of bills scores nothing, $2 scores full marks.
  if (m.currentRatio !== null) add("current", "Short-term cushion", 10, ramp(m.currentRatio, 0.5, 2));

  // Return on equity: none scores nothing, 20% scores full marks.
  if (m.roe !== null) add("roe", "Return on equity", 15, ramp(m.roe, 0, 0.2));

  wholePoints(parts.map((p) => p.points)).forEach((n, i) => (parts[i].shown = n));
  if (parts.length < 3) return { score: null, label: "Not enough data", tone: "na", parts };

  const got = parts.reduce((a, p) => a + p.points, 0);
  const max = parts.reduce((a, p) => a + p.max, 0);
  const score = Math.round((got / max) * 100);
  return { score, ...strengthLabel(score), parts };
}

/** The word and colour that go with a 0-100 score. */
export function strengthLabel(score: number): { label: string; tone: Tone } {
  if (score >= 70) return { label: "Strong", tone: "good" };
  if (score >= 50) return { label: "Moderate", tone: "neutral" };
  if (score >= 30) return { label: "Weak", tone: "caution" };
  return { label: "Very weak", tone: "caution" };
}
