import { latestDividendPerShare } from "./dividends";
import { fmtMoney, fmtPct } from "./format";
import { strengthLabel, type Strength, type StrengthPart } from "./strength";
import type { CompanyData, Listing, Tone } from "./types";

/** One holding with everything the check-up needs. */
export type Position = {
  symbol: string;
  name: string;
  sector: string;
  shares: number;
  /** Average price paid per share, if the user entered it. */
  cost: number | null;
  price: number;
  score: number | null;
  label: string;
  tone: Tone;
  /** Names of the lowest-scoring buy strength measures, lower-case. */
  weak: string[];
  /** Dividend paid per share over the latest year. 0 for companies that pay none; null or missing when unknown. */
  dividend?: number | null;
  /** True for a fund: it holds many companies, so it has no score and is not one company's worth of risk. */
  fund?: boolean;
};

/** The parts of a company's brief a holding is built from. */
export type BriefLike = {
  company: Pick<CompanyData, "name" | "sector" | "price" | "currency" | "priceCurrency" | "years">;
  // Only the exact points are needed here; the whole numbers printed on a brief are not.
  strength: Pick<Strength, "score" | "label" | "tone"> & { parts: Omit<StrengthPart, "shown">[] };
};

/** A holding in a company that has a brief. `cost` is per share, already in the display currency. */
export function positionFromBrief(symbol: string, shares: number, cost: number | null, b: BriefLike): Position {
  const weak = [...b.strength.parts]
    .filter((p) => p.points / p.max < 0.35)
    .sort((x, y) => x.points / x.max - y.points / y.max)
    .slice(0, 2)
    .map((p) => p.label.toLowerCase());
  return {
    symbol, name: b.company.name, sector: b.company.sector, shares, cost, price: b.company.price,
    score: b.strength.score, label: b.strength.label, tone: b.strength.tone, weak,
    // A payout counted in one currency cannot be set against a price in another.
    dividend: (b.company.priceCurrency ?? b.company.currency) === b.company.currency ? latestDividendPerShare(Array.isArray(b.company.years) ? b.company.years : []) : null,
  };
}

/** A holding in something with a price but no brief: a fund, most often. It counts toward the totals, without a score. */
export function positionFromListing(symbol: string, shares: number, cost: number | null, l: Listing): Position {
  return {
    symbol, name: l.name, sector: "", shares, cost, price: l.price,
    score: null, label: l.fund ? "Fund, no score" : "No reports, no score", tone: "info", weak: [],
    dividend: l.dividend, fund: l.fund,
  };
}

export type Row = Position & {
  value: number;
  /** Share of the whole portfolio, 0 to 1. */
  weight: number;
  /** Change from the price paid, e.g. 0.25 for +25%. Null without a cost. */
  gain: number | null;
  /** Yearly dividend income from this holding at the latest rate. Null when unknown. */
  income: number | null;
};

export type Note = { id: string; tone: Tone; title: string; detail: string };

export type Checkup = {
  rows: Row[];
  total: number;
  /** Buy strength averaged across holdings, weighted by how much money is in each. */
  score: number | null;
  label: string;
  tone: Tone;
  /** Total paid and total gain, only when every holding has a price paid. */
  paid: number | null;
  gain: number | null;
  /** Yearly dividend income across the holdings where it is known, and that as a share of their value. */
  income: number | null;
  incomeYield: number | null;
  /** How many holdings the income figure leaves out because their dividend is unknown. */
  incomeMissing: number;
  /** Share of the portfolio held in funds, 0 to 1. */
  fundWeight: number;
  notes: Note[];
};

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const pct = (n: number) => fmtPct(n, 0);

/**
 * Looks at a whole portfolio and points out what stands out in the data:
 * concentration, weak holdings, big moves since purchase.
 * It describes and asks questions. It never says to buy or sell anything.
 */
export function checkPortfolio(positions: Position[]): Checkup {
  const priced = positions.filter((p) => p.shares > 0 && p.price > 0);
  const total = priced.reduce((a, p) => a + p.shares * p.price, 0);
  const rows: Row[] = priced
    .map((p) => {
      const value = p.shares * p.price;
      const income = p.dividend === null || p.dividend === undefined || !Number.isFinite(p.dividend) ? null : p.shares * p.dividend;
      return { ...p, value, weight: total > 0 ? value / total : 0, gain: p.cost !== null && p.cost > 0 ? p.price / p.cost - 1 : null, income };
    })
    .sort((a, b) => b.value - a.value);

  const scored = rows.filter((r) => r.score !== null);
  const scoredValue = scored.reduce((a, r) => a + r.value, 0);
  const score = scoredValue > 0 ? Math.round(scored.reduce((a, r) => a + (r.score as number) * r.value, 0) / scoredValue) : null;
  const overall = score === null ? { label: "No score", tone: "na" as Tone } : strengthLabel(score);

  const allCosted = rows.length > 0 && rows.every((r) => r.cost !== null && r.cost > 0);
  const paid = allCosted ? rows.reduce((a, r) => a + r.shares * (r.cost as number), 0) : null;
  const gain = paid !== null && paid > 0 ? total / paid - 1 : null;

  const known = rows.filter((r) => r.income !== null);
  const income = known.length ? known.reduce((a, r) => a + (r.income as number), 0) : null;
  const knownValue = known.reduce((a, r) => a + r.value, 0);
  const incomeYield = income !== null && knownValue > 0 ? income / knownValue : null;
  const incomeMissing = rows.length - known.length;

  const notes: Note[] = [];
  // A fund is many companies in one wrapper, so the "one company" checks look past it.
  const funds = rows.filter((r) => r.fund);
  const companies = rows.filter((r) => !r.fund);
  const fundWeight = funds.reduce((a, r) => a + r.weight, 0);
  const top = companies[0];

  // 1. How much rides on one company.
  if (rows.length === 1 && funds.length === 1) {
    notes.push({
      id: "single-fund",
      tone: "info",
      title: `Everything is in ${funds[0].symbol}, a fund`,
      detail: "A fund already holds many companies, so this is not the same as having all your money in one company. How spread out it really is depends on what the fund holds, which TickerBrief cannot see.",
    });
  } else if (rows.length === 1) {
    notes.push({
      id: "single",
      tone: "caution",
      title: `Everything is in ${top.symbol}`,
      detail: "With one holding, the whole portfolio rises and falls with a single company. Whatever happens to it happens to all of your money here.",
    });
  } else if (top && top.weight >= 0.25) {
    const heavy = top.weight >= 0.4;
    notes.push({
      id: "concentration",
      tone: heavy ? "caution" : "neutral",
      title: `${top.symbol} is ${pct(top.weight)} of your portfolio`,
      detail: `If ${top.symbol} fell by half, the whole portfolio would drop about ${pct(top.weight / 2)}. ${heavy ? "That is a lot riding on one company." : "That is a sizeable share for one company."} Is that a choice you made, or did it grow into it?`,
    });
  }

  // 2. How many companies share the load. Skipped when funds already carry most of the money.
  if (companies.length >= 2 && companies.length <= 4 && fundWeight < 0.5) {
    notes.push({
      id: "few",
      tone: "neutral",
      title: `You hold ${companies.length} companies${funds.length ? (funds.length === 1 ? " and a fund" : ` and ${funds.length} funds`) : ""}`,
      detail: "With only a few holdings, each one moves the total a lot. Spreading money across more companies, or a broad index fund, is the usual way people smooth that out.",
    });
  }

  // 3. Holdings that tend to move together.
  if (rows.length >= 2) {
    const bySector = new Map<string, { weight: number; symbols: string[] }>();
    for (const r of rows) {
      if (!r.sector) continue;
      const s = bySector.get(r.sector) ?? { weight: 0, symbols: [] };
      s.weight += r.weight;
      s.symbols.push(r.symbol);
      bySector.set(r.sector, s);
    }
    const [name, s] = [...bySector.entries()].sort((a, b) => b[1].weight - a[1].weight)[0] ?? [];
    if (name && s && s.symbols.length >= 2 && s.weight >= 0.6) {
      notes.push({
        id: "sector",
        tone: "neutral",
        title: `${pct(s.weight)} sits in ${name}`,
        detail: `${list(s.symbols)} are in the same sector. Companies in one sector often rise and fall together, so they spread risk less than their number suggests.`,
      });
    }
  }

  // 4. Holdings whose numbers are weak right now.
  for (const r of rows) {
    if (r.score === null || r.score >= 50) continue;
    const why = r.weak.length ? ` Its lowest-scoring ${r.weak.length === 1 ? "measure is" : "measures are"} ${list(r.weak)}.` : "";
    notes.push({
      id: `weak-${r.symbol}`,
      tone: "caution",
      title: `${r.symbol} scores ${r.score} out of 100 (${r.label})`,
      detail: `It makes up ${pct(r.weight)} of your portfolio.${why} Open its brief and ask whether the reasons you hold it still stand.`,
    });
  }

  // 5. Big moves since purchase.
  for (const r of rows) {
    if (r.gain === null) continue;
    if (r.gain >= 0.5 && r.weight >= 0.25 && rows.length > 1) {
      notes.push({
        id: `up-${r.symbol}`,
        tone: "neutral",
        title: `${r.symbol} is up ${pct(r.gain)} since you bought it`,
        detail: `That rise has grown it to ${pct(r.weight)} of the portfolio. Some people bring a holding back to its original share after a run like this and others leave it alone. Which fits your plan?`,
      });
    } else if (r.gain <= -0.3) {
      notes.push({
        id: `down-${r.symbol}`,
        tone: "neutral",
        title: `${r.symbol} is down ${pct(-r.gain)} from what you paid`,
        detail: r.fund
          ? "The price you paid does not change what the fund holds today. Judge it on what it holds now, not on getting back to even."
          : `The price you paid does not change what the company earns today.${r.score !== null ? ` Its buy strength is ${r.score} (${r.label}).` : ""} Judge it on its current numbers, not on getting back to even.`,
      });
    }
  }

  // 6. What is going well.
  const best = scored.filter((r) => (r.score as number) >= 70).sort((a, b) => (b.score as number) - (a.score as number))[0];
  if (best) {
    notes.push({
      id: "best",
      tone: "good",
      title: `${best.symbol} is your strongest holding at ${best.score} out of 100`,
      detail: `It makes up ${pct(best.weight)} of your portfolio. Strong past results are not a promise, but its numbers are the healthiest of what you own.`,
    });
  }

  // 7. Funds: counted, but not graded.
  if (funds.length && rows.length > 1) {
    const one = funds.length === 1;
    notes.push({
      id: "funds",
      tone: "info",
      title: `${pct(fundWeight)} is in ${one ? `${funds[0].symbol}, a fund` : `${funds.length} funds`}`,
      detail: `${one ? "A fund holds" : `${list(funds.map((r) => r.symbol))} are funds. Funds hold`} many companies at once, so ${one ? "it has" : "they have"} no buy strength score and ${one ? "is" : "are"} left out of the overall score above. Two funds can hold many of the same companies, so what is inside matters more than how many you own.`,
    });
  }

  // Said only when there is a company to say it about: a portfolio of nothing but funds has not been checked.
  if (companies.length > 0 && notes.every((n) => n.tone === "good" || n.tone === "info")) {
    notes.push({
      id: "clear",
      tone: "good",
      title: "Nothing stands out as a concern",
      detail: "No single holding dominates and none scores below 50. Check back when prices move or new annual reports come out.",
    });
  }

  return { rows, total, score, ...overall, paid, gain, income, incomeYield, incomeMissing, fundWeight, notes };
}

/** The sector a holding counts under in charts and comparisons. Funds get a group of their own. */
export function sectorOf(r: Pick<Position, "sector" | "fund">): { key: string; label: string } {
  if (r.fund) return { key: "__funds", label: "Funds" };
  return { key: r.sector || "__none", label: r.sector || "Not listed" };
}

/** The portfolio with one more position. A ticker that is already held simply gets bigger. */
export function withExtra(positions: Position[], extra: Position): Position[] {
  const at = positions.findIndex((p) => p.symbol === extra.symbol);
  if (at < 0) return [...positions, extra];
  return positions.map((p, i) => {
    if (i !== at) return p;
    const shares = p.shares + extra.shares;
    // The new shares come in at today's price, which moves the average price paid.
    const cost = p.cost !== null && shares > 0 ? (p.shares * p.cost + extra.shares * extra.price) / shares : null;
    return { ...p, shares, cost };
  });
}

export type WhatIfLine = { id: string; label: string; before: string; after: string; changed: boolean };

/** Notes that are about one particular holding or sector, where "the same note" has to mean the same subject. */
const ABOUT_ONE = new Set(["concentration", "single", "single-fund", "sector", "best"]);
/** Two notes are the same thing standing out when they are the same kind, about the same holding or sector. */
const noteKey = (n: Note) => (ABOUT_ONE.has(n.id) ? `${n.id}:${n.title.replace(/[\d.]+%?/g, "#")}` : n.id);

export type WhatIf = {
  lines: WhatIfLine[];
  /** Things that would newly stand out, and things that no longer would. */
  appear: Note[];
  gone: Note[];
};

/**
 * Puts two check-ups side by side: the portfolio as it is, and as it would be with one more position.
 * Plain arithmetic on the user's own numbers. It never says whether the change is a good idea.
 */
export function compareCheckups(before: Checkup, after: Checkup, symbol: string, currency: string): WhatIf {
  const money = (n: number) => fmtMoney(n, currency);
  const weightOf = (c: Checkup) => c.rows.find((r) => r.symbol === symbol)?.weight ?? 0;
  const largest = (c: Checkup) => (c.rows[0] ? `${c.rows[0].symbol} at ${pct(c.rows[0].weight)}` : "none");
  const sector = (c: Checkup) => {
    const groups = new Map<string, { label: string; weight: number }>();
    for (const r of c.rows) {
      const s = sectorOf(r);
      const g = groups.get(s.key) ?? { label: s.label, weight: 0 };
      g.weight += r.weight;
      groups.set(s.key, g);
    }
    const top = [...groups.values()].sort((a, b) => b.weight - a.weight)[0];
    return top ? `${top.label} at ${pct(top.weight)}` : "none";
  };
  const score = (c: Checkup) => (c.score === null ? "no score" : `${c.score} out of 100`);
  const income = (c: Checkup) => (c.income === null ? "not known" : `${money(c.income)}${c.incomeYield !== null ? ` (${fmtPct(c.incomeYield)})` : ""}`);

  const line = (id: string, label: string, f: (c: Checkup) => string): WhatIfLine => {
    const [a, b] = [f(before), f(after)];
    return { id, label, before: a, after: b, changed: a !== b };
  };
  const lines = [
    line("total", "Total value", (c) => money(c.total)),
    line("share", `${symbol}'s share of the portfolio`, (c) => pct(weightOf(c))),
    line("largest", "Largest holding", largest),
    line("sector", "Biggest group", sector),
    line("score", "Overall buy strength", score),
    line("income", "Yearly dividends", income),
    line("count", "Holdings", (c) => String(c.rows.length)),
  ];
  const had = new Set(before.notes.map(noteKey));
  const has = new Set(after.notes.map(noteKey));
  return {
    lines,
    appear: after.notes.filter((n) => !had.has(noteKey(n)) && n.id !== "clear"),
    gone: before.notes.filter((n) => !has.has(noteKey(n)) && n.id !== "clear"),
  };
}

export type Slice = { key: string; label: string; value: number; share: number };

/**
 * Group holdings for a pie chart: the five biggest groups by value, largest first,
 * and everything else folded into one "Other" slice.
 */
export function slicesBy(rows: Row[], group: (r: Row) => { key: string; label: string }, named = 5): Slice[] {
  const total = rows.reduce((a, r) => a + r.value, 0);
  if (!(total > 0)) return [];
  const map = new Map<string, Slice>();
  for (const r of rows) {
    const g = group(r);
    const s = map.get(g.key) ?? { key: g.key, label: g.label, value: 0, share: 0 };
    s.value += r.value;
    map.set(g.key, s);
  }
  const all = [...map.values()].sort((a, b) => b.value - a.value);
  const keep = all.length > named + 1 ? all.slice(0, named) : all;
  const rest = all.slice(keep.length);
  const out = rest.length ? [...keep, { key: "__other", label: `Other (${rest.length})`, value: rest.reduce((a, s) => a + s.value, 0), share: 0 }] : keep;
  return out.map((s) => ({ ...s, share: s.value / total }));
}
