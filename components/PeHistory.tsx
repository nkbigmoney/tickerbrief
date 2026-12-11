import { fmtPrice, fmtX } from "@/lib/format";
import type { PeHistory as View } from "@/lib/pehistory";

/** Price compared with profit at each year-end, as a row of bars, with today's figure last. */
export function PeHistory({ view, currency }: { view: View; currency: string }) {
  const rows = [
    ...view.years.map((y) => ({ key: y.year, label: `End of ${y.year}`, pe: y.pe, note: y.loss ? "No profit that year" : y.price === null ? "Before the price history starts" : `Share price ${fmtPrice(y.price, currency)}`, today: false })),
    ...(view.today !== null ? [{ key: "today", label: "Today", pe: view.today as number | null, note: "At the latest share price and the latest year's profit", today: true }] : []),
  ];
  const top = Math.max(...rows.map((r) => r.pe ?? 0), 1);
  const x = (n: number) => fmtX(n, n >= 100 ? 0 : 1);
  return (
    <div className="cash pehist">
      <div className="cash-sum">
        <span className="grade info">Described, not judged</span>
        <p className="here">{view.here}</p>
        <p className="ask">
          <span>Worth asking</span>
          When the figure moved most, was it the share price that changed, or the profit?
        </p>
      </div>
      <figure className="chart cash-chart" style={{ margin: 0 }}>
        <h3>Times a year&apos;s profit, at each year-end</h3>
        <p className="cap">The share price divided by that year&apos;s profit per share.</p>
        <ul className="pe-rows">
          {rows.map((r) => (
            <li key={r.key} className={r.today ? "today" : undefined} title={r.note}>
              <span className="pe-label">{r.label}</span>
              <span className="pe-track">{r.pe !== null ? <i style={{ width: `${Math.max(1.5, (r.pe / top) * 100)}%` }} /> : null}</span>
              <b className={r.pe === null ? "none" : undefined}>{r.pe !== null ? x(r.pe) : "none"}</b>
              <small>{r.note}</small>
            </li>
          ))}
        </ul>
      </figure>
    </div>
  );
}
