"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PayoutView } from "@/lib/dividends";
import { currencySymbol, fmtMoney, fmtPct } from "@/lib/format";
import { TermTitle } from "./TermTitle";

const axis = { fontSize: 12, fill: "var(--muted)", fontFamily: "Inter Variable, Inter, system-ui, sans-serif" };

type TipProps = { active?: boolean; label?: string | number; payload?: readonly { payload?: { year: string; dividends: number; buybacks: number } }[] };

/** Dividends and share buybacks side by side: the two ways cash goes back to shareholders. */
export function Payouts({ view, currency }: { view: PayoutView; currency: string }) {
  const sym = currencySymbol(currency);
  const top = Math.max(...view.years.map((y) => y.dividends + y.buybacks));
  const [unit, suffix] = top >= 1e9 ? [1e9, "B"] : top >= 1e6 ? [1e6, "M"] : [1, ""];
  const data = view.years.map((y) => ({ year: y.year, dividends: y.dividends, buybacks: y.buybacks, Dividends: +(y.dividends / unit).toFixed(2), Buybacks: +(y.buybacks / unit).toFixed(2) }));
  const l = view.latest;

  const Tip = ({ active, payload }: TipProps) => {
    const row = active ? payload?.[0]?.payload : undefined;
    return row ? (
      <div className="tip">
        <b>{row.year}</b>
        <div><span>Dividends</span><b>{fmtMoney(row.dividends, currency)}</b></div>
        <div><span>Buybacks</span><b>{fmtMoney(row.buybacks, currency)}</b></div>
        <div><span>Together</span><b>{fmtMoney(row.dividends + row.buybacks, currency)}</b></div>
      </div>
    ) : null;
  };

  return (
    <div className="cash payouts">
      <div className="cash-sum">
        <div className="cash-tiles">
          <div>
            <h3 className="label">Paid as dividends in {l.year}</h3>
            <b>{fmtMoney(l.dividends, currency)}</b>
          </div>
          <div>
            <TermTitle id="buyback" label="Spent buying back shares" className="label" />
            <b>{fmtMoney(l.buybacks, currency)}</b>
          </div>
          <div>
            <h3 className="label">Together, as a share of profit</h3>
            <b>{view.ofProfit === null ? "n/a" : fmtPct(view.ofProfit, 0)}</b>
          </div>
        </div>
        <p className="here">{view.here}</p>
        <p className="ask">
          <span>Worth asking</span>
          {view.ofProfit !== null && view.ofProfit > 1
            ? "How many more years could it hand back more than it earns before the cash pile or its borrowing limit gets in the way?"
            : "Were the shares bought back when the price was low, or when the company simply had spare cash?"}
        </p>
      </div>
      <figure className="chart cash-chart" style={{ margin: 0 }} aria-label="Stacked bar chart of dividends and share buybacks by year.">
        <h3>Cash handed back to shareholders, by year</h3>
        <p className="cap">{suffix === "B" ? "Billions" : suffix === "M" ? "Millions" : "Whole amounts"}. Dividends are paid out; buybacks shrink the number of shares.</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: "var(--line-2)" }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `${sym}${v}`} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} />} cursor={{ fill: "var(--chart-cursor)" }} />
            <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8, color: "var(--muted)" }} iconType="square" itemSorter={null} />
            <Bar dataKey="Dividends" stackId="back" fill="var(--green)" stroke="var(--panel)" strokeWidth={2} maxBarSize={56} animationDuration={900} />
            <Bar dataKey="Buybacks" stackId="back" fill="var(--chart-ink)" stroke="var(--panel)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={56} animationDuration={900} />
          </BarChart>
        </ResponsiveContainer>
      </figure>
    </div>
  );
}
