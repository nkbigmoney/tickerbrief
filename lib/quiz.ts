import { buildCash } from "./cash";
import { DEMO } from "./demo-data";
import { fmtMoney, fmtPct } from "./format";
import { glossary } from "./glossary";
import { computeMetrics, shortName, type Metrics } from "./metrics";
import type { CompanyData } from "./types";

export type Question = {
  id: string;
  /** company: from real annual-report figures. term: from the glossary. sum: a small worked example. idea: a concept. */
  kind: "company" | "term" | "sum" | "idea";
  prompt: string;
  options: string[];
  /** Index of the right option. */
  answer: number;
  /** Shown once answered: why, in plain words. */
  why: string;
  /** Where to read more. */
  link?: { href: string; label: string };
};

type Rand = () => number;

/** A small seeded generator, so a quiz can be rebuilt from its seed (and tested). */
function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(xs: readonly T[], r: Rand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const pick = <T,>(xs: readonly T[], r: Rand): T => xs[Math.floor(r() * xs.length)];
const gloss = (id: string, label: string) => ({ href: `/glossary#${id}`, label: `${label} in the glossary` });

/** Builds one question: the right answer plus up to three different wrong ones, in a random order. */
function ask(q: Omit<Question, "options" | "answer">, right: string, wrong: string[], r: Rand, max = 3): Question | null {
  const others = [...new Set(wrong)].filter((w) => w !== right).slice(0, max);
  if (!others.length) return null;
  const options = shuffle([right, ...others], r);
  return { ...q, options, answer: options.indexOf(right) };
}

/* ---------- 1. The sample companies' own numbers ---------- */

type Stat = {
  key: string;
  prompt: (year: string) => string;
  value: (c: CompanyData, m: Metrics) => number | null;
  better: "high" | "low";
  /** The two figures must be at least this far apart, so the answer is never a close call. */
  apart: number;
  show: (who: string, v: number) => string;
  lesson: string;
  link: { href: string; label: string };
};

const STATS: Stat[] = [
  {
    key: "margin", better: "high", apart: 0.03,
    prompt: (y) => `Which of these kept more of every $100 in sales as profit in ${y}?`,
    value: (_c, m) => m.netMargin,
    show: (who, v) => `${who} kept about $${(v * 100).toFixed(0)} of every $100 in sales`,
    lesson: "That share is the profit margin: what is left of each sale after every cost.",
    link: gloss("margin", "Profit margin"),
  },
  {
    key: "growth", better: "high", apart: 0.03,
    prompt: (y) => `Whose sales grew faster in ${y}?`,
    value: (_c, m) => m.revenueGrowth,
    show: (who, v) => `${who}'s sales ${v >= 0 ? "grew" : "fell"} ${fmtPct(Math.abs(v))}`,
    lesson: "Sales growth compares one year's sales with the year before.",
    link: gloss("growth", "Sales growth"),
  },
  {
    key: "de", better: "low", apart: 0.3,
    prompt: () => "Which of these has borrowed less, compared with what its shareholders own?",
    value: (_c, m) => m.debtToEquity,
    show: (who, v) => `${who}'s debt is ${v.toFixed(2)} times its shareholder equity`,
    lesson: "That is the debt-to-equity ratio. Lower usually means less risk if business turns bad.",
    link: gloss("de", "Debt-to-equity"),
  },
  {
    key: "roe", better: "high", apart: 0.05,
    prompt: (y) => `Which of these made more profit on each $100 of its shareholders' money in ${y}?`,
    value: (_c, m) => m.roe,
    show: (who, v) => `${who} made about $${(v * 100).toFixed(0)} on each $100`,
    lesson: "That is return on equity. Heavy borrowing can push it up, so it is worth reading next to the debt.",
    link: gloss("roe", "Return on equity"),
  },
  {
    key: "current", better: "high", apart: 0.2,
    prompt: () => "Which of these has more that it can turn into cash within a year, for each $1 of bills due within a year?",
    value: (_c, m) => m.currentRatio,
    show: (who, v) => `${who} has $${v.toFixed(2)} for each $1 of bills`,
    lesson: "That is the current ratio, a rough measure of the short-term cushion.",
    link: gloss("current", "Current ratio"),
  },
  {
    key: "cash", better: "high", apart: 0.2,
    prompt: (y) => `Which of these brought in more cash from running the business for each $1 of profit in ${y}?`,
    value: (c) => buildCash(c)?.conversion ?? null,
    show: (who, v) => `${who} brought in $${v.toFixed(2)} of cash for each $1 of profit`,
    lesson: "Profit is worked out by accountants; cash is what actually arrived. Healthy businesses turn most of their profit into cash.",
    link: gloss("ocf", "Operating cash flow"),
  },
  {
    key: "profit", better: "high", apart: 1e9,
    prompt: (y) => `Which of these made the bigger profit in ${y}?`,
    value: (c) => c.years[c.years.length - 1].netIncome,
    show: (who, v) => `${who} made ${fmtMoney(v)}`,
    lesson: "The better-known name is not always the one earning more.",
    link: gloss("net-income", "Net income"),
  },
];

function companyQuestions(r: Rand): Question[] {
  const all = Object.values(DEMO);
  const year = all[0].years[all[0].years.length - 1].year;
  const out: Question[] = [];

  // Two companies, one measure. Only pairs with a clear gap, so the answer is never a coin toss.
  for (const s of STATS) {
    const pairs: [CompanyData, number, CompanyData, number][] = [];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = s.value(all[i], computeMetrics(all[i]));
        const b = s.value(all[j], computeMetrics(all[j]));
        if (a === null || b === null) continue;
        if (Math.abs(a - b) < s.apart || Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9) < 0.2) continue;
        pairs.push([all[i], a, all[j], b]);
      }
    }
    if (!pairs.length) continue;
    const [ca, a, cb, b] = pick(pairs, r);
    const aWins = s.better === "high" ? a > b : a < b;
    const [win, wv, lose, lv] = aWins ? [ca, a, cb, b] : [cb, b, ca, a];
    const q = ask(
      { id: `co-${s.key}-${ca.symbol}-${cb.symbol}`, kind: "company", prompt: s.prompt(year), why: `${s.show(shortName(win.name), wv)}; ${s.show(shortName(lose.name), lv)}. ${s.lesson}`, link: s.link },
      shortName(win.name), [shortName(lose.name)], r,
    );
    if (q) out.push(q);
  }

  const names = (cs: CompanyData[]) => cs.map((c) => shortName(c.name));
  const last = (c: CompanyData) => c.years[c.years.length - 1];

  // The one that pays no dividend.
  const none = all.filter((c) => c.years.every((y) => y.dividendsPaid === 0));
  const some = all.filter((c) => (last(c).dividendsPaid ?? 0) > 0);
  if (none.length === 1 && some.length >= 2) {
    const q = ask(
      { id: "co-nodividend", kind: "company", prompt: `Which of these paid its shareholders no dividend in ${year}?`, why: `${shortName(none[0].name)} paid no dividend in any of the ${none[0].years.length} years shown. Companies that pay nothing usually keep their profit to grow the business. The others each paid one.`, link: gloss("dividend", "Dividend") },
      shortName(none[0].name), names(some), r,
    );
    if (q) out.push(q);
  }

  // The biggest buyer of its own shares.
  const back = all.filter((c) => last(c).buybacks !== undefined).sort((x, y) => (last(y).buybacks as number) - (last(x).buybacks as number));
  if (back.length >= 3 && (last(back[0]).buybacks as number) > 1.5 * (last(back[1]).buybacks as number)) {
    const top = back[0];
    const rest = back.slice(1).reduce((sum, c) => sum + (last(c).buybacks as number), 0);
    const q = ask(
      { id: "co-buybacks", kind: "company", prompt: `Which of these spent the most on taking its own shares back off the market in ${year}?`, why: `${shortName(top.name)} spent about ${fmtMoney(last(top).buybacks as number)} on buybacks in ${year}${(last(top).buybacks as number) > rest ? ", more than the others put together" : ""}. A buyback leaves fewer shares, so each one left owns a bigger slice of the company.`, link: gloss("buyback", "Share buyback") },
      shortName(top.name), names(back.slice(1)), r,
    );
    if (q) out.push(q);
  }

  // Whose share count shrank the most.
  const shrink = all
    .filter((c) => c.years[0].shares && last(c).shares)
    .map((c) => ({ c, change: (last(c).shares as number) / (c.years[0].shares as number) - 1 }))
    .sort((x, y) => x.change - y.change);
  if (shrink.length >= 3 && shrink[0].change < -0.05 && shrink[0].change < shrink[1].change - 0.04) {
    const top = shrink[0];
    const q = ask(
      { id: "co-sharecount", kind: "company", prompt: `Whose number of shares shrank the most between ${top.c.years[0].year} and ${year}?`, why: `${shortName(top.c.name)} ended ${year} with ${fmtPct(Math.abs(top.change))} fewer shares than in ${top.c.years[0].year}, because it kept taking its own shares off the market. Fewer shares means each one owns a bigger slice.`, link: gloss("buyback", "Share buyback") },
      shortName(top.c.name), names(shrink.slice(1).map((x) => x.c)), r,
    );
    if (q) out.push(q);
  }
  return out;
}

/* ---------- 2. The glossary ---------- */

/** "Company value, market cap" reads better mid-sentence in lower case; "EPS" and "P/E" stay as they are. */
function lower(also: string): string {
  const first = also.split(/[\s,]/)[0];
  return first === first.toUpperCase() ? also : also[0].toLowerCase() + also.slice(1);
}

function termQuestions(r: Rand): Question[] {
  const all = glossary();
  const firstSentence = (s: string) => (s.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? s).trim();
  // A description that names its own term gives the answer away.
  const leaks = (term: string, also: string | undefined, text: string) =>
    `${term} ${also ?? ""}`.toLowerCase().split(/[^a-z0-9]+/).some((w) => w.length >= 4 && text.toLowerCase().includes(w));
  const out: Question[] = [];
  for (const e of all) {
    const text = firstSentence(e.plain);
    if (text.length < 30 || leaks(e.term, e.also, text)) continue;
    const others = shuffle(all.filter((x) => x.id !== e.id), r).slice(0, 3).map((x) => x.term);
    const q = ask(
      { id: `term-${e.id}`, kind: "term", prompt: `Which term matches this description? “${text}”`, why: `${e.term}${e.also ? ` (also called ${lower(e.also)})` : ""}. ${e.plain}`, link: gloss(e.id, e.term) },
      e.term, others, r,
    );
    if (q) out.push(q);
  }
  return out;
}

/* ---------- 3. Small worked sums ---------- */

/** 2400 becomes "2,400". */
const n0 = (n: number) => n.toLocaleString("en-US");

const SUMS: ((r: Rand) => Question | null)[] = [
  (r) => {
    const e = pick([2, 4, 5, 8], r);
    const m = pick([10, 15, 20, 25, 30], r);
    const p = e * m;
    return ask(
      { id: "sum-pe", kind: "sum", prompt: `A company earns $${e} of profit per share in a year, and one share costs $${p}. What is its P/E?`, why: `P/E is the share price divided by a year's profit per share: $${p} ÷ $${e} = ${m}×. People are paying $${m} for each $1 the company earns in a year.`, link: gloss("pe", "P/E") },
      `${m}×`, [`${e}×`, `${p}×`, `${m * 2}×`, `${m / 2}×`], r,
    );
  },
  (r) => {
    const s = pick([50, 80, 200, 400], r);
    const mg = pick([5, 10, 20, 25], r);
    const n = (s * mg) / 100;
    return ask(
      { id: "sum-margin", kind: "sum", prompt: `A company takes in $${s} billion in sales and has $${n} billion left as profit. What is its profit margin?`, why: `Profit margin is profit divided by sales: $${n} billion ÷ $${s} billion = ${mg}%. It kept $${mg} of every $100 it sold.`, link: gloss("margin", "Profit margin") },
      `${mg}%`, [`${100 - mg}%`, `${mg * 2}%`, `${mg / 5}%`, `${mg + 15}%`], r,
    );
  },
  (r) => {
    const a = pick([40, 80, 200, 400], r);
    const g = pick([10, 20, 25, 50], r);
    const b = a + (a * g) / 100;
    return ask(
      { id: "sum-growth", kind: "sum", prompt: `Sales went from $${a} billion last year to $${b} billion this year. How fast did they grow?`, why: `Growth is the change divided by where it started: ($${b} billion − $${a} billion) ÷ $${a} billion = ${g}%.`, link: gloss("growth", "Sales growth") },
      `${g}%`, [`${b - a}%`, `${Math.round(((b - a) / b) * 100)}%`, `${100 + g}%`, `${g * 2}%`], r,
    );
  },
  (r) => {
    const eq = pick([10, 20, 40], r);
    const ratio = pick([0.5, 1.5, 2, 3], r);
    const d = ratio * eq;
    return ask(
      { id: "sum-de", kind: "sum", prompt: `A company has borrowed $${d} billion, and its shareholders' equity is $${eq} billion. What is its debt-to-equity ratio?`, why: `Debt-to-equity is debt divided by shareholders' equity: $${d} billion ÷ $${eq} billion = ${ratio}×. Above 1 means it has borrowed more than its owners have in it.`, link: gloss("de", "Debt-to-equity") },
      `${ratio}×`, [`${+(1 / ratio).toFixed(2)}×`, `${ratio + 1}×`, `${ratio * 4}×`, `${d + eq}×`], r,
    );
  },
  (r) => {
    const p = pick([50, 200, 400], r);
    const y = pick([2, 3, 4, 5], r);
    const d = (p * y) / 100;
    return ask(
      { id: "sum-yield", kind: "sum", prompt: `One share costs $${p} and pays $${d.toFixed(2)} in dividends over a year. What is its dividend yield?`, why: `Dividend yield is a year's dividends divided by the share price: $${d.toFixed(2)} ÷ $${p} = ${y}%. That is $${y} a year for every $100 of shares.`, link: gloss("yield", "Dividend yield") },
      `${y}%`, [`${d}%`, `${y * 2}%`, `${y + 10}%`, `${+(100 / y).toFixed(0)}%`], r,
    );
  },
  (r) => {
    const n = pick([2, 4, 5], r);
    const price = pick([20, 50, 150, 300], r);
    const cap = n * price;
    return ask(
      { id: "sum-cap", kind: "sum", prompt: `A company has ${n} billion shares and each one costs $${price}. What does the stock market value the whole company at?`, why: `Share price times the number of shares: $${price} × ${n} billion = $${n0(cap)} billion. That figure is the market capitalisation.`, link: gloss("market-cap", "Market capitalisation") },
      `$${n0(cap)} billion`, [`$${price} billion`, `$${n0(cap * 10)} billion`, `$${n0(cap / 2)} billion`, `$${n + price} billion`], r,
    );
  },
  (r) => {
    const n = pick([5, 10, 20], r);
    const price = pick([200, 400, 600], r);
    const k = pick([2, 4], r);
    return ask(
      { id: "sum-split", kind: "sum", prompt: `You own ${n} shares priced at $${price} each. The company does a ${k}-for-1 stock split. What do you have afterwards?`, why: `${n * k} shares at $${price / k} each. A split swaps each share for ${k} new ones and divides the price by ${k}: you had ${n} × $${price} = $${(n * price).toLocaleString("en-US")} before and ${n * k} × $${price / k} = $${(n * price).toLocaleString("en-US")} after. Nothing about what you own has changed.`, link: gloss("stock-split", "Stock split") },
      `${n * k} shares at $${price / k} each`, [`${n} shares at $${price / k} each`, `${n * k} shares at $${price} each`, `${n} shares at $${n0(price * k)} each`], r,
    );
  },
  (r) => {
    const d = pick([20, 50, 60, 75], r);
    const low = 100 - d;
    const rise = Math.round((d / low) * 100);
    return ask(
      { id: "sum-recover", kind: "sum", prompt: `A share falls ${d}%, from $100 to $${low}. How much does it have to rise from there to get back to $100?`, why: `${rise}%. From $${low} back to $100 is a gain of $${d} on $${low}. A fall and the climb back are measured from different starting points, so the climb is always the bigger percentage.`, link: gloss("drawdown", "Drawdown") },
      `${rise}%`, [`${d}%`, `${d / 2}%`, `${d + 10}%`, `${low}%`], r,
    );
  },
  (r) => {
    const [total, back, own, before, after] = pick([[100, 20, 8, 8, 10], [100, 50, 10, 10, 20], [200, 40, 8, 4, 5], [100, 20, 16, 16, 20], [200, 100, 10, 5, 10]] as const, r);
    return ask(
      { id: "sum-buyback", kind: "sum", prompt: `A company has ${total} shares and you own ${own} of them. It takes ${back} shares back off the market and cancels them. How much of the company do you own now?`, why: `${after}%. There are now ${total - back} shares and you still own ${own}: ${own} ÷ ${total - back} = ${after}%, up from ${before}%. A buyback makes every remaining share a bigger slice without the shareholder doing anything.`, link: gloss("buyback", "Share buyback") },
      `${after}%`, [`${before}%`, `${after * 2}%`, `${before / 2}%`, `${back}%`], r,
    );
  },
  (r) => {
    const profit = pick([5, 10, 20], r);
    const ratio = pick([20, 40, 60, 120], r);
    const paid = (profit * ratio) / 100;
    return ask(
      { id: "sum-payout", kind: "sum", prompt: `A company makes $${profit} billion of profit in a year and pays out $${paid} billion in dividends. What share of its profit did it pay out?`, why: `$${paid} billion ÷ $${profit} billion = ${ratio}%. ${ratio > 100 ? "More than 100% means it paid out more than it earned, with the rest coming from savings or borrowing." : "The rest of the profit stays in the business."}`, link: gloss("payout", "Payout ratio") },
      `${ratio}%`, [`${Math.abs(100 - ratio)}%`, `${ratio / 2}%`, `${ratio + 25}%`, `${paid}%`], r,
    );
  },
];

/* ---------- 4. Ideas ---------- */

type Idea = { id: string; prompt: string; right: string; wrong: string[]; why: string; link: { href: string; label: string } };

const IDEAS: Idea[] = [
  {
    id: "idea-cash",
    prompt: "A company reports a healthy profit, but for two years running the cash coming in from running the business is far lower. What is the most likely reason?",
    right: "Customers are paying late, or unsold stock is piling up",
    wrong: ["It paid out large dividends", "Its share price fell", "It took many of its own shares off the market"],
    why: "Profit counts a sale when it is made; the cash only arrives when the customer pays. A gap that lasts can mean unpaid bills or stock sitting in warehouses. Dividends and buybacks are paid out of the cash afterwards, so they do not explain it.",
    link: gloss("ocf", "Operating cash flow"),
  },
  {
    id: "idea-pe",
    prompt: "What does a high P/E most often tell you?",
    right: "The market expects the company's profit to grow",
    wrong: ["The company has borrowed a lot", "The company pays a large dividend", "The company made a loss this year"],
    why: "A high P/E means people are paying a lot for each $1 of today's profit, usually because they expect more profit later. It says nothing about debt, and a company that made a loss has no P/E at all.",
    link: gloss("pe", "P/E"),
  },
  {
    id: "idea-balance",
    prompt: "Which report shows what a company owns and what it owes on one particular day?",
    right: "The balance sheet",
    wrong: ["The income statement", "The cash flow statement", "The dividend announcement"],
    why: "The balance sheet is a snapshot: what the company owns, what it owes, and what is left over for shareholders. The income statement covers a whole year of sales and costs instead.",
    link: gloss("assets", "Assets"),
  },
  {
    id: "idea-fund",
    prompt: "What does an S&P 500 index fund hold?",
    right: "Small slices of about 500 large companies at once",
    wrong: ["One company, chosen afresh each year", "Only cash and loans to the government", "Shares in the stock exchange itself"],
    why: "A fund is a basket. One share of an S&P 500 fund spreads money across about 500 large US companies, which is why TickerBrief counts funds in a portfolio but has no profit or debt to grade.",
    link: gloss("fund", "Fund"),
  },
  {
    id: "idea-fcf",
    prompt: "What is free cash flow?",
    right: "Cash from running the business, minus spending on long-lasting things such as factories",
    wrong: ["Profit before tax", "Cash handed to shareholders as dividends", "Money the company has borrowed"],
    why: "Free cash flow is what is left of the cash a business brings in once it has paid for equipment, buildings and other long-term assets. It is the money available to pay down debt, pay shareholders or start something new.",
    link: gloss("fcf", "Free cash flow"),
  },
  {
    id: "idea-dilution",
    prompt: "A company hands out new shares to its staff every year. What happens to each share that already existed?",
    right: "It owns a slightly smaller slice of the company",
    wrong: ["It owns a slightly bigger slice of the company", "Its dividend is certain to rise", "Nothing changes at all"],
    why: "More shares means the same company is cut into more slices. This is called dilution, and it is why profit per share can grow more slowly than profit.",
    link: gloss("dilution", "Share dilution"),
  },
  {
    id: "idea-fiscal",
    prompt: "Apple's FY2024 ended in late September 2024. What is a fiscal year?",
    right: "The twelve months a company chooses for its annual report",
    wrong: ["Always January to December", "The year the company was founded", "The twelve months after its shares first traded"],
    why: "A fiscal year is whichever twelve months a company reports on. Many use the calendar year, but they do not have to: Apple's ends in late September and Microsoft's at the end of June.",
    link: gloss("fiscal-year", "Fiscal year"),
  },
  {
    id: "idea-roe",
    prompt: "Why can heavy borrowing make return on equity look better than the business really is?",
    right: "Borrowing shrinks the owners' stake that the profit is measured against",
    wrong: ["Lenders add their own profit to the company's", "Borrowed money is counted as sales", "Interest payments are counted as dividends"],
    why: "Return on equity divides profit by shareholders' equity. A company that funds itself with loans has less equity, so the same profit looks larger against it, while the business has become riskier, not better.",
    link: gloss("roe", "Return on equity"),
  },
];

/** How many questions a round has. */
export const QUIZ_LENGTH = 8;

/**
 * One round: three questions from the sample companies' figures, two from the glossary,
 * two worked sums and one idea, in a random order. The same seed always gives the same round.
 */
export function buildQuiz(seed: number): Question[] {
  const r = seeded(seed);
  const company = shuffle(companyQuestions(r), r).slice(0, 3);
  const terms = shuffle(termQuestions(r), r).slice(0, 2);
  const sums = shuffle(SUMS, r).map((make) => make(r)).filter((q): q is Question => q !== null).slice(0, 2);
  const idea = shuffle(IDEAS, r).slice(0, 1).map((i) => ask({ id: i.id, kind: "idea", prompt: i.prompt, why: i.why, link: i.link }, i.right, i.wrong, r)).filter((q): q is Question => q !== null);
  return shuffle([...company, ...terms, ...sums, ...idea], r).slice(0, QUIZ_LENGTH);
}
