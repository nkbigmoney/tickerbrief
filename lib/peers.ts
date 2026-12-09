import { POPULAR } from "./popular";

export type Peer = { symbol: string; name: string };

/**
 * Hand-picked groups of companies that compete with each other, so the most common
 * lookups never spend the market-data quota. A company can sit in more than one group.
 */
export const PEER_GROUPS: readonly (readonly string[])[] = [
  ["AAPL", "MSFT", "GOOGL", "META", "AMZN"],
  ["NVDA", "AMD", "INTC", "AVGO", "QCOM", "TXN"],
  ["MSFT", "ORCL", "CRM", "ADBE", "IBM", "CSCO"],
  ["TSLA", "F", "GM", "TM"],
  ["KO", "PEP", "KDP", "MNST"],
  ["PG", "CL"],
  ["KHC", "MDLZ", "HSY", "PEP"],
  ["JPM", "BAC", "WFC", "C", "GS", "MS"],
  ["V", "MA", "AXP", "PYPL"],
  ["WMT", "COST", "TGT", "AMZN"],
  ["HD", "LOW"],
  ["MCD", "SBUX", "CMG", "YUM"],
  ["NFLX", "DIS", "SPOT", "CMCSA"],
  ["JNJ", "PFE", "MRK", "ABBV", "LLY"],
  ["UNH", "CVS"],
  ["XOM", "CVX"],
  ["T", "VZ", "TMUS"],
  ["BA", "LMT", "GE"],
  ["CAT", "HON", "MMM", "GE"],
  ["UPS", "FDX"],
  ["META", "SNAP", "PINS"],
  ["EA", "TTWO", "RBLX"],
  ["UBER", "ABNB"],
  ["AMZN", "BABA", "SHOP"],
];

const NAMES = new Map(POPULAR.map(([t, n]) => [t, n]));

export const nameOf = (symbol: string): string => NAMES.get(symbol) ?? symbol;

/** Competitors from the built-in groups, closest group first, without repeats. Empty when the company is not in any. */
export function localPeers(symbol: string, max = 4): Peer[] {
  const out: string[] = [];
  for (const g of PEER_GROUPS) {
    if (!g.includes(symbol)) continue;
    for (const t of g) if (t !== symbol && !out.includes(t)) out.push(t);
  }
  return out.slice(0, max).map((t) => ({ symbol: t, name: nameOf(t) }));
}

/** A link to the compare page with this company and its peers, at most four in all. */
export function compareHref(symbol: string, peers: Peer[]): string {
  return `/compare?t=${[symbol, ...peers.map((p) => p.symbol)].slice(0, 4).map(encodeURIComponent).join(",")}`;
}
