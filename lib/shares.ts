import type { YearRow } from "./types";

/**
 * Per-share figures only mean something next to a share price when both count the same thing.
 * Three things break that:
 *  - a stock split that an older report has not been restated for,
 *  - a split since the latest report,
 *  - shares quoted in a different unit from the one the report counts
 *    (US-listed foreign shares that each stand for several ordinary shares, or a second share class).
 * alignShares() re-expresses every year's share count and profit per share in today's quoted shares.
 */

/** Counts further apart than this are measuring different things, not drifting with buybacks or new shares. */
const APART = 1.6;
/** The smallest year-to-year jump worth testing as a split (a 3-for-2 split with some buying back). */
const JUMP = 1.35;
/** Split ratios companies actually use. A jump near one of these is snapped to it. */
const RATIOS = [1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50, 100];

/** The share count behind a year's figures: as reported, or failing that implied by profit and profit per share. */
function countOf(y: YearRow): number | null {
  if (y.shares !== undefined && Number.isFinite(y.shares) && y.shares > 0) return y.shares;
  // Profit per share is rounded to cents, so a tiny figure gives a wild share count. Skip those.
  if (Math.abs(y.eps) >= 0.1 && y.netIncome !== 0 && Math.sign(y.eps) === Math.sign(y.netIncome)) return y.netIncome / y.eps;
  return null;
}

/**
 * The standard ratio a jump most likely is, allowing for a year of buying back or issuing shares on top.
 * Null when it is not close to any of them.
 */
function standardRatio(jump: number): number | null {
  for (const r of RATIOS) {
    for (const f of [r, 1 / r]) {
      const off = jump / f;
      if (off >= 0.9 && off <= 1.06) return f;
    }
  }
  return null;
}

/**
 * A split multiplies the share count without any money changing hands. Selling new shares, or
 * paying for a takeover with them, shows up as a jump in what shareholders own; buying shares
 * back shows up as a drop. So a jump in the count with no matching move in equity is a split.
 */
function isSplit(before: YearRow, after: YearRow, jump: number): boolean {
  const base = Math.max(Math.abs(before.equity), 0.1 * Math.abs(before.totalAssets));
  // Without a balance sheet there is nothing to test against: only trust the textbook ratios.
  if (!(base > 0)) return (jump >= 1.8 || jump <= 1 / 1.8) && standardRatio(jump) !== null;
  // What the change in equity leaves unexplained after profit and dividends.
  const unexplained = after.equity - before.equity - after.netIncome + (after.dividendsPaid ?? 0);
  if (jump > 1) {
    const raised = unexplained + (after.buybacks ?? 0);
    // A 3-for-2 split looks most like a share sale, so it has to clear a higher bar.
    return raised <= (jump < 1.8 ? 0.15 : 0.3) * base;
  }
  const retired = Math.max(after.buybacks ?? 0, -unexplained);
  return retired <= 0.3 * base;
}

/**
 * Returns the same years with `shares` and `eps` in today's quoted shares.
 * `price` and `marketCap` are today's, in the same currency as each other.
 * Years are oldest first. Nothing changes when the figures already agree, which is the usual case.
 */
export function alignShares(years: YearRow[], price: number, marketCap: number): YearRow[] {
  const counts = years.map(countOf);
  let latest = counts.length - 1;
  while (latest >= 0 && counts[latest] === null) latest--;
  if (latest < 0) return years;

  // 1. Today's quoted shares against the latest report.
  let factor = 1;
  if (price > 0 && marketCap > 0) {
    const ratio = marketCap / price / (counts[latest] as number);
    if (Number.isFinite(ratio) && (ratio >= APART || ratio <= 1 / APART)) factor = ratio;
  }

  // 2. Walk back through the years looking for splits the older reports were never restated for.
  const factors = years.map(() => factor);
  let newer = latest;
  for (let i = latest - 1; i >= 0; i--) {
    const count = counts[i];
    if (count !== null) {
      const jump = (counts[newer] as number) / count;
      if ((jump >= JUMP || jump <= 1 / JUMP) && isSplit(years[i], years[newer], jump)) factor *= standardRatio(jump) ?? jump;
      newer = i;
    }
    factors[i] = factor;
  }

  if (factors.every((f) => f === 1)) return years;
  return years.map((y, i) => {
    const f = factors[i];
    if (f === 1) return y;
    return { ...y, eps: y.eps / f, ...(y.shares !== undefined ? { shares: y.shares * f } : {}) };
  });
}
