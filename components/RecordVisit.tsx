"use client";

import { useEffect } from "react";
import { addRecent } from "@/lib/recent";

/** Notes that this company's brief was opened, for the "Recently viewed" list in the search bar. */
export function RecordVisit({ symbol, name }: { symbol: string; name: string }) {
  useEffect(() => addRecent(symbol, name), [symbol, name]);
  return null;
}
