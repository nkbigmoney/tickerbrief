"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { fmtMoney, fmtPct } from "@/lib/format";
import { slicesBy, type Slice } from "@/lib/portfolio";
import type { Row } from "@/lib/portfolio";

/** Colour slots: five named slices and "Other". Checked for colour-blind separation in both themes. */
const SLOTS = ["var(--cat-1)", "var(--cat-2)", "var(--cat-3)", "var(--cat-4)", "var(--cat-5)", "var(--cat-6)"];

type TipProps = { active?: boolean; payload?: readonly { payload?: Slice }[] };

function Donut({ title, slices, currency }: { title: string; slices: Slice[]; currency: string }) {
  const Tip = ({ active, payload }: TipProps) => {
    const s = active ? payload?.[0]?.payload : undefined;
    return s ? (
      <div className="tip">
        <b>{s.label}</b>
        <div><span>Value</span><b>{fmtMoney(s.value, currency)}</b></div>
        <div><span>Share</span><b>{fmtPct(s.share, 0)}</b></div>
      </div>
    ) : null;
  };
  return (
    <figure className="pie" style={{ margin: 0 }}>
      <h3>{title}</h3>
      <div className="pie-body">
        <div className="pie-chart" role="img" aria-label={`${title}: ${slices.map((s) => `${s.label} ${fmtPct(s.share, 0)}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={slices} dataKey="value" nameKey="label" innerRadius="58%" outerRadius="96%" startAngle={90} endAngle={-270} stroke="var(--panel)" strokeWidth={2} isAnimationActive animationDuration={800}>
                {slices.map((s, i) => (
                  <Cell key={s.key} fill={SLOTS[i] ?? SLOTS[SLOTS.length - 1]} />
                ))}
              </Pie>
              <Tooltip content={(p) => <Tip {...(p as TipProps)} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="pie-legend">
          {slices.map((s, i) => (
            <li key={s.key}>
              <i style={{ background: SLOTS[i] ?? SLOTS[SLOTS.length - 1] }} />
              <span>{s.label}</span>
              <b>{fmtPct(s.share, 0)}</b>
              <small>{fmtMoney(s.value, currency)}</small>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

/** Where the portfolio's money sits, by company and by sector. */
export function PortfolioCharts({ rows, currency }: { rows: Row[]; currency: string }) {
  if (!rows.length) return null;
  return (
    <div className="pies">
      <Donut title="By company" slices={slicesBy(rows, (r) => ({ key: r.symbol, label: r.symbol }))} currency={currency} />
      <Donut title="By sector" slices={slicesBy(rows, (r) => ({ key: r.sector || "Other", label: r.sector || "Not listed" }))} currency={currency} />
    </div>
  );
}
