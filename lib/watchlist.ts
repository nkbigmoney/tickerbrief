"use client";

import { useCallback, useEffect, useState } from "react";
import type { Tone } from "./types";

/** A saved company, with the numbers as they were the last time its brief was opened. */
export type WatchItem = {
  symbol: string;
  name: string;
  price: number;
  /** Currency the saved price is in. */
  currency: string;
  score: number | null;
  label: string;
  tone: Tone;
  /** When it was added, in milliseconds. */
  at: number;
  /** The price and score when it was added (or, for older saves, when its brief was next opened), to measure the change since. */
  since?: Baseline;
};

export type Baseline = { price: number; currency: string; score: number | null; at: number };

/** How a saved company has moved since its baseline. Null when there is nothing fair to compare (another currency, no price). */
export function sinceAdded(i: WatchItem): { pct: number | null; from: number | null; to: number | null; at: number } | null {
  const b = i.since;
  if (!b) return null;
  const samePrice = b.currency === i.currency && b.price > 0 && i.price > 0;
  return { pct: samePrice ? (i.price - b.price) / b.price : null, from: b.score, to: i.score, at: b.at };
}

function cleanBaseline(v: unknown): Baseline | undefined {
  if (typeof v !== "object" || v === null) return undefined;
  const r = v as Record<string, unknown>;
  const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
  if (!num(r.price) || (r.price as number) < 0 || !num(r.at) || typeof r.currency !== "string" || !/^[A-Z]{3}$/.test(r.currency)) return undefined;
  return { price: r.price as number, currency: r.currency, score: num(r.score) ? (r.score as number) : null, at: r.at as number };
}

const KEY = "tickerbrief:watchlist";
const EVENT = "tickerbrief:watchlist";
const SYMBOL = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;
const TONES: readonly string[] = ["good", "neutral", "caution", "info", "na"];
export const WATCH_MAX = 30;

function clean(v: unknown): WatchItem | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  if (typeof r.symbol !== "string" || !SYMBOL.test(r.symbol)) return null;
  return {
    symbol: r.symbol,
    name: typeof r.name === "string" ? r.name.slice(0, 120) : r.symbol,
    price: typeof r.price === "number" && Number.isFinite(r.price) ? r.price : 0,
    currency: typeof r.currency === "string" && /^[A-Z]{3}$/.test(r.currency) ? r.currency : "USD",
    score: typeof r.score === "number" && Number.isFinite(r.score) ? r.score : null,
    label: typeof r.label === "string" ? r.label.slice(0, 40) : "",
    tone: (typeof r.tone === "string" && TONES.includes(r.tone) ? r.tone : "na") as Tone,
    at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0,
    ...(cleanBaseline(r.since) ? { since: cleanBaseline(r.since) } : {}),
  };
}

/** Keeps only well-formed entries, one per ticker. Used for anything read from storage or from a backup file. */
export function cleanWatchlist(raw: unknown): WatchItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: WatchItem[] = [];
  for (const v of raw) {
    const item = clean(v);
    if (!item || seen.has(item.symbol)) continue;
    seen.add(item.symbol);
    out.push(item);
  }
  return out.slice(0, WATCH_MAX);
}

/** The watchlist lives in this browser's local storage; nothing is sent to the server. */
export function readWatchlist(): WatchItem[] {
  try {
    return cleanWatchlist(JSON.parse(window.localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function writeWatchlist(items: WatchItem[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, WATCH_MAX)));
  } catch {
    /* storage is full or blocked; the list just will not persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useWatchlist() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setItems(readWatchlist());
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync); // changes made in another tab
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = useCallback((item: WatchItem) => {
    writeWatchlist([item, ...readWatchlist().filter((i) => i.symbol !== item.symbol)]);
  }, []);
  const remove = useCallback((symbol: string) => {
    writeWatchlist(readWatchlist().filter((i) => i.symbol !== symbol));
  }, []);

  return { items, ready, save, remove };
}
