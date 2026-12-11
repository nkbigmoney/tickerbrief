import type { About, CompanyData, YearRow } from "./types";

/**
 * Demo data, in billions of USD: rough, hand-entered figures based on past annual reports.
 * Share prices are made up. Good enough to try the app; not for real analysis.
 * Add an FMP_API_KEY for live numbers.
 */
type Raw = [year: number, rev: number, gp: number, oi: number, ni: number, eps: number, assets: number, liab: number, eq: number, debt: number, cash: number, ca: number, cl: number];

const B = 1e9;

/** Cash flow per year, same order as the rows: [cash from operations, spending on long-term assets]. */
type Cash = [ocf: number, capex: number];
/** Per year: [average diluted shares, dividends paid, spent buying back shares], all in billions. */
type Owners = [shares: number, dividends: number, buybacks: number];

function rows(raw: Raw[], cashFlow: Cash[] = [], owners: Owners[] = []): YearRow[] {
  return raw.map(([y, rev, gp, oi, ni, eps, assets, liab, eq, debt, cash, ca, cl], i) => ({
    year: `FY${y}`,
    revenue: rev * B,
    grossProfit: gp * B,
    operatingIncome: oi * B,
    netIncome: ni * B,
    eps,
    totalAssets: assets * B,
    totalLiabilities: liab * B,
    equity: eq * B,
    totalDebt: debt * B,
    cash: cash * B,
    currentAssets: ca * B,
    currentLiabilities: cl * B,
    ...(cashFlow[i] ? { operatingCashFlow: cashFlow[i][0] * B, capex: cashFlow[i][1] * B } : {}),
    ...(owners[i] ? { shares: owners[i][0] * B, ...(cashFlow[i] ? { dividendsPaid: owners[i][1] * B, buybacks: owners[i][2] * B } : {}) } : {}),
  }));
}

/** Written by hand for the demo companies. Head counts are from the FY2024 annual reports. */
const ABOUT: Record<string, About> = {
  AAPL: {
    description: "Apple designs and sells the iPhone, Mac, iPad, Apple Watch and AirPods, and runs services such as the App Store, iCloud, Apple Music and Apple Pay. The iPhone brings in about half of its sales.",
    employees: 164_000, hq: "Cupertino, California", website: "https://www.apple.com/", listed: "1980-12-12", exchange: "NASDAQ",
  },
  MSFT: {
    description: "Microsoft makes Windows and the Office apps, runs the Azure cloud platform, and owns LinkedIn, GitHub and Xbox. Selling software and cloud services to businesses is the largest part of what it does.",
    employees: 228_000, hq: "Redmond, Washington", website: "https://www.microsoft.com/", listed: "1986-03-13", exchange: "NASDAQ",
  },
  KO: {
    description: "Coca-Cola sells soft drinks and other beverages in more than 200 countries, including Coca-Cola, Sprite, Fanta, Minute Maid and Powerade. It mostly makes the concentrates and syrups; partner bottlers make and deliver the finished drinks.",
    employees: 69_700, hq: "Atlanta, Georgia", website: "https://www.coca-colacompany.com/", listed: "1919-09-05", exchange: "NYSE",
  },
  TSLA: {
    description: "Tesla makes electric cars, including the Model 3, Model Y and Cybertruck, and sells batteries and solar panels for homes and power companies. Cars bring in most of its sales.",
    employees: 125_700, hq: "Austin, Texas", website: "https://www.tesla.com/", listed: "2010-06-29", exchange: "NASDAQ",
  },
};

const NOTE = "Demo data: rough, hand-entered figures based on past annual reports, with a made-up share price. For trying the app, not for real analysis.";

export const DEMO: Record<string, CompanyData> = {
  AAPL: {
    symbol: "AAPL", name: "Apple Inc.", sector: "Technology", industry: "Consumer Electronics",
    price: 230, marketCap: 230 * 15.4 * B, currency: "USD", source: "demo", note: NOTE, about: ABOUT.AAPL,
    years: rows([
      [2020, 274.5, 105.0, 66.3, 57.4, 3.28, 323.9, 258.5, 65.3, 112.4, 38.0, 143.7, 105.4],
      [2021, 365.8, 152.8, 108.9, 94.7, 5.61, 351.0, 287.9, 63.1, 124.7, 34.9, 134.8, 125.5],
      [2022, 394.3, 170.8, 119.4, 99.8, 6.11, 352.8, 302.1, 50.7, 120.1, 23.6, 135.4, 154.0],
      [2023, 383.3, 169.1, 114.3, 97.0, 6.13, 352.6, 290.4, 62.1, 111.1, 30.0, 143.6, 145.3],
      [2024, 391.0, 180.7, 123.2, 93.7, 6.08, 365.0, 308.0, 57.0, 106.6, 29.9, 153.0, 176.4],
    ], [[80.7, 7.3], [104.0, 11.1], [122.2, 10.7], [110.5, 11.0], [118.3, 9.4]],
      [[17.53, 14.08, 72.4], [16.86, 14.47, 86.0], [16.33, 14.84, 89.4], [15.81, 15.03, 77.6], [15.41, 15.23, 95.0]]),
  },
  MSFT: {
    symbol: "MSFT", name: "Microsoft Corporation", sector: "Technology", industry: "Software",
    price: 420, marketCap: 420 * 7.47 * B, currency: "USD", source: "demo", note: NOTE, about: ABOUT.MSFT,
    years: rows([
      [2020, 143.0, 96.9, 53.0, 44.3, 5.76, 301.3, 183.0, 118.3, 70.0, 13.6, 181.9, 72.3],
      [2021, 168.1, 115.9, 69.9, 61.3, 8.05, 333.8, 191.8, 142.0, 67.8, 14.2, 184.4, 88.7],
      [2022, 198.3, 135.6, 83.4, 72.7, 9.65, 364.8, 198.3, 166.5, 61.3, 13.9, 169.7, 95.1],
      [2023, 211.9, 146.1, 88.5, 72.4, 9.68, 412.0, 205.8, 206.2, 60.0, 34.7, 184.3, 104.1],
      [2024, 245.1, 171.0, 109.4, 88.1, 11.8, 512.2, 243.7, 268.5, 67.1, 18.3, 159.7, 125.3],
    ], [[60.7, 15.4], [76.7, 20.6], [89.0, 23.9], [87.6, 28.1], [118.5, 44.5]],
      [[7.68, 15.14, 23.0], [7.61, 16.52, 27.4], [7.54, 18.14, 32.7], [7.47, 19.8, 22.2], [7.47, 21.77, 17.3]]),
  },
  KO: {
    symbol: "KO", name: "The Coca-Cola Company", sector: "Consumer Staples", industry: "Beverages",
    price: 63, marketCap: 63 * 4.31 * B, currency: "USD", source: "demo", note: NOTE, about: ABOUT.KO,
    years: rows([
      [2020, 33.0, 19.6, 9.0, 7.75, 1.8, 87.3, 66.0, 21.3, 42.8, 6.8, 19.2, 14.6],
      [2021, 38.7, 23.3, 10.3, 9.77, 2.25, 94.4, 69.5, 24.9, 42.8, 9.7, 22.5, 19.9],
      [2022, 43.0, 25.0, 10.9, 9.54, 2.19, 92.8, 66.9, 25.9, 39.1, 9.5, 22.6, 19.7],
      [2023, 45.8, 27.2, 11.3, 10.7, 2.47, 97.7, 70.2, 27.5, 42.1, 9.4, 26.7, 23.6],
      [2024, 47.1, 28.7, 10.0, 10.6, 2.46, 100.5, 74.2, 26.3, 45.2, 10.8, 25.0, 25.2],
    ], [[9.8, 1.2], [12.6, 1.4], [11.0, 1.5], [11.6, 1.9], [6.8, 2.1]],
      [[4.32, 7.05, 0.1], [4.34, 7.25, 0.1], [4.35, 7.62, 1.4], [4.33, 7.95, 2.3], [4.32, 8.36, 1.8]]),
  },
  TSLA: {
    symbol: "TSLA", name: "Tesla, Inc.", sector: "Consumer Discretionary", industry: "Automobiles",
    price: 350, marketCap: 350 * 3.48 * B, currency: "USD", source: "demo", note: NOTE, about: ABOUT.TSLA,
    years: rows([
      [2020, 31.5, 6.6, 2.0, 0.72, 0.21, 52.1, 28.4, 23.7, 11.7, 19.4, 26.7, 14.2],
      [2021, 53.8, 13.6, 6.5, 5.5, 1.63, 62.1, 30.5, 31.6, 6.8, 17.6, 27.1, 19.7],
      [2022, 81.5, 20.9, 13.7, 12.6, 3.62, 82.3, 36.4, 45.9, 5.7, 16.3, 40.9, 26.7],
      [2023, 96.8, 17.7, 8.9, 15.0, 4.3, 106.6, 43.0, 63.6, 9.6, 16.4, 49.6, 28.7],
      [2024, 97.7, 17.5, 7.1, 7.1, 2.04, 122.1, 48.4, 73.7, 13.6, 16.1, 58.4, 28.8],
    ], [[5.9, 3.2], [11.5, 6.5], [14.7, 7.2], [13.3, 8.9], [14.9, 11.3]],
      [[3.25, 0, 0], [3.39, 0, 0], [3.48, 0, 0], [3.49, 0, 0], [3.5, 0, 0]]),
  },
};

export const DEMO_TICKERS = Object.keys(DEMO);
