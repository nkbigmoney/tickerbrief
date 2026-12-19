import type { CompanyData, Listing } from "./types";

/** How many units of each currency one US dollar buys. */
export type Rates = Record<string, number>;

/**
 * Used when the live rates cannot be fetched, and for currencies the live feed does not carry.
 * Approximate, from December 2026.
 */
export const FALLBACK_RATES: Rates = {
  USD: 1, EUR: 0.922, GBP: 0.77, CAD: 1.426, AUD: 1.52, JPY: 160.7, INR: 92.5, CHF: 0.855, CNY: 6.67, HKD: 7.83,
  SGD: 1.293, MXN: 19.9, BRL: 5.76, KRW: 1319, SEK: 10.36, NOK: 9.86, DKK: 6.89, NZD: 1.85, ZAR: 17.4, ILS: 3.27,
  PLN: 4.1, TRY: 51, THB: 33.9, IDR: 18400, MYR: 4.14, PHP: 64.2, CZK: 22.6, HUF: 340, TWD: 32, SAR: 3.75, AED: 3.6725,
  // Reporting currencies of companies listed in New York that the live feed has no rate for.
  ARS: 1623, CLP: 1013, COP: 3471, PEN: 3.47, VND: 26026, KZT: 463, EGP: 54.1, NGN: 1390, PKR: 277, UAH: 45.2, UYU: 41.7,
};

/** Multiply an amount in `from` by this to get the amount in `to`. Null when a rate is unknown. */
export function fxFactor(from: string, to: string, rates: Rates): number | null {
  if (from === to) return 1;
  const a = rates[from];
  const b = rates[to];
  return a > 0 && b > 0 ? b / a : null;
}

/**
 * Re-express a company's figures in the display currency.
 * Statements are converted from the reporting currency and the share price from the trading currency,
 * so ratios that mix the two (like P/E) come out right. Left untouched if a rate is missing.
 */
export function convertCompany(c: CompanyData, rates: Rates, target: string): CompanyData {
  const priceCurrency = c.priceCurrency ?? c.currency;
  const fs = fxFactor(c.currency, target, rates);
  const fp = fxFactor(priceCurrency, target, rates);
  if (fs === null || fp === null || (fs === 1 && fp === 1)) return c;
  return {
    ...c,
    price: c.price * fp,
    marketCap: c.marketCap * fp,
    currency: target,
    priceCurrency: target,
    convertedFrom: c.currency !== target ? c.currency : priceCurrency,
    ...(c.currency !== priceCurrency ? { mixedCurrency: true as const } : {}),
    years: c.years.map((y) => ({
      year: y.year,
      revenue: y.revenue * fs,
      grossProfit: y.grossProfit * fs,
      operatingIncome: y.operatingIncome * fs,
      netIncome: y.netIncome * fs,
      eps: y.eps * fs,
      totalAssets: y.totalAssets * fs,
      totalLiabilities: y.totalLiabilities * fs,
      equity: y.equity * fs,
      totalDebt: y.totalDebt * fs,
      cash: y.cash * fs,
      currentAssets: y.currentAssets * fs,
      currentLiabilities: y.currentLiabilities * fs,
      ...(y.operatingCashFlow !== undefined ? { operatingCashFlow: y.operatingCashFlow * fs } : {}),
      ...(y.capex !== undefined ? { capex: y.capex * fs } : {}),
      ...(y.shares !== undefined ? { shares: y.shares } : {}),
      ...(y.dividendsPaid !== undefined ? { dividendsPaid: y.dividendsPaid * fs } : {}),
      ...(y.buybacks !== undefined ? { buybacks: y.buybacks * fs } : {}),
      ...(y.ended !== undefined ? { ended: y.ended } : {}),
    })),
  };
}

/** A fund's price and payout in the display currency. Left untouched if the rate is missing. */
export function convertListing(l: Listing, rates: Rates, target: string): Listing {
  const f = fxFactor(l.currency, target, rates);
  if (f === null || f === 1) return l;
  return { ...l, price: l.price * f, dividend: l.dividend === null ? null : l.dividend * f, currency: target };
}
