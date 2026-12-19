import { describe, expect, it } from "vitest";
import { buildChanges } from "@/lib/changes";
import { convertCompany } from "@/lib/currency";
import { cleanSymbol } from "@/lib/csv";
import { DEMO } from "@/lib/demo-data";
import { buildDividends } from "@/lib/dividends";
import { buildFlags } from "@/lib/flags";
import { fmtCount, fmtMoney, fmtPct, fmtShare, fmtTick, moneyScale } from "@/lib/format";
import { buildScorecard, computeMetrics } from "@/lib/metrics";
import { buildPeHistory } from "@/lib/pehistory";
import { buildStrength } from "@/lib/strength";
import type { CompanyData, YearRow } from "@/lib/types";

const B = 1e9;
const M = 1e6;

/** A plain company to bend into shape for each test. */
function company(years: Partial<YearRow>[], extra: Partial<CompanyData> = {}): CompanyData {
  return {
    symbol: "TEST", name: "Test Corp", sector: "", industry: "", price: 50, marketCap: 50 * B, currency: "USD", source: "demo",
    years: years.map((y, i) => ({
      year: `FY${2020 + i}`, revenue: 100 * B, grossProfit: 40 * B, operatingIncome: 20 * B, netIncome: 10 * B, eps: 1,
      totalAssets: 200 * B, totalLiabilities: 100 * B, equity: 100 * B, totalDebt: 50 * B, cash: 10 * B,
      currentAssets: 60 * B, currentLiabilities: 40 * B, ...y,
    })),
    ...extra,
  };
}

describe("numbers on screen", () => {
  it("never prints a negative zero", () => {
    expect(fmtPct(-0.0001)).toBe("0.0%");
    expect(fmtPct(-0.004, 0)).toBe("0%");
    expect(fmtPct(-0.0123)).toBe("-1.2%");
  });
  it("shows yen and won without fractions", () => {
    expect(fmtMoney(1234.56, "JPY")).toBe("¥1,235");
    expect(fmtMoney(1234.56, "USD")).toBe("$1,234.56");
  });
  it("writes share counts in the unit that fits", () => {
    expect(fmtCount(15.2 * B)).toBe("15.20B");
    expect(fmtCount(17.5 * M)).toBe("17.5M");
    expect(fmtCount(950_000)).toBe("950,000");
  });
  it("calls a tiny slice 'under 1%' instead of 0%", () => {
    expect(fmtShare(0.001)).toBe("under 1%");
    expect(fmtShare(0)).toBe("0%");
    expect(fmtShare(0.25)).toBe("25%");
  });
  it("picks a chart unit from the biggest figure, and puts the minus sign first", () => {
    expect(moneyScale([40 * M, -3 * M])).toEqual({ unit: 1e6, word: "millions" });
    expect(moneyScale([391 * B, 94 * B])).toEqual({ unit: 1e9, word: "billions" });
    expect(moneyScale([62.5e12])).toEqual({ unit: 1e12, word: "trillions" });
    expect(moneyScale([])).toEqual({ unit: 1e3, word: "thousands" });
    expect(fmtTick(-2, "$")).toBe("-$2");
    expect(fmtTick(1200, "¥")).toBe("¥1,200");
  });
});

describe("buy strength parts", () => {
  it("print whole numbers that add up to the score", () => {
    for (const c of Object.values(DEMO)) {
      const s = buildStrength(c, computeMetrics(c));
      expect(s.parts.reduce((a, p) => a + p.shown, 0)).toBe(s.score);
      for (const p of s.parts) {
        expect(Number.isInteger(p.shown)).toBe(true);
        expect(Math.abs(p.shown - p.points)).toBeLessThan(1);
        expect(p.shown).toBeLessThanOrEqual(p.max);
      }
    }
  });
});

describe("what changed, in words", () => {
  it("describes a deeper loss and brand-new debt in a sentence that reads", () => {
    const c = buildChanges(company([{ netIncome: -2 * B, totalDebt: 0 }, { netIncome: -5 * B, totalDebt: 30 * B }]))!;
    expect(c.items.find((i) => i.id === "profit")!.change).toBe("bigger loss");
    expect(c.items.find((i) => i.id === "debt")!.change).toBe("new");
    expect(c.summary).toBe("Compared with FY2020: sales about flat, a bigger loss, debt new this year.");
  });
  it("does not call negative cash flow a loss", () => {
    const c = buildChanges(company([{ operatingCashFlow: -1 * B }, { operatingCashFlow: -3 * B }]))!;
    expect(c.items.find((i) => i.id === "cash")!.change).toBe("more negative");
  });
  it("shows a small company's share count in millions", () => {
    const c = buildChanges(company([{ shares: 20 * M }, { shares: 25 * M }]))!;
    expect(c.items.find((i) => i.id === "shares")).toMatchObject({ from: "20.0M", to: "25.0M" });
  });
});

describe("warning signs, in words", () => {
  it("says sales fell when debt grew and sales shrank", () => {
    const f = buildFlags(company([{ totalDebt: 10 * B }, {}, { totalDebt: 30 * B, revenue: 90 * B }]));
    const debt = f.flags.find((x) => x.id === "debt")!;
    expect(debt.title).toBe("Debt is growing while sales shrink");
    expect(debt.detail).toContain("while sales fell 10%");
    expect(debt.detail).not.toContain("grew -");
  });
  it("describes a margin that fell below zero as a loss", () => {
    const f = buildFlags(company([{ netIncome: 10 * B }, { netIncome: 6 * B }, { netIncome: 2 * B }, { netIncome: -5 * B }]));
    const m = f.flags.find((x) => x.id === "margins")!;
    expect(m.detail).toContain("down to a loss of 5.0% of sales in FY2023");
    expect(m.detail).not.toContain("-5.0%");
  });
  it("shows a small company's share count in millions", () => {
    const f = buildFlags(company([{ shares: 20 * M }, { shares: 30 * M }]));
    expect(f.flags.find((x) => x.id === "dilution")!.detail).toContain("from 20.0M in FY2020 to 30.0M in FY2021");
  });
});

describe("a dividend that stopped", () => {
  it("names the last year it was paid, not the first", () => {
    const d = buildDividends(company([
      { shares: B, dividendsPaid: 1 * B }, { shares: B, dividendsPaid: 2 * B }, { shares: B, dividendsPaid: 3 * B }, { shares: B, dividendsPaid: 0 },
    ]))!;
    expect(d.grade).toBe("Dividend stopped");
    expect(d.here).toContain("after paying $3.00 per share in FY2022");
  });
});

describe("broker import tickers", () => {
  it("turns away bond codes and dates", () => {
    expect(cleanSymbol("91282CJL6")).toBeNull();
    expect(cleanSymbol("2026-01-15")).toBeNull();
    expect(cleanSymbol("12345")).toBeNull();
    expect(cleanSymbol("AAPL")).toBe("AAPL");
    expect(cleanSymbol("BRK/B")).toBe("BRK.B");
    expect(cleanSymbol("3M")).toBe("3M");
  });
});

describe("a share price in one currency and reports in another", () => {
  const adr = company([{ eps: 7 }, { eps: 7 }], { currency: "CNY", priceCurrency: "USD", price: 85 });
  it("gives no P/E or yield when the two cannot be brought together", () => {
    const m = computeMetrics(adr);
    expect(m.pe).toBeNull();
    const pe = buildScorecard(adr, m).find((i) => i.id === "pe")!;
    expect(pe.here).toContain("share price is in USD and its reports are in CNY");
    const paid = company([{ shares: B, dividendsPaid: 2 * B }, { shares: B, dividendsPaid: 2 * B }], { currency: "CNY", priceCurrency: "USD" });
    expect(buildDividends(paid)!.yield).toBeNull();
  });
  it("gives a real P/E once the reports are put in the trading currency", () => {
    const out = convertCompany(adr, { USD: 1, CNY: 7 }, "USD");
    expect(out.mixedCurrency).toBe(true);
    expect(computeMetrics(out).pe).toBeCloseTo(85, 6);
    expect(convertCompany(DEMO.KO, { USD: 1, EUR: 0.9 }, "EUR").mixedCurrency).toBeUndefined();
  });
  it("says the older P/E figures are approximate", () => {
    const years = [{ ended: "2022-12-31" }, { ended: "2023-12-31" }];
    const points = [{ d: "2022-12-30", p: 20 }, { d: "2023-12-29", p: 30 }];
    expect(buildPeHistory(company(years, { mixedCurrency: true }), points, 25)!.here).toContain("older figures are approximate");
    expect(buildPeHistory(company(years), points, 25)!.here).not.toContain("approximate");
  });
});
