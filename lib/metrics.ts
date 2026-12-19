import type { CompanyData, ScoreItem, Tone, YearRow } from "./types";
import { currencySymbol, fmtMoney, fmtPct, fmtX, owned } from "./format";

const div = (a: number, b: number): number | null => (b > 0 && Number.isFinite(a) ? a / b : null);

/** "The Coca-Cola Company" -> "Coca-Cola", "Tesla, Inc." -> "Tesla". */
export function shortName(name: string): string {
  const s = name
    .replace(/,? (Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.?|Ltd\.?|Limited|plc)$/i, "")
    // "JPMorgan Chase & Co." and "Eli Lilly and Company" must not be left ending in "&" or "and".
    .replace(/\s+(&|and)$/i, "")
    .replace(/^The /, "")
    .trim();
  return s || name;
}

export type Metrics = {
  pe: number | null;
  revenueGrowth: number | null;
  revenueCagr: number | null;
  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  roe: number | null;
  shares: number | null;
};

export function computeMetrics(c: CompanyData): Metrics {
  const ys = c.years;
  const last = ys[ys.length - 1];
  const prev = ys[ys.length - 2];
  const first = ys[0];
  const span = ys.length - 1;
  const cagr =
    span >= 2 && first.revenue > 0 && last.revenue > 0 ? Math.pow(last.revenue / first.revenue, 1 / span) - 1 : null;
  // A share price in dollars over a profit in yuan is not a P/E. The two only differ here when
  // there was no exchange rate to bring them together, and then there is no honest figure to show.
  const sameMoney = (c.priceCurrency ?? c.currency) === c.currency;
  return {
    pe: sameMoney && last.eps > 0 && c.price > 0 ? c.price / last.eps : null,
    revenueGrowth: prev ? div(last.revenue - prev.revenue, prev.revenue) : null,
    revenueCagr: cagr,
    grossMargin: div(last.grossProfit, last.revenue),
    operatingMargin: div(last.operatingIncome, last.revenue),
    netMargin: div(last.netIncome, last.revenue),
    debtToEquity: div(last.totalDebt, last.equity),
    currentRatio: div(last.currentAssets, last.currentLiabilities),
    roe: div(last.netIncome, last.equity),
    // Share count implied by earnings per share, so that today's profit x today's P/E gives today's price.
    shares: last.eps > 0 && last.netIncome > 0 ? last.netIncome / last.eps : c.price > 0 && c.marketCap > 0 ? c.marketCap / c.price : null,
  };
}

type Graded = { grade: string; tone: Tone; ask: string };

/** Pick the first band whose minimum the value reaches; otherwise the fallback. */
function band(v: number, bands: [min: number, g: Graded][], fallback: Graded): Graded {
  for (const [min, g] of bands) if (v >= min) return g;
  return fallback;
}

/**
 * Six graded measures from the latest annual report.
 * Thresholds are common rules of thumb, not industry-adjusted benchmarks.
 */
export function buildScorecard(c: CompanyData, m: Metrics): ScoreItem[] {
  const last = c.years[c.years.length - 1];
  const who = shortName(c.name);
  const cur = c.currency;
  const S = currencySymbol(cur);
  const items: ScoreItem[] = [];

  const add = (
    head: Pick<ScoreItem, "id" | "label" | "short" | "meaning">,
    body: { value: number | null; display: string; here: string } & Graded,
  ) => items.push({ ...head, ...body });
  const missing = (here: string) => ({
    value: null,
    display: "n/a",
    grade: "Not measurable",
    tone: "na" as Tone,
    here,
    ask: "Is the missing figure reported somewhere else in the company's filings?",
  });

  // 1. Revenue growth
  {
    const head = { id: "growth", label: "Sales growth", short: "sales growth", meaning: "How much more the company sold this year than the year before. Accountants call sales “revenue”." };
    if (m.revenueGrowth === null) add(head, missing("There is not enough history to compare one year with the next."));
    else {
      const g = band(
        m.revenueGrowth,
        [
          [0.1, { grade: "Growing fast", tone: "good", ask: "Is the growth coming from more customers, or from higher prices?" }],
          [0.02, { grade: "Growing steadily", tone: "neutral", ask: "Is this a mature business, or a quiet year before something new?" }],
          [-0.02, { grade: "Flat", tone: "neutral", ask: "Is this a pause, or has the company run out of room to grow?" }],
        ],
        { grade: "Shrinking", tone: "caution", ask: "Is this a one-year dip or a trend? The five-year chart below helps." },
      );
      const dir = m.revenueGrowth >= 0 ? "rose" : "fell";
      const avg = m.revenueCagr !== null ? ` Over the past ${c.years.length - 1} years the average pace was ${fmtPct(m.revenueCagr)} a year.` : "";
      add(head, { value: m.revenueGrowth, display: fmtPct(m.revenueGrowth), here: `Sales ${dir} to ${fmtMoney(last.revenue, cur)} in ${last.year}.${avg}`, ...g });
    }
  }

  // 2. Net profit margin
  {
    const head = { id: "margin", label: "Profit margin", short: "profit margin", meaning: "The share of all sales money left as profit after all costs and taxes. Also called net margin." };
    if (m.netMargin === null) add(head, missing("Sales were not reported, so a margin cannot be calculated."));
    else {
      const g = band(
        m.netMargin,
        [
          [0.15, { grade: "Very profitable", tone: "good", ask: "What stops competitors from undercutting such a profitable business?" }],
          [0.05, { grade: "Profitable", tone: "neutral", ask: "How does this compare with the company's closest competitors?" }],
          [0, { grade: "Thin profit", tone: "caution", ask: "Could a small rise in costs wipe out the profit?" }],
        ],
        { grade: "Losing money", tone: "caution", ask: "How long can the company keep paying for its losses?" },
      );
      const per100 = Math.abs(m.netMargin * 100).toFixed(0);
      const here = m.netMargin >= 0 ? `For every ${S}100 in sales, ${who} kept about ${S}${per100} as profit.` : `For every ${S}100 in sales, ${who} lost about ${S}${per100}.`;
      add(head, { value: m.netMargin, display: fmtPct(m.netMargin), here, ...g });
    }
  }

  // 3. Price-to-earnings. Described, not judged: a high P/E is not "bad" and a low one is not "good".
  {
    const head = { id: "pe", label: "Price-to-earnings (P/E)", short: "price compared with profit (P/E)", meaning: `How much investors pay today for each ${S}1 the company earns in a year. A higher number means the market expects more growth.` };
    if (m.pe === null && last.eps > 0 && c.price > 0) add(head, { ...missing(`${owned(who)} share price is in ${c.priceCurrency} and its reports are in ${c.currency}, and there is no exchange rate here to compare the two, so P/E cannot be calculated.`), ask: "What do investors pay for each unit of profit once both are in the same currency?" });
    else if (m.pe === null) add(head, { ...missing(`${who} had no profit per share in ${last.year}, so P/E cannot be calculated.`), ask: "What would have to change for the company to turn a profit?" });
    else {
      const g = band(
        m.pe,
        [
          [40, { grade: "Very high expectations", tone: "caution", ask: "How fast would profit need to grow to justify this price? Try the sliders below." }],
          [25, { grade: "High expectations", tone: "info", ask: "What growth is the market counting on, and is it realistic?" }],
          [12, { grade: "Typical range", tone: "info", ask: "Is this in line with similar companies in the same industry?" }],
        ],
        { grade: "Low expectations", tone: "info", ask: "Is the market worried about something, or is this just a slow, steady business?" },
      );
      const n = m.pe.toFixed(0);
      add(head, { value: m.pe, display: fmtX(m.pe), here: `Buyers pay about ${S}${n} for each ${S}1 of yearly profit. If profit never changed, it would take about ${n} years of it to add up to the share price.`, ...g });
    }
  }

  // 4. Debt to equity
  {
    const head = { id: "de", label: "Debt-to-equity", short: "debt load", meaning: "How much the company has borrowed compared with what its shareholders own. Lower usually means less risk." };
    if (last.equity <= 0 && last.totalAssets > 0) {
      add(head, {
        value: null, display: "n/a", grade: "Owes more than it owns", tone: "caution",
        here: `On paper, ${owned(who)} debts and other obligations are larger than everything it owns, so this ratio cannot be calculated.`,
        ask: "Is this from years of losses, or from handing cash back to shareholders?",
      });
    } else if (m.debtToEquity === null) add(head, missing("Debt or shareholder equity was not reported."));
    else {
      const g: Graded =
        m.debtToEquity <= 0.5
          ? { grade: "Lightly borrowed", tone: "good", ask: "Is the company putting its spare capacity to work, or sitting on it?" }
          : m.debtToEquity <= 1.5
            ? { grade: "Moderate debt", tone: "neutral", ask: "Is the debt paying for growth, or covering shortfalls?" }
            : { grade: "Heavily borrowed", tone: "caution", ask: "Can yearly profit comfortably cover the interest payments?" };
      add(head, {
        value: m.debtToEquity, display: fmtX(m.debtToEquity, 2),
        here: `${who} owes ${fmtMoney(last.totalDebt, cur)} in debt against ${fmtMoney(last.equity, cur)} of shareholder equity, and holds ${fmtMoney(last.cash, cur)} in cash.`,
        ...g,
      });
    }
  }

  // 5. Current ratio
  {
    const head = { id: "current", label: "Short-term cushion", short: "short-term cushion", meaning: "Whether the company can cover the bills due within a year using what it can turn into cash within a year. Accountants call this the current ratio." };
    if (m.currentRatio === null) add(head, missing("Short-term assets and bills were not reported separately, which is normal for banks and insurers."));
    else {
      const g = band(
        m.currentRatio,
        [
          [1.5, { grade: "Comfortable", tone: "good", ask: "Is the cushion mostly cash, or stock sitting in warehouses?" }],
          [1, { grade: "Adequate", tone: "neutral", ask: "Has the cushion been growing or shrinking over the years?" }],
        ],
        { grade: "Tight", tone: "caution", ask: "Does steady cash coming in each month make up for the thin cushion?" },
      );
      const tight = m.currentRatio < 1 ? " Large, steady businesses often run this way on purpose, but it leaves less slack." : "";
      add(head, { value: m.currentRatio, display: fmtX(m.currentRatio, 2), here: `It has ${S}${m.currentRatio.toFixed(2)} in short-term assets for every ${S}1 of bills due this year.${tight}`, ...g });
    }
  }

  // 6. Return on equity
  {
    const head = { id: "roe", label: "Return on equity", short: "return on equity", meaning: "How much profit the company earns on the money its shareholders have invested in it." };
    if (m.roe === null) add(head, missing("Shareholder equity is zero or negative, so this cannot be calculated."));
    else {
      const leveraged = m.debtToEquity !== null && m.debtToEquity > 1.5;
      const g = band(
        m.roe,
        [
          [0.15, { grade: "Efficient", tone: "good", ask: leveraged ? "How much of this comes from borrowing rather than from the business itself?" : "Can the company keep finding ways to reinvest at this rate?" }],
          [0.08, { grade: "Reasonable", tone: "neutral", ask: "Is this improving or slipping compared with earlier years?" }],
        ],
        { grade: "Weak", tone: "caution", ask: "Would shareholders' money earn more somewhere less risky?" },
      );
      const amount = `${S}${Math.abs(m.roe * 100).toFixed(0)}`;
      const here = m.roe >= 0 ? `Each ${S}100 of shareholder money produced about ${amount} of profit in ${last.year}.` : `Each ${S}100 of shareholder money lost about ${amount} in ${last.year}.`;
      add(head, { value: m.roe, display: fmtPct(m.roe), here: `${here}${leveraged && m.roe > 0 ? " Heavy borrowing can inflate this number." : ""}`, ...g });
    }
  }

  return items;
}

/** A short, plain-English read of the scorecard. Describes; never recommends. */
export function buildSummary(c: CompanyData, items: ScoreItem[]): string {
  const who = shortName(c.name);
  const good = items.filter((i) => i.tone === "good").map((i) => i.short);
  const caution = items.filter((i) => i.tone === "caution").map((i) => i.short);
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const parts: string[] = [];
  if (good.length) parts.push(`${who} looks strongest on ${list(good)}.`);
  if (caution.length === 1) parts.push(`The number worth a second look is its ${caution[0]}.`);
  if (caution.length > 1) parts.push(`The numbers worth a second look are its ${list(caution)}.`);
  if (!good.length && !caution.length) parts.push(`${who} sits in the middle of the range on every measure here.`);
  parts.push("These grades follow general rules of thumb. What counts as normal differs a lot between industries, so compare a company with its direct competitors before drawing conclusions.");
  return parts.join(" ");
}

export type HundredPart = { key: "cost" | "opex" | "other" | "profit"; dollars: number };

/**
 * Scale one year's income statement so that sales equal $100.
 * The profit slice always matches the net margin; the rest is split between the cost lines.
 * Returns null when there is no profit to show.
 */
export function splitHundred(row: YearRow): HundredPart[] | null {
  if (!(row.revenue > 0) || !(row.netIncome > 0)) return null;
  const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const profit = Math.min(100, (row.netIncome / row.revenue) * 100);
  const rest = 100 - profit;
  // Banks and some others do not report a meaningful gross profit; fold everything into running costs.
  const split = row.grossProfit > 0 && row.grossProfit >= row.operatingIncome;
  const cost = split ? pos(row.revenue - row.grossProfit) : 0;
  const opex = split ? pos(row.grossProfit - row.operatingIncome) : pos(row.revenue - row.operatingIncome);
  const other = pos(row.operatingIncome - row.netIncome);
  const sum = cost + opex + other;
  const exact = sum > 0 ? [(cost / sum) * rest, (opex / sum) * rest, (other / sum) * rest, profit] : [0, rest, 0, profit];

  // Largest-remainder rounding so the four whole-dollar figures always add up to exactly $100.
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  const keys = ["cost", "opex", "other", "profit"] as const;
  return keys.map((key, i) => ({ key, dollars: floors[i] }));
}

export type WhatIfInput = { revenue: number; growth: number; margin: number; multiple: number; years: number; shares: number | null };
export type WhatIfPoint = { year: number; revenue: number; earnings: number };

/** Pure arithmetic: compound sales, apply a margin, apply a P/E multiple. Not a forecast. */
export function projectWhatIf(i: WhatIfInput) {
  const path: WhatIfPoint[] = [];
  let rev = i.revenue;
  for (let y = 0; y <= i.years; y++) {
    if (y > 0) rev *= 1 + i.growth;
    path.push({ year: y, revenue: rev, earnings: rev * i.margin });
  }
  const end = path[path.length - 1];
  const impliedValue = end.earnings > 0 ? end.earnings * i.multiple : 0;
  const impliedPrice = i.shares && i.shares > 0 ? impliedValue / i.shares : null;
  return { path, endRevenue: end.revenue, endEarnings: end.earnings, impliedValue, impliedPrice };
}
