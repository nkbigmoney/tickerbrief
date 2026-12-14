"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Something the user wrote about a company, for their own eyes. */
export type Note = {
  symbol: string;
  text: string;
  /** When it was last changed, in milliseconds. */
  at: number;
  /** The company's name when the note was written, for the list of notes. */
  name?: string;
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
    const note: Note = { symbol: r.symbol, text: r.text.slice(0, NOTE_MAX_CHARS), at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0 };
    if (typeof r.name === "string" && r.name.trim()) note.name = r.name.slice(0, 120);
    out.push(note);
  }
  return out.slice(0, NOTES_MAX);
}

/** The list with one company's note set to `text`. An empty note is removed; the newest note goes first. */
export function withNote(notes: Note[], symbol: string, text: string, now = Date.now(), name?: string): Note[] {
  const rest = notes.filter((n) => n.symbol !== symbol);
  return cleanNotes(text.trim() === "" ? rest : [{ symbol, text, at: now, ...(name ? { name } : {}) }, ...rest]);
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

/** Every note, newest first, kept in step with changes made in this tab or another. */
export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setNotes(readNotes());
    sync();
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) sync();
    };
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return { notes, ready };
}

/** One company's note. `ready` turns true once storage has been read, so the box never flashes empty over saved text. */
export function useNote(symbol: string, name?: string) {
  const [text, setText] = useState("");
  const [ready, setReady] = useState(false);
  // True while there is typing that has not been saved yet; a change from another tab never overwrites it.
  const dirty = useRef(false);

  useEffect(() => {
    const sync = () => {
      if (!dirty.current) setText(readNotes().find((n) => n.symbol === symbol)?.text ?? "");
    };
    sync();
    setReady(true);
    // Changes made to the notes in another tab. Other keys (the recent list, the watchlist) are ignored.
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) sync();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [symbol]);

  const edit = useCallback((next: string) => {
    dirty.current = true;
    setText(next);
  }, []);
  const save = useCallback(
    (next: string) => {
      writeNotes(withNote(readNotes(), symbol, next, Date.now(), name));
      dirty.current = false;
    },
    [symbol, name],
  );
  return { text, edit, ready, save };
}
