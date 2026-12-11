import { afterEach, describe, expect, it, vi } from "vitest";
import { CompanyError, getCompany, listingFrom, mapLive } from "@/lib/company";
import { convertListing } from "@/lib/currency";
import { computeMetrics } from "@/lib/metrics";
import { alignShares } from "@/lib/shares";
import type { Listing, YearRow } from "@/lib/types";

const B = 1e9;

/** One year of a steady company: 10 billion shares earning 1 each, paying all of it out. Bent into shape per test. */
const year = (n: number, y: Partial<YearRow> = {}): YearRow => ({
  year: `FY${n}`, revenue: 100 * B, grossProfit: 40 * B, operatingIncome: 20 * B, netIncome: 10 * B, eps: 1,
  totalAssets: 200 * B, totalLiabilities: 100 * B, equity: 100 * B, totalDebt: 50 * B, cash: 10 * B,
  currentAssets: 60 * B, currentLiabilities: 40 * B, shares: 10 * B, dividendsPaid: 10 * B, buybacks: 0, ...y,
});

describe("share counts that line up with today's share", () => {
  it("leaves the figures alone when they already agree, which is the usual case", () => {
    const years = [year(2022), year(2023, { shares: 9.7 * B, eps: 1.03 }), year(2024, { shares: 9.4 * B, eps: 1.06 })];
    expect(alignShares(years, 50, 50 * 9.3 * B)).toBe(years);
    expect(alignShares(years, 0, 0)).toBe(years);
    const tiny = [year(2024, { shares: undefined, eps: 0.01 })];
    expect(alignShares(tiny, 50, 500 * B)).toBe(tiny);
  });

  it("re-expresses a foreign company's figures in its US-listed shares", () => {
    // 13 billion ordinary shares; each US-listed share stands for five of them.
    const years = [year(2023, { shares: 13 * B, eps: 0.5, netIncome: 6.5 * B }), year(2024, { shares: 13 * B, eps: 0.5, netIncome: 6.5 * B })];
    const out = alignShares(years, 100, 260 * B);
    for (const y of out) {
      expect(y.eps).toBeCloseTo(2.5, 9);
      expect(y.shares as number).toBeCloseTo(2.6 * B, 0);
    }
    // Price over profit per share now matches market value over profit.
    expect(100 / out[1].eps).toBeCloseTo(260 / 6.5, 6);
  });

  it("restates older years for a split they were never restated for", () => {
    const years = [
      year(2021, { shares: 1 * B, eps: 10 }),
      year(2022, { shares: 1 * B, eps: 10.2, netIncome: 10.2 * B, dividendsPaid: 10.2 * B }),
      year(2023, { shares: 10 * B, eps: 1.05, netIncome: 10.5 * B, dividendsPaid: 10.5 * B }),
      year(2024, { shares: 10 * B, eps: 1.1, netIncome: 11 * B, dividendsPaid: 11 * B }),
    ];
    const out = alignShares(years, 50, 500 * B);
    expect(out.map((y) => +y.eps.toFixed(4))).toEqual([1, 1.02, 1.05, 1.1]);
    expect(out.map((y) => y.shares)).toEqual([10 * B, 10 * B, 10 * B, 10 * B]);
    expect(out[3]).toBe(years[3]);
  });

  it("recognises a three-for-two split and a reverse split", () => {
    const split = alignShares([year(2023, { shares: 2 * B, eps: 5 }), year(2024, { shares: 3 * B, eps: 3.33 })], 100, 300 * B);
    expect(split[0].shares).toBe(3 * B);
    expect(split[0].eps).toBeCloseTo(5 / 1.5, 9);

    const reverse = alignShares(
      [year(2023, { shares: 10 * B, eps: 0.2, netIncome: 2 * B, dividendsPaid: 2 * B }), year(2024, { shares: 1 * B, eps: 2.1, netIncome: 2.1 * B, dividendsPaid: 2.1 * B })],
      30, 30 * B,
    );
    expect(reverse[0].eps).toBeCloseTo(2, 9);
    expect(reverse[0].shares as number).toBeCloseTo(1 * B, 0);
  });

  it("does not mistake new shares sold, or a large buyback, for a split", () => {
    // Half as many shares again, and 60 billion more in shareholders' hands: the shares were sold.
    const issue = [year(2023, { shares: 1 * B, eps: 10 }), year(2024, { shares: 1.5 * B, eps: 6.67, equity: 160 * B })];
    expect(alignShares(issue, 100, 150 * B)).toBe(issue);
    // Three in ten shares gone, and 40 billion spent on them.
    const buyback = [year(2023, { shares: 2 * B, eps: 5 }), year(2024, { shares: 1.4 * B, eps: 7.14, equity: 60 * B, buybacks: 40 * B })];
    expect(alignShares(buyback, 100, 140 * B)).toBe(buyback);
  });

  it("scales every year when the split came after the latest report", () => {
    const out = alignShares([year(2023, { shares: 1 * B, eps: 10 }), year(2024, { shares: 1 * B, eps: 10 })], 50, 200 * B);
    expect(out.map((y) => y.eps)).toEqual([2.5, 2.5]);
    expect(out.map((y) => y.shares)).toEqual([4 * B, 4 * B]);
  });

  it("works from profit per share when the share count is missing", () => {
    const years = [year(2023, { shares: undefined, eps: 10 }), year(2024, { shares: undefined, eps: 1.05, netIncome: 10.5 * B, dividendsPaid: 10.5 * B })];
    const out = alignShares(years, 20, 200 * B);
    expect(out[0].eps).toBeCloseTo(1, 9);
    expect(out[0].shares).toBeUndefined();
  });

  it("trusts only textbook ratios when there is no balance sheet to check against", () => {
    const none = { equity: 0, totalAssets: 0, totalLiabilities: 0 };
    const two = alignShares([year(2023, { ...none, shares: 1 * B, eps: 10 }), year(2024, { ...none, shares: 2 * B, eps: 5 })], 50, 100 * B);
    expect(two[0].eps).toBe(5);
    const odd = [year(2023, { ...none, shares: 1 * B, eps: 10 }), year(2024, { ...none, shares: 1.5 * B, eps: 6.67 })];
    expect(alignShares(odd, 50, 75 * B)).toBe(odd);
  });
});

// Rows shaped like the provider's documented responses (trimmed), newest first.
const profile = [{
  symbol: "NVDA", price: 120.5, marketCap: 2.94e12, companyName: "NVIDIA Corporation", currency: "USD", sector: "Technology", industry: "Semiconductors",
  description: "NVIDIA Corporation designs graphics processors and the software that runs on them, for games, data centres and cars.",
  ceo: "Jensen Huang", fullTimeEmployees: "36000", city: "Santa Clara", state: "CA", country: "US", website: "www.nvidia.com", ipoDate: "1999-01-22", exchange: "NASDAQ",
}];
const income = [
  { date: "2025-01-26", fiscalYear: "2025", reportedCurrency: "USD", revenue: 130.5e9, grossProfit: 97.9e9, operatingIncome: 81.5e9, netIncome: 72.9e9, epsDiluted: 2.94, weightedAverageShsOutDil: 24.8e9 },
  { date: "2024-01-28", fiscalYear: "2024", reportedCurrency: "USD", revenue: 60.9e9, grossProfit: 44.3e9, operatingIncome: 33.0e9, netIncome: 29.8e9, epsDiluted: 1.19, weightedAverageShsOutDil: 24.94e9 },
];
const balance = [
  { date: "2025-01-26", fiscalYear: "2025", cashAndCashEquivalents: 8.6e9, totalCurrentAssets: 80.1e9, totalAssets: 111.6e9, totalCurrentLiabilities: 18.0e9, totalLiabilities: 32.3e9, totalStockholdersEquity: 79.3e9, totalDebt: 10.3e9 },
  { date: "2024-01-28", fiscalYear: "2024", cashAndCashEquivalents: 7.3e9, totalCurrentAssets: 44.3e9, totalAssets: 65.7e9, totalCurrentLiabilities: 10.6e9, totalLiabilities: 22.8e9, totalStockholdersEquity: 43.0e9, totalDebt: 11.1e9 },
];
const cash = [
  { fiscalYear: "2025", operatingCashFlow: 64.1e9, capitalExpenditure: -3.2e9, commonDividendsPaid: -0.83e9, commonStockRepurchased: -33.7e9 },
  { fiscalYear: "2024", operatingCashFlow: 28.1e9, capitalExpenditure: -1.1e9, commonDividendsPaid: -0.4e9, commonStockRepurchased: -9.5e9 },
];

describe("mapLive: year-ends, buybacks and the plain facts", () => {
  it("keeps the day each year ended, what was spent on buybacks, and what the profile says about the company", () => {
    const c = mapLive("NVDA", profile, income, balance, cash);
    expect(c.years.map((y) => y.ended)).toEqual(["2024-01-28", "2025-01-26"]);
    expect(c.years[1]).toMatchObject({ buybacks: 33.7e9, dividendsPaid: 0.83e9, shares: 24.8e9, eps: 2.94 });
    expect(c.about).toEqual({
      description: profile[0].description, ceo: "Jensen Huang", employees: 36000, hq: "Santa Clara, CA",
      website: "https://www.nvidia.com/", listed: "1999-01-22", exchange: "NASDAQ",
    });
  });

  it("passes on only what is well formed", () => {
    const junk = [{ companyName: "XYZ Co", price: 10, marketCap: 1e9, website: "javascript:alert(1)", ipoDate: "soon", fullTimeEmployees: "many", description: "Too short", city: "Toyota", country: "JP" }];
    expect(mapLive("XYZ", junk, income, []).about).toEqual({ hq: "Toyota, Japan" });
    expect(mapLive("NVDA", [{ companyName: "NVIDIA", price: 120.5, marketCap: 2.94e12 }], income, balance).about).toBeUndefined();
    expect(mapLive("NVDA", profile, income, balance).years[1].buybacks).toBeUndefined();
  });

  it("restates a split the provider left alone, so the P/E is measured in today's shares", () => {
    const inc = [
      { date: "2024-12-31", fiscalYear: "2024", revenue: 100e9, netIncome: 10.5e9, epsDiluted: 1.05, weightedAverageShsOutDil: 10e9 },
      { date: "2023-12-31", fiscalYear: "2023", revenue: 95e9, netIncome: 10e9, epsDiluted: 10, weightedAverageShsOutDil: 1e9 },
    ];
    const bal = [
      { fiscalYear: "2024", totalAssets: 200e9, totalLiabilities: 100e9, totalStockholdersEquity: 100e9 },
      { fiscalYear: "2023", totalAssets: 200e9, totalLiabilities: 100e9, totalStockholdersEquity: 100e9 },
    ];
    const paid = [{ fiscalYear: "2024", operatingCashFlow: 12e9, commonDividendsPaid: -10.5e9 }, { fiscalYear: "2023", operatingCashFlow: 11e9, commonDividendsPaid: -10e9 }];
    const c = mapLive("SPLT", [{ companyName: "Split Co", price: 21, marketCap: 210e9 }], inc, bal, paid);
    expect(c.years.map((y) => +y.eps.toFixed(4))).toEqual([1, 1.05]);
    expect(c.years[0].shares).toBe(10e9);
    expect(computeMetrics(c).pe as number).toBeCloseTo(20, 6);
  });
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Stand in for the data provider. Returns a function listing which endpoints were asked for, in order. */
function provider(answer: (path: string) => Response): () => string[] {
  const mock = vi.fn();
  mock.mockImplementation(async (url: URL) => answer(url.pathname.replace("/stable/", "")));
  vi.stubGlobal("fetch", mock);
  vi.stubEnv("FMP_API_KEY", "test-key-123");
  return () => mock.mock.calls.map((call) => (call[0] as URL).pathname.replace("/stable/", ""));
}

describe("tickers with a price but no annual reports", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("reports a fund from its profile alone, without asking for statements it cannot have", async () => {
    const asked = provider((path) =>
      path === "profile" ? json([{ symbol: "VOO", price: 512.3, companyName: "Vanguard S&P 500 ETF", currency: "USD", isEtf: true, lastDividend: 6.8 }]) : json({ "Error Message": "nope" }, 402),
    );
    const err = await getCompany("VOO").catch((e) => e);
    expect(err).toBeInstanceOf(CompanyError);
    expect(err.status).toBe(404);
    expect(err.message).toMatch(/is a fund/);
    expect(err.listing).toEqual({ symbol: "VOO", name: "Vanguard S&P 500 ETF", fund: true, price: 512.3, currency: "USD", dividend: 6.8 });
    expect(asked()).toEqual(["profile"]);
  });

  it("still reports the price when the plan does not cover the statements, and does not ask for them twice", async () => {
    const asked = provider((path) => (path === "profile" ? json([{ price: 180, companyName: "Toyota Motor Corporation", currency: "USD" }]) : json({ "Error Message": "nope" }, 402)));
    const first = await getCompany("TM").catch((e) => e);
    expect(first.status).toBe(404);
    expect(first.listing).toMatchObject({ symbol: "TM", name: "Toyota Motor Corporation", fund: false, price: 180, dividend: null });
    expect(first.message).toMatch(/free data plan/);
    expect(first.message).not.toContain("test-key-123");
    expect(asked()).toHaveLength(4);
    const again = await getCompany("TM").catch((e) => e);
    expect(again.listing).toMatchObject({ symbol: "TM", price: 180 });
    expect(again.message).toBe(first.message);
    expect(asked()).toHaveLength(5);
  });

  it("stops at the profile for a ticker that does not exist", async () => {
    const asked = provider(() => json([]));
    const err = await getCompany("ZZZZ").catch((e) => e);
    expect(err.status).toBe(404);
    expect(err.listing).toBeUndefined();
    expect(asked()).toEqual(["profile"]);
  });

  it("does not mistake a quota error for a fund", async () => {
    provider((path) => (path === "profile" ? json([{ price: 50, companyName: "Busy Co", currency: "USD" }]) : json({}, 429)));
    const err = await getCompany("BUSY").catch((e) => e);
    expect(err.status).toBe(503);
    expect(err.listing).toBeUndefined();
  });

  it("reads a listing from a profile, and needs a price to do it", () => {
    expect(listingFrom("X", [])).toBeNull();
    expect(listingFrom("X", [{ companyName: "No Price", price: 0 }])).toBeNull();
    expect(listingFrom("ABC", [{ companyName: "ABC Income Fund", price: "25.5", currency: "eur", isFund: "true", lastDiv: 1.2 }])).toEqual({
      symbol: "ABC", name: "ABC Income Fund", fund: true, price: 25.5, currency: "EUR", dividend: 1.2,
    });
    expect(listingFrom("ABC", [{ price: 3, currency: "<b>" }])).toEqual({ symbol: "ABC", name: "ABC", fund: false, price: 3, currency: "USD", dividend: null });
  });

  it("converts a listing into the display currency", () => {
    const l: Listing = { symbol: "VOO", name: "Vanguard S&P 500 ETF", fund: true, price: 500, currency: "USD", dividend: 6 };
    const rates = { USD: 1, EUR: 0.9 };
    expect(convertListing(l, rates, "USD")).toBe(l);
    expect(convertListing(l, rates, "XXX")).toBe(l);
    const e = convertListing(l, rates, "EUR");
    expect(e.price).toBeCloseTo(450, 6);
    expect(e.dividend as number).toBeCloseTo(5.4, 6);
    expect(e.currency).toBe("EUR");
    expect(convertListing({ ...l, dividend: null }, rates, "EUR").dividend).toBeNull();
  });
});
