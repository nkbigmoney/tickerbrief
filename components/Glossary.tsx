"use client";

import { useState } from "react";
import { matches, type GlossaryEntry } from "@/lib/glossary";

/** The A to Z list, with a box to narrow it down. */
export function Glossary({ entries }: { entries: GlossaryEntry[] }) {
  const [q, setQ] = useState("");
  const shown = entries.filter((e) => matches(e, q));
  return (
    <div className="gloss">
      <input
        className="input find gloss-find"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Find a term, like margin or dividend"
        aria-label="Find a term"
        maxLength={40}
        data-search
      />
      {shown.length ? (
        <dl className="gloss-list">
          {shown.map((e) => (
            <div key={e.id} id={e.id} className="gloss-item">
              <dt>
                {e.url ? (
                  <a href={e.url} target="_blank" rel="noopener noreferrer" title={`${e.term} on Wikipedia`}>{e.term}</a>
                ) : (
                  e.term
                )}
                {e.also ? <span>{e.also}</span> : null}
              </dt>
              <dd>
                <p>{e.plain}</p>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="watch-empty">No term matches &ldquo;{q}&rdquo;.</p>
      )}
    </div>
  );
}
