"use client";

import { useRef } from "react";

/**
 * The company's name as the page title. Double-click it (or double-tap on a phone) to open
 * the company's own website in a new tab. Without a known website it is a plain title.
 */
export function CompanyName({ name, website }: { name: string; website?: string }) {
  const last = useRef(0);
  if (!website) return <h1>{name}</h1>;

  let host = "";
  try {
    const url = new URL(website);
    if (url.protocol !== "https:" && url.protocol !== "http:") return <h1>{name}</h1>;
    host = url.hostname.replace(/^www\./, "");
  } catch {
    return <h1>{name}</h1>;
  }

  // Two taps within a moment of each other. Counted by hand because phones do not all report a double-click.
  const tap = (e: React.MouseEvent) => {
    const now = e.timeStamp;
    if (now - last.current < 400) {
      last.current = 0;
      window.getSelection()?.removeAllRanges(); // the second click selects a word; undo that
      window.open(website, "_blank", "noopener,noreferrer");
    } else {
      last.current = now;
    }
  };

  return (
    <h1 className="co-name" onClick={tap} title={`Double-click to open ${host}`}>
      {name}
    </h1>
  );
}
