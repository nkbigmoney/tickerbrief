import { describe, expect, it } from "vitest";
import { indexSeries, niceScale, spread, type Series } from "@/lib/compare";
import { DEMO } from "@/lib/demo-data";
import { buildPeHistory } from "@/lib/pehistory";
import { biggestFall, dayMs, fmtDay, growthSince, monthTicks, priceOn, spanWords, yearRange, type PricePoint } from "@/lib/prices";
import type { CompanyData, YearRow } from "@/lib/types";

const DAY = 86_400_000;

/** One closing price every `step` days, starting on `from`. */
const closes = (from: string, prices: number[], step = 1): PricePoint[] =>
  prices.map((p, i) => ({ d: new Date(Date.parse(`${from}T00:00:00Z`) + i * step * DAY).toISOString().slice(0, 10), p }));

const up = [100, 104, 108, 112, 116, 120]; // the high: 120 on 6 Jan
const down = [110, 100, 90, 80, 70, 65, 60]; // the low: 60 on 13 Jan
const back = [70, 80, 90, 100, 110, 115, 119, 121]; // first close back at the high: 121 on 21 Jan

describe("dates and spans in everyday words", () => {
  it("writes a date and the time between two dates", () => {
    expect(fmtDay("2022-01-03")).toBe("3 Jan 2022");
    expect(spanWords("2024-01-01", "2024-01-01")).toBe("0 days");
    expect(spanWords("2024-01-01", "2024-01-02")).toBe("1 day");
    expect(spanWords("2024-01-01", "2024-01-10")).toBe("9 days");
    expect(spanWords("2024-01-01", "2024-02-12")).toBe("6 weeks");
    expect(spanWords("2024-01-01", "2024-08-01")).toBe("7 months");
    expect(spanWords("2022-01-01", "2024-07-01")).toBe("2.5 years");
    expect(spanWords("2020-01-01", "2023-01-01")).toBe("3 years");
  });
  it("finds the last close on or shortly before a date", () => {
    const points: PricePoint[] = [{ d: "2024-09-25", p: 10 }, { d: "2024-09-27", p: 11 }, { d: "2024-10-02", p: 12 }];
    expect(priceOn(points, "2024-09-27")).toEqual({ d: "2024-09-27", p: 11 });
    expect(priceOn(points, "2024-09-28")).toEqual({ d: "2024-09-27", p: 11 });
    expect(priceOn(points, "2024-10-10")).toEqual({ d: "2024-10-02", p: 12 });
    expect(priceOn(points, "2024-10-20")).toBeNull();
    expect(priceOn(points, "2024-09-20")).toBeNull();
    expect(priceOn([], "2024-09-20")).toBeNull();
  });
});

describe("ups and downs", () => {
  it("finds the biggest fall, when it bottomed, and when the price got back", () => {
    const f = biggestFall(closes("2024-01-01", [...up, ...down, ...back, 124, 126, 128, 130]))!;
    expect(f.drop).toBeCloseTo(-0.5, 9);
    expect(f.peak).toEqual({ d: "2024-01-06", p: 120 });
    expect(f.trough).toEqual({ d: "2024-01-13", p: 60 });
    expect(f.recovered).toEqual({ d: "2024-01-21", p: 121 });
    expect(f.gap).toBeCloseTo(130 / 120 - 1, 9);
  });
  it("says so when the price has not got back yet", () => {
    const f = biggestFall(closes("2024-01-01", [...up, ...down, ...Array.from({ length: 10 }, (_, i) => 62 + i)]))!;
    expect(f.recovered).toBeNull();
    expect(f.gap).toBeCloseTo(71 / 120 - 1, 9);
  });
  it("reports nothing for a short history or a price that only rose", () => {
    expect(biggestFall(closes("2024-01-01", up))).toBeNull();
    expect(biggestFall(closes("2024-01-01", Array.from({ length: 30 }, (_, i) => 100 + i)))).toBeNull();
    expect(biggestFall(closes("2024-01-01", Array.from({ length: 30 }, (_, i) => (i === 15 ? 114 : 100 + i))))).toBeNull();
  });
  it("places today's price between the year's low and high", () => {
    const year = Array.from({ length: 250 }, (_, i) => 50 + i * 0.2); // 50 up to 99.8
    const r = yearRange([{ d: "2022-06-01", p: 1 }, ...closes("2024-01-01", [...year, 75])])!;
    expect(r.low.p).toBe(50);
    expect(r.high.p).toBeCloseTo(99.8, 9);
    expect(r.last.p).toBe(75);
    expect(r.position).toBeCloseTo(25 / 49.8, 9);
    expect(yearRange(closes("2024-01-01", Array.from({ length: 30 }, () => 10)))!.position).toBe(0.5);
    expect(yearRange(closes("2024-01-01", [1, 2, 3]))).toBeNull();
  });
  it("works out what money put in at the start became", () => {
    const g = growthSince(closes("2019-12-02", Array.from({ length: 261 }, (_, i) => 50 + (92 * i) / 260), 7))!;
    expect(g.from).toEqual({ d: "2019-12-02", p: 50 });
    expect(g.to.d).toBe("2024-11-25");
    expect(g.multiple).toBeCloseTo(2.84, 9);
    expect(g.years).toBeCloseTo(1820 / 365.25, 9);
    expect(g.perYear as number).toBeGreaterThan(0.23);
    expect(g.perYear as number).toBeLessThan(0.24);
    // Under a year there is no yearly rate to quote; under three months there is nothing to say.
    expect(growthSince(closes("2024-01-01", Array.from({ length: 200 }, (_, i) => 10 + i * 0.01)))!.perYear).toBeNull();
    expect(growthSince(closes("2024-01-01", Array.from({ length: 30 }, () => 10)))).toBeNull();
  });
});

const company = (years: Partial<YearRow>[]): CompanyData => ({
  symbol: "TEST", name: "Test Corp", sector: "", industry: "", price: 120, marketCap: 120e9, currency: "USD", source: "live",
  years: years.map((y, i) => ({
    year: `FY${2022 + i}`, revenue: 100e9, grossProfit: 40e9, operatingIncome: 20e9, netIncome: 10e9, eps: 1,
    totalAssets: 200e9, totalLiabilities: 100e9, equity: 100e9, totalDebt: 50e9, cash: 10e9, currentAssets: 60e9, currentLiabilities: 40e9, ...y,
  })),
});

describe("price compared with profit, through the years", () => {
  const points: PricePoint[] = [{ d: "2022-12-30", p: 40 }, { d: "2023-06-30", p: 70 }, { d: "2023-12-29", p: 100 }, { d: "2024-12-31", p: 90 }];
  const c = company([{ ended: "2022-12-31", eps: 2 }, { ended: "2023-12-31", eps: 4 }, { ended: "2024-12-31", eps: -1 }]);

  it("divides the year-end price by that year's profit per share", () => {
    const h = buildPeHistory(c, points, 30)!;
    expect(h.years).toEqual([
      { year: "FY2022", price: 40, pe: 20, loss: false },
      { year: "FY2023", price: 100, pe: 25, loss: false },
      { year: "FY2024", price: 90, pe: null, loss: true },
    ]);
    expect(h.low.year).toBe("FY2022");
    expect(h.high.year).toBe("FY2023");
    expect(h.today).toBe(30);
  });
  it("describes where today's figure sits, without judging it", () => {
    expect(buildPeHistory(c, points, 30)!.here).toMatch(/higher than at any of those year-ends/);
    expect(buildPeHistory(c, points, 22)!.here).toMatch(/sits inside that range/);
    expect(buildPeHistory(c, points, 10)!.here).toMatch(/lower than at any of those year-ends/);
    const all = [30, 22, 10, null].map((t) => buildPeHistory(c, points, t)!.here).join(" ");
    expect(all).toMatch(/no figure for FY2024/);
    expect(all).not.toMatch(/\b(buy|sell|cheap|expensive|undervalued|overvalued|bargain|should)\b|NaN|undefined|Infinity/i);
  });
  it("needs two years it can price", () => {
    expect(buildPeHistory(company([{ ended: "2022-12-31", eps: 2 }, { ended: "2023-12-31", eps: -4 }]), points, 30)).toBeNull();
    expect(buildPeHistory(c, [{ d: "2024-12-31", p: 90 }], 30)).toBeNull();
    // The demo companies have no year-end dates, so the section stays hidden for them.
    expect(buildPeHistory(DEMO.AAPL, points, 30)).toBeNull();
  });
});

describe("share prices from a common starting point", () => {
  const a: Series = { symbol: "AAA", name: "Alpha", slot: 0, points: closes("2024-01-01", Array.from({ length: 30 }, (_, i) => 100 + i)) };
  // Starts five days later, falls a little each day, and did not trade on the 10th.
  const b: Series = { symbol: "BBB", name: "Beta", slot: 1, points: closes("2024-01-06", Array.from({ length: 25 }, (_, j) => 50 - 0.2 * j)).filter((x) => x.d !== "2024-01-10") };

  it("starts every line at zero on the first day they all have a price", () => {
    const ix = indexSeries([a, b], "1y")!;
    expect(ix.start).toBe("2024-01-06");
    expect(ix.end).toBe("2024-01-30");
    expect(ix.rows).toHaveLength(25);
    expect(ix.rows[0]).toEqual({ d: "2024-01-06", AAA: 0, BBB: 0 });
  });
  it("carries the last price over a day with no trade, and ranks where each ended", () => {
    const ix = indexSeries([a, b], "1y")!;
    expect(ix.rows.find((r) => r.d === "2024-01-10")!.BBB).toBe(-1.2);
    expect(ix.ends).toEqual([
      { symbol: "AAA", name: "Alpha", slot: 0, change: 22.86 },
      { symbol: "BBB", name: "Beta", slot: 1, change: -9.6 },
    ]);
  });
  it("keeps each company's colour slot whatever order they finish in", () => {
    const ix = indexSeries([b, a], "5y")!;
    expect(ix.ends.map((e) => [e.symbol, e.slot])).toEqual([["AAA", 0], ["BBB", 1]]);
  });
  it("needs two companies with enough history", () => {
    expect(indexSeries([a], "1y")).toBeNull();
    expect(indexSeries([a, { ...b, points: b.points.slice(0, 5) }], "1y")).toBeNull();
    expect(indexSeries([], "1y")).toBeNull();
  });
  it("picks round numbers for the axis", () => {
    expect(niceScale(-9.6, 22.86)).toEqual({ lo: -10, hi: 30, ticks: [-10, 0, 10, 20, 30] });
    expect(niceScale(0, 100)).toEqual({ lo: 0, hi: 100, ticks: [0, 20, 40, 60, 80, 100] });
    expect(niceScale(-3.2, 4.1)).toEqual({ lo: -4, hi: 6, ticks: [-4, -2, 0, 2, 4, 6] });
  });
  it("moves end labels apart without changing their order or leaving the chart", () => {
    expect(spread([10, 12, 50], 0, 100, 14)).toEqual([10, 24, 50]);
    expect(spread([95, 99], 0, 100, 14)).toEqual([86, 100]);
    expect(spread([50, 10, 12], 0, 100, 14)).toEqual([50, 10, 24]);
    expect(spread([], 0, 100, 14)).toEqual([]);
  });
});

describe("marks on a chart's time axis", () => {
  const label = (t: number) => new Date(t).toISOString().slice(0, 10);

  it("marks every other month across one year", () => {
    expect(monthTicks("2025-12-10", "2026-12-10").map(label)).toEqual(["2026-01-01", "2026-03-01", "2026-05-01", "2026-07-01", "2026-09-01", "2026-11-01"]);
  });

  it("marks one month a year across five years, evenly apart", () => {
    const ticks = monthTicks("2021-12-17", "2026-12-10");
    expect(ticks.map(label)).toEqual(["2022-01-01", "2023-01-01", "2024-01-01", "2025-01-01", "2026-01-01"]);
    expect(ticks.every((t) => t >= dayMs("2021-12-17") && t <= dayMs("2026-12-10"))).toBe(true);
  });

  it("gives nothing for an empty or backwards span", () => {
    expect(monthTicks("2026-01-01", "2026-01-01")).toEqual([]);
    expect(monthTicks("2026-02-01", "2026-01-01")).toEqual([]);
  });
});
