"use client";

import { useCallback, useEffect, useState } from "react";

/** Something the user wrote about a company, for their own eyes. */
export type Note = {
  symbol: string;
  text: string;
  /** When it was last changed, in milliseconds. */
  at: number;
};

const KEY = "tickerbrief:notes";
const EVENT = "tickerbrief:notes";
const SYMBOL = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;
export const NOTE_MAX_CHARS = 2000;
export const NOTES_MAX = 200;

/** Keeps only well-formed, non-empty notes, one per ticker. Used for anything read from storage or from a backup file. */
export function cleanNotes(raw: unknown): Note[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Note[] = [];
  for (const v of raw) {
    if (typeof v !== "object" || v === null) continue;
    const r = v as Record<string, unknown>;
    if (typeof r.symbol !== "string" || !SYMBOL.test(r.symbol) || seen.has(r.symbol)) continue;
    if (typeof r.text !== "string" || r.text.trim() === "") continue;
    seen.add(r.symbol);
    out.push({ symbol: r.symbol, text: r.text.slice(0, NOTE_MAX_CHARS), at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0 });
  }
  return out.slice(0, NOTES_MAX);
}

/** The list with one company's note set to `text`. An empty note is removed; the newest note goes first. */
export function withNote(notes: Note[], symbol: string, text: string, now = Date.now()): Note[] {
  const rest = notes.filter((n) => n.symbol !== symbol);
  return cleanNotes(text.trim() === "" ? rest : [{ symbol, text, at: now }, ...rest]);
}

/** Notes live in this browser's local storage; nothing is sent to the server. */
export function readNotes(): Note[] {
  try {
    return cleanNotes(JSON.parse(window.localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function writeNotes(notes: Note[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cleanNotes(notes)));
  } catch {
    /* storage is full or blocked; the note just will not persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** One company's note. `ready` turns true once storage has been read, so the box never flashes empty over saved text. */
export function useNote(symbol: string) {
  const [text, setText] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setText(readNotes().find((n) => n.symbol === symbol)?.text ?? "");
    sync();
    setReady(true);
    window.addEventListener("storage", sync); // changes made in another tab
    return () => window.removeEventListener("storage", sync);
  }, [symbol]);

  const save = useCallback((next: string) => writeNotes(withNote(readNotes(), symbol, next)), [symbol]);
  return { text, setText, ready, save };
}
