"use client";

import { useEffect, useRef, useState } from "react";
import { NOTE_MAX_CHARS, useNote } from "@/lib/notes";

/**
 * A private notes box for one company. Off unless switched on in Settings.
 * It saves by itself a moment after typing stops, to this browser only.
 */
export function Notes({ symbol, name }: { symbol: string; name: string }) {
  const { text, edit, ready, save } = useNote(symbol, name);
  const [status, setStatus] = useState<"" | "saving" | "saved">("");
  const timer = useRef<number | null>(null);
  const latest = useRef(text);
  latest.current = text;

  // Anything still waiting to be saved is written straight away when the page is left, hidden or closed.
  useEffect(() => {
    const flush = () => {
      if (timer.current === null) return;
      window.clearTimeout(timer.current);
      timer.current = null;
      save(latest.current);
      setStatus("saved");
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [save]);

  const change = (next: string) => {
    edit(next);
    latest.current = next;
    setStatus("saving");
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      save(next);
      setStatus("saved");
    }, 500);
  };

  return (
    <section className="notes" id="notes" aria-label={`Your notes on ${name}`}>
      <div className="notes-head">
        <label htmlFor="co-notes">My notes on {name}</label>
        <span role="status">{status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}</span>
      </div>
      <textarea
        id="co-notes"
        className="input"
        rows={3}
        maxLength={NOTE_MAX_CHARS}
        value={text}
        disabled={!ready}
        onChange={(e) => change(e.target.value)}
        placeholder="Why you are looking at it, what to check next, what would change your mind…"
      />
      <p>Only you can see this. It is saved in this browser and goes into your backup file, never to TickerBrief.</p>
    </section>
  );
}
