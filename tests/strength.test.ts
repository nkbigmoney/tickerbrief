import { describe, expect, it } from "vitest";
import { DEMO } from "@/lib/demo-data";
import { computeMetrics } from "@/lib/metrics";
import { buildStrength } from "@/lib/strength";

const score = (symbol: string) => buildStrength(DEMO[symbol], computeMetrics(DEMO[symbol]));

describe("buy strength", () => {
  it("scores every demo company between 0 and 100 from all six measures", () => {
    for (const c of Object.values(DEMO)) {
      const s = buildStrength(c, computeMetrics(c));
      expect(s.parts).toHaveLength(6);
      expect(s.parts.reduce((a, p) => a + p.max, 0)).toBe(100);
      for (const p of s.parts) {
        expect(p.points).toBeGreaterThanOrEqual(0);
        expect(p.points).toBeLessThanOrEqual(p.max);
      }
      expect(s.score).not.toBeNull();
      expect(s.score!).toBeGreaterThanOrEqual(0);
      expect(s.score!).toBeLessThanOrEqual(100);
    }
  });
  it("matches hand-worked scores and labels for the demo data", () => {
    expect(score("MSFT")).toMatchObject({ score: 79, label: "Strong", tone: "good" });
    expect(score("KO")).toMatchObject({ score: 63, label: "Moderate", tone: "neutral" });
    expect(score("AAPL")).toMatchObject({ score: 53, label: "Moderate", tone: "neutral" });
    expect(score("TSLA")).toMatchObject({ score: 44, label: "Weak", tone: "caution" });
  });
  it("gives no price points when there is no profit, and no score with too little data", () => {
    const base = DEMO.KO;
    const lossYear = { ...base.years[base.years.length - 1], netIncome: -1e9, eps: -0.2 };
    const loss = { ...base, years: [...base.years.slice(0, -1), lossYear] };
    const s = buildStrength(loss, computeMetrics(loss));
    expect(s.parts.find((p) => p.id === "pe")?.points).toBe(0);
    expect(s.parts.find((p) => p.id === "margin")?.points).toBe(0);

    const empty = { pe: null, revenueGrowth: null, revenueCagr: null, grossMargin: null, operatingMargin: null, netMargin: 0.1, debtToEquity: null, currentRatio: null, roe: null, shares: null };
    const bank = { ...base, years: [{ ...base.years[0], eps: 1, equity: 1 }] };
    expect(buildStrength(bank, empty)).toMatchObject({ score: null, tone: "na" });
  });
});
