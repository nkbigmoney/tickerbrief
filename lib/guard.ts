import "server-only";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { CompanyError, getCompany } from "./company";
import { convertCompany, convertListing, fxFactor } from "./currency";
import { getRates } from "./fx";
import { getPrefs } from "./prefs-server";
import { buildScorecard, buildSummary, computeMetrics } from "./metrics";
import { buildStrength } from "./strength";
import { ipLookupLimiter, lookupLimiter, shareGlobalLimiter, shareLimiter, shareNewCompanyLimiter } from "./ratelimit";
import type { Listing } from "./types";
import { parseTicker } from "./validate";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}

/** "1 second", "30 seconds", "2 minutes": a wait put in words. */
function seconds(sec: number): string {
  const s = Math.max(1, Math.ceil(sec));
  if (s < 90) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.ceil(s / 60);
  if (m < 90) return `${m} minutes`;
  const h = Math.ceil(m / 60);
  return `${h} hours`;
}

export type Lookup =
  | { ok: true; data: ReturnType<typeof shape> }
  | {
      ok: false;
      status: number;
      message: string;
      retryAfterSec?: number;
      /** Set for a ticker with a price but no brief (a fund, most often), in the display currency. */
      listing?: Listing;
    };

/** `priceFactor` turns a share price in the trading currency into the display currency. */
export function shape(company: Awaited<ReturnType<typeof getCompany>>, priceFactor = 1) {
  const metrics = computeMetrics(company);
  const scorecard = buildScorecard(company, metrics);
  return { company, metrics, scorecard, summary: buildSummary(company, scorecard), strength: buildStrength(company, metrics), priceFactor };
}

/** Auth check, input validation and rate limiting in front of every company lookup. */
export async function guardedLookup(rawTicker: string, opts: { cashFlow?: boolean } = {}): Promise<Lookup> {
  const session = await auth();
  if (!session?.user) return { ok: false, status: 401, message: "Sign in required." };

  let decoded = rawTicker;
  try {
    decoded = decodeURIComponent(rawTicker);
  } catch {
    /* fall through to validation */
  }
  const symbol = parseTicker(decoded);
  if (!symbol) return { ok: false, status: 400, message: "That does not look like a ticker symbol. Try something like AAPL or BRK.B." };

  // The shared per-address count is only touched by someone still inside their own limit,
  // so one person over theirs cannot use up the allowance of everyone else on the same network.
  const byUser = lookupLimiter(`u:${session.user.id ?? "anon"}`);
  const byIp = byUser.ok ? ipLookupLimiter(`ip:${await clientIp()}`) : null;
  const refused = !byUser.ok ? byUser : byIp && !byIp.ok ? byIp : null;
  if (refused) {
    const retryAfterSec = refused.retryAfterSec;
    return { ok: false, status: 429, message: `Too many lookups. Try again in ${seconds(retryAfterSec)}.`, retryAfterSec };
  }

  const settings = Promise.all([getRates(), getPrefs()]);
  try {
    const [raw, [rates, prefs]] = await Promise.all([getCompany(symbol, opts), settings]);
    // Everything downstream (grades, text, charts) works in the user's display currency.
    const company = convertCompany(raw, rates, prefs.currency);
    if (!company.years.length) return { ok: false, status: 404, message: `No annual statements found for ${symbol}.` };
    const priceFactor = company === raw ? 1 : (fxFactor(raw.priceCurrency ?? raw.currency, prefs.currency, rates) ?? 1);
    return { ok: true, data: shape(company, priceFactor) };
  } catch (err) {
    if (err instanceof CompanyError) {
      // A fund has no brief, but its price is still worth passing on so a portfolio can count it.
      const listing = err.listing ? await settings.then(([rates, prefs]) => convertListing(err.listing as Listing, rates, prefs.currency), () => undefined) : undefined;
      return { ok: false, status: err.status, message: err.message, ...(listing ? { listing } : {}) };
    }
    console.error("lookup failed", err instanceof Error ? err.name : "unknown");
    return { ok: false, status: 500, message: "Something went wrong on our side." };
  }
}

/** Companies opened from share links lately, and until when their answer is still in the cache. */
const shareSeen = new Map<string, number>();

/**
 * For public share pages and their preview images: no sign-in, tighter limits, and figures
 * in the currency the shares trade in, so every viewer sees the same thing.
 */
export async function publicLookup(rawTicker: string): Promise<Lookup> {
  let decoded = rawTicker;
  try {
    decoded = decodeURIComponent(rawTicker);
  } catch {
    /* fall through to validation */
  }
  const symbol = parseTicker(decoded);
  if (!symbol) return { ok: false, status: 400, message: "That does not look like a ticker symbol." };

  // A visitor already over their own limit must not count toward the limit everyone shares,
  // or one busy address could shut the share pages for every other visitor.
  const byIp = shareLimiter(`ip:${await clientIp()}`);
  const refused = !byIp.ok ? byIp : shareGlobalLimiter("all");
  if (!refused.ok) {
    const retryAfterSec = refused.retryAfterSec;
    return { ok: false, status: 429, message: `Too many requests. Try again in ${seconds(retryAfterSec)}.`, retryAfterSec };
  }
  // A company opened from a share link in the last six hours is answered from the cache. A new one is not,
  // and only so many new ones are allowed in a day.
  const now = Date.now();
  if (!((shareSeen.get(symbol) ?? 0) > now)) {
    const fresh = shareNewCompanyLimiter("all");
    if (!fresh.ok) return { ok: false, status: 429, message: "Share pages have opened as many new companies as they can today. Sign in to read this brief, or try again tomorrow.", retryAfterSec: fresh.retryAfterSec };
    if (shareSeen.size >= 500) shareSeen.clear();
    shareSeen.set(symbol, now + 6 * 60 * 60 * 1000);
  }
  try {
    // Nothing on a share page is built from the cash flow statement, so it is not asked for.
    const raw = await getCompany(symbol, { cashFlow: false });
    if (!raw.years.length) return { ok: false, status: 404, message: `No annual statements found for ${symbol}.` };
    // Some companies report in one currency and trade in another (a Chinese company listed in New York).
    // Their figures are put into the trading currency, so the price and the profit are never a mix of the two.
    const traded = raw.priceCurrency ?? raw.currency;
    const company = traded === raw.currency ? raw : convertCompany(raw, await getRates(), traded);
    return { ok: true, data: shape(company) };
  } catch (err) {
    if (err instanceof CompanyError) return { ok: false, status: err.status, message: err.message };
    return { ok: false, status: 500, message: "Something went wrong on our side." };
  }
}
