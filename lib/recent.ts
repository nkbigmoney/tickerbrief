"use client";

import { useCallback, useEffect, useState } from "react";

/** A company whose brief was opened in this browser. */
export type RecentItem = { symbol: string; name: string; at: number };

const KEY = "tickerbrief:recent";
const EVENT = "tickerbrief:recent";
const SYMBOL = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;
export const RECENT_MAX = 8;

/** Keeps only well-formed entries, one per ticker. Used for anything read from storage or from a backup file. */
export function cleanRecent(raw: unknown): RecentItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: RecentItem[] = [];
  for (const v of raw) {
    if (typeof v !== "object" || v === null) continue;
    const r = v as Record<string, unknown>;
    if (typeof r.symbol !== "string" || !SYMBOL.test(r.symbol) || seen.has(r.symbol)) continue;
    seen.add(r.symbol);
    out.push({ symbol: r.symbol, name: typeof r.name === "string" ? r.name.slice(0, 120) : r.symbol, at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0 });
  }
  return out.slice(0, RECENT_MAX);
}

export function readRecent(): RecentItem[] {
  try {
    return cleanRecent(JSON.parse(window.localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function writeRecent(items: RecentItem[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, RECENT_MAX)));
  } catch {
    /* storage is full or blocked */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Puts a company at the top of the list. */
export function addRecent(symbol: string, name: string): void {
  writeRecent([{ symbol, name, at: Date.now() }, ...readRecent().filter((i) => i.symbol !== symbol)]);
}

export function useRecent() {
  const [items, setItems] = useState<RecentItem[]>([]);
  useEffect(() => {
    const sync = () => setItems(readRecent());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const clear = useCallback(() => writeRecent([]), []);
  return { items, clear };
}
