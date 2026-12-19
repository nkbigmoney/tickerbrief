import { describe, expect, it } from "vitest";
import { aboutFacts, hostOf, monthYear, splitDescription } from "@/lib/about";
import { BACKUP_MAX_BYTES, backupFileName, buildBackup, describeBackup, parseBackup, type Backup } from "@/lib/backup";
import { DEMO } from "@/lib/demo-data";
import { buildPayouts } from "@/lib/dividends";
import { glossary } from "@/lib/glossary";
import { shortName } from "@/lib/metrics";
import { cleanNotes, withNote } from "@/lib/notes";
import { fmtMove, pickMovers } from "@/lib/movers";
import { cleanWatchlist, sinceAdded } from "@/lib/watchlist";
import { glossaryEntry } from "@/lib/glossary";
import { compareCommand, compareLink, matchPages, resolveName, splitNames } from "@/lib/palette";
import { checkPortfolio, compareCheckups, positionFromBrief, positionFromListing, sectorOf, withExtra, type Position } from "@/lib/portfolio";
import { CASH_FLOW_SECTIONS, DEFAULT_PREFS, needsCashFlow, parsePrefs, SECTION_GROUPS, SECTIONS } from "@/lib/prefs";
import type { CompanyData, Listing, YearRow } from "@/lib/types";
import { cleanKey, maskKey } from "@/lib/userkey";

const B = 1e9;
const ADVICE = /\b(sell|recommend|you should|undervalued|overvalued|bargain)\b|NaN|undefined|Infinity/i;

/** A plain company to bend into shape for each test. */
function company(years: Partial<YearRow>[], extra: Partial<CompanyData> = {}): CompanyData {
  return {
    symbol: "TEST", name: "Test Corp", sector: "", industry: "", price: 50, marketCap: 50 * B, currency: "USD", source: "demo",
    years: years.map((y, i) => ({
      year: `FY${2020 + i}`, revenue: 100 * B, grossProfit: 40 * B, operatingIncome: 20 * B, netIncome: 10 * B, eps: 1,
      totalAssets: 200 * B, totalLiabilities: 100 * B, equity: 100 * B, totalDebt: 50 * B, cash: 10 * B,
      currentAssets: 60 * B, currentLiabilities: 40 * B, ...y,
    })),
    ...extra,
  };
}

describe("dividends and buybacks together", () => {
  it("adds up what Apple handed back, against its profit and its share count", () => {
    const p = buildPayouts(DEMO.AAPL)!;
    expect(p.years).toHaveLength(5);
    expect(p.latest).toMatchObject({ year: "FY2024", dividends: 15.23 * B, buybacks: 95 * B });
    expect(p.latest.total).toBeCloseTo(110.23 * B, -3);
    expect(p.ofProfit as number).toBeCloseTo(110.23 / 93.7, 9);
    expect(p.shareChange!.since).toBe("FY2020");
    expect(p.shareChange!.change).toBeCloseTo(15.41 / 17.53 - 1, 9);
    expect(p.here).toContain("$110.2B back to its shareholders");
    expect(p.here).toContain("more than its whole profit");
    expect(p.here).toContain("down 12.1% since FY2020");
  });
  it("stays hidden for a company that has never bought shares back", () => {
    expect(buildPayouts(DEMO.TSLA)).toBeNull();
    expect(buildPayouts(company([{}, {}]))).toBeNull();
  });
  it("covers buybacks only, a year without any, and a loss", () => {
    const only = buildPayouts(company([{ buybacks: 4 * B, dividendsPaid: 0, shares: 10 * B }, { buybacks: 5 * B, dividendsPaid: 0, shares: 10.5 * B }]))!;
    expect(only.here).toContain("all of it by buying back its own shares");
    expect(only.here).toContain("That was 50% of its profit for the year.");
    expect(only.here).toContain("the number of shares is up 5.0% since FY2020");

    const paused = buildPayouts(company([{ buybacks: 5 * B, dividendsPaid: 0 }, { buybacks: 0, dividendsPaid: 2 * B }]))!;
    expect(paused.here).toContain("made no share buybacks in FY2021, though it paid $2.0B in dividends");
    expect(paused.here).toContain("Its last one was in FY2020, when it spent $5.0B.");
    expect(paused.shareChange).toBeNull();

    const loss = buildPayouts(company([{ buybacks: 3 * B, dividendsPaid: 0, netIncome: -2 * B }]))!;
    expect(loss.ofProfit).toBeNull();
    expect(loss.here).toContain("in a year when it made a loss");
  });
  it("describes without advising", () => {
    const text = [DEMO.AAPL, DEMO.MSFT, DEMO.KO].map((c) => buildPayouts(c)!.here).join(" ");
    expect(text).not.toMatch(ADVICE);
    expect(buildPayouts(DEMO.KO)!.here).toContain("about the same as in FY2020");
  });
});

describe("about the company", () => {
  it("leaves a short description whole", () => {
    expect(splitDescription("  Makes widgets.  ")).toEqual({ lead: "Makes widgets.", rest: "" });
  });
  it("cuts a long one at the end of a sentence, never after an abbreviation", () => {
    const first = "Widget Works makes fasteners, brackets and hinges for factories across North America and Europe, and services them.";
    const second = "It sells mostly through Example Inc. Its customers are spread across forty countries and include several of the largest retailers, builders and car makers in the world, many of which have been ordering the same parts from the company for well over thirty years without ever once changing supplier.";
    const { lead, rest } = splitDescription(`${first} ${second}`);
    expect(lead).toBe(first);
    expect(rest).toBe(second);
  });
  it("falls back to a word boundary when there is no sentence to cut at", () => {
    const text = Array.from({ length: 90 }, (_, i) => `word${i}`).join(" ");
    const { lead, rest } = splitDescription(text);
    expect(lead.endsWith("…")).toBe(true);
    expect(lead.length).toBeLessThanOrEqual(341);
    expect(`${lead.slice(0, -1)} ${rest}`).toBe(text);
  });
  it("lists only the facts the profile has, in a fixed order", () => {
    const facts = aboutFacts(DEMO.AAPL.about!);
    expect(facts.map((f) => f.label)).toEqual(["Head office", "Employees", "On the stock market since", "Shares trade on", "Website"]);
    expect(facts.map((f) => f.value)).toEqual(["Cupertino, California", "164,000", "December 1980", "NASDAQ", "apple.com"]);
    expect(facts[4].href).toBe("https://www.apple.com/");
    expect(aboutFacts({ ceo: "Sam Example" })).toEqual([{ label: "Chief executive", value: "Sam Example" }]);
    expect(aboutFacts({})).toEqual([]);
  });
  it("tidies dates and web addresses", () => {
    expect(monthYear("1980-12-12")).toBe("December 1980");
    expect(monthYear("1980")).toBe("1980");
    expect(hostOf("https://www.coca-colacompany.com/")).toBe("coca-colacompany.com");
    expect(hostOf("not a link")).toBe("");
  });
  it("has the plain facts for every demo company", () => {
    for (const c of Object.values(DEMO)) {
      expect((c.about?.description ?? "").length).toBeGreaterThan(60);
      expect(aboutFacts(c.about!).length).toBeGreaterThanOrEqual(5);
    }
  });
});

const pos = (symbol: string, shares: number, price: number, score: number | null, extra: Partial<Position> = {}): Position => ({
  symbol, name: symbol, sector: "", shares, cost: null, price, score,
  label: score === null ? "Not enough data" : score >= 70 ? "Strong" : score >= 50 ? "Moderate" : "Weak",
  tone: "neutral", weak: [], ...extra,
});
const fund = (symbol: string, shares: number, price: number, extra: Partial<Position> = {}): Position => ({
  ...positionFromListing(symbol, shares, null, { symbol, name: `${symbol} Fund`, fund: true, price, currency: "USD", dividend: null }),
  ...extra,
});
const ids = (ps: Position[]) => checkPortfolio(ps).notes.map((n) => n.id);

describe("funds in a portfolio", () => {
  it("builds a holding from a fund's listing, with no score", () => {
    const l: Listing = { symbol: "VOO", name: "Vanguard S&P 500 ETF", fund: true, price: 500, currency: "USD", dividend: 6.5 };
    expect(positionFromListing("VOO", 2, 450, l)).toEqual({
      symbol: "VOO", name: "Vanguard S&P 500 ETF", sector: "", shares: 2, cost: 450, price: 500,
      score: null, label: "Fund, no score", tone: "info", weak: [], dividend: 6.5, fund: true,
    });
    expect(positionFromListing("TM", 1, null, { ...l, symbol: "TM", fund: false })).toMatchObject({ label: "No reports, no score", fund: false });
  });
  it("builds a holding from a brief, naming its two weakest measures", () => {
    const p = positionFromBrief("KO", 10, 50, {
      company: DEMO.KO,
      strength: {
        score: 64, label: "Moderate", tone: "neutral",
        parts: [
          { id: "growth", label: "Sales growth", points: 5, max: 20 },
          { id: "margin", label: "Profit margin", points: 20, max: 20 },
          { id: "de", label: "Debt load", points: 2, max: 15 },
          { id: "current", label: "Short-term cushion", points: 3, max: 10 },
        ],
      },
    });
    expect(p).toMatchObject({ symbol: "KO", name: "The Coca-Cola Company", sector: "Consumer Staples", shares: 10, cost: 50, price: 63, score: 64, label: "Moderate", weak: ["debt load", "sales growth"] });
    expect(p.dividend as number).toBeCloseTo(8.36 / 4.32, 9);
    expect(p.fund).toBeUndefined();
  });
  it("counts a fund toward the total but leaves it out of the score", () => {
    const c = checkPortfolio([pos("A", 10, 100, 80), fund("VOO", 18, 500, { dividend: 6 })]);
    expect(c.total).toBe(10000);
    expect(c.rows.map((r) => r.symbol)).toEqual(["VOO", "A"]);
    expect(c.score).toBe(80);
    expect(c.fundWeight).toBeCloseTo(0.9, 9);
    expect(c.income).toBe(108);
    expect(c.notes.map((n) => n.id)).toEqual(["best", "funds", "clear"]);
    expect(c.notes[1].title).toBe("90% is in VOO, a fund");
  });
  it("does not treat a fund as one company's worth of risk", () => {
    expect(ids([fund("VOO", 1, 500)])).toEqual(["single-fund"]);
    expect(ids([fund("VOO", 1, 500), fund("QQQ", 1, 500)])).toEqual(["funds"]);
    expect(ids([pos("A", 1, 100, 60)])).toContain("single");
    // A company that is small next to the funds is not "a lot riding on one company".
    expect(ids([fund("VOO", 18, 500), pos("A", 10, 100, 60)])).not.toContain("concentration");
  });
  it("mentions having few companies only when funds are not carrying most of the money", () => {
    expect(ids([fund("VOO", 12, 500), pos("A", 10, 100, 75), pos("B", 10, 100, 75)])).not.toContain("few");
    const mostly = [fund("VOO", 2, 500), pos("A", 20, 100, 75), pos("B", 20, 100, 75)];
    expect(checkPortfolio(mostly).notes.find((n) => n.id === "few")!.title).toBe("You hold 2 companies and a fund");
  });
  it("words its notes for a fund, and never as advice", () => {
    const c = checkPortfolio([fund("VOO", 1, 300, { cost: 500 }), fund("QQQ", 1, 300, { cost: 100 }), pos("A", 1, 300, 75)]);
    expect(c.notes.find((n) => n.id === "down-VOO")!.detail).toMatch(/what the fund holds today/);
    expect(c.notes.map((n) => n.id)).toEqual(expect.arrayContaining(["up-QQQ", "funds"]));
    expect(c.notes.map((n) => `${n.title} ${n.detail}`).join(" ")).not.toMatch(ADVICE);
  });
  it("groups funds on their own in the sector split", () => {
    expect(sectorOf({ sector: "", fund: true })).toEqual({ key: "__funds", label: "Funds" });
    expect(sectorOf({ sector: "Technology" })).toEqual({ key: "Technology", label: "Technology" });
    expect(sectorOf({ sector: "" })).toEqual({ key: "__none", label: "Not listed" });
  });
});

describe("what if I added", () => {
  const held = [pos("A", 10, 100, 80, { sector: "Technology", dividend: 1, cost: 50 }), pos("B", 10, 100, 40, { sector: "Energy", dividend: 0 })];

  it("adds a new holding, or grows one already held, without touching the saved list", () => {
    const more = withExtra(held, pos("A", 10, 100, 80));
    expect(more).toHaveLength(2);
    // Ten more at today's 100 moves the average price paid from 50 to 75.
    expect(more[0]).toMatchObject({ symbol: "A", shares: 20, cost: 75 });
    expect(held[0].shares).toBe(10);
    expect(withExtra(held, pos("B", 5, 100, 40))[1]).toMatchObject({ shares: 15, cost: null });
    expect(withExtra(held, pos("C", 1, 10, null)).map((p) => p.symbol)).toEqual(["A", "B", "C"]);
  });
  it("puts the portfolio before and after side by side", () => {
    const extra = pos("C", 20, 100, 60, { sector: "Technology", dividend: 2 });
    const w = compareCheckups(checkPortfolio(held), checkPortfolio(withExtra(held, extra)), "C", "USD");
    const line = (id: string) => w.lines.find((l) => l.id === id)!;
    expect(line("total")).toMatchObject({ before: "$2,000", after: "$4,000", changed: true });
    expect(line("share")).toMatchObject({ label: "C's share of the portfolio", before: "0%", after: "50%" });
    expect(line("largest")).toMatchObject({ before: "A at 50%", after: "C at 50%" });
    expect(line("sector")).toMatchObject({ before: "Technology at 50%", after: "Technology at 75%" });
    expect(line("score")).toMatchObject({ before: "60 out of 100", after: "60 out of 100", changed: false });
    expect(line("income")).toMatchObject({ before: "$10 (0.5%)", changed: true });
    expect(line("income").after).toMatch(/^\$50 \(1\.[23]%\)$/);
    expect(line("count")).toMatchObject({ before: "2", after: "3" });
  });
  it("says what would newly stand out and what no longer would, holding by holding", () => {
    const extra = pos("C", 20, 100, 60, { sector: "Technology", dividend: 2 });
    const w = compareCheckups(checkPortfolio(held), checkPortfolio(withExtra(held, extra)), "C", "USD");
    expect(w.appear.map((n) => n.title)).toEqual(["C is 50% of your portfolio", "75% sits in Technology"]);
    expect(w.gone.map((n) => n.title)).toEqual(["A is 50% of your portfolio"]);
    expect([...w.appear, ...w.gone].map((n) => `${n.title} ${n.detail}`).join(" ")).not.toMatch(ADVICE);
  });
  it("shows a fund under its own group and reports no change where there is none", () => {
    const w = compareCheckups(checkPortfolio(held), checkPortfolio(withExtra(held, fund("VOO", 12, 500))), "VOO", "USD");
    const line = (id: string) => w.lines.find((l) => l.id === id)!;
    expect(line("sector").after).toBe("Funds at 75%");
    expect(line("score").changed).toBe(false);
    expect(line("income").after).toBe("$10 (0.5%)");
    expect(w.appear.map((n) => n.id)).toEqual(["funds"]);
    expect(w.gone.map((n) => n.id)).toEqual(expect.arrayContaining(["concentration", "few"]));
  });
});

describe("backup file", () => {
  const parts: Omit<Backup, "savedAt"> = {
    prefs: { ...DEFAULT_PREFS, theme: "light", currency: "EUR", hide: ["charts", "pfwhatif"] },
    holdings: [{ symbol: "AAPL", shares: 3, cost: 150, cur: "USD" }, { symbol: "VOO", shares: 1.5, cost: null, cur: "EUR" }],
    watchlist: [{ symbol: "KO", name: "The Coca-Cola Company", price: 63, currency: "USD", score: 61, label: "Moderate", tone: "neutral", at: 1765000000000 }],
    recent: [{ symbol: "MSFT", name: "Microsoft Corporation", at: 1765000000001 }],
    notes: [{ symbol: "KO", text: "Check the cash flow again after the next report.", at: 1765000000002 }],
  };
  const now = new Date("2026-12-10T12:00:00Z");

  it("comes back exactly as it went out", () => {
    const parsed = parseBackup(buildBackup(parts, now));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.backup).toEqual({ savedAt: "2026-12-10T12:00:00.000Z", ...parts });
    expect(backupFileName(now)).toBe("tickerbrief-backup-2026-12-10.json");
  });
  it("turns away anything that is not one of its own files", () => {
    for (const text of ["", "not json", "[1,2]", "null", JSON.stringify({ app: "other", version: 1, holdings: parts.holdings }), JSON.stringify({ app: "tickerbrief", holdings: parts.holdings })]) {
      expect(parseBackup(text)).toMatchObject({ ok: false });
    }
    expect(parseBackup(JSON.stringify({ app: "tickerbrief", version: 1 }))).toMatchObject({ ok: false, error: "That backup has nothing in it to restore." });
    expect(parseBackup(JSON.stringify({ app: "tickerbrief", version: 99, holdings: parts.holdings }))).toMatchObject({ ok: false });
    expect(parseBackup(`{"app":"tickerbrief","version":1,"pad":"${"x".repeat(BACKUP_MAX_BYTES)}"}`)).toMatchObject({ ok: false, error: "That file is too large to be a TickerBrief backup." });
  });
  it("restores only well-formed entries from a damaged or hand-edited file", () => {
    const parsed = parseBackup(JSON.stringify({
      app: "tickerbrief", version: 1, savedAt: "last Tuesday",
      prefs: { theme: "pink", currency: "DOGE", name: "<script>", hide: ["charts", "nope"] },
      holdings: [{ symbol: "aapl; DROP", shares: 1 }, { symbol: "MSFT", shares: -5 }, { symbol: "KO", shares: 2, cost: "free", cur: "dollars" }, { symbol: "KO", shares: 9 }, "junk", null],
      watchlist: { symbol: "KO" },
      recent: [{ symbol: "TSLA", name: 7 }, { symbol: "<img>" }],
      notes: [{ symbol: "KO", text: "  " }, { symbol: "bad ticker", text: "x" }, { symbol: "TSLA", text: "y".repeat(5000) }, { symbol: "TSLA", text: "again" }, 4],
    }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup).toEqual({
      savedAt: null,
      prefs: { ...DEFAULT_PREFS, hide: ["charts"] },
      holdings: [{ symbol: "KO", shares: 2, cost: null, cur: "USD" }],
      watchlist: [],
      recent: [{ symbol: "TSLA", name: "TSLA", at: 0 }],
      notes: [{ symbol: "TSLA", text: "y".repeat(2000), at: 0 }],
    });
  });
  it("says what a backup holds before anything is replaced", () => {
    expect(describeBackup({ savedAt: null, ...parts })).toBe("2 holdings, 1 watchlist company, 1 recently viewed company, 1 note and your settings");
    expect(describeBackup({ savedAt: null, prefs: null, holdings: parts.holdings.slice(0, 1), watchlist: [], recent: [], notes: [] })).toBe("1 holding");
    expect(describeBackup({ savedAt: null, prefs: DEFAULT_PREFS, holdings: [], watchlist: [], recent: [], notes: [] })).toBe("your settings");
  });
});

describe("settings switches for the new sections", () => {
  it("has one for each, under a page that exists", () => {
    const ids = SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["about", "ride", "pehist", "cmpchart", "pfwhatif"]));
    const pages: string[] = SECTION_GROUPS.map((g) => g.where);
    for (const s of SECTIONS) expect(pages).toContain(s.where);
    expect(SECTIONS.find((s) => s.id === "dividends")!.label).toBe("Dividends and buybacks");
  });
  it("remembers them when switched off", () => {
    expect(parsePrefs(JSON.stringify({ hide: ["pfwhatif", "about", "cmpchart", "nope"] })).hide).toEqual(["about", "cmpchart", "pfwhatif"]);
  });
});

describe("a visitor's own data key", () => {
  it("accepts a plain run of letters and numbers, trimmed", () => {
    expect(cleanKey("  AbCdEfGhIjKlMnOpQrStUvWxYz012345 ")).toBe("AbCdEfGhIjKlMnOpQrStUvWxYz012345");
  });
  it("turns away anything that could not be a key", () => {
    for (const bad of [undefined, null, 42, "", "short", "has spaces in the middle of it all", "x".repeat(65), "abc&apikey=other1234567890", "key\nwith\nlines1234567890"]) {
      expect(cleanKey(bad)).toBeNull();
    }
  });
  it("shows only the last four characters", () => {
    const masked = maskKey("AbCdEfGhIjKlMnOpQrStUvWxYz012345");
    expect(masked).toBe("••••2345");
    expect(masked).not.toContain("AbCd");
  });
});

describe("private notes", () => {
  it("adds, replaces and removes one note per company, newest first", () => {
    let notes = withNote([], "KO", "Steady, but check the debt.", 1);
    notes = withNote(notes, "AAPL", "Pricey.", 2);
    expect(notes.map((n) => n.symbol)).toEqual(["AAPL", "KO"]);
    notes = withNote(notes, "KO", "Changed my mind.", 3);
    expect(notes).toEqual([{ symbol: "KO", text: "Changed my mind.", at: 3 }, { symbol: "AAPL", text: "Pricey.", at: 2 }]);
    expect(withNote(notes, "KO", "   ", 4)).toEqual([{ symbol: "AAPL", text: "Pricey.", at: 2 }]);
  });
  it("keeps only well-formed notes and caps their length", () => {
    expect(cleanNotes("nope")).toEqual([]);
    expect(cleanNotes([{ symbol: "KO", text: "a".repeat(9000), at: "x" }, { symbol: "ko", text: "lower case ticker" }, { symbol: "MSFT" }])).toEqual([{ symbol: "KO", text: "a".repeat(2000), at: 0 }]);
  });
  it("is off until switched on in settings", () => {
    expect(DEFAULT_PREFS.on).toEqual([]);
    expect(parsePrefs(JSON.stringify({ on: ["notes", "nope"] })).on).toEqual(["notes"]);
  });
});

describe("search pop-up", () => {
  it("finds a page once its name is clear, and leaves company searches alone", () => {
    expect(matchPages("compare").map((p) => p.id)).toEqual(["compare"]);
    expect(matchPages("  Port").map((p) => p.id)).toEqual(["portfolio"]);
    expect(matchPages("vs").map((p) => p.id)).toEqual(["compare"]);
    for (const q of ["", "co", "se", "apple", "KO"]) expect(matchPages(q)).toEqual([]);
  });
  it("reads the compare command and the names after it", () => {
    expect(compareCommand("compare ")).toBe("");
    expect(compareCommand("Compare apple, ko")).toBe("apple, ko");
    expect(compareCommand("vs: MSFT")).toBe("MSFT");
    for (const text of ["compare", "comparex apple", "apple, ko", ""]) expect(compareCommand(text)).toBeNull();
    expect(splitNames("apple, ko, mic")).toEqual({ done: ["apple", "ko"], rest: "mic" });
    expect(splitNames("apple vs coca cola")).toEqual({ done: ["apple"], rest: "coca cola" });
    expect(splitNames("apple,, ;")).toEqual({ done: ["apple"], rest: "" });
    expect(splitNames("coca")).toEqual({ done: [], rest: "coca" });
  });
  it("turns a typed name into a company, and at least two into a compare link", () => {
    const found = [{ symbol: "KOF", name: "Coca-Cola FEMSA" }, { symbol: "KO", name: "The Coca-Cola Company" }];
    expect(resolveName("ko", found)).toEqual({ symbol: "KO", name: "The Coca-Cola Company" });
    expect(resolveName("coca", found)).toEqual({ symbol: "KOF", name: "Coca-Cola FEMSA" });
    expect(resolveName("brk.b", [])).toEqual({ symbol: "BRK.B", name: "BRK.B" });
    expect(resolveName("not a company", [])).toBeNull();
    expect(resolveName("microsft", [])).toBeNull();
    expect(compareLink(["AAPL"])).toBeNull();
    expect(compareLink(["AAPL", "AAPL"])).toBeNull();
    expect(compareLink(["AAPL", "KO", "AAPL", "BRK.B"])).toBe("/compare?t=AAPL,KO,BRK.B");
    expect(compareLink(["A", "B", "C", "D", "E"])).toBe("/compare?t=A,B,C,D");
  });
  it("has a settings switch for the section index", () => {
    expect(SECTIONS.find((s) => s.id === "index")).toMatchObject({ where: "company" });
    expect(parsePrefs(JSON.stringify({ hide: ["index"] })).hide).toEqual(["index"]);
  });
});

describe("since you added it", () => {
  const base = { symbol: "KO", name: "Coca-Cola", price: 66, currency: "USD", score: 66, label: "Moderate", tone: "neutral" as const, at: 1 };
  it("measures the price and score from when the company was added", () => {
    const s = sinceAdded({ ...base, since: { price: 60, currency: "USD", score: 61, at: 5 } })!;
    expect(s.pct).toBeCloseTo(0.1, 6);
    expect(s).toMatchObject({ from: 61, to: 66, at: 5 });
  });
  it("skips the price change when the currency changed, and everything without a starting point", () => {
    expect(sinceAdded({ ...base, since: { price: 60, currency: "EUR", score: 61, at: 5 } })!.pct).toBeNull();
    expect(sinceAdded(base)).toBeNull();
  });
  it("leaves notes alone when restoring a backup made before notes existed", () => {
    const old = parseBackup(JSON.stringify({ app: "tickerbrief", version: 1, holdings: [{ symbol: "KO", shares: 2 }] }));
    expect(old.ok && old.backup.notes).toBeNull();
  });
  it("keeps a valid starting point from storage and drops a broken one", () => {
    const [good, bad] = cleanWatchlist([
      { ...base, since: { price: 60, currency: "USD", score: null, at: 5 } },
      { ...base, symbol: "PEP", since: { price: "lots", currency: "USD", at: 5 } },
    ]);
    expect(good.since).toEqual({ price: 60, currency: "USD", score: null, at: 5 });
    expect(bad.since).toBeUndefined();
  });
});

describe("notes list and glossary pop-ups", () => {
  it("remembers the company name with a note", () => {
    expect(withNote([], "KO", "Check the debt.", 1, "The Coca-Cola Company")).toEqual([{ symbol: "KO", text: "Check the debt.", at: 1, name: "The Coca-Cola Company" }]);
    expect(cleanNotes([{ symbol: "KO", text: "x", at: 1, name: 7 }])).toEqual([{ symbol: "KO", text: "x", at: 1 }]);
  });
  it("has an entry for every term the company page links to", () => {
    const ids = ["revenue", "net-income", "margin", "debt", "ocf", "dilution", "dividend", "growth", "pe", "de", "current", "roe", "market-cap", "fiscal-year", "fcf", "buyback", "yield", "payout", "drawdown"];
    expect(ids.filter((id) => !glossaryEntry(id)?.plain)).toEqual([]);
  });
});

describe("today's biggest moves", () => {
  const row = (symbol: string, pct: number | string, extra: Record<string, unknown> = {}) => ({ symbol, name: `${symbol} Inc.`, price: 20, change: 1, changesPercentage: pct, exchange: "NASDAQ", ...extra });

  it("keeps only main-exchange shares at $5 or more, biggest first", () => {
    const raw = [
      row("AAA", 12),
      row("BACK", 9900, { price: 0.0001, exchange: "OTC" }),
      row("PENY", 40, { price: 1.2 }),
      row("ARCA", 30, { exchange: "AMEX" }),
      row("BBB", 25, { exchange: "NYSE" }),
      row("AAA", 12),
      row("WILD", 5000),
      row("BRK.B", 9),
      { symbol: "NONAME", price: 50, changesPercentage: 15, exchange: "NYSE" },
      row("CCC", "18.5%"),
    ];
    expect(pickMovers(raw, "up").map((m) => m.symbol)).toEqual(["BBB", "CCC", "AAA"]);
    expect(pickMovers(raw, "up")[1].pct).toBe(18.5);
  });

  it("sorts falls by the biggest drop and ignores rises in that list", () => {
    const raw = [row("DDD", -8), row("EEE", -31), row("FFF", 4), row("GGG", -100)];
    expect(pickMovers(raw, "down").map((m) => m.symbol)).toEqual(["EEE", "DDD"]);
  });

  it("shows at most five and survives a broken answer", () => {
    expect(pickMovers(Array.from({ length: 9 }, (_, i) => row(`S${String.fromCharCode(65 + i)}`, i + 1)), "up")).toHaveLength(5);
    expect(pickMovers({ "Error Message": "Limit reached" }, "up")).toEqual([]);
    expect(pickMovers(null, "down")).toEqual([]);
  });

  it("writes moves with a sign and has a settings switch on the dashboard", () => {
    expect(fmtMove(12.44)).toBe("+12.4%");
    expect(fmtMove(-3.06)).toBe("−3.1%");
    expect(SECTIONS.find((s) => s.id === "movers")).toMatchObject({ where: "dashboard" });
    expect(SECTION_GROUPS.map((g) => g.where)).toContain("dashboard");
    expect(parsePrefs(JSON.stringify({ hide: ["movers"] })).hide).toEqual(["movers"]);
    expect(SECTIONS.find((s) => s.id === "sand")).toMatchObject({ where: "home" });
  });
});

describe("switched-off sections cost no data requests", () => {
  it("only asks for the cash flow statement while a section that uses it is switched on", () => {
    const ids: readonly string[] = SECTIONS.filter((s) => s.where === "company").map((s) => s.id);
    for (const id of CASH_FLOW_SECTIONS) expect(ids).toContain(id);
    expect(needsCashFlow(DEFAULT_PREFS.hide)).toBe(true);
    expect(needsCashFlow(["cash", "dividends", "flags"])).toBe(true);
    expect(needsCashFlow(["changes", "cash", "dividends", "flags", "price"])).toBe(true);
    expect(needsCashFlow(["changes", "cash", "dividends", "flags", "price", "ride", "pehist"])).toBe(false);
  });
});
