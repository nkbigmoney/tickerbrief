"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { tabFor } from "@/lib/nav";

type Tab = { href: string; label: string; hide?: string; anchor?: true };

const SIGNED_IN: Tab[] = [
  { href: "/dashboard", label: "Dashboard", hide: "hide-xs" },
  { href: "/compare", label: "Compare" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/glossary", label: "Glossary", hide: "hide-sm" },
  { href: "/settings", label: "Settings" },
];
// The first two are places on the home page, not pages of their own, so they never carry the marker.
const SIGNED_OUT: Tab[] = [
  { href: "/#how", label: "How it works", hide: "hide-sm", anchor: true },
  { href: "/#samples", label: "Sample briefs", hide: "hide-sm", anchor: true },
  { href: "/glossary", label: "Glossary", hide: "hide-sm" },
];

/** Where the marker sits: its distance from the left and right ends of the row of tabs. */
type Mark = { left: number; right: number; back: boolean };

/**
 * The main links in the top bar, as tabs. The open page's tab carries a marker drawn like the logo's
 * stroke: a short line that ends in the blue dot. Choosing another tab sends the marker there at once,
 * leading edge first, without waiting for the page to arrive.
 */
export function NavTabs({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const tabs = signedIn ? SIGNED_IN : SIGNED_OUT;
  const nav = useRef<HTMLElement>(null);
  const last = useRef<Mark | null>(null);
  // The tab just chosen, until its page arrives.
  const [going, setGoing] = useState<string | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const [on, setOn] = useState(false);
  // Off for the marker's first placement, so it appears in place and only glides after that.
  const [glide, setGlide] = useState(false);

  const open = tabFor(pathname, tabs.filter((t) => !t.anchor).map((t) => t.href));
  const lit = going ?? open;

  // The page arrived (or another one did): the marker follows the address again.
  useEffect(() => setGoing(null), [pathname]);
  // A page that never arrives must not leave the marker under the wrong tab.
  useEffect(() => {
    if (!going) return;
    const t = window.setTimeout(() => setGoing(null), 8000);
    return () => window.clearTimeout(t);
  }, [going]);

  const place = useCallback(() => {
    const row = nav.current;
    const tab = row?.querySelector<HTMLElement>("[data-lit]");
    // No tab for this page, or the tab is one a narrow screen leaves out.
    if (!row || !tab || tab.offsetParent === null) {
      // It fades out where it stands, and the next page with a tab places it afresh.
      last.current = null;
      setOn(false);
      return;
    }
    const left = tab.offsetLeft;
    // Measured against the part of the row on screen, which is what "right" counts from when the row scrolls.
    const right = row.clientWidth - left - tab.offsetWidth;
    const prev = last.current;
    setOn(true);
    if (prev && prev.left === left && prev.right === right) return;
    const next = { left, right, back: prev ? left < prev.left : false };
    last.current = next;
    setMark(next);
    if (!prev) {
      setGlide(false);
      requestAnimationFrame(() => requestAnimationFrame(() => setGlide(true)));
    }
  }, []);

  useEffect(() => place(), [lit, place]);
  // Fonts loading and the window changing size both move the tabs.
  useEffect(() => {
    const row = nav.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => place());
    ro.observe(row);
    document.fonts?.ready.then(place).catch(() => {});
    return () => ro.disconnect();
  }, [place]);

  const choose = (e: MouseEvent, href: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (href !== open) setGoing(href);
  };

  return (
    <nav className="mast-nav" aria-label="Main" ref={nav}>
      {tabs.map((t) =>
        t.anchor ? (
          <a key={t.href} href={t.href} className={`navlink ${t.hide ?? ""}`}>{t.label}</a>
        ) : (
          <Link
            key={t.href}
            href={t.href}
            className={`navlink ${t.hide ?? ""}`}
            aria-current={open === t.href ? "page" : undefined}
            data-lit={lit === t.href ? "" : undefined}
            onClick={(e) => choose(e, t.href)}
          >
            {t.label}
          </Link>
        ),
      )}
      <span
        className={`tab-mark${on && mark ? " on" : ""}${glide ? " glide" : ""}${mark?.back ? " back" : ""}`}
        style={mark ? { left: mark.left, right: mark.right } : undefined}
        aria-hidden="true"
      />
    </nav>
  );
}
