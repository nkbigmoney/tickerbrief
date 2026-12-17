import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompanyError, getCompany, hasLiveKey, mapLive } from "@/lib/company";
import { buildScorecard, computeMetrics } from "@/lib/metrics";

// Rows shaped like the provider's documented responses (trimmed), newest first.
const profile = [{ symbol: "NVDA", price: 120.5, marketCap: 2.94e12, companyName: "NVIDIA Corporation", currency: "USD", sector: "Technology", industry: "Semiconductors" }];
const income = [
  { date: "2025-01-26", fiscalYear: "2025", reportedCurrency: "USD", revenue: 130.5e9, grossProfit: 97.9e9, operatingIncome: 81.5e9, netIncome: 72.9e9, eps: 2.97, epsDiluted: 2.94 },
  { date: "2024-01-28", fiscalYear: "2024", reportedCurrency: "USD", revenue: 60.9e9, grossProfit: 44.3e9, operatingIncome: 33.0e9, netIncome: 29.8e9, eps: 1.21, epsDiluted: 1.19 },
];
const balance = [
  { date: "2025-01-26", fiscalYear: "2025", cashAndCashEquivalents: 8.6e9, totalCurrentAssets: 80.1e9, totalAssets: 111.6e9, totalCurrentLiabilities: 18.0e9, totalLiabilities: 32.3e9, totalStockholdersEquity: 79.3e9, totalDebt: 10.3e9 },
  { date: "2024-01-28", fiscalYear: "2024", cashAndCashEquivalents: 7.3e9, totalCurrentAssets: 44.3e9, totalAssets: 65.7e9, totalCurrentLiabilities: 10.6e9, totalLiabilities: 22.8e9, totalStockholdersEquity: 43.0e9, totalDebt: 11.1e9 },
];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("mapLive", () => {
  it("maps provider rows, oldest year first", () => {
    const c = mapLive("NVDA", profile, income, balance);
    expect(c).toMatchObject({ symbol: "NVDA", name: "NVIDIA Corporation", price: 120.5, currency: "USD", source: "live" });
    expect(c.years.map((y) => y.year)).toEqual(["FY2024", "FY2025"]);
    expect(c.years[1]).toMatchObject({ revenue: 130.5e9, eps: 2.94, equity: 79.3e9, totalDebt: 10.3e9, currentAssets: 80.1e9 });
    const m = computeMetrics(c);
    expect(m.pe).toBeCloseTo(120.5 / 2.94, 3);
    expect(buildScorecard(c, m)).toHaveLength(6);
  });
  it("accepts older field names and missing balance sheets", () => {
    const c = mapLive("XYZ", [{ companyName: "XYZ Co", price: "10", mktCap: 1e9 }], [{ calendarYear: "2023", revenue: 5e8, netIncome: 1e7, epsdiluted: 0.1 }], []);
    expect(c.marketCap).toBe(1e9);
    expect(c.years[0]).toMatchObject({ year: "FY2023", eps: 0.1, totalAssets: 0, equity: 0 });
    expect(buildScorecard(c, computeMetrics(c))).toHaveLength(6);
  });
  it("ignores junk values instead of passing them on", () => {
    const c = mapLive("XYZ", [{ companyName: { evil: true }, price: "abc", currency: "<script>" }], [{ fiscalYear: "2024", revenue: 1e9, netIncome: null, epsDiluted: "NaN" }], []);
    expect(c).toMatchObject({ name: "XYZ", price: 0, currency: "USD" });
    expect(c.years[0]).toMatchObject({ netIncome: 0, eps: 0 });
  });
  it("adds cash flow when it is available, keeping capital spending positive", () => {
    const cash = [{ fiscalYear: "2025", operatingCashFlow: 64.1e9, capitalExpenditure: -3.2e9 }];
    const c = mapLive("NVDA", profile, income, balance, cash);
    expect(c.years[1]).toMatchObject({ operatingCashFlow: 64.1e9, capex: 3.2e9 });
    expect(c.years[0].operatingCashFlow).toBeUndefined();
    expect(mapLive("NVDA", profile, income, balance).years[1].operatingCashFlow).toBeUndefined();
  });
  it("reports unknown companies as not found", () => {
    expect(() => mapLive("ZZZZ", [], [], [])).toThrowError(CompanyError);
  });
});

describe("getCompany", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("serves demo data and never calls out when only the placeholder key is set", async () => {
    vi.stubEnv("FMP_API_KEY", "your_fmp_api_key_here");
    expect(hasLiveKey()).toBe(false);
    expect((await getCompany("AAPL")).source).toBe("demo");
    await expect(getCompany("NVDA")).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls the four documented endpoints with the key, server-side", async () => {
    vi.stubEnv("FMP_API_KEY", "test-key-123");
    fetchMock.mockImplementation(async (url: URL) => json(url.pathname.endsWith("/profile") ? profile : url.pathname.endsWith("/income-statement") ? income : balance));
    const c = await getCompany("NVDA");
    expect(c.source).toBe("live");
    const urls = fetchMock.mock.calls.map((call) => call[0] as URL);
    expect(urls.map((u) => u.pathname).sort()).toEqual(["/stable/balance-sheet-statement", "/stable/cash-flow-statement", "/stable/income-statement", "/stable/profile"]);
    for (const u of urls) {
      expect(u.origin).toBe("https://financialmodelingprep.com");
      expect(u.searchParams.get("symbol")).toBe("NVDA");
      expect(u.searchParams.get("apikey")).toBe("test-key-123");
    }
  });

  it("skips the cash flow statement when the page asking has no use for it", async () => {
    vi.stubEnv("FMP_API_KEY", "test-key-123");
    fetchMock.mockImplementation(async (url: URL) => json(url.pathname.endsWith("/profile") ? profile : url.pathname.endsWith("/income-statement") ? income : balance));
    const c = await getCompany("NVDA", { cashFlow: false });
    expect(c.source).toBe("live");
    const paths = fetchMock.mock.calls.map((call) => (call[0] as URL).pathname).sort();
    expect(paths).toEqual(["/stable/balance-sheet-statement", "/stable/income-statement", "/stable/profile"]);
    expect(c.years.every((y) => y.operatingCashFlow === undefined)).toBe(true);
  });

  it("explains plan limits, quota and bad keys without leaking the key", async () => {
    vi.stubEnv("FMP_API_KEY", "test-key-123");
    for (const [status, expected] of [[402, 404], [429, 503], [401, 502], [500, 502]] as const) {
      fetchMock.mockImplementation(async () => json({ "Error Message": "nope" }, status));
      const err = await getCompany("NVDA").catch((e) => e);
      expect(err).toBeInstanceOf(CompanyError);
      expect(err.status).toBe(expected);
      expect(err.message).not.toContain("test-key-123");
    }
    fetchMock.mockImplementation(async () => json({ "Error Message": "Limit Reach . Please upgrade your plan" }));
    await expect(getCompany("NVDA")).rejects.toMatchObject({ status: 503 });
    fetchMock.mockImplementation(async () => { throw new TypeError("fetch failed: https://x/?apikey=test-key-123"); });
    const err = await getCompany("NVDA").catch((e) => e);
    expect(err.status).toBe(502);
    expect(err.message).not.toContain("test-key-123");
  });

  it("falls back to demo data for the sample companies when the provider fails", async () => {
    vi.stubEnv("FMP_API_KEY", "test-key-123");
    fetchMock.mockImplementation(async () => json({}, 429));
    const c = await getCompany("KO");
    expect(c.source).toBe("demo");
    expect(c.note).toMatch(/Live data was unavailable/);
  });
});
