"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV_START, leavesPage } from "@/lib/nav";

type Phase = "idle" | "going" | "landing";

/** How long a page may take before the line gives up and clears itself. */
const GIVE_UP = 10000;
/** How long the line takes to finish its run and fade once the page is in. */
const LAND = 800;

/**
 * Changing page, drawn in the logo's own stroke: a line runs along the bottom edge of the top bar, led by
 * the blue dot. It sets off the moment a link is chosen, eases while the page is fetched, and finishes
 * its run when the page arrives. The page itself dims a little while it waits and fades in when it lands
 * (the stylesheet does that, from the `data-route` mark set here).
 */
export function RouteLine() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const shown = useRef(pathname);
  const timer = useRef(0);
  const frame = useRef(0);
  const busy = useRef(false);

  // A page change has started somewhere.
  useEffect(() => {
    const root = document.documentElement;
    const clear = () => {
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
      busy.current = false;
      root.removeAttribute("data-route");
      setPhase("idle");
    };
    const start = () => {
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
      root.setAttribute("data-route", "out");
      if (busy.current) {
        // Mid-run already: put the line back at the left for a moment so it sets off forwards, not backwards.
        setPhase("idle");
        frame.current = requestAnimationFrame(() => { frame.current = requestAnimationFrame(() => setPhase("going")); });
      } else {
        setPhase("going");
      }
      busy.current = true;
      timer.current = window.setTimeout(clear, GIVE_UP);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      // Only moves to another page of this site: not outside links, and not a jump within this page.
      if (leavesPage({ origin: a.origin, pathname: a.pathname, target: a.target, download: a.hasAttribute("download") }, window.location)) start();
    };
    // Coming back to a page the browser kept in memory: nothing is loading any more.
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) clear(); };
    document.addEventListener("click", onClick);
    window.addEventListener(NAV_START, start);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener(NAV_START, start);
      window.removeEventListener("pageshow", onShow);
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
      root.removeAttribute("data-route");
    };
  }, []);

  // The page arrived. This also covers moves nothing announced, such as the browser's back button.
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    const root = document.documentElement;
    window.clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    busy.current = true;
    root.setAttribute("data-route", "in");
    setPhase("landing");
    timer.current = window.setTimeout(() => {
      busy.current = false;
      root.removeAttribute("data-route");
      setPhase("idle");
    }, LAND);
  }, [pathname]);

  return <span className={`route-line ${phase}`} aria-hidden="true"><i /></span>;
}
