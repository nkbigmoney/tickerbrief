"use client";

import Link from "next/link";
import { fmtPrice } from "@/lib/format";
import { useWatchlist } from "@/lib/watchlist";

export function Watchlist() {
  const { items, ready, remove } = useWatchlist();
  if (!ready) return <section className="watch" aria-busy="true" />;

  return (
    <section className={items.length === 0 ? "watch none" : "watch"} aria-label="Watchlist">
      <div className="watch-head">
        <h2>Watchlist</h2>
        {items.length >= 2 ? (
          <Link className="btn sm ghost" href={`/compare?t=${items.slice(0, 4).map((i) => encodeURIComponent(i.symbol)).join(",")}`}>
            {items.length > 4 ? "Compare the first four" : "Compare them"}
          </Link>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="watch-empty">
          Nothing saved yet. Open a company and press <b>Add to watchlist</b> to keep it here.
        </p>
      ) : (
        <>
          <ul className="watch-list">
            {items.map((i) => (
              <li key={i.symbol}>
                <Link href={`/company/${encodeURIComponent(i.symbol)}`} className="watch-link">
                  <span className="watch-sym">{i.symbol}</span>
                  <span className="watch-name">{i.name}</span>
                  <span className="watch-price">{i.price > 0 ? fmtPrice(i.price, i.currency) : ""}</span>
                  <span className={`grade ${i.tone}`}>{i.score === null ? "No score" : `${i.score} · ${i.label}`}</span>
                </Link>
                <button type="button" className="watch-x" onClick={() => remove(i.symbol)} aria-label={`Remove ${i.symbol} from the watchlist`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
          <p className="watch-foot">
            Prices and buy strength are from the last time you opened each brief. The list is saved in this browser only.
          </p>
        </>
      )}
    </section>
  );
}
