"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { startSand } from "@/lib/sand";

/**
 * The moving sand behind the home page, plus a fainter strip of the same sand inside the top bar. The top bar
 * belongs to the site layout, so its canvas is placed there once the page is on screen. The drawing itself is
 * in lib/sand.ts.
 */
export function SandBackground() {
  const page = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLCanvasElement>(null);
  // undefined until the page is on screen; null if there is no top bar to draw into.
  const [mast, setMast] = useState<HTMLElement | null | undefined>(undefined);

  useEffect(() => setMast(document.querySelector<HTMLElement>(".mast")), []);
  useEffect(() => {
    if (mast === undefined || !page.current) return;
    return startSand(page.current, strip.current);
  }, [mast]);

  return (
    <>
      <canvas ref={page} className="sand" aria-hidden="true" />
      {mast ? createPortal(<canvas ref={strip} className="sand sand-mast" aria-hidden="true" />, mast) : null}
    </>
  );
}
