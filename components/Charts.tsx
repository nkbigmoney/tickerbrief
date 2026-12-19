"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { currencySymbol, fmtMoney, fmtTick, moneyScale } from "@/lib/format";
import type { YearRow } from "@/lib/types";

// CSS variables, so the charts follow light and dark mode.
const INK = "var(--chart-ink)";
const GREEN = "var(--green)";
const GOLD = "var(--amber)";
const RED = "var(--red)";
const GRID = "var(--line)";
const AXIS = "var(--line-2)";
const CURSOR = "var(--chart-cursor)";
const axis = { fontSize: 12, fill: "var(--muted)", fontFamily: "Inter Variable, Inter, system-ui, sans-serif" };

type TipProps = { active?: boolean; label?: string | number; payload?: readonly { name?: string | number; value?: unknown; color?: string }[] };

/** `money` turns a plotted value back into the full amount: "$391.0B", "-$1.2B", "$40.0M". */
function Tip({ active, label, payload, money }: TipProps & { money?: (plotted: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <b>{label}</b>
      {payload.map((p) => (
        <div key={String(p.name)}>
          <span>{p.name}</span>
          <b>{money ? money(Number(p.value)) : `${Number(p.value).toFixed(1)}%`}</b>
        </div>
      ))}
    </div>
  );
}

export function Charts({ years, currency }: { years: YearRow[]; currency: string }) {
  const sym = currencySymbol(currency);
  // Each chart is drawn in the unit that suits its own figures: a bank's balance sheet dwarfs its sales.
  const flow = moneyScale(years.flatMap((y) => [y.revenue, y.netIncome]));
  const stock = moneyScale(years.flatMap((y) => [y.totalAssets, y.totalLiabilities, y.equity]));
  const pct = (a: number, d: number) => (d > 0 ? +((a / d) * 100).toFixed(1) : null);
  const money = years.map((y) => ({ year: y.year, Sales: y.revenue / flow.unit, Profit: y.netIncome / flow.unit }));
  const margins = years.map((y) => ({
    year: y.year,
    "After product costs": pct(y.grossProfit, y.revenue),
    "After running costs": pct(y.operatingIncome, y.revenue),
    "Final profit": pct(y.netIncome, y.revenue),
  }));
  const sheet = years.map((y) => ({ year: y.year, Owns: y.totalAssets / stock.unit, Owes: y.totalLiabilities / stock.unit, "Left for owners": y.equity / stock.unit }));
  const legend = { fontSize: 12.5, paddingTop: 8, color: "var(--muted)" };

  return (
    <div className="charts">
      <figure className="chart" style={{ margin: 0 }} aria-label="Bar chart of yearly sales and profit. The same numbers are in the table below.">
        <h3>Sales and profit</h3>
        <p className="cap">Income statement, {flow.word} per year</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={money} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={3}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: AXIS }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => fmtTick(Number(v), sym)} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} money={(v) => fmtMoney(v * flow.unit, currency)} />} cursor={{ fill: CURSOR }} />
            <Legend wrapperStyle={legend} iconType="square" itemSorter={null} />
            <Bar dataKey="Sales" fill={INK} radius={[4, 4, 0, 0]} animationDuration={900} animationEasing="ease-out" />
            <Bar dataKey="Profit" fill={GREEN} radius={[4, 4, 0, 0]} animationDuration={900} animationEasing="ease-out" />
          </BarChart>
        </ResponsiveContainer>
      </figure>

      <figure className="chart" style={{ margin: 0 }} aria-label="Line chart of three profit margins by year.">
        <h3>How much of each sale survives</h3>
        <p className="cap">Margins, percent of sales</p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={margins} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: AXIS }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} />} />
            <Legend wrapperStyle={legend} iconType="plainline" itemSorter={null} />
            <Line dataKey="After product costs" stroke={INK} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
            <Line dataKey="After running costs" stroke={GOLD} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} strokeDasharray="6 3" animationDuration={900} animationEasing="ease-out" />
            <Line dataKey="Final profit" stroke={GREEN} strokeWidth={2.5} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} animationDuration={900} animationEasing="ease-out" />
          </LineChart>
        </ResponsiveContainer>
      </figure>

      <figure className="chart full" style={{ margin: 0 }} aria-label="Bar chart of what the company owns, owes and has left for owners, by year. The same numbers are in the table below.">
        <h3>What it owns and what it owes</h3>
        <p className="cap">Balance sheet, {stock.word}. Owns minus owes equals what is left for owners.</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={sheet} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={3}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: AXIS }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => fmtTick(Number(v), sym)} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} money={(v) => fmtMoney(v * stock.unit, currency)} />} cursor={{ fill: CURSOR }} />
            <Legend wrapperStyle={legend} iconType="square" itemSorter={null} />
            <Bar dataKey="Owns" fill={INK} radius={[4, 4, 0, 0]} animationDuration={900} animationEasing="ease-out" />
            <Bar dataKey="Owes" fill={RED} radius={[4, 4, 0, 0]} animationDuration={900} animationEasing="ease-out" />
            <Bar dataKey="Left for owners" fill={GREEN} radius={[4, 4, 0, 0]} animationDuration={900} animationEasing="ease-out" />
          </BarChart>
        </ResponsiveContainer>
      </figure>

      <details className="tablewrap">
        <summary>Show these numbers as a table</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Sales</th>
                <th scope="col">Profit</th>
                <th scope="col">Owns</th>
                <th scope="col">Owes</th>
                <th scope="col">Left for owners</th>
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.year}>
                  <th scope="row">{y.year}</th>
                  <td>{fmtMoney(y.revenue, currency)}</td>
                  <td>{fmtMoney(y.netIncome, currency)}</td>
                  <td>{fmtMoney(y.totalAssets, currency)}</td>
                  <td>{fmtMoney(y.totalLiabilities, currency)}</td>
                  <td>{fmtMoney(y.equity, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
