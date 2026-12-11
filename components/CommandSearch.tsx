"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  const [showRecent, setShowRecent] = useState(true);
  const [mac, setMac] = useState(true);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      setOpen((o) => !o);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
        className="palette"
        aria-label="Search"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialog.current) setOpen(false); // a click on the dimmed area outside
        }}
      >
        {open ? <Palette showRecent={showRecent} onClose={() => setOpen(false)} /> : null}
      </dialog>
    </>
  );
}
