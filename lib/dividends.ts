import { fmtPct, fmtPrice } from "./format";
import { shortName } from "./metrics";
import type { CompanyData, Tone, YearRow } from "./types";

export type DividendYear = { year: string; perShare: number };

export type DividendView = {
  /** False when the company paid nothing in any year we have. */
  pays: boolean;
  /** Oldest first. */
  years: DividendYear[];
  latest: DividendYear | null;
  /** Latest yearly dividend as a share of today's share price. */
  yield: number | null;
  /** Share of the latest year's profit paid out as dividends. */
  payout: number | null;
  /** Yearly growth in the dividend per share across the years shown. */
  growth: number | null;
  /** How many years in a row, counting back from the latest, the dividend per share went up. */
  raises: number;
  grade: string;
  tone: Tone;
  here: string;
  ask: string;
};

/** Dividend per share for one year: total paid divided by the average number of shares. */
export function perShare(y: YearRow): number | null {
  if (y.dividendsPaid === undefined || !Number.isFinite(y.dividendsPaid)) return null;
  if (y.dividendsPaid === 0) return 0;
  return y.shares && y.shares > 0 ? y.dividendsPaid / y.shares : null;
}

/** The latest yearly dividend per share, or null when it is not known. Used for portfolio income. */
export function latestDividendPerShare(years: YearRow[]): number | null {
  for (let i = years.length - 1; i >= 0; i--) {
    const d = perShare(years[i]);
    if (d !== null) return d;
  }
  return null;
}

/**
 * How much the company pays its shareholders each year, per share, and how that has moved.
 * Returns null when the statements say nothing about dividends.
 */
export function buildDividends(c: CompanyData): DividendView | null {
  const years: DividendYear[] = [];
  for (const y of c.years) {
    const d = perShare(y);
    if (d !== null) years.push({ year: y.year, perShare: d });
  }
  if (!years.length) return null;

  const who = shortName(c.name);
  const price = (n: number) => fmtPrice(n, c.currency);
  const latest = years[years.length - 1];
  const lastRow = c.years.find((y) => y.year === latest.year) as YearRow;

  if (years.every((y) => y.perShare === 0)) {
    return {
      pays: false, years, latest, yield: null, payout: null, growth: null, raises: 0,
      grade: "No dividend", tone: "info",
      here: `${who} did not pay a dividend in ${years.length === 1 ? latest.year : `any of the last ${years.length} years`}. Companies that pay nothing usually keep their profit to grow the business, or buy back their own shares.`,
      ask: "If the company keeps its profit, what is it spending it on, and is that paying off?",
    };
  }

  const first = years.find((y) => y.perShare > 0) as DividendYear;
  const span = years.length - 1 - years.indexOf(first);
  const growth = span >= 1 && latest.perShare > 0 ? Math.pow(latest.perShare / first.perShare, 1 / span) - 1 : null;
  let raises = 0;
  for (let i = years.length - 1; i > 0 && years[i].perShare > years[i - 1].perShare * 1.001; i--) raises++;
  const prev = years[years.length - 2];
  const cut = prev !== undefined && latest.perShare < prev.perShare * 0.95;
  const yld = c.price > 0 && latest.perShare > 0 ? latest.perShare / c.price : null;
  const payout = lastRow.netIncome > 0 && lastRow.dividendsPaid ? lastRow.dividendsPaid / lastRow.netIncome : null;

  let grade: string;
  let tone: Tone;
  if (latest.perShare === 0) [grade, tone] = ["Dividend stopped", "caution"];
  else if (cut) [grade, tone] = ["Dividend cut", "caution"];
  else if (raises >= 2) [grade, tone] = ["Growing dividend", "good"];
  else [grade, tone] = ["Steady dividend", "neutral"];

  const parts: string[] = [];
  if (latest.perShare > 0) {
    parts.push(
      `${who} paid about ${price(latest.perShare)} per share in ${latest.year}${yld !== null ? `, which is ${fmtPct(yld)} of today's share price` : ""}.`,
    );
    if (payout !== null) {
      parts.push(
        payout > 1
          ? `That added up to more than its whole profit (${fmtPct(payout, 0)}), so some of it came from savings or borrowing.`
          : `That used ${fmtPct(payout, 0)} of its profit.`,
      );
    } else if (lastRow.netIncome <= 0) {
      parts.push("It paid this despite making a loss that year.");
    }
  } else {
    parts.push(`${who} paid no dividend in ${latest.year}, after paying ${price(first.perShare)} per share in ${first.year}.`);
  }
  if (growth !== null && span >= 2 && latest.perShare > 0) {
    parts.push(
      `Since ${first.year} the dividend per share has ${growth >= 0 ? "grown" : "shrunk"} about ${fmtPct(Math.abs(growth))} a year${raises === years.length - 1 && raises >= 2 ? ", going up every year" : ""}.`,
    );
  }

  const ask =
    payout !== null && payout > 0.9
      ? "With nearly all the profit going out as dividends, what happens to the payment if profit falls?"
      : cut || latest.perShare === 0
        ? "Why was the dividend lowered, and has the company said whether it will come back?"
        : "Is the dividend growing faster or slower than the company's profit?";

  return { pays: true, years, latest, yield: yld, payout, growth, raises, grade, tone, here: parts.join(" "), ask };
}
