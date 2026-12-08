"use client";

import { useRouter } from "next/navigation";
import { readClientPrefs, writeClientPrefs } from "@/lib/prefs";

/** One-click switch between the full brief and super simple mode. */
export function ModeSwitch({ simple, className = "btn sm ghost" }: { simple: boolean; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        writeClientPrefs({ ...readClientPrefs(), simple: !simple });
        router.refresh();
      }}
    >
      {simple ? "Show the full brief" : "Switch to simple mode"}
    </button>
  );
}
