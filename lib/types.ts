export type YearRow = {
  year: string; // e.g. "FY2024"
  revenue: number;
  grossProfit: number;
  operatingIncome: number;
  netIncome: number;
  eps: number;
  totalAssets: number;
  totalLiabilities: number;
  equity: number;
  totalDebt: number;
  cash: number;
  currentAssets: number;
  currentLiabilities: number;
  /** Cash that came in from running the business. Missing when the cash flow statement was not available. */
  operatingCashFlow?: number;
  /** Money spent on equipment, buildings and other long-term assets, as a positive number. */
  capex?: number;
  /** Average number of shares during the year, counting options and similar (diluted). */
  shares?: number;
  /** Dividends paid to shareholders during the year, as a positive number. Missing without a cash flow statement. */
  dividendsPaid?: number;
  /** Money spent buying back the company's own shares during the year, as a positive number. Missing without a cash flow statement. */
  buybacks?: number;
  /** The day the financial year ended, as YYYY-MM-DD. Missing in demo data. */
  ended?: string;
};

/** A few plain facts about the company, from its listing profile. Every field is optional. */
export type About = {
  /** What the company does, in the data provider's words. */
  description?: string;
  ceo?: string;
  employees?: number;
  /** City and region or country of the head office. */
  hq?: string;
  /** Address of the company's own website, always http or https. */
  website?: string;
  /** The day its shares first traded, as YYYY-MM-DD. */
  listed?: string;
  /** The stock exchange its shares trade on. */
  exchange?: string;
};

/**
 * Something with a share price but no annual statements to grade: a fund, most often.
 * Enough to count it in a portfolio.
 */
export type Listing = {
  symbol: string;
  name: string;
  /** True for exchange-traded and mutual funds. */
  fund: boolean;
  price: number;
  currency: string;
  /** Yearly payout per share as the provider reports it. Null when it does not say. */
  dividend: number | null;
};

export type CompanyData = {
  symbol: string;
  name: string;
  sector: string;
  industry: string;
  price: number;
  marketCap: number;
  /** Currency the statements are in. */
  currency: string;
  /** Currency the share price is quoted in, when it differs from the statements. */
  priceCurrency?: string;
  /** Set when the figures were converted into the display currency: the currency they came from. */
  convertedFrom?: string;
  /** Set when the reports and the share price started out in two different currencies and were brought together. */
  mixedCurrency?: true;
  source: "live" | "demo";
  note?: string;
  about?: About;
  /** Oldest first. */
  years: YearRow[];
};

/**
 * good / neutral / caution are judgements about financial health.
 * info is a plain description with no judgement (used for valuation).
 * na means the number could not be calculated.
 */
export type Tone = "good" | "neutral" | "caution" | "info" | "na";

export type ScoreItem = {
  id: string;
  label: string;
  /** Lower-case name used inside sentences. */
  short: string;
  value: number | null;
  display: string;
  grade: string;
  tone: Tone;
  /** What the measure is, in general. */
  meaning: string;
  /** What it says about this company. */
  here: string;
  /** A question a careful reader would ask next. Never a recommendation. */
  ask: string;
};
