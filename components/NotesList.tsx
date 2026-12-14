"use client";

import Link from "next/link";
import { useNotes } from "@/lib/notes";

const day = (ms: number) => (ms > 0 ? new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");

/** Every company you have written a note on, newest first. Shown on the dashboard when notes are switched on. */
export function NotesList() {
  const { notes, ready } = useNotes();
  if (!ready || notes.length === 0) return null;

  return (
    <section className="watch notes-list" aria-label="My notes">
      <div className="watch-head">
        <h2>My notes</h2>
      </div>
      <ul className="watch-list">
        {notes.map((n) => (
          <li key={n.symbol}>
            <Link href={`/company/${encodeURIComponent(n.symbol)}#notes`} className="watch-link">
              <span className="watch-sym">{n.symbol}</span>
              <span className="watch-mid">
                {n.name ? <span className="watch-name">{n.name}</span> : null}
                <span className="note-snip">{n.text.trim().replace(/\s+/g, " ")}</span>
              </span>
              <span className="note-day">{day(n.at)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
