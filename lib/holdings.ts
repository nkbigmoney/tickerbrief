"use client";

import { useCallback, useEffect, useState } from "react";

/** What the user owns: a ticker, how many shares, and optionally the average price paid per share. */
export type Holding = { symbol: string; shares: number; cost: number | null; /** Currency the price paid was entered in. */ cur: string };

const KEY = "tickerbrief:portfolio";
const EVENT = "tickerbrief:portfolio";
const SYMBOL = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;
export const HOLDINGS_MAX = 20;

const isAmount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1e12;

/** Keeps only well-formed holdings, one per ticker. Used for anything read from storage or from a backup file. */
export function cleanHoldings(raw: unknown): Holding[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Holding[] = [];
  for (const v of raw) {
    if (typeof v !== "object" || v === null) continue;
    const r = v as Record<string, unknown>;
    if (typeof r.symbol !== "string" || !SYMBOL.test(r.symbol) || seen.has(r.symbol) || !isAmount(r.shares)) continue;
    seen.add(r.symbol);
    out.push({ symbol: r.symbol, shares: r.shares, cost: isAmount(r.cost) ? r.cost : null, cur: typeof r.cur === "string" && /^[A-Z]{3}$/.test(r.cur) ? r.cur : "USD" });
  }
  return out.slice(0, HOLDINGS_MAX);
}

/** The portfolio lives in this browser's local storage; holdings are never sent to or stored on the server. */
export function readHoldings(): Holding[] {
  try {
    return cleanHoldings(JSON.parse(window.localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function writeHoldings(items: Holding[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, HOLDINGS_MAX)));
  } catch {
    /* storage is full or blocked; the portfolio just will not persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useHoldings() {
  const [items, setItems] = useState<Holding[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setItems(readHoldings());
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync); // changes made in another tab
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  /** Adds a holding, or replaces the one with the same ticker. */
  const save = useCallback((item: Holding) => {
    const list = readHoldings();
    const at = list.findIndex((i) => i.symbol === item.symbol);
    writeHoldings(at >= 0 ? list.map((i, n) => (n === at ? item : i)) : [...list, item]);
  }, []);
  const remove = useCallback((symbol: string) => {
    writeHoldings(readHoldings().filter((i) => i.symbol !== symbol));
  }, []);

  return { items, ready, save, remove };
}
