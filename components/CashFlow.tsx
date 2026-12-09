"use client";

import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CashView } from "@/lib/cash";
import { currencySymbol, fmtMoney } from "@/lib/format";
import { TermTitle } from "./TermTitle";

const axis = { fontSize: 12, fill: "var(--muted)", fontFamily: "Inter Variable, Inter, system-ui, sans-serif" };

type TipProps = { active?: boolean; label?: string | number; payload?: readonly { name?: string | number; value?: unknown }[] };

export function CashFlow({ view, currency }: { view: CashView; currency: string }) {
  const sym = currencySymbol(currency);
  const b = (n: number) => +(n / 1e9).toFixed(2);
  const data = view.years.map((y) => ({ year: y.year, Profit: b(y.profit), "Cash from running the business": b(y.operating), "Free cash flow": b(y.free) }));
  const l = view.latest;

  const Tip = ({ active, label, payload }: TipProps) =>
    active && payload?.length ? (
      <div className="tip">
        <b>{label}</b>
        {payload.map((p) => (
          <div key={String(p.name)}>
            <span>{p.name}</span>
            <b>{`${Number(p.value) < 0 ? "-" : ""}${sym}${Math.abs(Number(p.value)).toFixed(1)}B`}</b>
          </div>
        ))}
      </div>
    ) : null;

  return (
    <div className="cash">
      <div className="cash-sum">
        <div className="cash-tiles">
          <div>
            <h3 className="label">Profit</h3>
            <b>{fmtMoney(l.profit, currency)}</b>
          </div>
          <div>
            <h3 className="label">Cash from running the business</h3>
            <b>{fmtMoney(l.operating, currency)}</b>
          </div>
          <div>
            <TermTitle id="fcf" label="Free cash flow" className="label" />
            <b>{fmtMoney(l.free, currency)}</b>
          </div>
        </div>
        <span className={`grade ${view.tone}`}>{view.grade}</span>
        <p className="here">{view.here}</p>
        <p className="ask">
          <span>Worth asking</span>
          {view.ask}
        </p>
      </div>
      <figure className="chart cash-chart" style={{ margin: 0 }} aria-label="Bar chart of profit, cash from running the business and free cash flow by year.">
        <h3>Profit next to cash, by year</h3>
        <p className="cap">Billions. When the bars stay close, the profit is backed by real cash.</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={2}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: "var(--line-2)" }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `${sym}${v}`} />
            <ReferenceLine y={0} stroke="var(--line-2)" />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} />} cursor={{ fill: "var(--chart-cursor)" }} />
            <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8, color: "var(--muted)" }} iconType="square" itemSorter={null} />
            <Bar dataKey="Profit" fill="var(--chart-ink)" radius={[4, 4, 0, 0]} animationDuration={900} />
            <Bar dataKey="Cash from running the business" fill="var(--green)" radius={[4, 4, 0, 0]} animationDuration={900} />
            <Bar dataKey="Free cash flow" fill="var(--amber)" radius={[4, 4, 0, 0]} animationDuration={900} />
          </BarChart>
        </ResponsiveContainer>
      </figure>
    </div>
  );
}
