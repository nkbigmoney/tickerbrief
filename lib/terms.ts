/** The Wikipedia article behind each scorecard measure, with a one-line teaser in our own words. */
export const TERMS: Record<string, { title: string; url: string; blurb: string }> = {
  growth: {
    title: "Revenue",
    url: "https://en.wikipedia.org/wiki/Revenue",
    blurb: "Revenue is the money a company takes in from selling its products or services, before any costs are taken off. Sales growth is how much that figure changed from one year to the next.",
  },
  margin: {
    title: "Profit margin",
    url: "https://en.wikipedia.org/wiki/Profit_margin",
    blurb: "Profit margin is the slice of each sale that is left as profit once every cost has been paid.",
  },
  pe: {
    title: "Price–earnings ratio",
    url: "https://en.wikipedia.org/wiki/Price%E2%80%93earnings_ratio",
    blurb: "The price–earnings ratio compares a company's share price with the profit it earns per share. It shows how much investors are paying for each unit of profit.",
  },
  de: {
    title: "Debt-to-equity ratio",
    url: "https://en.wikipedia.org/wiki/Debt-to-equity_ratio",
    blurb: "The debt-to-equity ratio compares what a company has borrowed with what its shareholders own.",
  },
  current: {
    title: "Current ratio",
    url: "https://en.wikipedia.org/wiki/Current_ratio",
    blurb: "The current ratio compares what a company can turn into cash within a year with the bills it must pay within a year.",
  },
  fcf: {
    title: "Free cash flow",
    url: "https://en.wikipedia.org/wiki/Free_cash_flow",
    blurb: "Free cash flow is the cash a business brings in from its normal operations, minus what it spends on equipment, buildings and other long-term assets. It is the money left over to pay down debt, reward shareholders or invest in something new.",
  },
  dividend: {
    title: "Dividend",
    url: "https://en.wikipedia.org/wiki/Dividend",
    blurb: "A dividend is cash a company pays to its shareholders out of its profit, usually every three months. Here it is shown per share for the whole year.",
  },
  yield: {
    title: "Dividend yield",
    url: "https://en.wikipedia.org/wiki/Dividend_yield",
    blurb: "Dividend yield is a year's dividends per share divided by the current share price. It shows how much cash the shares pay out each year for every 100 invested at today's price.",
  },
  payout: {
    title: "Dividend payout ratio",
    url: "https://en.wikipedia.org/wiki/Dividend_payout_ratio",
    blurb: "The payout ratio is the share of a year's profit paid out as dividends. A ratio above 100% means the company paid out more than it earned that year.",
  },
  buyback: {
    title: "Share repurchase",
    url: "https://en.wikipedia.org/wiki/Share_repurchase",
    blurb: "A share repurchase, or buyback, is when a company uses its own cash to take its shares back off the market. Fewer shares are left, so each one owns a slightly bigger slice of the company.",
  },
  drawdown: {
    title: "Drawdown",
    url: "https://en.wikipedia.org/wiki/Drawdown_(economics)",
    blurb: "A drawdown is the fall from a high point in a price to the lowest point that follows, before the old high is reached again. It is a simple way to describe how rough the ride has been.",
  },
  roe: {
    title: "Return on equity",
    url: "https://en.wikipedia.org/wiki/Return_on_equity",
    blurb: "Return on equity measures how much profit a company makes for each unit of money its shareholders have put in.",
  },
};
