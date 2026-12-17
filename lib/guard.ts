import "server-only";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { CompanyError, getCompany } from "./company";
import { convertCompany, convertListing, fxFactor } from "./currency";
import { getRates } from "./fx";
import { getPrefs } from "./prefs-server";
import { buildScorecard, buildSummary, computeMetrics } from "./metrics";
import { buildStrength } from "./strength";
import { ipLookupLimiter, lookupLimiter, shareGlobalLimiter, shareLimiter } from "./ratelimit";
import type { Listing } from "./types";
import { parseTicker } from "./validate";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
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

  const byUser = lookupLimiter(`u:${session.user.id ?? "anon"}`);
  const byIp = ipLookupLimiter(`ip:${await clientIp()}`);
  if (!byUser.ok || !byIp.ok) {
    const retryAfterSec = Math.max(byUser.ok ? 0 : byUser.retryAfterSec, byIp.ok ? 0 : byIp.retryAfterSec);
    return { ok: false, status: 429, message: `Too many lookups. Try again in ${retryAfterSec} seconds.`, retryAfterSec };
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

/**
 * For public share pages and their preview images: no sign-in, tighter limits, and figures
 * left in the company's own currency so every viewer sees the same thing.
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

  const byIp = shareLimiter(`ip:${await clientIp()}`);
  const all = shareGlobalLimiter("all");
  if (!byIp.ok || !all.ok) {
    const retryAfterSec = byIp.ok ? all.retryAfterSec : byIp.retryAfterSec;
    return { ok: false, status: 429, message: `Too many requests. Try again in ${retryAfterSec} seconds.`, retryAfterSec };
  }
  try {
    const company = await getCompany(symbol);
    if (!company.years.length) return { ok: false, status: 404, message: `No annual statements found for ${symbol}.` };
    return { ok: true, data: shape(company) };
  } catch (err) {
    if (err instanceof CompanyError) return { ok: false, status: err.status, message: err.message };
    return { ok: false, status: 500, message: "Something went wrong on our side." };
  }
}
