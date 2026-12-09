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
  roe: {
    title: "Return on equity",
    url: "https://en.wikipedia.org/wiki/Return_on_equity",
    blurb: "Return on equity measures how much profit a company makes for each unit of money its shareholders have put in.",
  },
};
