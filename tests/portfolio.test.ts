import { describe, expect, it } from "vitest";
import { checkPortfolio, type Position } from "@/lib/portfolio";

const pos = (symbol: string, shares: number, price: number, score: number | null, extra: Partial<Position> = {}): Position => ({
  symbol, name: symbol, sector: "", shares, cost: null, price, score,
  label: score === null ? "Not enough data" : score >= 70 ? "Strong" : score >= 50 ? "Moderate" : "Weak",
  tone: "neutral", weak: [], ...extra,
});
const ids = (ps: Position[]) => checkPortfolio(ps).notes.map((n) => n.id);

describe("portfolio check-up", () => {
  it("adds up values, weights and a value-weighted score", () => {
    const c = checkPortfolio([pos("A", 10, 100, 80), pos("B", 30, 100, 40)]);
    expect(c.total).toBe(4000);
    expect(c.rows.map((r) => r.symbol)).toEqual(["B", "A"]);
    expect(c.rows[0].weight).toBeCloseTo(0.75, 6);
    expect(c.score).toBe(50);
    expect(c.label).toBe("Moderate");
    expect(c.paid).toBeNull();
  });
  it("reports gains only when every holding has a price paid", () => {
    const c = checkPortfolio([pos("A", 10, 100, 60, { cost: 50 }), pos("B", 10, 100, 60, { cost: 200 })]);
    expect(c.paid).toBe(2500);
    expect(c.gain).toBeCloseTo(-0.2, 6);
    expect(c.rows.find((r) => r.symbol === "A")?.gain).toBeCloseTo(1, 6);
    expect(checkPortfolio([pos("A", 1, 1, 60, { cost: 1 }), pos("B", 1, 1, 60)]).gain).toBeNull();
  });
  it("flags concentration, few holdings, shared sectors and weak holdings", () => {
    expect(ids([pos("A", 1, 100, 60)])).toContain("single");
    const notes = ids([
      pos("A", 60, 1, 80, { sector: "Technology" }),
      pos("B", 30, 1, 40, { sector: "Technology", weak: ["debt load"] }),
      pos("C", 10, 1, 60, { sector: "Beverages" }),
    ]);
    expect(notes).toEqual(expect.arrayContaining(["concentration", "few", "sector", "weak-B", "best"]));
    expect(notes).not.toContain("weak-A");
  });
  it("notes big moves since purchase and says so when all is clear", () => {
    expect(ids([pos("A", 5, 100, 60, { cost: 40 }), pos("B", 5, 100, 60, { cost: 250 })])).toEqual(expect.arrayContaining(["up-A", "down-B"]));
    const even = ["A", "B", "C", "D", "E"].map((s) => pos(s, 1, 100, 75));
    expect(ids(even)).toEqual(["best", "clear"]);
  });
  it("ignores holdings without a price and never tells anyone to trade", () => {
    const c = checkPortfolio([pos("A", 10, 0, 80), pos("B", 60, 1, 20, { cost: 5 }), pos("C", 40, 1, 90, { cost: 0.2 })]);
    expect(c.rows.map((r) => r.symbol)).toEqual(["B", "C"]);
    expect(c.notes.map((n) => `${n.title} ${n.detail}`).join(" ")).not.toMatch(/\b(sell|you should|undervalued|overvalued|bargain)\b|NaN|undefined|Infinity/i);
    expect(checkPortfolio([])).toMatchObject({ total: 0, score: null, notes: [] });
  });
});
