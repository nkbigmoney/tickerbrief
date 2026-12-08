"use client";

import { useRef } from "react";
import { TERMS } from "@/lib/terms";

/** A measure's title. Clicking it opens a small pop-up that offers the Wikipedia article on the term. */
export function TermTitle({ id, label, className }: { id: string; label: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const term = TERMS[id];
  if (!term) return <h3 className={className}>{label}</h3>;

  return (
    <>
      <h3 className={className}>
        <button type="button" className="term" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
          {label}
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.4" /></svg>
        </button>
      </h3>
      <dialog
        ref={ref}
        className="term-pop"
        aria-label={`${label}: read more on Wikipedia`}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      >
        <span className="kicker">{label} · on Wikipedia</span>
        <h4>{term.title}</h4>
        <p>{term.blurb}</p>
        <div className="term-actions">
          <a className="btn sm" href={term.url} target="_blank" rel="noopener noreferrer" onClick={() => ref.current?.close()}>
            Open the Wikipedia article
          </a>
          <button type="button" className="btn sm ghost" onClick={() => ref.current?.close()}>Close</button>
        </div>
        <p className="term-fine">Opens wikipedia.org in a new tab.</p>
      </dialog>
    </>
  );
}
