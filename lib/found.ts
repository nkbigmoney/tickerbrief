import { fxFactor, type Rates } from "./currency";
import { positionFromBrief, positionFromListing, type BriefLike, type Position } from "./portfolio";
import type { Listing } from "./types";

/** What the server sends back for a ticker: a full brief, or just a price for a fund. */
export type Found = { kind: "brief"; brief: BriefLike } | { kind: "listing"; listing: Listing };

/** Ask for one ticker. Only the ticker is sent: share counts never leave the browser. */
export async function fetchHolding(symbol: string): Promise<Found> {
  const ask = () => fetch(`/api/company/${encodeURIComponent(symbol)}`, { headers: { accept: "application/json" } });
  let res = await ask();
  // A big portfolio can ask for more companies at once than a minute allows. Wait as long as the server says, then try once more.
  if (res.status === 429) {
    const wait = Math.min(Math.max(Number(res.headers.get("Retry-After")) || 5, 1), 60);
    await new Promise((done) => setTimeout(done, wait * 1000 + 300));
    res = await ask();
  }
  const json = (await res.json().catch(() => null)) as (Partial<BriefLike> & { error?: string; listing?: Partial<Listing> }) | null;
  if (res.ok && json?.company && json.strength) return { kind: "brief", brief: { company: json.company, strength: json.strength } };
  const l = json?.listing;
  if (l && typeof l.name === "string" && typeof l.price === "number" && l.price > 0 && typeof l.currency === "string") {
    return { kind: "listing", listing: { symbol, name: l.name, fund: l.fund === true, price: l.price, currency: l.currency, dividend: typeof l.dividend === "number" ? l.dividend : null } };
  }
  throw new Error(json?.error ?? "This company could not be loaded.");
}

/** Turn a looked-up ticker into a holding. `cost` is per share in `cur`; it is converted at today's rate. */
export function toPosition(symbol: string, shares: number, cost: number | null, cur: string, found: Found, rates: Rates): Position {
  const currency = found.kind === "brief" ? found.brief.company.currency : found.listing.currency;
  const f = cost === null ? null : fxFactor(cur, currency, rates);
  const paid = cost === null || f === null ? null : cost * f;
  return found.kind === "brief" ? positionFromBrief(symbol, shares, paid, found.brief) : positionFromListing(symbol, shares, paid, found.listing);
}
