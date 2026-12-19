"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { currencySymbol, fmtPct, fmtPrice, owned } from "@/lib/format";
import { dayMs, inRange, monthTicks, priceChange, type PricePoint, type PriceRange } from "@/lib/prices";

const axis = { fontSize: 12, fill: "var(--muted)", fontFamily: "Inter Variable, Inter, system-ui, sans-serif" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (t: number) => {
  const d = new Date(t);
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
};
const long = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

type TipProps = { active?: boolean; payload?: readonly { payload?: { d: string; p: number } }[] };

/** Share price over one or five years. `points` are already in the display currency. */
export function PriceChart({ points, currency, name }: { points: PricePoint[]; currency: string; name: string }) {
  const [range, setRange] = useState<PriceRange>("1y");
  const sym = currencySymbol(currency);
  // Older prices are weekly and recent ones daily, so the axis runs on time, not on the number of points.
  const data = useMemo(() => inRange(points, range).map((x) => ({ ...x, t: dayMs(x.d) })), [points, range]);
  const ticks = data.length > 1 ? monthTicks(data[0].d, data[data.length - 1].d) : [];
  const change = priceChange(data);
  const years = data.length ? (Date.parse(data[data.length - 1].d) - Date.parse(data[0].d)) / (365.25 * 86_400_000) : 0;
  const span = range === "1y" ? "the last year" : years >= 4.5 ? "the last five years" : `the last ${Math.max(1, Math.round(years))} years`;

  const Tip = ({ active, payload }: TipProps) => {
    const row = payload?.[0]?.payload;
    return active && row ? (
      <div className="tip">
        <b>{long(row.d)}</b>
        <div>
          <span>Closing price</span>
          <b>{fmtPrice(row.p, currency)}</b>
        </div>
      </div>
    ) : null;
  };

  return (
    <figure className="chart price" style={{ margin: 0 }} aria-label={`Line chart of ${owned(name)} share price over ${span}.`}>
      <div className="price-head">
        <div>
          <h3>Share price</h3>
          <p className="cap">
            {change === null ? "Daily closing prices." : (
              <>
                <b className={change >= 0 ? "pf-up" : "pf-down"}>{`${change >= 0 ? "+" : "-"}${fmtPct(Math.abs(change))}`}</b> over {span}, from {fmtPrice(data[0].p, currency)} to {fmtPrice(data[data.length - 1].p, currency)}.
              </>
            )}
          </p>
        </div>
        <div className="seg" role="group" aria-label="Time range">
          {(["1y", "5y"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
              {r === "1y" ? "1 year" : "5 years"}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="price-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-ink)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--chart-ink)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} ticks={ticks} tick={axis} tickLine={false} axisLine={{ stroke: "var(--line-2)" }} tickFormatter={(t) => month(Number(t))} minTickGap={24} />
          <YAxis
            tick={axis} tickLine={false} axisLine={false} width={64} domain={["auto", "auto"]}
            tickFormatter={(v) => `${sym}${Number(v) >= 1000 ? Math.round(Number(v)).toLocaleString("en-US") : Number(v).toFixed(Number(v) < 10 ? 2 : 0)}`}
          />
          <Tooltip content={(p) => <Tip {...(p as TipProps)} />} cursor={{ stroke: "var(--line-2)", strokeWidth: 1 }} />
          <Area type="monotone" dataKey="p" name="Closing price" stroke="var(--chart-ink)" strokeWidth={2} fill="url(#price-fill)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--panel)" }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
      <p className="cap price-foot">Past prices say nothing certain about future ones.</p>
    </figure>
  );
}
