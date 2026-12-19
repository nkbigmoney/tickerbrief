"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { projectWhatIf } from "@/lib/metrics";
import { currencySymbol, fmtMoney, fmtPrice } from "@/lib/format";

type Props = {
  name: string;
  revenue: number;
  price: number;
  shares: number | null;
  currency: string;
  base: { growth: number; margin: number; multiple: number };
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function WhatIf({ name, revenue, price, shares, currency, base }: Props) {
  const sym = currencySymbol(currency);
  // Let the P/E slider reach the company's real multiple, even when it is very high.
  const maxMultiple = Math.max(60, Math.min(250, Math.ceil((base.multiple * 1.3) / 10) * 10));
  const start = useMemo(
    () => ({
      growth: Math.round(clamp(base.growth, -0.1, 0.4) * 100),
      margin: Math.round(clamp(base.margin, -0.1, 0.5) * 1000) / 10,
      multiple: Math.round(clamp(base.multiple, 5, maxMultiple)),
      years: 5,
    }),
    [base.growth, base.margin, base.multiple, maxMultiple],
  );
  const [s, setS] = useState(start);
  const [preset, setPreset] = useState<string>("today");

  const presets: Record<string, typeof start> = {
    cautious: { growth: clamp(start.growth - 5, -10, 40), margin: clamp(start.margin - 3, -10, 50), multiple: clamp(Math.round(start.multiple * 0.75), 5, maxMultiple), years: s.years },
    today: { ...start, years: s.years },
    hopeful: { growth: clamp(start.growth + 5, -10, 40), margin: clamp(start.margin + 3, -10, 50), multiple: clamp(Math.round(start.multiple * 1.2), 5, maxMultiple), years: s.years },
  };
  const set = (k: keyof typeof start, v: number) => {
    setS((p) => ({ ...p, [k]: v }));
    if (k !== "years") setPreset("");
  };

  const r = projectWhatIf({ revenue, growth: s.growth / 100, margin: s.margin / 100, multiple: s.multiple, years: s.years, shares });
  const delta = r.impliedPrice !== null && price > 0 ? r.impliedPrice / price - 1 : null;

  const sliders = [
    { k: "growth" as const, label: "Sales grow each year by", min: -10, max: 40, step: 1, unit: "%", hint: "How fast the business expands." },
    { k: "margin" as const, label: `Profit kept per ${sym}100 of sales`, min: -10, max: 50, step: 0.1, unit: "", pre: sym, hint: "How much of each sale becomes profit." },
    { k: "multiple" as const, label: `Investors pay per ${sym}1 of profit (P/E)`, min: 5, max: maxMultiple, step: 1, unit: "", pre: sym, hint: "How optimistic the market stays." },
    { k: "years" as const, label: "Looking ahead", min: 1, max: 10, step: 1, unit: s.years === 1 ? " year" : " years", hint: "The further out, the less certain." },
  ];

  return (
    <div className="whatif">
      <div>
        <div className="presets" role="group" aria-label="Starting assumptions">
          {(["cautious", "today", "hopeful"] as const).map((p) => (
            <button key={p} type="button" aria-pressed={preset === p} onClick={() => { setS(presets[p]); setPreset(p); }}>
              {p === "today" ? "Same as last year" : p === "cautious" ? "Cautious" : "Hopeful"}
            </button>
          ))}
        </div>
        {sliders.map((sl) => (
          <div className="slider" key={sl.k}>
            <div className="slider-top">
              <label htmlFor={`wi-${sl.k}`}>{sl.label}</label>
              <output htmlFor={`wi-${sl.k}`}>{s[sl.k] < 0 ? "-" : ""}{sl.pre ?? ""}{sl.k === "margin" ? Math.abs(s.margin).toFixed(1) : Math.abs(s[sl.k])}{sl.unit}</output>
            </div>
            <input id={`wi-${sl.k}`} type="range" min={sl.min} max={sl.max} step={sl.step} value={s[sl.k]} onChange={(e) => set(sl.k, Number(e.target.value))} style={{ "--p": `${((s[sl.k] - sl.min) / (sl.max - sl.min)) * 100}%` } as CSSProperties} />
            <small>{sl.hint}</small>
          </div>
        ))}
      </div>
      <div className="result" aria-live="polite">
        <h3>If all of that happened, {name} shares would work out to about</h3>
        <div className="big">{r.impliedPrice === null ? fmtMoney(r.impliedValue, currency) : r.impliedValue > 0 ? r.impliedPrice >= 100 ? `${sym}${Math.round(r.impliedPrice).toLocaleString("en-US")}` : fmtPrice(r.impliedPrice, currency) : "no profit"}</div>
        <p className="delta">
          {r.impliedValue <= 0
            ? "With a loss there are no earnings to put a multiple on."
            : delta === null
              ? "Total company value under these assumptions."
              : `${delta >= 0 ? "+" : ""}${(delta * 100).toFixed(0)}% versus ${fmtPrice(price, currency)} today, in ${s.years} ${s.years === 1 ? "year" : "years"}.`}
        </p>
        <dl>
          <dt>Sales in year {s.years}</dt><dd>{fmtMoney(r.endRevenue, currency)}</dd>
          <dt>Profit in year {s.years}</dt><dd>{fmtMoney(r.endEarnings, currency)}</dd>
          <dt>Whole company valued at</dt><dd>{r.impliedValue > 0 ? fmtMoney(r.impliedValue, currency) : "n/a"}</dd>
        </dl>
        <p className="caveat">
          This is arithmetic on your own assumptions, not a prediction or advice. Real results depend on things no slider
          captures. Try moving one slider at a time to see which assumption matters most.
        </p>
      </div>
    </div>
  );
}
