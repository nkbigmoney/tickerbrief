"use client";

import { useEffect } from "react";
import type { Tone } from "@/lib/types";
import { readWatchlist, useWatchlist, writeWatchlist, WATCH_MAX } from "@/lib/watchlist";

type Props = { symbol: string; name: string; price: number; currency: string; score: number | null; label: string; tone: Tone };

export function WatchButton({ symbol, name, price, currency, score, label, tone }: Props) {
  const { items, ready, save, remove } = useWatchlist();
  const saved = items.some((i) => i.symbol === symbol);
  const full = !saved && items.length >= WATCH_MAX;

  // Opening a saved company's brief refreshes the numbers shown for it on the watchlist.
  useEffect(() => {
    if (!ready) return;
    const list = readWatchlist();
    const old = list.find((i) => i.symbol === symbol);
    if (!old) return;
    const unchanged = old.price === price && old.currency === currency && old.score === score && old.label === label && old.name === name;
    if (unchanged && old.since) return;
    // Saves from before the "since" line existed start measuring from today.
    const since = old.since ?? { price, currency, score, at: Date.now() };
    writeWatchlist(list.map((i) => (i.symbol === symbol ? { ...i, name, price, currency, score, label, tone, since } : i)));
  }, [ready, symbol, name, price, currency, score, label, tone]);

  return (
    <button
      type="button"
      className={`btn sm ${saved ? "" : "ghost"}`}
      aria-pressed={saved}
      disabled={!ready || full}
      title={full ? `The watchlist holds up to ${WATCH_MAX} companies.` : undefined}
      onClick={() => {
        if (saved) return remove(symbol);
        const at = Date.now();
        save({ symbol, name, price, currency, score, label, tone, at, since: { price, currency, score, at } });
      }}
    >
      <svg className="star" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" />
      </svg>
      {saved ? "On your watchlist" : full ? "Watchlist is full" : "Add to watchlist"}
    </button>
  );
}
