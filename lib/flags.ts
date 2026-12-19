import { fmtCount, fmtMoney, fmtPct, joinWords, owned } from "./format";
import { shortName } from "./metrics";
import type { CompanyData } from "./types";

export type Flag = { id: string; title: string; detail: string };

export type Flags = {
  flags: Flag[];
  /** Plain names of every check that could be run on this company's figures. */
  checked: string[];
};

const cagr = (a: number, b: number, years: number) => (a > 0 && b > 0 && years > 0 ? Math.pow(b / a, 1 / years) - 1 : null);

/**
 * Patterns in the annual reports that are easy to miss and worth a closer look.
 * Each flag describes what the numbers show. None of them says what to do about it.
 */
export function buildFlags(c: CompanyData): Flags {
  const ys = c.years;
  const n = ys.length;
  const who = shortName(c.name);
  const money = (v: number) => fmtMoney(v, c.currency);
  const flags: Flag[] = [];
  const checked: string[] = [];
  if (!n) return { flags, checked };
  const first = ys[0];
  const last = ys[n - 1];
  const span = n - 1;

  // 1. More shares every year (dilution).
  const withShares = ys.filter((y) => y.shares && y.shares > 0);
  if (withShares.length >= 2) {
    checked.push("new shares being issued");
    const a = withShares[0];
    const b = withShares[withShares.length - 1];
    const yrs = ys.indexOf(b) - ys.indexOf(a);
    const g = cagr(a.shares as number, b.shares as number, yrs);
    const total = (b.shares as number) / (a.shares as number) - 1;
    if (g !== null && (g >= 0.02 || total >= 0.1)) {
      flags.push({
        id: "dilution",
        title: "More shares each year",
        detail: `The number of shares went from ${fmtCount(a.shares as number)} in ${a.year} to ${fmtCount(b.shares as number)} in ${b.year}, about ${fmtPct(g)} more a year. Each existing share now owns a smaller slice of the company, so profit per share grows slower than profit.`,
      });
    }
  }

  // 2. Profit margin falling three years running.
  const margins = ys.map((y) => (y.revenue > 0 ? y.netIncome / y.revenue : null));
  if (n >= 4) {
    checked.push("falling profit margins");
    const m = margins.slice(-4);
    if (m.every((v) => v !== null) && (m as number[]).every((v, i, a) => i === 0 || v < a[i - 1] - 0.002)) {
      const [from, to] = [m[0] as number, m[3] as number];
      // "Kept -5% of its sales as profit" is not a sentence: a margin below zero is a loss, so say so.
      const story =
        from <= 0
          ? `${who} lost ${fmtPct(-from)} of its sales in ${ys[n - 4].year}, and more every year since: ${fmtPct(-to)} in ${last.year}.`
          : to < 0
            ? `${who} kept ${fmtPct(from)} of its sales as profit in ${ys[n - 4].year}, and less every year since, down to a loss of ${fmtPct(-to)} of sales in ${last.year}.`
            : `${who} kept ${fmtPct(from)} of its sales as profit in ${ys[n - 4].year}, and less every year since: ${fmtPct(to)} in ${last.year}.`;
      flags.push({
        id: "margins",
        title: "Profit margin fell three years running",
        detail: `${story} Costs are growing faster than sales, or prices are under pressure.`,
      });
    }
  }

  // 3. Debt growing much faster than sales.
  if (span >= 2 && first.revenue > 0) {
    checked.push("debt growing faster than sales");
    const sales = last.revenue / first.revenue - 1;
    if (first.totalDebt > 0 && last.totalDebt > 0) {
      const debt = last.totalDebt / first.totalDebt - 1;
      if (debt >= 0.25 && debt - sales >= 0.2) {
        // Sales can have fallen: "grew -10%" would be nonsense.
        const salesWord = sales >= 0.005 ? `grew ${fmtPct(sales, 0)}` : sales <= -0.005 ? `fell ${fmtPct(-sales, 0)}` : "stayed flat";
        flags.push({
          id: "debt",
          title: sales <= -0.005 ? "Debt is growing while sales shrink" : "Debt is growing faster than sales",
          detail: `Since ${first.year}, debt has gone from ${money(first.totalDebt)} to ${money(last.totalDebt)} (${fmtPct(debt, 0)} more) while sales ${salesWord}. Borrowing is outpacing the business it is meant to pay for.`,
        });
      }
    } else if (first.totalDebt <= 0 && last.totalDebt > 0.2 * last.revenue) {
      flags.push({
        id: "debt",
        title: "New borrowing",
        detail: `${who} had no debt in ${first.year} and owed ${money(last.totalDebt)} by ${last.year}, a large amount next to its yearly sales of ${money(last.revenue)}.`,
      });
    }
  }

  // 4. Profit not turning into cash, two years running.
  const cashYears = ys.filter((y) => y.operatingCashFlow !== undefined);
  if (cashYears.length >= 2) {
    checked.push("profit not turning into cash");
    const two = cashYears.slice(-2);
    if (two.every((y) => y.netIncome > 0 && (y.operatingCashFlow as number) < 0.8 * y.netIncome)) {
      flags.push({
        id: "cash",
        title: "Less cash than profit, two years running",
        detail: `In ${two[0].year} and ${two[1].year}, ${who} brought in less cash from running the business than the profit it reported (${money(two[1].operatingCashFlow as number)} of cash against ${money(two[1].netIncome)} of profit in ${two[1].year}). Profit that does not arrive as cash can mean customers paying late or stock piling up.`,
      });
    }
  }

  // 5. Losses.
  checked.push("losses");
  const losses = ys.filter((y) => y.netIncome < 0);
  if (last.netIncome < 0) {
    flags.push({
      id: "loss",
      title: `Lost money in ${last.year}`,
      detail: `${who} lost ${money(-last.netIncome)} in its latest year${losses.length > 1 ? `, and made a loss in ${losses.length} of the ${n} years shown` : ""}. Losses eat into what the company owns unless they stop.`,
    });
  } else if (losses.length >= 2) {
    flags.push({
      id: "loss",
      title: `Losses in ${losses.length} of the last ${n} years`,
      detail: `${who} made a profit in ${last.year}, but lost money in ${joinWords(losses.map((y) => y.year))}. Its profits have not been steady.`,
    });
  }

  // 6. Sales falling two years running.
  if (n >= 3) {
    checked.push("shrinking sales");
    const [a, b, d] = ys.slice(-3);
    if (b.revenue < a.revenue * 0.99 && d.revenue < b.revenue * 0.99) {
      flags.push({
        id: "sales",
        title: "Sales fell two years running",
        detail: `Sales went from ${money(a.revenue)} in ${a.year} to ${money(d.revenue)} in ${d.year}. Fewer customers, lower prices, or both.`,
      });
    }
  }

  // 7. Owes more than it owns.
  checked.push("owing more than it owns");
  if (last.equity <= 0 && last.totalAssets > 0) {
    flags.push({
      id: "equity",
      title: "Owes more than it owns",
      detail: `${last.totalLiabilities > last.totalAssets ? `At the end of ${last.year}, ${owned(who)} debts and other bills (${money(last.totalLiabilities)}) were bigger than everything it owned (${money(last.totalAssets)}).` : `At the end of ${last.year}, once ${owned(who)} debts and other claims were taken off what it owned, nothing was left over for its shareholders on paper.`} Some companies get here by buying back lots of shares; others by losing money. Worth finding out which.`,
    });
  }

  // 8. Paying out more in dividends than it earns.
  if (last.dividendsPaid !== undefined) {
    checked.push("dividends bigger than profit");
    if (last.dividendsPaid > 0 && last.netIncome > 0 && last.dividendsPaid > last.netIncome * 1.05) {
      flags.push({
        id: "payout",
        title: "Paid out more than it earned",
        detail: `${who} paid ${money(last.dividendsPaid)} in dividends in ${last.year} but made ${money(last.netIncome)} of profit. The difference came from savings or borrowing, which cannot go on for ever.`,
      });
    }
  }

  return { flags, checked };
}
