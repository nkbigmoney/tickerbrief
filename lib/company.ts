import "server-only";
import { cookies } from "next/headers";
import type { About, CompanyData, Listing, YearRow } from "./types";
import { DEMO, DEMO_TICKERS } from "./demo-data";
import type { Suggestion } from "./search";
import { localPeers, nameOf, type Peer } from "./peers";
import { thinPrices, type PricePoint } from "./prices";
import { pickMovers, type Movers } from "./movers";
import { alignShares } from "./shares";
import { cleanKey, KEY_COOKIE } from "./userkey";

const BASE = "https://financialmodelingprep.com/stable";
const PLACEHOLDERS = new Set(["", "your_fmp_api_key_here", "demo", "changeme", "replace_me"]);

export class CompanyError extends Error {
  /** `listing` is set when the ticker has a share price but no statements to grade: a fund, most often. */
  constructor(message: string, public status: number, public listing?: Listing) {
    super(message);
    this.name = "CompanyError";
  }
}

const MSG = {
  limit: "The free data plan's daily limit has been reached. Try again tomorrow, or open one of the demo companies.",
  plan: "This company is not covered by the free data plan.",
  key: "The market-data service rejected this site's API key. The site owner needs to check FMP_API_KEY.",
  down: "The market-data service is having trouble. Try again in a minute.",
  ownLimit: "Your own data key has reached its limit for today. Try again tomorrow, or remove the key in Settings to use the site's.",
  ownKey: "The market-data service rejected your own data key. Check it in Settings, or remove it there to use the site's.",
};

export function hasLiveKey(): boolean {
  return !PLACEHOLDERS.has((process.env.FMP_API_KEY ?? "").trim().toLowerCase());
}

/** The visitor's own key from their cookie. Null when they have not added one, or outside a request. */
async function ownKey(): Promise<string | null> {
  try {
    return cleanKey((await cookies()).get(KEY_COOKIE)?.value);
  } catch {
    return null;
  }
}

/** The visitor's own key when they have one, otherwise the site's. */
async function keyInUse(): Promise<{ key: string; own: boolean }> {
  const own = await ownKey();
  return own ? { key: own, own: true } : { key: (process.env.FMP_API_KEY ?? "").trim(), own: false };
}

/** True when live data can be fetched for this visitor: with the site's key or their own. */
export async function liveAvailable(): Promise<boolean> {
  return hasLiveKey() || (await ownKey()) !== null;
}

/** Try a key once, uncached, before it is saved. Costs one request of that key's allowance. */
export async function checkKey(key: string): Promise<"ok" | "rejected" | "limit" | "down"> {
  try {
    const url = new URL(`${BASE}/profile`);
    url.searchParams.set("symbol", "AAPL");
    url.searchParams.set("apikey", key);
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
    if (res.status === 429) return "limit";
    if (res.status === 401 || res.status === 403) return "rejected";
    if (!res.ok) return "down";
    const json: unknown = await res.json();
    if (Array.isArray(json)) return json.length ? "ok" : "down";
    const detail = typeof json === "object" && json !== null ? String((json as Record<string, unknown>)["Error Message"] ?? "") : "";
    if (/limit/i.test(detail)) return "limit";
    return /api ?key/i.test(detail) ? "rejected" : "down";
  } catch {
    return "down";
  }
}

type Rec = Record<string, unknown>;

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The cache hands back a saved answer however old it is and refreshes it in the background. On a quiet site
 * that means the first visit after a few days shows a days-old share price. An answer more than twice its
 * lifetime old is asked for again instead. A saved answer keeps the provider's Date header, which is how its
 * age is known; without one, or if the fresh request fails, the saved answer is used as before.
 */
async function freshEnough(res: Response, url: URL, revalidate: number, ms: number): Promise<Response> {
  const at = Date.parse(res.headers.get("date") ?? "");
  if (!Number.isFinite(at) || Date.now() - at <= revalidate * 2000) return res;
  try {
    const again = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(ms), headers: { accept: "application/json" } });
    if (!again.ok) return res;
    // A failure can arrive as a 200 with a message where the rows should be. The saved answer beats that.
    const body: unknown = await again.clone().json().catch(() => null);
    return Array.isArray(body) ? again : res;
  } catch {
    return res;
  }
}

const SIX_HOURS = 60 * 60 * 6;

async function fmp(path: string, params: Record<string, string>): Promise<Rec[]> {
  const url = new URL(`${BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  // The key is attached here, on the server, and nowhere else. It is never sent to the browser or logged.
  const { key, own } = await keyInUse();
  url.searchParams.set("apikey", key);
  const limitMsg = own ? MSG.ownLimit : MSG.limit;
  const keyMsg = own ? MSG.ownKey : MSG.key;

  const saved = await fetch(url, {
    next: { revalidate: SIX_HOURS }, // annual statements rarely change; cache 6h to protect the free quota
    signal: AbortSignal.timeout(8000),
    headers: { accept: "application/json" },
  });
  // Only the profile carries the share price. Statements change once a year, so an old copy of those is fine.
  const res = path === "profile" ? await freshEnough(saved, url, SIX_HOURS, 8000) : saved;
  if (res.status === 429) throw new CompanyError(limitMsg, 503);
  if (res.status === 402) throw new CompanyError(MSG.plan, 404);
  if (res.status === 401 || res.status === 403) throw new CompanyError(keyMsg, 502);
  if (!res.ok) throw new CompanyError(MSG.down, 502);

  const json: unknown = await res.json();
  if (Array.isArray(json)) return json.filter(isRec);
  // Some failures arrive as HTTP 200 with an { "Error Message": "..." } body.
  const detail = isRec(json) ? String(json["Error Message"] ?? json["error"] ?? "") : "";
  if (/limit/i.test(detail)) throw new CompanyError(limitMsg, 503);
  if (/premium|subscription|special endpoint|upgrade/i.test(detail)) throw new CompanyError(MSG.plan, 404);
  if (/api ?key/i.test(detail)) throw new CompanyError(keyMsg, 502);
  throw new CompanyError(MSG.down, 502);
}

const yearOf = (r: Rec): string => {
  const y = String(r.fiscalYear ?? r.calendarYear ?? "").trim() || String(r.date ?? "").slice(0, 4);
  return /^\d{4}$/.test(y) ? y : "";
};
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const yes = (v: unknown) => v === true || v === "true";

/** A country code as a name: "JP" becomes "Japan". Falls back to the code. */
function countryName(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return code;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Only ordinary web addresses are passed on, so a profile can never smuggle in a script link. */
function webAddress(raw: string): string {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") && !u.username && !u.password ? u.href : "";
  } catch {
    return "";
  }
}

/** Plain facts from the listing profile. Undefined when the profile has none of them. */
function aboutFrom(p: Rec): About | undefined {
  const description = str(p.description, 4000).replace(/\s+/g, " ");
  const ceo = str(p.ceo, 80);
  const employees = Math.round(num(p.fullTimeEmployees));
  const country = str(p.country, 3);
  const hq = [str(p.city, 60), str(p.state, 40), country && country.toUpperCase() !== "US" ? countryName(country) : ""].filter(Boolean).join(", ");
  const website = webAddress(str(p.website, 200));
  const listed = str(p.ipoDate, 10);
  const exchange = str(p.exchange ?? p.exchangeShortName, 24);
  const about: About = {
    ...(description.length >= 40 ? { description } : {}),
    ...(ceo ? { ceo } : {}),
    ...(employees > 0 ? { employees } : {}),
    ...(hq ? { hq } : {}),
    ...(website ? { website } : {}),
    ...(isDate(listed) ? { listed } : {}),
    ...(exchange ? { exchange } : {}),
  };
  return Object.keys(about).length ? about : undefined;
}

/** What a profile says about a ticker that has a price but nothing to grade. Null without a price. */
export function listingFrom(symbol: string, profile: Rec[]): Listing | null {
  const p = profile[0];
  const price = p ? num(p.price) : 0;
  if (!p || !(price > 0)) return null;
  const currency = str(p.currency, 5);
  const dividend = num(p.lastDividend ?? p.lastDiv);
  return {
    symbol,
    name: str(p.companyName, 120) || symbol,
    fund: yes(p.isEtf) || yes(p.isFund),
    price,
    currency: /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : "USD",
    dividend: dividend > 0 ? dividend : null,
  };
}

/** Turn raw provider rows into our own shape. Exported so it can be unit-tested without the network. */
export function mapLive(symbol: string, profile: Rec[], income: Rec[], balance: Rec[], cashFlow: Rec[] = []): CompanyData {
  const p = profile[0];
  const dated = income.filter((r) => yearOf(r));
  const annual = dated.filter((r) => num(r.revenue) !== 0);
  if (!p || !annual.length) {
    // A company that files reports but has not sold anything yet is a different story from one with no reports.
    const why = p && dated.length ? `${symbol} has filed annual reports but has not reported any sales yet, so there is nothing to grade.` : `No annual financial statements were found for ${symbol}.`;
    throw new CompanyError(why, 404);
  }

  const balByYear = new Map(balance.map((b) => [yearOf(b), b]));
  const cashByYear = new Map(cashFlow.map((r) => [yearOf(r), r]));
  const years: YearRow[] = annual
    .map((i) => {
      const b: Rec = balByYear.get(yearOf(i)) ?? {};
      const cf = cashByYear.get(yearOf(i));
      const assets = num(b.totalAssets);
      const liabilities = num(b.totalLiabilities);
      const equity = num(b.totalStockholdersEquity ?? b.totalEquity);
      const shares = num(i.weightedAverageShsOutDil ?? i.weightedAverageShsOut);
      const ended = str(i.date, 10);
      return {
        year: `FY${yearOf(i)}`,
        revenue: num(i.revenue),
        grossProfit: num(i.grossProfit),
        operatingIncome: num(i.operatingIncome),
        netIncome: num(i.netIncome),
        eps: num(i.epsDiluted ?? i.epsdiluted ?? i.eps),
        totalAssets: assets,
        totalLiabilities: liabilities,
        equity: equity !== 0 ? equity : assets - liabilities,
        totalDebt: num(b.totalDebt),
        cash: num(b.cashAndCashEquivalents),
        currentAssets: num(b.totalCurrentAssets),
        currentLiabilities: num(b.totalCurrentLiabilities),
        ...(shares > 0 ? { shares } : {}),
        ...(isDate(ended) ? { ended } : {}),
        ...(cf
          ? {
              operatingCashFlow: num(cf.operatingCashFlow ?? cf.netCashProvidedByOperatingActivities),
              // Reported as a negative number (money going out); kept positive here.
              capex: Math.abs(num(cf.capitalExpenditure ?? cf.investmentsInPropertyPlantAndEquipment)),
              // Also reported as money going out.
              dividendsPaid: Math.abs(num(cf.commonDividendsPaid ?? cf.netDividendsPaid ?? cf.dividendsPaid)),
              buybacks: Math.abs(num(cf.commonStockRepurchased)),
            }
          : {}),
      };
    })
    .sort((a, b) => a.year.localeCompare(b.year))
    .slice(-5);

  const currency = str(annual[0].reportedCurrency, 5) || str(p.currency, 5) || "USD";
  const quoted = str(p.currency, 5);
  const price = num(p.price);
  const marketCap = num(p.marketCap ?? p.mktCap);
  const about = aboutFrom(p);
  return {
    symbol,
    name: str(p.companyName, 120) || symbol,
    sector: str(p.sector, 60),
    industry: str(p.industry, 80),
    price,
    marketCap,
    currency: /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : "USD",
    ...(/^[A-Za-z]{3}$/.test(quoted) ? { priceCurrency: quoted.toUpperCase() } : {}),
    source: "live",
    ...(about ? { about } : {}),
    // Per-share figures are put in today's quoted shares, so they line up with the share price.
    years: alignShares(years, price, marketCap),
  };
}

/** The error for a ticker that has a price but no statements, carrying what is known about it. */
function unbriefable(symbol: string, profile: Rec[], cause: CompanyError): CompanyError {
  const listing = listingFrom(symbol, profile);
  if (!listing) return cause;
  const message = listing.fund
    ? `${listing.name} (${symbol}) is a fund. It holds shares in many companies instead of publishing its own sales and profit, so there is no brief for it.`
    : cause.message;
  return new CompanyError(message, 404, listing);
}

/**
 * Tickers this server has already found to have a price but no statements, and why.
 * Asking again would spend three requests of the daily allowance on the same answer.
 */
const noStatements = new Map<string, { until: number; why: string }>();
const REMEMBER_MS = 6 * 60 * 60 * 1000;

/**
 * Share classes are written with a dot by most people and brokers (BRK.B) and with a dash by the data
 * provider (BRK-B). When the dot form finds nothing and the dash form does, the dash form is remembered here.
 */
const providerNames = new Map<string, string>();
const forProvider = (symbol: string) => providerNames.get(symbol) ?? symbol;

async function fetchLive(shown: string, cashFlow: boolean): Promise<CompanyData> {
  // The profile comes first: an unknown ticker stops here, and a fund has no statements to ask for.
  // Either way that is one request instead of four.
  let symbol = forProvider(shown);
  let profile = await fmp("profile", { symbol });
  if (!profile.length && symbol === shown && /\.[A-Z]$/.test(shown)) {
    const dashed = shown.replace(/\.([A-Z])$/, "-$1");
    const again = await fmp("profile", { symbol: dashed });
    if (again.length) {
      if (providerNames.size >= 500) providerNames.clear();
      providerNames.set(shown, dashed);
      [symbol, profile] = [dashed, again];
    }
  }
  if (!profile.length) throw new CompanyError(`Nothing was found for the ticker ${shown}. Check the spelling, or search by the company's name.`, 404);

  // From here on `symbol` is what the provider is asked for and `shown` is what the visitor typed and sees.
  const listing = listingFrom(shown, profile);
  // Kept apart for the site's key and a visitor's own: what one plan does not cover, another may.
  const memo = `${(await keyInUse()).own ? "own" : "site"}:${shown}`;
  const known = noStatements.get(memo);
  if (listing?.fund) throw unbriefable(shown, profile, new CompanyError(MSG.plan, 404));
  if (listing && known && known.until > Date.now()) throw unbriefable(shown, profile, new CompanyError(known.why, 404));

  try {
    const rows = await Promise.all([
      fmp("income-statement", { symbol, limit: "5" }),
      fmp("balance-sheet-statement", { symbol, limit: "5" }),
      // Optional: the brief still works without it, the sections built from it just stay hidden. It is skipped
      // altogether when the page asking has every one of those sections switched off.
      cashFlow ? fmp("cash-flow-statement", { symbol, limit: "5" }).catch(() => [] as Rec[]) : Promise.resolve([] as Rec[]),
    ]);
    return mapLive(shown, profile, ...rows);
  } catch (err) {
    // A ticker with a price but nothing to grade is still reported, so a portfolio can count it.
    if (!(err instanceof CompanyError) || err.status !== 404) throw err;
    if (listing) {
      if (noStatements.size >= 500) noStatements.clear();
      noStatements.set(memo, { until: Date.now() + REMEMBER_MS, why: err.message });
    }
    throw unbriefable(shown, profile, err);
  }
}

/**
 * Symbol must already be validated with parseTicker(). Pass `cashFlow: false` to skip the cash flow statement
 * when nothing on the page will use it, saving one request.
 */
export async function getCompany(symbol: string, { cashFlow = true }: { cashFlow?: boolean } = {}): Promise<CompanyData> {
  const demo = DEMO[symbol];
  if (!(await liveAvailable())) {
    if (demo) return demo;
    throw new CompanyError(
      `TickerBrief is running in demo mode, which covers ${DEMO_TICKERS.join(", ")}. Add your own free data key in Settings to look up ${symbol}.`,
      404,
    );
  }
  try {
    return await fetchLive(symbol, cashFlow);
  } catch (err) {
    // The four demo companies always render, even if the provider is down or over quota.
    if (demo) return { ...demo, note: `Live data was unavailable just now, so this page shows demo data instead. ${demo.note ?? ""}`.trim() };
    if (err instanceof CompanyError) throw err;
    throw new CompanyError(MSG.down, 502);
  }
}

const US_EXCHANGES = new Set(["NASDAQ", "NYSE", "AMEX"]);

/**
 * Look companies up by name with the market-data provider. Results are cached for a day.
 * Only US listings are returned, since those are what the free data plan covers.
 * Any failure returns an empty list: search is a convenience, never a blocker.
 */
export async function searchCompanies(query: string): Promise<Suggestion[]> {
  if (!(await liveAvailable())) return [];
  try {
    const url = new URL(`${BASE}/search-name`);
    // Lower case, so "Nike" and "nike" are one cached answer instead of two requests.
    url.searchParams.set("query", query.toLowerCase());
    url.searchParams.set("limit", "20");
    url.searchParams.set("apikey", (await keyInUse()).key);
    const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 }, signal: AbortSignal.timeout(5000), headers: { accept: "application/json" } });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    if (!Array.isArray(json)) return [];
    const out: Suggestion[] = [];
    for (const r of json.filter(isRec)) {
      const symbol = str(r.symbol, 12).toUpperCase();
      const exchange = str(r.exchange ?? r.exchangeShortName, 20).toUpperCase();
      if (!/^[A-Z0-9][A-Z0-9.\-]{0,9}$/.test(symbol) || !US_EXCHANGES.has(exchange)) continue;
      out.push({ symbol, name: str(r.name, 120) || symbol, exchange });
    }
    return out;
  } catch {
    return [];
  }
}


/** A provider call that is a nice-to-have: any failure gives null, never an error page. */
async function optional(path: string, params: Record<string, string>, revalidate: number, ms = 5000, current = false): Promise<unknown> {
  try {
    const url = new URL(`${BASE}/${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("apikey", (await keyInUse()).key);
    const saved = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(ms), headers: { accept: "application/json" } });
    // `current` is for the day's movers, where a days-old saved answer would be plainly wrong.
    const res = current ? await freshEnough(saved, url, revalidate, ms) : saved;
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const TICKER = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

/**
 * Companies that compete with this one. The built-in groups answer the common cases for free;
 * otherwise the provider is asked once a day. In demo mode only the demo companies can be opened,
 * so only those are offered.
 */
export async function getPeers(symbol: string): Promise<Peer[]> {
  if (!(await liveAvailable())) return localPeers(symbol, 10).filter((p) => p.symbol in DEMO).slice(0, 3);
  const local = localPeers(symbol, 3);
  if (local.length) return local;
  const json = await optional("stock-peers", { symbol: forProvider(symbol) }, 60 * 60 * 24);
  if (!Array.isArray(json)) return [];
  const out: Peer[] = [];
  for (const r of json.filter(isRec)) {
    // Current shape: one row per peer. Older shape: { peersList: [...] }.
    const rows: Rec[] = Array.isArray(r.peersList) ? r.peersList.map((t) => ({ symbol: t })) : [r];
    for (const row of rows) {
      const t = str(row.symbol, 12).toUpperCase();
      if (!TICKER.test(t) || t === symbol || out.some((p) => p.symbol === t)) continue;
      out.push({ symbol: t, name: str(row.companyName, 120) || nameOf(t) });
    }
  }
  return out.slice(0, 3);
}

/** Daily closing prices for about five years, thinned out for the chart. Null in demo mode or on any failure. */
export async function getPriceHistory(symbol: string): Promise<PricePoint[] | null> {
  if (!(await liveAvailable())) return null;
  const from = new Date(Date.now() - (5 * 365 + 7) * 86_400_000).toISOString().slice(0, 10);
  // The start date in this request moves on every day, so a saved answer is never more than a day old.
  const json = await optional("historical-price-eod/light", { symbol: forProvider(symbol), from }, SIX_HOURS, 8000);
  const rows: unknown[] = Array.isArray(json) ? json : isRec(json) && Array.isArray(json.historical) ? json.historical : [];
  const points = thinPrices(
    rows.filter(isRec).map((r) => ({ d: str(r.date, 10), p: num(r.price ?? r.close) })),
  );
  return points.length >= 10 ? points : null;
}

/**
 * Today's biggest rises and falls among US shares. Two provider calls, cached for an hour to protect
 * the free daily allowance. Null in demo mode, or when the data plan doesn't offer the lists or the call fails.
 */
export async function getMovers(): Promise<Movers | null> {
  if (!(await liveAvailable())) return null;
  const [gains, losses] = await Promise.all([
    optional("biggest-gainers", {}, 60 * 60, 3000, true),
    optional("biggest-losers", {}, 60 * 60, 3000, true),
  ]);
  const up = pickMovers(gains, "up");
  const down = pickMovers(losses, "down");
  return up.length || down.length ? { up, down } : null;
}
