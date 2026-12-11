import { describe, expect, it } from "vitest";
import { parseTicker, guestNameSchema } from "@/lib/validate";
import { createRateLimiter } from "@/lib/ratelimit";
import { DEMO } from "@/lib/demo-data";
import { buildScorecard, buildSummary, computeMetrics, projectWhatIf, shortName, splitHundred } from "@/lib/metrics";
import { fmtMoney, fmtPct } from "@/lib/format";

describe("ticker validation", () => {
  it("accepts and normalises real tickers", () => {
    expect(parseTicker(" aapl ")).toBe("AAPL");
    expect(parseTicker("brk.b")).toBe("BRK.B");
  });
  it("rejects injection and junk", () => {
    for (const bad of ["", "../etc", "AAPL&apikey=x", "<script>", "A".repeat(11), "AA PL", "a/b", "%2e%2e", null, 42, {}]) {
      expect(parseTicker(bad)).toBeNull();
    }
  });
  it("validates guest names", () => {
    expect(guestNameSchema.safeParse("Ryan O'Neil").success).toBe(true);
    expect(guestNameSchema.safeParse("<img src=x>").success).toBe(false);
    expect(guestNameSchema.safeParse("").success).toBe(false);
    expect(guestNameSchema.safeParse("x".repeat(41)).success).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and resets after the window", () => {
    const check = createRateLimiter(3, 1000);
    expect(check("u", 0).ok).toBe(true);
    expect(check("u", 1).ok).toBe(true);
    expect(check("u", 2).ok).toBe(true);
    const blocked = check("u", 3);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect(check("other", 3).ok).toBe(true);
    expect(check("u", 1001).ok).toBe(true);
  });
});

describe("metrics", () => {
  it("computes Apple demo ratios", () => {
    const m = computeMetrics(DEMO.AAPL);
    expect(m.pe).toBeCloseTo(230 / 6.08, 3);
    expect(m.netMargin).toBeCloseTo(93.7 / 391, 3);
    expect(m.revenueGrowth).toBeCloseTo(391 / 383.3 - 1, 3);
    expect(m.debtToEquity).toBeCloseTo(106.6 / 57, 3);
    expect(m.currentRatio).toBeCloseTo(153 / 176.4, 3);
  });
  it("builds a six-item scorecard with text for every demo company", () => {
    for (const c of Object.values(DEMO)) {
      const items = buildScorecard(c, computeMetrics(c));
      expect(items).toHaveLength(6);
      for (const i of items) {
        expect(i.here.length).toBeGreaterThan(10);
        expect(i.ask).toContain("?");
        expect(`${i.here} ${i.ask} ${i.display}`).not.toMatch(/NaN|undefined|Infinity/);
      }
      const summary = buildSummary(c, items);
      expect(summary).toMatch(/rules of thumb/);
      // Educational wording only: the app must never tell anyone to trade.
      expect(`${summary} ${items.map((i) => `${i.here} ${i.ask} ${i.grade}`).join(" ")}`).not.toMatch(/\b(buy|sell|invest in|should you|undervalued|overvalued|bargain)\b/i);
    }
  });
  it("handles losses and negative equity without crashing", () => {
    const base = DEMO.KO;
    const last = { ...base.years[4], netIncome: -1e9, eps: -0.2, equity: -5e9 };
    const c = { ...base, years: [...base.years.slice(0, 4), last] };
    const m = computeMetrics(c);
    expect(m.pe).toBeNull();
    expect(m.roe).toBeNull();
    const items = buildScorecard(c, m);
    expect(items.find((i) => i.id === "pe")!.tone).toBe("na");
    expect(splitHundred(last)).toBeNull();
    expect(items.find((i) => i.id === "de")!.tone).toBe("caution");
    expect(items.find((i) => i.id === "margin")!.grade).toBe("Losing money");
  });
  it("handles a single year of history", () => {
    const c = { ...DEMO.KO, years: DEMO.KO.years.slice(4) };
    const m = computeMetrics(c);
    expect(m.revenueGrowth).toBeNull();
    expect(buildScorecard(c, m)).toHaveLength(6);
  });
});

describe("plain-English helpers", () => {
  it("shortens company names", () => {
    expect(shortName("The Coca-Cola Company")).toBe("Coca-Cola");
    expect(shortName("Tesla, Inc.")).toBe("Tesla");
    expect(shortName("Apple Inc.")).toBe("Apple");
    expect(shortName("Inc.")).toBe("Inc.");
  });
  it("treats valuation as a description, never as a strength", () => {
    for (const c of Object.values(DEMO)) {
      const pe = buildScorecard(c, computeMetrics(c)).find((i) => i.id === "pe")!;
      expect(pe.tone).not.toBe("good");
    }
    const tsla = buildSummary(DEMO.TSLA, buildScorecard(DEMO.TSLA, computeMetrics(DEMO.TSLA)));
    expect(tsla).toContain("The number worth a second look is its price compared with profit (P/E).");
  });
  it("splits $100 of sales into whole dollars that add up, with profit matching the margin", () => {
    for (const c of Object.values(DEMO)) {
      for (const row of c.years) {
        const parts = splitHundred(row)!;
        expect(parts.reduce((a, p) => a + p.dollars, 0)).toBe(100);
        for (const p of parts) expect(p.dollars).toBeGreaterThanOrEqual(0);
        const profit = parts.find((p) => p.key === "profit")!.dollars;
        expect(Math.abs(profit - (row.netIncome / row.revenue) * 100)).toBeLessThanOrEqual(1);
      }
    }
  });
  it("copes with companies that report no gross profit, such as banks", () => {
    const bank = { ...DEMO.KO.years[4], revenue: 100e9, grossProfit: 0, operatingIncome: 30e9, netIncome: 24e9 };
    const parts = Object.fromEntries(splitHundred(bank)!.map((p) => [p.key, p.dollars]));
    expect(parts).toEqual({ cost: 0, opex: 70, other: 6, profit: 24 });
  });
});

describe("what-if", () => {
  it("compounds revenue and applies margin and multiple", () => {
    const r = projectWhatIf({ revenue: 100, growth: 0.1, margin: 0.2, multiple: 10, years: 2, shares: 10 });
    expect(r.endRevenue).toBeCloseTo(121);
    expect(r.endEarnings).toBeCloseTo(24.2);
    expect(r.impliedValue).toBeCloseTo(242);
    expect(r.impliedPrice).toBeCloseTo(24.2);
    expect(r.path).toHaveLength(3);
  });
  it("lands on today's price when nothing changes", () => {
    for (const c of Object.values(DEMO)) {
      const m = computeMetrics(c);
      const last = c.years[c.years.length - 1];
      const r = projectWhatIf({ revenue: last.revenue, growth: 0, margin: m.netMargin!, multiple: m.pe!, years: 5, shares: m.shares });
      expect(r.impliedPrice).toBeCloseTo(c.price, 6);
    }
  });
  it("gives zero value when earnings are negative", () => {
    expect(projectWhatIf({ revenue: 100, growth: 0, margin: -0.1, multiple: 20, years: 3, shares: 1 }).impliedValue).toBe(0);
  });
});

describe("format", () => {
  it("formats money and percentages", () => {
    expect(fmtMoney(391e9)).toBe("$391.0B");
    expect(fmtMoney(3.54e12)).toBe("$3.54T");
    expect(fmtMoney(-2.5e6)).toBe("-$2.5M");
    expect(fmtMoney(378.8)).toBe("$378.80");
    expect(fmtMoney(24400)).toBe("$24,400");
    expect(fmtMoney(323.29)).toBe("$323.29");
    expect(fmtPct(0.2396)).toBe("24.0%");
    expect(fmtPct(null)).toBe("n/a");
  });
});
