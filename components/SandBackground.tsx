"use client";

import { useEffect, useRef } from "react";
import { startSand } from "@/lib/sand";

/** The moving sand behind the home page. The drawing itself is in lib/sand.ts. */
export function SandBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? startSand(ref.current) : undefined), []);
  return <canvas ref={ref} className="sand" aria-hidden="true" />;
}
