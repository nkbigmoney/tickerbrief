"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DividendView } from "@/lib/dividends";
import { currencySymbol, fmtPct, fmtPrice } from "@/lib/format";
import { TermTitle } from "./TermTitle";

const axis = { fontSize: 12, fill: "var(--muted)", fontFamily: "Inter Variable, Inter, system-ui, sans-serif" };

type TipProps = { active?: boolean; label?: string | number; payload?: readonly { value?: unknown }[] };

export function Dividends({ view, currency }: { view: DividendView; currency: string }) {
  const sym = currencySymbol(currency);
  const data = view.years.map((y) => ({ year: y.year, perShare: +y.perShare.toFixed(4) }));

  const Tip = ({ active, label, payload }: TipProps) =>
    active && payload?.length ? (
      <div className="tip">
        <b>{label}</b>
        <div>
          <span>Paid per share</span>
          <b>{fmtPrice(Number(payload[0].value), currency)}</b>
        </div>
      </div>
    ) : null;

  return (
    <div className="cash">
      <div className="cash-sum">
        {view.pays && view.latest ? (
          <div className="cash-tiles">
            <div>
              <TermTitle id="dividend" label={`Paid per share in ${view.latest.year}`} className="label" />
              <b>{fmtPrice(view.latest.perShare, currency)}</b>
            </div>
            <div>
              <TermTitle id="yield" label="As a share of today's price" className="label" />
              <b>{view.yield === null ? "n/a" : fmtPct(view.yield)}</b>
            </div>
            <div>
              <TermTitle id="payout" label="Share of profit paid out" className="label" />
              <b>{view.payout === null ? "n/a" : fmtPct(view.payout, 0)}</b>
            </div>
          </div>
        ) : null}
        <span className={`grade ${view.tone}`}>{view.grade}</span>
        <p className="here">{view.here}</p>
        <p className="ask">
          <span>Worth asking</span>
          {view.ask}
        </p>
      </div>
      {view.pays && view.years.length > 1 ? (
        <figure className="chart cash-chart" style={{ margin: 0 }} aria-label="Bar chart of the dividend paid per share each year.">
          <h3>Dividend per share, by year</h3>
          <p className="cap">Total paid divided by the average number of shares, so it can differ a little from the amount the company announced.</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="year" tick={axis} tickLine={false} axisLine={{ stroke: "var(--line-2)" }} />
              <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => `${sym}${Number(v).toFixed(2)}`} width={64} />
              <Tooltip content={(p) => <Tip {...(p as TipProps)} />} cursor={{ fill: "var(--chart-cursor)" }} />
              <Bar dataKey="perShare" name="Paid per share" fill="var(--green)" radius={[4, 4, 0, 0]} maxBarSize={56} animationDuration={900} />
            </BarChart>
          </ResponsiveContainer>
        </figure>
      ) : null}
    </div>
  );
}
