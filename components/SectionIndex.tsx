"use client";

import { useEffect, useRef, useState } from "react";

type Item = { id: string; label: string };

/**
 * A jump list for a long page. It lists every part of the page marked with `data-sec`, shows which
 * one is on screen, and scrolls to one when it is picked. On wide screens it sits at the right edge;
 * on smaller ones it is a "Sections" button in the corner.
 */
export function SectionIndex() {
  const [items, setItems] = useState<Item[]>([]);
  const [current, setCurrent] = useState("");
  const [open, setOpen] = useState(false);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const found = Array.from(document.querySelectorAll<HTMLElement>("main [data-sec][id]"));
    setItems(found.map((el) => ({ id: el.id, label: el.dataset.sec ?? "" })));

    // The current section is the last one whose top has passed the upper third of the screen.
    let queued = false;
    const measure = () => {
      queued = false;
      const line = window.innerHeight * 0.35;
      let now = "";
      for (const el of found) if (el.getBoundingClientRect().top <= line) now = el.id;
      // At the very bottom the last section may be too short to reach the line.
      if (found.length && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) now = found[found.length - 1].id;
      setCurrent(now);
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // The small-screen list closes on Escape or a tap anywhere else.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (items.length < 3) return null;

  const jump = (e: React.MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault(); // scroll there without adding a step to the Back button
    setOpen(false);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" });
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  const label = items.find((i) => i.id === current)?.label;

  return (
    <nav ref={nav} className={open ? "toc open" : "toc"} aria-label="Sections on this page">
      <button type="button" className="toc-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h10M5 17h14" /></svg>
        {label ?? "Sections"}
      </button>
      <ol>
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} aria-label={i.label} aria-current={i.id === current ? "location" : undefined} onClick={(e) => jump(e, i.id)}>
              <span>{i.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
