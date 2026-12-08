"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtMoney } from "@/lib/format";
import type { YearRow } from "@/lib/types";

const INK = "#1c1a16";
const GREEN = "#1f5c45";
const GOLD = "#b98a1e";
const RED = "#9c3a28";
const GRID = "#d8d1bf";
const axis = { fontSize: 12, fill: "#7a7466", fontFamily: "IBM Plex Mono, monospace" };

type TipProps = { active?: boolean; label?: string | number; payload?: readonly { name?: string | number; value?: unknown; color?: string }[] };

function Tip({ active, label, payload, unit }: TipProps & { unit: "B" | "%" }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <b>{label}</b>
      {payload.map((p) => (
        <div key={String(p.name)}>
          <span>{p.name}</span>
          <b>{unit === "B" ? `$${Number(p.value).toFixed(1)}B` : `${Number(p.value).toFixed(1)}%`}</b>
        </div>
      ))}
    </div>
  );
}

export function Charts({ years, currency }: { years: YearRow[]; currency: string }) {
  const b = (n: number) => +(n / 1e9).toFixed(2);
  const pct = (a: number, d: number) => (d > 0 ? +((a / d) * 100).toFixed(1) : null);
  const money = years.map((y) => ({ year: y.year, Sales: b(y.revenue), Profit: b(y.netIncome) }));
  const margins = years.map((y) => ({
    year: y.year,
    "After product costs": pct(y.grossProfit, y.revenue),
    "After running costs": pct(y.operatingIncome, y.revenue),
    "Final profit": pct(y.netIncome, y.revenue),
  }));
  const sheet = years.map((y) => ({ year: y.year, Owns: b(y.totalAssets), Owes: b(y.totalLiabilities), "Left for owners": b(y.equity) }));
  const legend = { fontSize: 13, paddingTop: 6 };

  return (
    <div className="charts">
      <figure className="chart" style={{ margin: 0 }} aria-label="Bar chart of yearly sales and profit. The same numbers are in the table below.">
        <h3>Sales and profit</h3>
        <p className="cap">Income statement, billions per year</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={money} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={3}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: INK }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} unit="B" />} cursor={{ fill: "rgba(28,26,22,0.05)" }} />
            <Legend wrapperStyle={legend} iconType="square" itemSorter={null} />
            <Bar dataKey="Sales" fill={INK} isAnimationActive={false} />
            <Bar dataKey="Profit" fill={GREEN} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </figure>

      <figure className="chart" style={{ margin: 0 }} aria-label="Line chart of three profit margins by year.">
        <h3>How much of each sale survives</h3>
        <p className="cap">Margins, percent of sales</p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={margins} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: INK }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} unit="%" />} />
            <Legend wrapperStyle={legend} iconType="plainline" itemSorter={null} />
            <Line dataKey="After product costs" stroke={INK} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
            <Line dataKey="After running costs" stroke={GOLD} strokeWidth={2} dot={{ r: 3 }} strokeDasharray="6 3" isAnimationActive={false} />
            <Line dataKey="Final profit" stroke={GREEN} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </figure>

      <figure className="chart full" style={{ margin: 0 }} aria-label="Bar chart of what the company owns, owes and has left for owners, by year. The same numbers are in the table below.">
        <h3>What it owns and what it owes</h3>
        <p className="cap">Balance sheet, billions. Owns minus owes equals what is left for owners.</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={sheet} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={3}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: INK }} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
            <Tooltip content={(p) => <Tip {...(p as TipProps)} unit="B" />} cursor={{ fill: "rgba(28,26,22,0.05)" }} />
            <Legend wrapperStyle={legend} iconType="square" itemSorter={null} />
            <Bar dataKey="Owns" fill={INK} isAnimationActive={false} />
            <Bar dataKey="Owes" fill={RED} isAnimationActive={false} />
            <Bar dataKey="Left for owners" fill={GREEN} isAnimationActive={false} />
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
