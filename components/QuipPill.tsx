"use client";

import { useEffect, useState } from "react";
import { QUIPS, randomQuipIndex } from "@/lib/quips";

const EVERY_MS = 4200;
const FADE_MS = 260;

/**
 * The pill above the home page headline: a glowing green dot and a light-hearted status line,
 * like a "thinking…" indicator. It starts on the line the server picked (so the first paint matches),
 * then moves to a new random line every few seconds. It holds still for people who prefer reduced motion.
 */
export function QuipPill({ start }: { start: number }) {
  const [index, setIndex] = useState(start);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let swap: number | undefined;
    const tick = window.setInterval(() => {
      if (document.hidden) return;
      setFading(true);
      swap = window.setTimeout(() => {
        setIndex((i) => randomQuipIndex(i));
        setFading(false);
      }, FADE_MS);
    }, EVERY_MS);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(swap);
    };
  }, []);

  return (
    <span className="pill">
      <i aria-hidden="true" />
      <span className={`quip${fading ? " out" : ""}`}>{QUIPS[index] ?? QUIPS[0]}</span>
    </span>
  );
}
