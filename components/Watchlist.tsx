"use client";

import Link from "next/link";
import { fmtPrice } from "@/lib/format";
import { sinceAdded, useWatchlist, type WatchItem } from "@/lib/watchlist";

const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "+12.4% since Dec 3, score up from 61 to 66", or nothing when there is no starting point. */
function Since({ item }: { item: WatchItem }) {
  const s = sinceAdded(item);
  if (!s) return null;
  const moved = s.pct !== null && Math.abs(s.pct) >= 0.0005;
  const scoreMoved = s.from !== null && s.to !== null && s.from !== s.to;
  // No percentage means the two prices are in different currencies: that is "cannot tell", not "no change".
  if (!moved && !scoreMoved) return s.pct === null ? null : <span className="watch-since">No change since {day(s.at)}</span>;
  return (
    <span className="watch-since">
      {moved ? (
        <span className={(s.pct as number) > 0 ? "up" : "down"}>
          {(s.pct as number) > 0 ? "+" : "−"}
          {Math.abs((s.pct as number) * 100).toFixed(1)}%
        </span>
      ) : null}
      {moved ? " " : ""}since {day(s.at)}
      {scoreMoved ? `, score ${(s.to as number) > (s.from as number) ? "up" : "down"} from ${s.from} to ${s.to}` : null}
    </span>
  );
}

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
                  <span className="watch-mid">
                    <span className="watch-name">{i.name}</span>
                    <Since item={i} />
                  </span>
                  <span className="watch-price">{i.price > 0 ? fmtPrice(i.price, i.currency) : ""}</span>
                  <span className={`grade ${i.tone}`}>{i.score === null ? "No score" : `${i.label} (${i.score})`}</span>
                </Link>
                <button type="button" className="watch-x" onClick={() => remove(i.symbol)} aria-label={`Remove ${i.symbol} from the watchlist`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
          <p className="watch-foot">
            Prices, scores and the change since you added each company are from the last time you opened its brief. The list is saved in this browser only.
          </p>
        </>
      )}
    </section>
  );
}
