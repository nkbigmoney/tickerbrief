"use client";

import { useState } from "react";

/** Shares a public link to this company's brief: the phone's share sheet where there is one, otherwise copies the link. */
export function ShareButton({ symbol, name }: { symbol: string; name: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    const url = `${window.location.origin}/share/${encodeURIComponent(symbol)}`;
    try {
      if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: `${name} on TickerBrief`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // closed the share sheet
      setState("failed");
      window.prompt("Copy this link:", url);
    }
    window.setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button type="button" className="btn sm ghost" onClick={share} aria-live="polite">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="btn-ico">
        <path d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
      </svg>
      {state === "copied" ? "Link copied" : "Share"}
    </button>
  );
}
