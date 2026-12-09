import { currencySymbol, fmtMoney } from "./format";
import { shortName } from "./metrics";
import type { CompanyData, Tone } from "./types";

export type CashYear = { year: string; profit: number; operating: number; free: number };

export type CashView = {
  /** Oldest first; only years that have cash flow figures. */
  years: CashYear[];
  latest: CashYear & { capex: number };
  /** Cash from operations for each 1 of profit. Null when there was no profit. */
  conversion: number | null;
  grade: string;
  tone: Tone;
  here: string;
  ask: string;
};

/**
 * Profit is an accounting figure; cash from operations is money that actually came in.
 * This compares the two and says how much was left after spending on long-term assets.
 * Returns null when the cash flow statement was not available.
 */
export function buildCash(c: CompanyData): CashView | null {
  const years: (CashYear & { capex: number })[] = c.years
    .filter((y) => y.operatingCashFlow !== undefined && Number.isFinite(y.operatingCashFlow))
    .map((y) => {
      const capex = Number.isFinite(y.capex) ? (y.capex as number) : 0;
      const operating = y.operatingCashFlow as number;
      return { year: y.year, profit: y.netIncome, operating, free: operating - capex, capex };
    });
  const latest = years[years.length - 1];
  if (!latest || (latest.operating === 0 && latest.profit === 0)) return null;

  const who = shortName(c.name);
  const S = currencySymbol(c.currency);
  const money = (n: number) => fmtMoney(n, c.currency);
  const conversion = latest.profit > 0 ? latest.operating / latest.profit : null;

  let grade: string;
  let tone: Tone;
  let first: string;
  let ask: string;
  if (conversion !== null && conversion >= 1) {
    grade = "Profit backed by cash";
    tone = "good";
    first = `For every ${S}1 of profit in ${latest.year}, ${who} brought in ${S}${conversion.toFixed(2)} of cash from running the business.`;
    ask = "Where does the spare cash go: paying down debt, paying shareholders, or new projects?";
  } else if (conversion !== null && conversion >= 0.8) {
    grade = "Mostly backed by cash";
    tone = "neutral";
    first = `For every ${S}1 of profit in ${latest.year}, ${who} brought in ${S}${conversion.toFixed(2)} of cash from running the business, a little less than the profit.`;
    ask = "Is the gap a one-off, such as customers paying late, or does it show up every year?";
  } else if (conversion !== null && conversion >= 0) {
    grade = "Cash lags profit";
    tone = "caution";
    first = `For every ${S}1 of profit in ${latest.year}, ${who} brought in only ${S}${conversion.toFixed(2)} of cash from running the business.`;
    ask = "Is profit being counted before the cash actually arrives, and has the gap been growing?";
  } else if (conversion !== null) {
    grade = "Cash flowing out";
    tone = "caution";
    first = `${who} reported a profit in ${latest.year}, but running the business used ${money(-latest.operating)} more cash than it brought in.`;
    ask = "What is soaking up the cash: unsold stock, unpaid customer bills, or something else?";
  } else if (latest.operating > 0) {
    grade = "Cash coming in despite a loss";
    tone = "neutral";
    first = `${who} made a loss in ${latest.year}, yet running the business still brought in ${money(latest.operating)} of cash.`;
    ask = "Which costs on the income statement did not involve paying out cash this year?";
  } else {
    grade = "Losing money and cash";
    tone = "caution";
    first = `${who} made a loss in ${latest.year} and running the business used ${money(-latest.operating)} more cash than it brought in.`;
    ask = "How long can the cash it already holds cover this?";
  }

  const second =
    latest.free >= 0
      ? ` After spending ${money(latest.capex)} on equipment, buildings and other long-term assets, ${money(latest.free)} was left over. That is its free cash flow.`
      : ` After spending ${money(latest.capex)} on equipment, buildings and other long-term assets, it was ${money(-latest.free)} short. That is a negative free cash flow.`;

  return { years: years.map(({ capex: _capex, ...y }) => y), latest, conversion, grade, tone, here: first + second, ask };
}
