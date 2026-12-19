import { guestNameSchema } from "./validate";

/** Display preferences. Kept in a cookie so the server can render pages the right way first time. */
export const PREFS_COOKIE = "tb_prefs";

export const CURRENCIES = [
  { code: "USD", name: "US dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British pound" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "JPY", name: "Japanese yen" },
  { code: "INR", name: "Indian rupee" },
  { code: "CHF", name: "Swiss franc" },
  { code: "CNY", name: "Chinese yuan" },
  { code: "HKD", name: "Hong Kong dollar" },
  { code: "SGD", name: "Singapore dollar" },
  { code: "MXN", name: "Mexican peso" },
  { code: "BRL", name: "Brazilian real" },
  { code: "KRW", name: "South Korean won" },
] as const;

export const SECTIONS = [
  { id: "sand", where: "home", label: "Moving sand background", hint: "the rippling pattern behind the home page, which parts around your pointer" },
  { id: "movers", where: "dashboard", label: "Today's biggest moves", hint: "the largest rises and falls among US shares, with live data" },
  { id: "brief", where: "company", label: "The brief", hint: "the short written summary" },
  { id: "about", where: "company", label: "About the company", hint: "what it does, where it is based, who runs it" },
  { id: "changes", where: "company", label: "What changed this year", hint: "this year's report against last year's" },
  { id: "peers", where: "company", label: "Similar companies", hint: "competitors to open or compare" },
  { id: "strength", where: "company", label: "Buy strength", hint: "the score out of 100" },
  { id: "scorecard", where: "company", label: "Scorecard", hint: "the six graded measures" },
  { id: "flags", where: "company", label: "Warning signs", hint: "easy-to-miss patterns in the reports" },
  { id: "price", where: "company", label: "Share price chart", hint: "one and five years, with live data" },
  { id: "ride", where: "company", label: "Ups and downs", hint: "biggest fall, time to recover, and what 1,000 became" },
  { id: "pehist", where: "company", label: "P/E through the years", hint: "price compared with profit at each year-end" },
  { id: "cash", where: "company", label: "Profit vs cash", hint: "how much of the profit came in as cash" },
  { id: "dividends", where: "company", label: "Dividends and buybacks", hint: "the cash it hands back to shareholders" },
  { id: "hundred", where: "company", label: "Where the sales money went", hint: "the coloured bar" },
  { id: "charts", where: "company", label: "Charts", hint: "five years of sales, margins and balance sheet" },
  { id: "whatif", where: "company", label: "What if?", hint: "the sliders" },
  { id: "index", where: "company", label: "Section index", hint: "the jump list at the edge of the page" },
  { id: "recent", where: "search", label: "Recently viewed", hint: "your last few companies, shown when you click the search bar" },
  { id: "cmpchart", where: "compare", label: "Share prices on one chart", hint: "every company starting from the same point, with live data" },
  { id: "pfcharts", where: "portfolio", label: "Portfolio pie charts", hint: "your money split by company and by sector" },
  { id: "pfwhatif", where: "portfolio", label: "What if I added…", hint: "try a company and see how your mix would change" },
] as const;

/**
 * Company-page sections built partly from the cash flow statement. When every one of them is switched off,
 * the company page doesn't ask the data provider for that statement at all.
 * "Ups and downs" says whether dividends would add to the return, and "P/E through the years" leans on
 * dividends and buybacks to tell a stock split from a share sale, so both belong here too.
 */
export const CASH_FLOW_SECTIONS = ["cash", "dividends", "flags", "changes", "ride", "pehist"] as const;

/** Whether the company page needs the cash flow statement, given the sections switched off. */
export function needsCashFlow(hide: readonly string[]): boolean {
  return CASH_FLOW_SECTIONS.some((id) => !hide.includes(id));
}

export const SECTION_GROUPS = [
  { where: "home", title: "Home page" },
  { where: "dashboard", title: "Dashboard" },
  { where: "company", title: "Company page" },
  { where: "search", title: "Search bar" },
  { where: "compare", title: "Compare page" },
  { where: "portfolio", title: "Portfolio" },
] as const;

/** Extras that stay off until someone switches them on, so they never crowd the page by default. */
export const EXTRAS = [
  { id: "notes", label: "My notes", hint: "a private notes box on each company page, saved in this browser" },
] as const;

export type Theme = "dark" | "light";
export type ExtraId = (typeof EXTRAS)[number]["id"];
export type SectionId = (typeof SECTIONS)[number]["id"];

export type Prefs = {
  theme: Theme;
  /** Three-letter code every money figure is shown in. */
  currency: string;
  /** Display name. Empty means "use the name from sign-in". */
  name: string;
  /** Company-page sections the user has switched off. */
  hide: SectionId[];
  /** Extras the user has switched on. */
  on: ExtraId[];
};

export const DEFAULT_PREFS: Prefs = { theme: "dark", currency: "USD", name: "", hide: [], on: [] };

/** Reads a cookie value into preferences. Anything missing or invalid falls back to the default. */
export function parsePrefs(raw: string | null | undefined): Prefs {
  if (!raw) return DEFAULT_PREFS;
  let v: unknown = null;
  for (const text of [raw, safeDecode(raw)]) {
    try {
      v = JSON.parse(text);
      break;
    } catch {
      /* try the next form */
    }
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return DEFAULT_PREFS;
  const r = v as Record<string, unknown>;
  const name = guestNameSchema.safeParse(r.name);
  const ids: readonly string[] = SECTIONS.map((s) => s.id);
  return {
    theme: r.theme === "light" ? "light" : "dark",
    currency: CURRENCIES.some((c) => c.code === r.currency) ? (r.currency as string) : "USD",
    name: name.success ? name.data : "",
    hide: Array.isArray(r.hide) ? SECTIONS.map((s) => s.id).filter((id) => (r.hide as unknown[]).includes(id) && ids.includes(id)) : [],
    on: Array.isArray(r.on) ? EXTRAS.map((x) => x.id).filter((id) => (r.on as unknown[]).includes(id)) : [],
  };
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** Browser only. */
export function readClientPrefs(): Prefs {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${PREFS_COOKIE}=`));
  return parsePrefs(hit ? hit.slice(PREFS_COOKIE.length + 1) : null);
}

/** Browser only. Saves for a year and applies the theme straight away. */
export function writeClientPrefs(p: Prefs): void {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${PREFS_COOKIE}=${encodeURIComponent(JSON.stringify(p))}; path=/; max-age=31536000; samesite=lax${secure}`;
  document.documentElement.dataset.theme = p.theme;
}
