import { describe, expect, it } from "vitest";
import { buildCash } from "@/lib/cash";
import { convertCompany } from "@/lib/currency";
import { DEMO } from "@/lib/demo-data";
import { slicesBy, type Row } from "@/lib/portfolio";
import { POPULAR } from "@/lib/popular";
import { parsePrefs, SECTION_GROUPS, SECTIONS } from "@/lib/prefs";
import { cleanQuery, mergeSuggestions, rankLocal } from "@/lib/search";
import { TERMS } from "@/lib/terms";
import type { CompanyData } from "@/lib/types";

describe("profit vs cash", () => {
  it("works for every demo company and stays sensible", () => {
    for (const c of Object.values(DEMO)) {
      const v = buildCash(c);
      expect(v).not.toBeNull();
      expect(v!.years).toHaveLength(5);
      expect(`${v!.here} ${v!.ask}`).not.toMatch(/NaN|undefined|Infinity/);
      expect(`${v!.here} ${v!.ask} ${v!.grade}`).not.toMatch(/\b(buy|sell|undervalued|overvalued|bargain)\b/i);
    }
  });
  it("grades the demo companies by how much profit came in as cash", () => {
    const aapl = buildCash(DEMO.AAPL)!;
    expect(aapl.conversion).toBeCloseTo(118.3 / 93.7, 6);
    expect(aapl.latest.free).toBeCloseTo((118.3 - 9.4) * 1e9, -3);
    expect(aapl).toMatchObject({ grade: "Profit backed by cash", tone: "good" });
    expect(buildCash(DEMO.KO)).toMatchObject({ grade: "Cash lags profit", tone: "caution" });
    expect(buildCash(DEMO.TSLA)!.here).toContain("left over");
  });
  it("handles losses, cash going out and missing statements", () => {
    const base = DEMO.KO;
    const withLast = (patch: Partial<CompanyData["years"][number]>): CompanyData => ({ ...base, years: [...base.years.slice(0, -1), { ...base.years[4], ...patch }] });
    expect(buildCash(withLast({ netIncome: -1e9, operatingCashFlow: 2e9 }))!.grade).toBe("Cash coming in despite a loss");
    expect(buildCash(withLast({ netIncome: -1e9, operatingCashFlow: -2e9 }))!.grade).toBe("Losing money and cash");
    expect(buildCash(withLast({ operatingCashFlow: -1e9 }))!.grade).toBe("Cash flowing out");
    expect(buildCash(withLast({ capex: 20e9 }))!.here).toContain("short");
    expect(buildCash({ ...base, years: base.years.map(({ operatingCashFlow: _o, capex: _c, ...y }) => y) })).toBeNull();
  });
  it("converts cash flow with the rest of the figures", () => {
    const eur = convertCompany(DEMO.AAPL, { USD: 1, EUR: 0.5 }, "EUR");
    expect(eur.years[4].operatingCashFlow).toBeCloseTo(59.15e9, -3);
    expect(eur.years[4].capex).toBeCloseTo(4.7e9, -3);
    expect(buildCash(eur)!.conversion).toBeCloseTo(buildCash(DEMO.AAPL)!.conversion!, 9);
    expect(TERMS.fcf.url).toBe("https://en.wikipedia.org/wiki/Free_cash_flow");
  });
});

describe("company search", () => {
  it("accepts names and tickers and rejects junk", () => {
    expect(cleanQuery("  coca   cola ")).toBe("coca cola");
    expect(cleanQuery("BRK.B")).toBe("BRK.B");
    expect(cleanQuery("AT&T")).toBe("AT&T");
    for (const bad of ["", "   ", "<script>", "a".repeat(41), "x?apikey=1", null, 3]) expect(cleanQuery(bad)).toBeNull();
  });
  it("finds companies by ticker, name and nickname, best match first", () => {
    expect(rankLocal("AAPL", POPULAR)[0].symbol).toBe("AAPL");
    expect(rankLocal("apple", POPULAR)[0].symbol).toBe("AAPL");
    expect(rankLocal("coca cola", POPULAR)[0].symbol).toBe("KO");
    expect(rankLocal("cocacola", POPULAR)[0].symbol).toBe("KO");
    expect(rankLocal("coke", POPULAR)[0].symbol).toBe("KO");
    expect(rankLocal("google", POPULAR)[0].symbol).toBe("GOOGL");
    expect(rankLocal("facebook", POPULAR)[0].symbol).toBe("META");
    expect(rankLocal("mcdonald's", POPULAR)[0].symbol).toBe("MCD");
    expect(rankLocal("t", POPULAR)[0].symbol).toBe("T");
    expect(rankLocal("zzzz", POPULAR)).toEqual([]);
    expect(rankLocal("a", POPULAR).length).toBeLessThanOrEqual(8);
  });
  it("has one entry per ticker and merges without repeats", () => {
    expect(new Set(POPULAR.map((p) => p[0])).size).toBe(POPULAR.length);
    const merged = mergeSuggestions([{ symbol: "A", name: "a" }], [{ symbol: "A", name: "x" }, { symbol: "B", name: "b" }]);
    expect(merged.map((m) => m.symbol)).toEqual(["A", "B"]);
  });
});

describe("portfolio pie slices", () => {
  const row = (symbol: string, value: number, sector = ""): Row =>
    ({ symbol, name: symbol, sector, shares: 1, cost: null, price: value, score: 50, label: "", tone: "neutral", weak: [], value, weight: 0, gain: null, income: null });
  it("keeps the five biggest and folds the rest into Other", () => {
    const rows = [row("A", 50), row("B", 40), row("C", 30), row("D", 20), row("E", 10), row("F", 5), row("G", 5)];
    const s = slicesBy(rows, (r) => ({ key: r.symbol, label: r.symbol }));
    expect(s.map((x) => x.label)).toEqual(["A", "B", "C", "D", "E", "Other (2)"]);
    expect(s.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 9);
    expect(s[5].value).toBe(10);
  });
  it("shows a sixth group by name instead of an Other of one", () => {
    const rows = ["A", "B", "C", "D", "E", "F"].map((k, i) => row(k, 10 - i));
    expect(slicesBy(rows, (r) => ({ key: r.symbol, label: r.symbol })).map((x) => x.label)).toEqual(["A", "B", "C", "D", "E", "F"]);
  });
  it("groups by sector and handles an empty portfolio", () => {
    const s = slicesBy([row("A", 30, "Tech"), row("B", 10, "Tech"), row("C", 60, "")], (r) => ({ key: r.sector || "-", label: r.sector || "Not listed" }));
    expect(s.map((x) => [x.label, x.share])).toEqual([["Not listed", 0.6], ["Tech", 0.4]]);
    expect(slicesBy([], (r) => ({ key: r.symbol, label: r.symbol }))).toEqual([]);
  });
});

describe("settings toggles", () => {
  it("covers every new part and every group", () => {
    const ids = SECTIONS.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["cash", "recent", "pfcharts"]));
    for (const s of SECTIONS) expect(SECTION_GROUPS.some((g) => g.where === s.where)).toBe(true);
    expect(parsePrefs(JSON.stringify({ hide: ["recent", "pfcharts", "cash"] })).hide).toEqual(["cash", "recent", "pfcharts"]);
  });
});
