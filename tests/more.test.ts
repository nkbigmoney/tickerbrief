import { describe, expect, it } from "vitest";
import { buildChanges } from "@/lib/changes";
import { mapLive } from "@/lib/company";
import { cleanSymbol, importHoldings, mergeImport, parseAmount, parseCsv } from "@/lib/csv";
import { DEMO } from "@/lib/demo-data";
import { buildDividends, latestDividendPerShare } from "@/lib/dividends";
import { buildFlags } from "@/lib/flags";
import { glossary, matches } from "@/lib/glossary";
import { compareHref, localPeers, PEER_GROUPS } from "@/lib/peers";
import { POPULAR } from "@/lib/popular";
import { checkPortfolio, type Position } from "@/lib/portfolio";
import { parsePrefs, SECTIONS } from "@/lib/prefs";
import { inRange, priceChange, thinPrices } from "@/lib/prices";
import type { CompanyData, YearRow } from "@/lib/types";

const B = 1e9;
const TRADE_WORDS = /\b(buy|sell|purchase|recommend)\b/i;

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

describe("dividends", () => {
  it("works out Coca-Cola's dividend per share, yield and payout from the demo data", () => {
    const d = buildDividends(DEMO.KO)!;
    expect(d.pays).toBe(true);
    expect(d.latest!.perShare).toBeCloseTo(8.36 / 4.32, 6);
    expect(d.yield!).toBeCloseTo(8.36 / 4.32 / 63, 6);
    expect(d.payout!).toBeCloseTo(8.36 / 10.6, 6);
    expect(d.raises).toBe(4);
    expect(d.grade).toBe("Growing dividend");
    expect(d.here).toMatch(/going up every year/);
  });

  it("says plainly when a company pays nothing", () => {
    const d = buildDividends(DEMO.TSLA)!;
    expect(d.pays).toBe(false);
    expect(d.grade).toBe("No dividend");
    expect(d.yield).toBeNull();
  });

  it("spots cuts and payouts bigger than profit, and stays hidden without data", () => {
    const cut = buildDividends(company([{ shares: B, dividendsPaid: 5 * B }, { shares: B, dividendsPaid: 2 * B }]))!;
    expect(cut.grade).toBe("Dividend cut");
    expect(cut.tone).toBe("caution");
    const over = buildDividends(company([{ shares: B, dividendsPaid: 12 * B }]))!;
    expect(over.payout!).toBeCloseTo(1.2, 6);
    expect(over.here).toMatch(/more than its whole profit/);
    expect(buildDividends(company([{}, {}]))).toBeNull();
  });

  it("gives the latest known yearly amount for portfolio income", () => {
    expect(latestDividendPerShare(DEMO.KO.years)).toBeCloseTo(8.36 / 4.32, 6);
    expect(latestDividendPerShare(DEMO.TSLA.years)).toBe(0);
    expect(latestDividendPerShare(company([{}]).years)).toBeNull();
  });
});

describe("what changed this year", () => {
  it("compares the latest two years for Coca-Cola", () => {
    const c = buildChanges(DEMO.KO)!;
    expect(c.since).toBe("FY2023");
    expect(c.latest).toBe("FY2024");
    const by = Object.fromEntries(c.items.map((i) => [i.id, i]));
    expect(by.sales).toMatchObject({ change: "+2.8%", direction: "up", tone: "good" });
    expect(by.profit).toMatchObject({ direction: "flat", change: "about the same" });
    expect(by.debt).toMatchObject({ direction: "up", tone: "neutral" });
    expect(by.dividend.direction).toBe("up");
    // A share count that barely moved is not shown.
    expect(by.shares).toBeUndefined();
    expect(c.summary).toBe("Compared with FY2023: sales up 2.8%, profit about flat, debt up 7.4%.");
  });

  it("handles swings into a loss and needs two years", () => {
    const c = buildChanges(company([{ netIncome: 5 * B }, { netIncome: -2 * B }]))!;
    const profit = c.items.find((i) => i.id === "profit")!;
    expect(profit).toMatchObject({ change: "now below zero", direction: "down", tone: "caution" });
    expect(buildChanges(company([{}]))).toBeNull();
  });

  it("treats fewer shares and lower debt as good news", () => {
    const c = buildChanges(company([{ shares: 10 * B, totalDebt: 50 * B }, { shares: 9 * B, totalDebt: 40 * B }]))!;
    expect(c.items.find((i) => i.id === "shares")!.tone).toBe("good");
    expect(c.items.find((i) => i.id === "debt")!.tone).toBe("good");
  });
});

describe("warning signs", () => {
  it("runs on every demo company without telling anyone to trade", () => {
    for (const c of Object.values(DEMO)) {
      const f = buildFlags(c);
      expect(f.checked.length).toBeGreaterThanOrEqual(6);
      for (const x of f.flags) expect(TRADE_WORDS.test(`${x.title} ${x.detail}`)).toBe(false);
    }
  });

  it("finds each pattern it looks for", () => {
    const ids = (years: Partial<YearRow>[]) => buildFlags(company(years)).flags.map((f) => f.id);
    expect(ids([{ shares: 10 * B }, { shares: 10.5 * B }, { shares: 11 * B }])).toContain("dilution");
    expect(ids([{ netIncome: 20 * B }, { netIncome: 18 * B }, { netIncome: 15 * B }, { netIncome: 12 * B }])).toContain("margins");
    expect(ids([{ totalDebt: 50 * B }, { totalDebt: 60 * B }, { totalDebt: 80 * B, revenue: 105 * B }])).toContain("debt");
    expect(ids([{ operatingCashFlow: 9 * B }, { operatingCashFlow: 5 * B }, { operatingCashFlow: 6 * B }])).toContain("cash");
    expect(ids([{}, { netIncome: -3 * B }])).toContain("loss");
    expect(ids([{ revenue: 120 * B }, { revenue: 110 * B }, { revenue: 100 * B }])).toContain("sales");
    expect(ids([{ equity: -5 * B }])).toContain("equity");
    expect(ids([{ dividendsPaid: 15 * B }])).toContain("payout");
  });

  it("stays quiet for a steady company", () => {
    const steady = company([{ shares: 10 * B, operatingCashFlow: 12 * B, dividendsPaid: 4 * B }, { revenue: 110 * B, netIncome: 11 * B, shares: 10 * B, operatingCashFlow: 13 * B, dividendsPaid: 4 * B }, { revenue: 120 * B, netIncome: 12 * B, shares: 9.9 * B, operatingCashFlow: 14 * B, dividendsPaid: 4.5 * B }]);
    expect(buildFlags(steady).flags).toEqual([]);
  });
});

describe("broker CSV import", () => {
  it("parses quotes, separators and byte-order marks", () => {
    expect(parseCsv('﻿a,"b, c","say ""hi"""\r\n1,2,3')).toEqual([["a", "b, c", 'say "hi"'], ["1", "2", "3"]]);
    expect(parseCsv("x;y\n1;2")).toEqual([["x", "y"], ["1", "2"]]);
    expect(parseCsv("x\ty\n1\t2")).toEqual([["x", "y"], ["1", "2"]]);
  });

  it("reads amounts and tickers the way brokers write them", () => {
    expect(parseAmount("$1,234.50")).toBe(1234.5);
    expect(parseAmount("(12.5)")).toBe(-12.5);
    expect(parseAmount("1.234,56")).toBe(1234.56);
    expect(parseAmount("--")).toBeNull();
    expect(parseAmount("n/a")).toBeNull();
    expect(cleanSymbol("BRK/B")).toBe("BRK.B");
    expect(cleanSymbol("brk b")).toBe("BRK.B");
    expect(cleanSymbol("-AAPL250117C200")).toBeNull();
  });

  it("imports a Fidelity-style file, adding up accounts and leaving out cash", () => {
    const csv = [
      "Account Number,Account Name,Symbol,Description,Quantity,Last Price,Current Value,Cost Basis Total,Average Cost Basis,Type",
      'X1,Brokerage,SPAXX**,HELD IN MONEY MARKET,,,"$1,200.00",,,Cash',
      'X1,Brokerage,AAPL,APPLE INC,10,$230.00,"$2,300.00","$1,500.00",$150.00,Cash',
      "X2,Roth IRA,AAPL,APPLE INC,5,$230.00,$1150.00,$1000.00,$200.00,Cash",
      "X2,Roth IRA,KO,COCA-COLA CO,20,$63.00,$1260.00,--,--,Cash",
      "X2,Roth IRA,Pending Activity,,,,$-50.00,,,",
      "",
      '"The data and information in this spreadsheet is provided to you solely for your use."',
    ].join("\n");
    const r = importHoldings(csv);
    expect(r.error).toBeNull();
    expect(r.holdings).toEqual([
      { symbol: "AAPL", shares: 15, cost: 2500 / 15 },
      { symbol: "KO", shares: 20, cost: null },
    ].map((h) => ({ ...h, cost: h.cost === null ? null : +h.cost.toFixed(4) })));
    expect(r.skipped.map((s) => s.reason)).toEqual(["cash or a total, not a stock", "cash or a total, not a stock"]);
  });

  it("imports Schwab-style files with a title line and total cost", () => {
    const csv = [
      '"Positions for account Individual ...123 as of 09:30 AM ET, 12/09/2026"',
      "",
      '"Symbol","Description","Qty (Quantity)","Price","Mkt Val (Market Value)","Cost Basis","Security Type"',
      '"MSFT","MICROSOFT CORP","4","$420.00","$1,680.00","$1,200.00","Equity"',
      '"BRK/B","BERKSHIRE HATHAWAY","2","$480.00","$960.00","$700.00","Equity"',
      '"Cash & Cash Investments","--","--","--","$500.00","--","Cash and Money Market"',
      '"Account Total","--","--","--","$3,140.00","$1,900.00","--"',
    ].join("\n");
    const r = importHoldings(csv);
    expect(r.holdings).toEqual([{ symbol: "MSFT", shares: 4, cost: 300 }, { symbol: "BRK.B", shares: 2, cost: 350 }]);
  });

  it("explains files it cannot read", () => {
    expect(importHoldings("Date,Amount\n2026-01-01,5").error).toMatch(/Symbol column/);
    expect(importHoldings("Symbol,Quantity\nCash & Cash Investments,--").error).toMatch(/No stock holdings/);
  });

  it("merges into the portfolio without going over the limit", () => {
    const have = [{ symbol: "A" }, { symbol: "B" }];
    expect(mergeImport(have, [{ symbol: "B" }, { symbol: "C" }], "add", 20).list.map((h) => h.symbol)).toEqual(["A", "B", "C"]);
    expect(mergeImport(have, [{ symbol: "C" }], "replace", 20).list.map((h) => h.symbol)).toEqual(["C"]);
    expect(mergeImport(have, [{ symbol: "C" }, { symbol: "D" }], "add", 3)).toEqual({ list: [{ symbol: "A" }, { symbol: "B" }, { symbol: "C" }], dropped: ["D"] });
  });
});

describe("portfolio dividend income", () => {
  const pos = (symbol: string, shares: number, price: number, dividend?: number | null): Position => ({
    symbol, name: symbol, sector: "", shares, cost: null, price, score: 60, label: "", tone: "neutral", weak: [], dividend,
  });
  it("adds up yearly income where it is known", () => {
    const c = checkPortfolio([pos("KO", 100, 63, 1.94), pos("TSLA", 10, 350, 0), pos("X", 5, 10, null)]);
    expect(c.income).toBeCloseTo(194, 6);
    expect(c.incomeYield!).toBeCloseTo(194 / (6300 + 3500), 6);
    expect(c.incomeMissing).toBe(1);
    expect(checkPortfolio([pos("X", 5, 10)]).income).toBeNull();
  });
});

describe("similar companies", () => {
  it("finds competitors from the built-in groups", () => {
    expect(localPeers("KO").map((p) => p.symbol)).toEqual(["PEP", "KDP", "MNST"]);
    expect(localPeers("KO")[0].name).toBe("PepsiCo, Inc.");
    expect(localPeers("ZZZZ")).toEqual([]);
    expect(localPeers("AAPL", 10).map((p) => p.symbol)).not.toContain("AAPL");
  });
  it("only uses companies from the popular list, so every name is known", () => {
    const known = new Set(POPULAR.map((p) => p[0]));
    for (const g of PEER_GROUPS) for (const t of g) expect(known.has(t)).toBe(true);
  });
  it("links to a comparison of at most four", () => {
    expect(compareHref("AAPL", localPeers("AAPL", 10))).toBe("/compare?t=AAPL,MSFT,GOOGL,META");
  });
});

describe("share price history", () => {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const series = (days: number) => {
    const out = [];
    const end = Date.UTC(2026, 11, 8);
    for (let i = days; i >= 0; i--) {
      const d = new Date(end - i * 86_400_000);
      if (d.getUTCDay() % 6 !== 0) out.push({ d: day(d), p: 100 + i * 0.01 });
    }
    return out;
  };
  it("keeps daily prices for the last year and weekly before, sorted and clean", () => {
    const raw = [...series(5 * 365)].reverse();
    raw.push({ d: "bad", p: 5 }, { d: "2026-12-08", p: 0 });
    const thin = thinPrices(raw);
    expect(thin[0].d < thin[thin.length - 1].d).toBe(true);
    expect(thin.every((x) => x.p > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x.d))).toBe(true);
    expect(thin.length).toBeLessThan(560);
    expect(thin.length).toBeGreaterThan(450);
    expect(new Set(thin.map((x) => x.d)).size).toBe(thin.length);
  });
  it("cuts to a range and works out the change", () => {
    const thin = thinPrices(series(5 * 365));
    const year = inRange(thin, "1y");
    expect(year.length).toBeGreaterThan(240);
    expect(year.length).toBeLessThan(270);
    expect(inRange(thin, "5y").length).toBe(thin.length);
    expect(priceChange([{ d: "2026-01-01", p: 100 }, { d: "2026-06-01", p: 125 }])).toBeCloseTo(0.25, 9);
    expect(priceChange([{ d: "2026-01-01", p: 100 }])).toBeNull();
  });
});

describe("live data: shares and dividends", () => {
  it("maps share counts from the income statement and dividends from the cash flow statement", () => {
    const c = mapLive(
      "KO",
      [{ companyName: "Coca-Cola", price: 63, currency: "USD" }],
      [{ fiscalYear: "2024", revenue: 47e9, netIncome: 10.6e9, weightedAverageShsOutDil: 4.32e9 }],
      [{ fiscalYear: "2024", totalAssets: 100e9 }],
      [{ fiscalYear: "2024", operatingCashFlow: 6.8e9, capitalExpenditure: -2.1e9, commonDividendsPaid: -8.36e9 }],
    );
    expect(c.years[0].shares).toBe(4.32e9);
    expect(c.years[0].dividendsPaid).toBe(8.36e9);
  });
});

describe("settings and glossary", () => {
  it("has a switch for every new company-page section", () => {
    const ids = SECTIONS.map((s) => s.id) as string[];
    for (const id of ["changes", "peers", "flags", "price", "dividends"]) expect(ids).toContain(id);
    expect(parsePrefs(JSON.stringify({ hide: ["flags", "price", "nope"] })).hide).toEqual(["flags", "price"]);
  });
  it("lists each term once, A to Z, with Wikipedia links only", () => {
    const g = glossary();
    expect(new Set(g.map((e) => e.id)).size).toBe(g.length);
    expect(g.map((e) => e.term)).toEqual([...g.map((e) => e.term)].sort((a, b) => a.localeCompare(b)));
    for (const e of g) if (e.url) expect(e.url.startsWith("https://en.wikipedia.org/wiki/")).toBe(true);
    for (const e of g) expect(TRADE_WORDS.test(e.plain.replace(/buy(s)? (its own )?shares back|buyback/gi, ""))).toBe(false);
    expect(g.filter((e) => matches(e, "capex")).map((e) => e.id)).toEqual(["capex"]);
  });
});
