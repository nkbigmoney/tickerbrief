"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { indexSeries, niceScale, spread, type Series } from "@/lib/compare";
import { dayMs, fmtDay, monthTicks, type PriceRange } from "@/lib/prices";

const axis = { fontSize: 12, fill: "var(--muted)", fontFamily: "Inter Variable, Inter, system-ui, sans-serif" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (t: number) => {
  const d = new Date(t);
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
};
const signed = (n: number) => `${n >= 0 ? "+" : "-"}${Math.abs(n).toFixed(Math.abs(n) >= 100 ? 0 : 1)}%`;
const colour = (slot: number) => `var(--cat-${Math.min(slot, 5) + 1})`;

const HEIGHT = 320;
const TOP = 12;
/** Room under the plot for the date axis. */
const AXIS = 30;
/** Room to the right of the plot for each line's own label. */
const LABELS = 62;

type TipProps = { active?: boolean; payload?: readonly { dataKey?: unknown; value?: unknown; payload?: { d?: string } }[] };

/** Every company's share price as its change since a shared starting day, so they can be read on one axis. */
export function CompareChart({ series }: { series: Series[] }) {
  const [range, setRange] = useState<PriceRange>("1y");
  const view = useMemo(() => indexSeries(series, range), [series, range]);
  // Older prices are weekly and recent ones daily, so the axis runs on time, not on the number of points.
  const data = useMemo(() => (view ? view.rows.map((r) => ({ ...r, t: dayMs(String(r.d)) })) : []), [view]);
  if (!view) return null;
  const ticks = monthTicks(view.start, view.end);

  const values = view.rows.flatMap((r) => view.ends.map((e) => r[e.symbol] as number));
  const scale = niceScale(Math.min(0, ...values), Math.max(0, ...values));
  const plot = HEIGHT - TOP - AXIS;
  const wanted = view.ends.map((e) => TOP + ((scale.hi - e.change) / (scale.hi - scale.lo)) * plot);
  const placed = spread(wanted, TOP + 6, TOP + plot - 6, 15);
  const bySymbol = new Map(view.ends.map((e) => [e.symbol, e]));

  const Tip = ({ active, payload }: TipProps) => {
    const day = payload?.[0]?.payload?.d;
    if (!active || !payload?.length || !day) return null;
    const rows = payload
      .map((p) => ({ e: bySymbol.get(String(p.dataKey)), v: Number(p.value) }))
      .filter((r): r is { e: NonNullable<typeof r.e>; v: number } => !!r.e && Number.isFinite(r.v))
      .sort((a, b) => b.v - a.v);
    return (
      <div className="tip">
        <b>{fmtDay(day)}</b>
        {rows.map((r) => (
          <div key={r.e.symbol}>
            <span><i className="tip-key" style={{ background: colour(r.e.slot) }} />{r.e.symbol}</span>
            <b>{signed(r.v)}</b>
          </div>
        ))}
      </div>
    );
  };

  return (
    <figure className="chart price cmp-chart" style={{ margin: 0 }} aria-label={`Line chart of how each company's share price has changed since ${fmtDay(view.start)}.`}>
      <div className="price-head">
        <div>
          <h3>Share prices, from the same starting point</h3>
          <p className="cap">Change in each share price since {fmtDay(view.start)}. Hover or tap for a date.</p>
        </div>
        <div className="seg" role="group" aria-label="Time range">
          {(["1y", "5y"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
              {r === "1y" ? "1 year" : "5 years"}
            </button>
          ))}
        </div>
      </div>
      <ul className="cmp-legend">
        {view.ends.map((e) => (
          <li key={e.symbol}>
            <i style={{ background: colour(e.slot) }} />
            <b>{e.symbol}</b>
            <span>{e.name}</span>
            <em>{signed(e.change)}</em>
          </li>
        ))}
      </ul>
      <div className="cmp-plot">
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <LineChart data={data} margin={{ top: TOP, right: LABELS, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} ticks={ticks} height={AXIS} tick={axis} tickLine={false} axisLine={{ stroke: "var(--line-2)" }} tickFormatter={(t) => month(Number(t))} minTickGap={24} />
            <YAxis tick={axis} tickLine={false} axisLine={false} width={56} domain={[scale.lo, scale.hi]} ticks={scale.ticks} tickFormatter={(v) => `${Number(v) > 0 ? "+" : ""}${Number(v)}%`} />
            <ReferenceLine y={0} stroke="var(--line-2)" />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} />} cursor={{ stroke: "var(--line-2)", strokeWidth: 1 }} />
            {view.ends.map((e) => (
              <Line key={e.symbol} type="monotone" dataKey={e.symbol} name={e.symbol} stroke={colour(e.slot)} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--panel)" }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
        {view.ends.map((e, i) => (
          <span key={e.symbol} className="cmp-end" style={{ top: placed[i] }} aria-hidden="true">
            <i style={{ background: colour(e.slot) }} />
            {e.symbol}
          </span>
        ))}
      </div>
      <p className="cap price-foot">Share prices only, without dividends. Past prices say nothing certain about future ones.</p>
    </figure>
  );
}
