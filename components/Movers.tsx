import Link from "next/link";
import { fmtPrice } from "@/lib/format";
import { fmtMove, MOVER_MIN_PRICE, type Mover, type Movers as MoversData } from "@/lib/movers";

function List({ title, rows, currency, factor }: { title: string; rows: Mover[]; currency: string; factor: number }) {
  return (
    <div className="movers-col">
      <h3>{title}</h3>
      {rows.length ? (
        <ol className="movers-list">
          {rows.map((r, i) => (
            <li key={r.symbol}>
              <Link href={`/company/${encodeURIComponent(r.symbol)}`} className="movers-link" title={r.name}>
                <span className="movers-rank">{i + 1}</span>
                <span className="movers-sym">{r.symbol}</span>
                <span className="movers-name">{r.name}</span>
                <span className="movers-price">{fmtPrice(r.price * factor, currency)}</span>
                <span className={`movers-pct ${r.pct > 0 ? "up" : "down"}`}>{fmtMove(r.pct)}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="movers-empty">Nothing to show right now.</p>
      )}
    </div>
  );
}

/** Today's biggest rises and falls among US shares, on the dashboard. */
export function Movers({ movers, currency, factor }: { movers: MoversData; currency: string; factor: number }) {
  return (
    <section className="movers" id="movers" aria-labelledby="movers-title">
      <div className="watch-head">
        <h2 id="movers-title">Today&apos;s biggest moves</h2>
      </div>
      <div className="movers-cols">
        <List title="Biggest rises" rows={movers.up} currency={currency} factor={factor} />
        <List title="Biggest falls" rows={movers.down} currency={currency} factor={factor} />
      </div>
      <p className="watch-foot">
        Shares on the New York Stock Exchange and Nasdaq priced at ${MOVER_MIN_PRICE} or more, from Financial Modeling Prep.
        Prices can be delayed and the list refreshes about once an hour. A big one-day move doesn&apos;t say whether a
        company is sound: open one to see what its numbers say.
      </p>
    </section>
  );
}
