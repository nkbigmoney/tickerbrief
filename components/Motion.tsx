"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TARGETS = ".sec-head, .cards > *, .charts > *, .bento > *, .sec-intro, .cta-band, .whatif, .hundred-wrap, .brief, .strength, .cmp";
const COUNTERS = ".card .val";

function countUp(el: HTMLElement) {
  const final = el.textContent ?? "";
  const m = final.match(/-?\d[\d,]*\.?\d*/);
  if (!m || el.children.length) return;
  const target = parseFloat(m[0].replace(/,/g, ""));
  const decimals = (m[0].split(".")[1] ?? "").length;
  const start = performance.now();
  const dur = 900;
  const step = (t: number) => {
    const p = Math.min(1, (t - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    const v = (target * eased).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    el.textContent = p < 1 ? final.replace(m[0], v) : final;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function Motion() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.classList.add("in");
          el.querySelectorAll<HTMLElement>(COUNTERS).forEach(countUp);
          if (el.matches(COUNTERS)) countUp(el);
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    els.forEach((el) => {
      const i = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0;
      el.style.setProperty("--d", `${Math.min(i, 8) * 70}ms`);
      el.classList.add("reveal");
      io.observe(el);
    });
    const t = window.setTimeout(() => document.querySelectorAll<HTMLElement>(".mini-val").forEach(countUp), 700);
    return () => { io.disconnect(); window.clearTimeout(t); };
  }, [pathname]);
  return null;
}
