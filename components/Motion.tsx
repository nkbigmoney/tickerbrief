"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const TARGETS = ".sec-head, .cards > *, .charts > *, .bento > *, .sec-intro, .cta-band, .stage, .pitch, .sample-cards, .whatif, .hundred-wrap, .brief, .strength, .cmp, .about, .ride-tiles > *";
const COUNTERS = ".card .val, .strength-score";

function countUp(el: HTMLElement) {
  // The number is the element's own text; a unit beside it (the "/100" of the score) is left alone.
  const node = Array.from(el.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && /\d/.test(n.textContent ?? ""));
  if (!node || (el.children.length && !el.matches(".strength-score"))) return;
  const final = node.textContent ?? "";
  const m = final.match(/-?\d[\d,]*\.?\d*/);
  if (!m) return;
  const target = parseFloat(m[0].replace(/,/g, ""));
  const decimals = (m[0].split(".")[1] ?? "").length;
  const start = performance.now();
  const dur = el.matches(".strength-score") ? 1400 : 900;
  const step = (t: number) => {
    const p = Math.min(1, (t - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    const v = (target * eased).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    node.textContent = p < 1 ? final.replace(m[0], v) : final;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function Motion() {
  const pathname = usePathname();
  const first = useRef(true);
  // The startup intro delays the first page's entrance. After moving to another page that delay no longer applies.
  useEffect(() => {
    if (first.current) first.current = false;
    else document.documentElement.removeAttribute("data-intro");
  }, [pathname]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new WeakSet<Element>();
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
    const register = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        const i = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0;
        el.style.setProperty("--d", `${Math.min(i, 5) * 60}ms`);
        el.classList.add("reveal");
        io.observe(el);
      });
    };
    register(document);
    // Pages with a loading screen swap their real content in after this runs, so keep watching for it.
    const main = document.querySelector("main");
    const mo = main ? new MutationObserver(() => register(main)) : null;
    if (main && mo) mo.observe(main, { childList: true, subtree: true });
    const t = window.setTimeout(() => document.querySelectorAll<HTMLElement>(".mini-val").forEach(countUp), 700);
    return () => { io.disconnect(); mo?.disconnect(); window.clearTimeout(t); };
  }, [pathname]);
  return null;
}
