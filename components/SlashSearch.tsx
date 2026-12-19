"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { announceNav } from "@/lib/nav";

/** Press "/" anywhere to jump to the search box, as on GitHub and YouTube. Ignored while typing in a field. */
export function SlashSearch() {
  const router = useRouter();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      const box = document.querySelector<HTMLInputElement>("input[data-search]");
      if (box) {
        box.focus();
        box.select();
      } else {
        announceNav("/dashboard");
        router.push("/dashboard");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  return null;
}
