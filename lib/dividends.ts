import { fmtMoney, fmtPct, fmtPrice } from "./format";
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
  // Only when the dividend and the share price are in the same currency.
  const sameMoney = (c.priceCurrency ?? c.currency) === c.currency;
  const yld = sameMoney && c.price > 0 && latest.perShare > 0 ? latest.perShare / c.price : null;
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
    // The most recent year it did pay, not the oldest one on record.
    const lastPaid = [...years].reverse().find((y) => y.perShare > 0) ?? first;
    parts.push(`${who} paid no dividend in ${latest.year}, after paying ${price(lastPaid.perShare)} per share in ${lastPaid.year}.`);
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

export type PayoutYear = { year: string; dividends: number; buybacks: number };

export type PayoutView = {
  /** Oldest first; only years that have a cash flow statement. */
  years: PayoutYear[];
  latest: PayoutYear & { total: number };
  /** The latest year's total as a share of that year's profit. Null when there was no profit. */
  ofProfit: number | null;
  /** How the number of shares moved across the years shown, e.g. -0.12 for 12% fewer. Null when unknown. */
  shareChange: { since: string; change: number } | null;
  here: string;
};

/**
 * Cash handed back to shareholders: dividends plus money spent buying back the company's own shares.
 * Returns null when the company bought nothing back in any year, since the dividend view already covers that.
 */
export function buildPayouts(c: CompanyData): PayoutView | null {
  const rows = c.years.filter((y) => y.buybacks !== undefined && Number.isFinite(y.buybacks));
  if (!rows.length || rows.every((y) => !(y.buybacks as number > 0))) return null;
  const years: PayoutYear[] = rows.map((y) => ({ year: y.year, dividends: y.dividendsPaid ?? 0, buybacks: y.buybacks as number }));
  const lastRow = rows[rows.length - 1];
  const last = years[years.length - 1];
  const latest = { ...last, total: last.dividends + last.buybacks };
  const who = shortName(c.name);
  const money = (n: number) => fmtMoney(n, c.currency);
  const ofProfit = lastRow.netIncome > 0 && latest.total > 0 ? latest.total / lastRow.netIncome : null;

  const counted = c.years.filter((y) => y.shares !== undefined && y.shares > 0);
  const a = counted[0];
  const b = counted[counted.length - 1];
  const shareChange = a && b && a !== b ? { since: a.year, change: (b.shares as number) / (a.shares as number) - 1 } : null;

  const parts: string[] = [];
  if (latest.buybacks > 0 && latest.dividends > 0) {
    parts.push(`In ${latest.year} ${who} handed ${money(latest.total)} back to its shareholders: ${money(latest.dividends)} as dividends and ${money(latest.buybacks)} spent buying back its own shares.`);
  } else if (latest.buybacks > 0) {
    parts.push(`In ${latest.year} ${who} handed ${money(latest.total)} back to its shareholders, all of it by buying back its own shares.`);
  } else {
    const before = [...years].reverse().find((y) => y.buybacks > 0) as PayoutYear;
    parts.push(`${who} made no share buybacks in ${latest.year}${latest.dividends > 0 ? `, though it paid ${money(latest.dividends)} in dividends` : ""}. Its last one was in ${before.year}, when it spent ${money(before.buybacks)}.`);
  }
  // With no buyback in the latest year, the sentence before this one is about an older buyback,
  // so the dividends are named: "that" would point at the wrong payout.
  const onlyDividends = !(latest.buybacks > 0);
  if (ofProfit !== null) {
    parts.push(
      ofProfit > 1
        ? `${onlyDividends ? "Those dividends were" : "That was"} more than its whole profit for the year (${fmtPct(ofProfit, 0)}), so part of ${onlyDividends ? "them" : "it"} came from savings or borrowing.`
        : `${onlyDividends ? "Those dividends were" : "That was"} ${fmtPct(ofProfit, 0)} of its profit for the year.`,
    );
  } else if (latest.total > 0 && lastRow.netIncome <= 0) {
    parts.push(onlyDividends ? "It paid those dividends in a year when it made a loss." : "It did this in a year when it made a loss.");
  }
  if (shareChange) {
    const pct = fmtPct(Math.abs(shareChange.change));
    parts.push(
      shareChange.change <= -0.01
        ? `Buying back shares leaves fewer of them, so each one left owns a slightly bigger slice of the company. The number of shares is down ${pct} since ${shareChange.since}.`
        : shareChange.change >= 0.01
          ? `Even so, the number of shares is up ${pct} since ${shareChange.since}, because new shares were handed out as well, often as staff pay.`
          : `The number of shares is about the same as in ${shareChange.since}, so the buybacks roughly cancelled out new shares handed out, often as staff pay.`,
    );
  }
  return { years, latest, ofProfit, shareChange, here: parts.join(" ") };
}
