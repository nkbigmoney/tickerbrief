import { perShare } from "./dividends";
import { fmtCount, fmtMoney, fmtPct, fmtPrice } from "./format";
import type { CompanyData, Tone } from "./types";

export type Change = {
  id: string;
  label: string;
  /** Last year's and this year's figures, ready to show. */
  from: string;
  to: string;
  /** "+3.0%", "-2.1 pts", or a word when a percentage makes no sense. */
  change: string;
  direction: "up" | "down" | "flat";
  tone: Tone;
};

export type Changes = { since: string; latest: string; items: Change[]; summary: string };

type Better = "up" | "down" | null;

/** Percentage change, or null when the starting point is zero or below. */
const rel = (a: number, b: number): number | null => (a > 0 && Number.isFinite(b) ? b / a - 1 : null);
const signed = (n: number, digits = 1) => `${n >= 0 ? "+" : "-"}${fmtPct(Math.abs(n), digits)}`;

function toneFor(direction: Change["direction"], better: Better, big: boolean): Tone {
  if (direction === "flat" || better === null) return direction === "flat" ? "neutral" : "info";
  if (direction === better) return "good";
  return big ? "caution" : "neutral";
}

/**
 * The latest annual report against the one before: what went up, what went down.
 * Describes; never judges whether that makes the shares worth buying.
 * Returns null with fewer than two years of figures.
 */
export function buildChanges(c: CompanyData): Changes | null {
  const n = c.years.length;
  if (n < 2) return null;
  const a = c.years[n - 2];
  const b = c.years[n - 1];
  const money = (v: number) => fmtMoney(v, c.currency);
  const items: Change[] = [];

  /** A money figure compared in percent. */
  const amount = (id: string, label: string, x: number | undefined, y: number | undefined, better: Better, show = money) => {
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const r = rel(x, y);
    let change: string;
    let direction: Change["direction"];
    if (x > 0 && y < 0) {
      [change, direction] = ["now below zero", "down"];
    } else if (r !== null) {
      direction = Math.abs(r) < 0.01 ? "flat" : r > 0 ? "up" : "down";
      change = direction === "flat" ? "about the same" : signed(r);
    } else if (x <= 0 && y > 0) {
      [change, direction] = [x < 0 ? "back above zero" : "new", "up"];
    } else if (y < 0 && x >= 0) {
      [change, direction] = ["now below zero", "down"];
    } else {
      // Below zero in both years. Only profit below zero is a "loss"; cash flow below zero is just more or less negative.
      const [less, more] = id === "profit" ? ["smaller loss", "bigger loss"] : ["less negative", "more negative"];
      [change, direction] = [y > x ? less : y < x ? more : "about the same", y > x ? "up" : y < x ? "down" : "flat"];
    }
    items.push({ id, label, from: show(x), to: show(y), change, direction, tone: toneFor(direction, better, r === null || Math.abs(r) >= 0.1) });
  };

  amount("sales", "Sales", a.revenue, b.revenue, "up");
  amount("profit", "Profit", a.netIncome, b.netIncome, "up");

  if (a.revenue > 0 && b.revenue > 0) {
    const ma = a.netIncome / a.revenue;
    const mb = b.netIncome / b.revenue;
    const pts = (mb - ma) * 100;
    const direction = Math.abs(pts) < 0.5 ? "flat" : pts > 0 ? "up" : "down";
    items.push({
      id: "margin", label: "Profit margin", from: fmtPct(ma), to: fmtPct(mb),
      change: direction === "flat" ? "about the same" : `${pts > 0 ? "+" : "-"}${Math.abs(pts).toFixed(1)} pts`,
      direction, tone: toneFor(direction, "up", Math.abs(pts) >= 3),
    });
  }

  amount("debt", "Debt", a.totalDebt, b.totalDebt, "down");
  amount("cash", "Cash from running the business", a.operatingCashFlow, b.operatingCashFlow, "up");
  // Fewer shares means each one owns a bigger slice of the company.
  amount("shares", "Number of shares", a.shares, b.shares, "down", fmtCount);
  const da = perShare(a);
  const db = perShare(b);
  if (da !== null && db !== null && (da > 0 || db > 0)) amount("dividend", "Dividend per share", da, db, "up", (v) => fmtPrice(v, c.currency));

  // Keep the share count only when it actually moved; a flat count is not news.
  const shown = items.filter((i) => i.id !== "shares" || i.direction !== "flat");

  // One item of the summary sentence: "sales up 5.0%", "a bigger loss", "debt new this year".
  const phrase = (i: Change) => {
    const label = i.label.toLowerCase();
    if (i.direction === "flat") return `${label} about flat`;
    if (/^[+-]/.test(i.change)) return `${label} ${i.direction} ${i.change.slice(1)}`;
    if (i.change === "smaller loss" || i.change === "bigger loss") return `a ${i.change}`;
    if (i.change === "new") return `${label} new this year`;
    return `${label} ${i.change}`;
  };
  const pick = ["sales", "profit", "debt"].map((id) => shown.find((i) => i.id === id)).filter((i): i is Change => !!i);
  const summary = pick.length ? `Compared with ${a.year}: ${pick.map(phrase).join(", ")}.` : "";

  return { since: a.year, latest: b.year, items: shown, summary };
}
