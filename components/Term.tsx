"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { glossaryEntry } from "@/lib/glossary";
import { TERMS } from "@/lib/terms";

const OPEN_EVENT = "tickerbrief:term-open";

/** "Company value, market cap" reads as "company value, market cap"; "EPS" and "P/E" keep their capitals. */
const alsoCalled = (s: string) => s.replace(/(^|, )([A-Z])(?=[a-z])/g, (_, sep: string, c: string) => sep + c.toLowerCase());
const GAP = 8;
const EDGE = 12;

/**
 * A word from the glossary. Pointing at it (or tapping it) shows what it means in a small card,
 * with links to the glossary and, where there is one, the Wikipedia article. Only one card is open at a time.
 */
export function Term({ id, children, icon = false }: { id: string; children: React.ReactNode; icon?: boolean }) {
  const entry = glossaryEntry(id);
  const wiki = entry?.url ?? TERMS[id]?.url;
  const plain = entry?.plain ?? TERMS[id]?.blurb;
  const popId = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  // Set when the card was opened from the keyboard, so focus can follow it there.
  const viaKeys = useRef(false);
  const [open, setOpen] = useState(false);
  // Pinned means opened by a click or tap: it stays until closed, rather than following the pointer.
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const close = useCallback(() => {
    clear();
    setOpen(false);
    setPinned(false);
    setPos(null);
  }, []);
  const show = useCallback(() => {
    clear();
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: popId }));
    setOpen(true);
  }, [popId]);

  // Opening another card closes this one.
  useEffect(() => {
    const other = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== popId) close();
    };
    window.addEventListener(OPEN_EVENT, other);
    return () => window.removeEventListener(OPEN_EVENT, other);
  }, [popId, close]);

  // Place the card under the word, or above it when there is no room below, and keep it on screen.
  // Returns false once the word has scrolled out of view.
  const place = useCallback(() => {
    if (!btn.current || !pop.current) return true;
    const b = btn.current.getBoundingClientRect();
    if (b.bottom < 0 || b.top > window.innerHeight) return false;
    const p = pop.current.getBoundingClientRect();
    const above = b.bottom + GAP + p.height > window.innerHeight - EDGE && b.top - GAP - p.height > EDGE;
    const left = Math.min(Math.max(EDGE, b.left), window.innerWidth - p.width - EDGE);
    setPos({ left, top: above ? b.top - GAP - p.height : b.bottom + GAP, above });
    return true;
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  // The card sits at the very end of the page, far from the word in tab order. When it was opened from the
  // keyboard, focus goes into it, so its text is read out and its links are the next stops.
  useLayoutEffect(() => {
    if (!open || !pos || !viaKeys.current) return;
    viaKeys.current = false;
    pop.current?.focus({ preventScroll: true });
  }, [open, pos]);

  // While open the card follows the word as the page scrolls, and closes once the word is off screen.
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!place()) close();
      });
    };
    window.addEventListener("scroll", follow, { passive: true, capture: true });
    window.addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow, { capture: true });
      window.removeEventListener("resize", follow);
    };
  }, [open, place, close]);

  // While open: Escape closes and returns to the word; a tap elsewhere closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      btn.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !pop.current?.contains(t)) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  useEffect(() => clear, []);

  if (!plain) return <>{children}</>;

  // Pointing with a mouse previews the card after a moment; moving away closes it unless the pointer went into the card.
  const hoverable = (e: React.PointerEvent) => e.pointerType === "mouse";
  const enter = (e: React.PointerEvent) => {
    if (!hoverable(e) || pinned) return;
    clear();
    timer.current = window.setTimeout(show, open ? 0 : 280);
  };
  const leave = (e: React.PointerEvent) => {
    if (!hoverable(e) || pinned) return;
    clear();
    timer.current = window.setTimeout(close, 160);
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={icon ? "term" : "term term-word"}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onClick={(e) => {
          if (open && pinned) return close();
          viaKeys.current = e.detail === 0; // Enter or Space, not a pointer
          show();
          setPinned(true);
        }}
      >
        {children}
        {icon ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.4" /></svg>
        ) : null}
      </button>
      {open && mounted
        ? createPortal(
            <div
              ref={pop}
              id={popId}
              role="dialog"
              aria-label={entry?.term ?? String(children)}
              className={pos?.above ? "term-card above" : "term-card"}
              style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0, visibility: "hidden" }}
              onPointerEnter={enter}
              onPointerLeave={leave}
              tabIndex={-1}
              onKeyDown={(e) => {
                // Tabbing past either end of the card goes back to the word, not off the end of the page.
                if (e.key !== "Tab") return;
                const stops = Array.from(pop.current?.querySelectorAll<HTMLElement>("a[href]") ?? []);
                const at = document.activeElement;
                const leaving = e.shiftKey ? at === pop.current || at === stops[0] : at === stops[stops.length - 1] || (at === pop.current && !stops.length);
                if (!leaving) return;
                e.preventDefault();
                close();
                btn.current?.focus();
              }}
            >
              <b>{entry?.term ?? TERMS[id]?.title}</b>
              {entry?.also ? <span className="term-also">Also called {alsoCalled(entry.also)}</span> : null}
              <p>{plain}</p>
              <div className="term-links">
                {entry ? (
                  <Link href={`/glossary#${entry.id}`} onClick={close}>In the glossary</Link>
                ) : null}
                {wiki ? (
                  <a href={wiki} target="_blank" rel="noopener noreferrer" onClick={close}>
                    Wikipedia
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6L7 17" /></svg>
                  </a>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
