"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { readClientPrefs } from "@/lib/prefs";
import { Palette } from "./Palette";

/**
 * Search from any page: press Cmd+K (Ctrl+K on Windows) or use the button in the top bar.
 * The pop-up opens a company, jumps to a page, or lines companies up to compare.
 */
export function CommandSearch() {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // Closing: the panel fades out first, then shuts.
  const [leaving, setLeaving] = useState(false);
  const [showRecent, setShowRecent] = useState(true);
  const [mac, setMac] = useState(true);
  const downOutside = useRef(false);
  /** Was this pointer event on the dimmed area outside the panel? The panel's own padding does not count. */
  const outside = (e: React.MouseEvent | React.PointerEvent) => {
    const d = dialog.current;
    if (!d || e.target !== d) return false;
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const close = useCallback(() => {
    // Someone who asked for less motion gets the plain close.
    if (!dialog.current?.open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setOpen(false);
    setLeaving(true);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setOpen(false), 130);
    return () => window.clearTimeout(t);
  }, [leaving]);
  useEffect(() => {
    if (!open) setLeaving(false);
  }, [open]);

  useEffect(() => {
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    setMac(isMac);
    function onKey(e: KeyboardEvent) {
      // Cmd+K on a Mac, Ctrl+K elsewhere. On a Mac, Ctrl+K stays the text-editing shortcut it already is.
      const combo = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
      if (e.key.toLowerCase() !== "k" || !combo || e.altKey || e.shiftKey) return;
      e.preventDefault();
      if (dialog.current?.open) close();
      else setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  // Going to another page closes it.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      setShowRecent(!readClientPrefs().hide.includes("recent"));
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  return (
    <>
      <button type="button" className="mast-search" onClick={() => setOpen(true)} aria-label="Search" aria-keyshortcuts="Meta+K Control+K">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
        <span>Search</span>
        <kbd>{mac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <dialog
        ref={dialog}
        className={leaving ? "palette leaving" : "palette"}
        aria-label="Search"
        onClose={() => setOpen(false)}
        onCancel={(e) => {
          // Escape: fade out like every other way of closing.
          e.preventDefault();
          close();
        }}
        onPointerDown={(e) => {
          downOutside.current = outside(e);
        }}
        onClick={(e) => {
          // Only a click that both started and ended on the dimmed area outside closes it, so selecting text by dragging past the edge does not.
          if (downOutside.current && outside(e)) close();
          downOutside.current = false;
        }}
      >
        {open ? <Palette showRecent={showRecent} onClose={close} /> : null}
      </dialog>
    </>
  );
}
