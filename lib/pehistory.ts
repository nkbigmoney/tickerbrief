import { fmtX, joinWords } from "./format";
import { shortName } from "./metrics";
import { priceOn, type PricePoint } from "./prices";
import type { CompanyData } from "./types";

export type PeYear = {
  year: string;
  /** The share price around the end of that financial year, in the display currency. Null when the history does not reach it. */
  price: number | null;
  /** Price divided by that year's profit per share. Null without a price, or when there was no profit. */
  pe: number | null;
  loss: boolean;
};

export type PeHistory = {
  /** Oldest first. */
  years: PeYear[];
  today: number | null;
  low: PeYear;
  high: PeYear;
  here: string;
};

/**
 * Price compared with profit at the end of each financial year, next to today's.
 * Shows whether the price has run ahead of profit or profit has caught up. It describes; it does not judge.
 * `points` are closing prices in the display currency. Returns null with fewer than two usable years.
 */
export function buildPeHistory(c: CompanyData, points: PricePoint[], today: number | null): PeHistory | null {
  const years: PeYear[] = c.years
    .filter((y) => y.ended !== undefined)
    .map((y) => {
      const at = priceOn(points, y.ended as string);
      const loss = !(y.eps > 0);
      return { year: y.year, price: at ? at.p : null, pe: at && !loss ? at.p / y.eps : null, loss };
    });
  const known = years.filter((y) => y.pe !== null);
  if (known.length < 2) return null;
  const low = known.reduce((a, b) => ((b.pe as number) < (a.pe as number) ? b : a));
  const high = known.reduce((a, b) => ((b.pe as number) > (a.pe as number) ? b : a));
  const who = shortName(c.name);
  const x = (n: number | null) => fmtX(n, n !== null && n >= 100 ? 0 : 1);

  const parts: string[] = [];
  parts.push(
    low === high
      ? `At the end of each of these years, a share of ${who} cost about ${x(low.pe)} what it earned in the year.`
      : `At the end of ${low.year}, a share of ${who} cost about ${x(low.pe)} what it earned that year. At the end of ${high.year} it was ${x(high.pe)}.`,
  );
  if (today !== null) {
    parts.push(
      today > (high.pe as number) * 1.02
        ? `Today's ${x(today)} is higher than at any of those year-ends.`
        : today < (low.pe as number) * 0.98
          ? `Today's ${x(today)} is lower than at any of those year-ends.`
          : `Today's ${x(today)} sits inside that range.`,
    );
  }
  const losses = years.filter((y) => y.loss);
  if (losses.length) parts.push(`There is no figure for ${joinWords(losses.map((y) => y.year), "or")}, when there was no profit.`);
  if (c.mixedCurrency) parts.push("The share price and the reports are in different currencies, and every year is converted at today's exchange rate, so the older figures are approximate.");
  parts.push("The figure goes up when the share price climbs faster than profit, and comes down when profit catches up or the price drops. It does not say which happens next.");
  return { years, today, low, high, here: parts.join(" ") };
}
