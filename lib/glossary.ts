import { TERMS } from "./terms";

export type GlossaryEntry = {
  id: string;
  term: string;
  /** Other names for the same thing, including the one TickerBrief uses on screen. */
  also?: string;
  plain: string;
  /** The Wikipedia article, when there is a good one. */
  url?: string;
};

const W = "https://en.wikipedia.org/wiki/";

/** Every term TickerBrief uses, in plain English. Sorted A to Z when read through `glossary()`. */
const ENTRIES: GlossaryEntry[] = [
  { id: "revenue", term: "Revenue", also: "Sales", plain: "All the money a company takes in from selling its products or services in a year, before any costs come off.", url: TERMS.growth.url },
  { id: "growth", term: "Sales growth", also: "Revenue growth", plain: "How much more (or less) a company sold this year than last year, as a percentage." },
  { id: "net-income", term: "Net income", also: "Profit, earnings", plain: "What is left of the year's sales after every cost, interest payment and tax. The bottom line.", url: `${W}Net_income` },
  { id: "gross-profit", term: "Gross profit", also: "After product costs", plain: "Sales minus the direct cost of making or buying what was sold. Running costs like offices and marketing have not come off yet.", url: `${W}Gross_margin` },
  { id: "operating-income", term: "Operating income", also: "After running costs", plain: "Profit from the business itself, after product costs and the costs of running the company, but before interest and tax.", url: `${W}Earnings_before_interest_and_taxes` },
  { id: "margin", term: "Profit margin", also: "Net margin", plain: "The share of each sale kept as profit. A 20% margin means $20 of profit for every $100 of sales.", url: TERMS.margin.url },
  { id: "eps", term: "Earnings per share", also: "EPS", plain: "A year's profit divided by the number of shares. What one share earned.", url: `${W}Earnings_per_share` },
  { id: "pe", term: "Price-to-earnings ratio", also: "P/E", plain: "The share price divided by earnings per share. How many years of today's profit the share price covers. High means the market expects growth; low can mean cheap or troubled.", url: TERMS.pe.url },
  { id: "market-cap", term: "Market capitalisation", also: "Company value, market cap", plain: "The share price times the number of shares. What the stock market says the whole company is worth today.", url: `${W}Market_capitalization` },
  { id: "assets", term: "Assets", also: "What it owns", plain: "Everything a company owns that has value: cash, buildings, equipment, stock waiting to be sold, money customers owe it.", url: `${W}Asset` },
  { id: "liabilities", term: "Liabilities", also: "What it owes", plain: "Everything a company owes: loans, unpaid bills, taxes due, money it has promised to pay later.", url: `${W}Liability_(accounting)` },
  { id: "equity", term: "Shareholders' equity", also: "Left for owners", plain: "What the company owns minus what it owes. The part that belongs to shareholders on paper.", url: `${W}Equity_(finance)` },
  { id: "debt", term: "Debt", plain: "Money the company has borrowed and must pay back, usually with interest. Bank loans and bonds.", url: `${W}Debt` },
  { id: "de", term: "Debt-to-equity ratio", also: "Debt load", plain: "Debt divided by shareholders' equity. Above 1 means the company has borrowed more than its owners have in it.", url: TERMS.de.url },
  { id: "current", term: "Current ratio", also: "Short-term cushion", plain: "What a company can turn into cash within a year, divided by the bills due within a year. Below 1 means the bills are bigger.", url: TERMS.current.url },
  { id: "roe", term: "Return on equity", also: "ROE", plain: "A year's profit divided by shareholders' equity. How hard the owners' money is working.", url: TERMS.roe.url },
  { id: "ocf", term: "Operating cash flow", also: "Cash from running the business", plain: "The cash that actually came in from the company's normal business during the year. Unlike profit, it is not shaped by accounting estimates.", url: `${W}Operating_cash_flow` },
  { id: "capex", term: "Capital expenditure", also: "Capex", plain: "Money spent on things that last for years, such as factories, equipment, buildings and data centres.", url: `${W}Capital_expenditure` },
  { id: "fcf", term: "Free cash flow", plain: "Cash from running the business minus capital expenditure. The money left over to pay down debt, pay shareholders or put into something new.", url: TERMS.fcf.url },
  { id: "dividend", term: "Dividend", plain: "Cash a company pays its shareholders out of its profit, usually every three months. Not every company pays one.", url: `${W}Dividend` },
  { id: "yield", term: "Dividend yield", plain: "A year's dividends per share divided by today's share price. A 3% yield means $3 a year for every $100 of shares.", url: `${W}Dividend_yield` },
  { id: "payout", term: "Payout ratio", plain: "The share of a year's profit paid out as dividends. Above 100% means it paid out more than it earned.", url: `${W}Dividend_payout_ratio` },
  { id: "dilution", term: "Share dilution", plain: "When a company issues new shares, often to pay staff or raise money, each existing share owns a smaller slice of the company.", url: `${W}Stock_dilution` },
  { id: "buyback", term: "Share buyback", plain: "When a company uses its cash to buy its own shares back, so each remaining share owns a bigger slice.", url: `${W}Share_repurchase` },
  { id: "fiscal-year", term: "Fiscal year", also: "FY", plain: "The twelve months a company uses for its annual report. It does not always match the calendar year: Apple's ends in late September.", url: `${W}Fiscal_year` },
  { id: "ticker", term: "Ticker symbol", also: "Ticker", plain: "The short code a company's shares trade under, like AAPL for Apple or KO for Coca-Cola.", url: `${W}Ticker_symbol` },
  { id: "sector", term: "Sector", plain: "A broad group of businesses that do similar things, such as technology or consumer staples. Companies in one sector often rise and fall together.", url: `${W}Economic_sector` },
  { id: "drawdown", term: "Drawdown", also: "Biggest fall", plain: "How far a share price fell from a high point to the lowest point that followed, before it got back to that high. A 30% drawdown turned $100 into $70 along the way.", url: `${W}Drawdown_(economics)` },
  { id: "range", term: "52-week range", also: "This year's range", plain: "The lowest and the highest price a share has traded at over the past year." },
  { id: "stock-split", term: "Stock split", plain: "When a company swaps each share for several new ones. The price per share drops to match, and nothing about the company or what a shareholder owns changes. A 4-for-1 split turns one $400 share into four $100 shares.", url: `${W}Stock_split` },
  { id: "fund", term: "Fund", also: "ETF, index fund", plain: "A basket holding shares in many companies at once, traded as a single share. It has no sales or profit of its own, so TickerBrief counts it in a portfolio but cannot grade it.", url: `${W}Exchange-traded_fund` },
  { id: "strength", term: "Buy strength", plain: "TickerBrief's own score out of 100. It rolls six measures together: 80 points for how healthy the business looks and 20 for the share price compared with profit. A summary of past results, not a forecast or a recommendation." },
];

/** One entry by its id, for the pop-ups on the company page. */
export function glossaryEntry(id: string): GlossaryEntry | undefined {
  return ENTRIES.find((e) => e.id === id);
}

export function glossary(): GlossaryEntry[] {
  return [...ENTRIES].sort((a, b) => a.term.localeCompare(b.term));
}

/** Does the entry match what was typed? Looks at the term, its other names and the explanation. */
export function matches(e: GlossaryEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [e.term, e.also ?? "", e.plain].some((s) => s.toLowerCase().includes(q));
}
