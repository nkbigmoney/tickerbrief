"use client";

import { useRouter } from "next/navigation";
import { announceNav } from "@/lib/nav";
import { useState } from "react";

const PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;
export const COMPARE_MAX = 4;

export function CompareForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const list = [...new Set(value.toUpperCase().split(/[\s,]+/).filter(Boolean))];
        if (list.some((t) => !PATTERN.test(t))) return setError("Use ticker symbols like AAPL or BRK.B, separated by commas.");
        if (list.length < 2) return setError("Enter at least two tickers to compare.");
        if (list.length > COMPARE_MAX) return setError(`Compare up to ${COMPARE_MAX} companies at a time.`);
        const href = `/compare?t=${list.map(encodeURIComponent).join(",")}`;
        announceNav(href);
        router.push(href);
      }}
      noValidate
    >
      <div className="search">
        <input
          className="input tick"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(""); }}
          placeholder="AAPL, MSFT"
          aria-label="Ticker symbols to compare, separated by commas"
          aria-describedby="cmp-err"
          maxLength={60}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button className="btn" type="submit">Compare</button>
      </div>
      <p className="err" id="cmp-err" role="alert">{error}</p>
    </form>
  );
}
