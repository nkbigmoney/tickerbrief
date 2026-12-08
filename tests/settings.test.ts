import { describe, expect, it } from "vitest";
import { convertCompany, FALLBACK_RATES, fxFactor } from "@/lib/currency";
import { DEMO } from "@/lib/demo-data";
import { currencySymbol, fmtMoney, fmtPrice } from "@/lib/format";
import { buildScorecard, computeMetrics } from "@/lib/metrics";
import { DEFAULT_PREFS, parsePrefs } from "@/lib/prefs";
import { simpleRows, simpleVerdict } from "@/lib/simple";
import { buildStrength } from "@/lib/strength";
import { TERMS } from "@/lib/terms";

const RATES = { USD: 1, EUR: 0.5, JPY: 100 };

describe("currency", () => {
  it("formats prices and amounts with the right sign", () => {
    expect(fmtPrice(230)).toBe("$230.00");
    expect(fmtPrice(1234.5, "EUR")).toBe("€1,234.50");
    expect(fmtPrice(36950.4, "JPY")).toBe("¥36,950");
    expect(fmtMoney(2e9, "GBP")).toBe("£2.0B");
    expect(fmtMoney(2e9, "TWD")).toBe("2.0B TWD");
    expect(currencySymbol("TWD")).toBe("TWD ");
  });
  it("works out conversion factors and refuses unknown currencies", () => {
    expect(fxFactor("USD", "EUR", RATES)).toBe(0.5);
    expect(fxFactor("EUR", "JPY", RATES)).toBe(200);
    expect(fxFactor("XXX", "XXX", RATES)).toBe(1);
    expect(fxFactor("USD", "XXX", RATES)).toBeNull();
    expect(FALLBACK_RATES.USD).toBe(1);
  });
  it("converts money but leaves every ratio and the score unchanged", () => {
    const usd = DEMO.AAPL;
    const eur = convertCompany(usd, RATES, "EUR");
    expect(eur.currency).toBe("EUR");
    expect(eur.convertedFrom).toBe("USD");
    expect(eur.price).toBeCloseTo(115, 6);
    expect(eur.years[4].revenue).toBeCloseTo(usd.years[4].revenue / 2, 0);
    const a = computeMetrics(usd);
    const b = computeMetrics(eur);
    for (const k of ["pe", "revenueGrowth", "netMargin", "debtToEquity", "currentRatio", "roe"] as const) expect(b[k]).toBeCloseTo(a[k] as number, 9);
    expect(buildStrength(eur, b).score).toBe(buildStrength(usd, a).score);
    expect(buildScorecard(eur, b).find((i) => i.id === "margin")?.here).toContain("€100");
    expect(convertCompany(usd, RATES, "USD")).toBe(usd);
    expect(convertCompany(usd, RATES, "XXX")).toBe(usd);
  });
  it("converts the share price from its own currency when it differs from the statements", () => {
    const adr = { ...DEMO.KO, currency: "JPY", priceCurrency: "USD" };
    const out = convertCompany(adr, RATES, "USD");
    expect(out.price).toBe(adr.price);
    expect(out.years[0].revenue).toBeCloseTo(adr.years[0].revenue / 100, 0);
    expect(out.convertedFrom).toBe("JPY");
  });
});

describe("preferences", () => {
  it("falls back to defaults for missing or broken cookies", () => {
    for (const bad of [undefined, null, "", "not json", "[]", "42", "%7B"]) expect(parsePrefs(bad)).toEqual(DEFAULT_PREFS);
  });
  it("reads plain and URL-encoded JSON and drops anything invalid", () => {
    const good = { theme: "light", currency: "EUR", name: "Sam", simple: true, hide: ["charts", "whatif"] };
    expect(parsePrefs(JSON.stringify(good))).toEqual(good);
    expect(parsePrefs(encodeURIComponent(JSON.stringify(good)))).toEqual(good);
    expect(parsePrefs(JSON.stringify({ theme: "pink", currency: "DOGE", name: "<script>", simple: "yes", hide: ["charts", "nope", 3] }))).toEqual({ ...DEFAULT_PREFS, hide: ["charts"] });
  });
});

describe("simple mode and term links", () => {
  it("gives every demo measure a plain question, a plain answer and a Wikipedia article", () => {
    for (const c of Object.values(DEMO)) {
      const items = buildScorecard(c, computeMetrics(c));
      const rows = simpleRows(items);
      expect(rows).toHaveLength(6);
      rows.forEach((r, i) => {
        expect(r.question).toMatch(/\?$/);
        expect(r.answer).not.toBe(items[i].grade);
        expect(TERMS[r.id]?.url).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/);
      });
    }
    expect(simpleVerdict(null)).toMatch(/not enough/);
    expect(simpleVerdict(80)).not.toBe(simpleVerdict(40));
  });
});
