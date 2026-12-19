"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { fmtMoney } from "@/lib/format";

type Card = { id: string; label: string; display: string; grade: string; tone: string };
type Part = { key: string; label: string; dollars: number; color: string };
type Year = { year: string; sales: number; profit: number };

export type ShowcaseProps = {
  symbol: string;
  name: string;
  price: string;
  currency: string;
  /** Four of the six graded measures, and the sentence that goes with the profit margin. */
  cards: Card[];
  here: string;
  /** How $100 of the latest year's sales was split. */
  parts: Part[];
  /** Oldest year first. */
  years: Year[];
};

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const TABS: { id: string; label: string; lead: string; text: string; icon: ReactNode }[] = [
  {
    id: "grades",
    label: "Scorecard",
    lead: "Graded, with the reason.",
    text: "Each measure gets a grade and one sentence about this company, such as how many dollars of every $100 in sales end up as profit.",
    icon: <svg viewBox="0 0 24 24" {...ICON}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 12.5l2.5 2.5 4.5-5.5" /></svg>,
  },
  {
    id: "money",
    label: "Sales money",
    lead: "Where the sales money went.",
    text: "Every $100 of sales, split into what went on making the product, what went on running the business, and the profit that was left.",
    icon: <svg viewBox="0 0 24 24" {...ICON}><rect x="3" y="8" width="18" height="8" rx="2.5" /><path d="M10 8v8M15.5 8v8" /></svg>,
  },
  {
    id: "years",
    label: "Five years",
    lead: "Five years on one page.",
    text: "Sales, profit, margins and the balance sheet side by side, labelled in everyday words instead of accounting terms.",
    icon: <svg viewBox="0 0 24 24" {...ICON}><path d="M5 20V11M10 20V6M15 20v-7M20 20V9" /></svg>,
  },
  {
    id: "whatif",
    label: "What if?",
    lead: "Assumptions you can drag.",
    text: "Move a slider and watch the arithmetic change. It shows what drives a share price without telling you what to buy.",
    icon: <svg viewBox="0 0 24 24" {...ICON}><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle cx="9" cy="16" r="2" /></svg>,
  },
];

/** Bars for a handful of yearly figures, tallest at full height. */
function Bars({ title, rows, currency }: { title: string; rows: { year: string; value: number }[]; currency: string }) {
  const top = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure className="yr-chart" aria-label={`${title}: ${rows.map((r) => `${r.year} ${fmtMoney(r.value, currency)}`).join(", ")}`}>
      <figcaption className="kicker">{title}</figcaption>
      <div className="yr-bars" aria-hidden="true">
        {rows.map((r, i) => (
          <div key={r.year} className={`yr${i === rows.length - 1 ? " now" : ""}`}>
            <div className="yr-col">
              <i style={{ height: `${Math.max(3, (Math.max(r.value, 0) / top) * 100)}%` }}>
                <span className="yr-val">{fmtMoney(r.value, currency)}</span>
              </i>
            </div>
            <span className="yr-lab">{r.year}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/**
 * The home page's look inside a brief: one sample company in a window, with a row of buttons under it that
 * switch between four parts of the page. The last one is a working slider, not a picture of one.
 */
export function Showcase({ symbol, name, price, currency, cards, here, parts, years }: ShowcaseProps) {
  const [tab, setTab] = useState(0);
  const [growth, setGrowth] = useState(5);
  const uid = useId();
  const dock = useRef<HTMLDivElement>(null);
  const active = TABS[tab];
  const last = years[years.length - 1];

  // Left and right arrows move between the buttons, as in any tab list.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (tab + step + TABS.length) % TABS.length;
    setTab(next);
    dock.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };

  const projected = Array.from({ length: 6 }, (_, i) => ({ year: i === 0 ? last.year : `+${i}`, value: last.sales * Math.pow(1 + growth / 100, i) }));

  return (
    <>
      <div className="stage">
        <div className="window">
          <div className="window-body">
            <div className="shot-head">
              <div>
                <span className="kicker">Sample brief</span>
                <h3>{name}</h3>
              </div>
              <div className="shot-price">
                <span className="kicker">Share price</span>
                <b>{price}</b>
              </div>
            </div>
            <div className="stage-panel" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-${active.id}`} key={active.id}>
              {active.id === "grades" ? (
                <>
                  <div className="mini-cards">
                    {cards.map((c) => (
                      <div key={c.id} className="mini">
                        <span className="mini-label">{c.label}</span>
                        <span className="mini-val" suppressHydrationWarning>{c.display}</span>
                        <span className={`grade ${c.tone}`}>{c.grade}</span>
                      </div>
                    ))}
                  </div>
                  <p className="stage-line">{here}</p>
                </>
              ) : null}
              {active.id === "money" ? (
                <>
                  <span className="kicker">Where $100 of sales went, {last.year}</span>
                  <div className="hundred" role="img" aria-label={parts.map((p) => `${p.label}: $${p.dollars}`).join(", ")}>
                    {parts.map((p) => (
                      <span key={p.key} data-k={p.key} style={{ width: `${p.dollars}%`, background: p.color }}>{p.dollars >= 8 ? `$${p.dollars}` : ""}</span>
                    ))}
                  </div>
                  <div className="legend">
                    {parts.map((p) => (
                      <div key={p.key}>
                        <i style={{ background: p.color }} />
                        <b>${p.dollars}</b> {p.label}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
              {active.id === "years" ? (
                <div className="yr-pair">
                  <Bars title="Sales" rows={years.map((y) => ({ year: y.year, value: y.sales }))} currency={currency} />
                  <Bars title="Profit" rows={years.map((y) => ({ year: y.year, value: y.profit }))} currency={currency} />
                </div>
              ) : null}
              {active.id === "whatif" ? (
                <div className="yr-pair">
                  <div>
                    <div className="slider">
                      <div className="slider-top">
                        <label htmlFor={`${uid}-growth`}>Sales grow each year by</label>
                        <output htmlFor={`${uid}-growth`}>{growth}%</output>
                      </div>
                      <input id={`${uid}-growth`} type="range" min={-5} max={20} step={1} value={growth} onChange={(e) => setGrowth(Number(e.target.value))} style={{ "--p": `${((growth + 5) / 25) * 100}%` } as CSSProperties} />
                    </div>
                    <div className="wi-out">
                      <div>
                        <span className="kicker">Sales in {last.year}</span>
                        <b>{fmtMoney(last.sales, currency)}</b>
                      </div>
                      <div>
                        <span className="kicker">Five years later</span>
                        <b>{fmtMoney(projected[5].value, currency)}</b>
                      </div>
                    </div>
                  </div>
                  <Bars title="Sales, if that rate held" rows={projected} currency={currency} />
                </div>
              ) : null}
            </div>
            <Link className="shot-open" href={`/share/${symbol}`} prefetch={false}>
              Open this sample brief
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
          </div>
        </div>
      </div>
      <div className="dock" role="tablist" aria-label="Parts of a brief" ref={dock} onKeyDown={onKey}>
        {TABS.map((t, i) => (
          <button key={t.id} type="button" role="tab" id={`${uid}-${t.id}`} aria-label={t.label} aria-selected={i === tab} aria-controls={`${uid}-panel`} tabIndex={i === tab ? 0 : -1} onClick={() => setTab(i)}>
            {t.icon}
            <span className="dock-tip" aria-hidden="true">{t.label}</span>
          </button>
        ))}
      </div>
      <p className="stage-cap">
        <b>{active.lead}</b> {active.text}
      </p>
    </>
  );
}
