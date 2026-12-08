"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

export function TickerSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const t = value.trim().toUpperCase();
        if (!PATTERN.test(t)) return setError("Enter a ticker symbol like AAPL or BRK.B.");
        router.push(`/company/${encodeURIComponent(t)}`);
      }}
      noValidate
    >
      <div className="search">
        <input
          className="input tick"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(""); }}
          placeholder="AAPL"
          aria-label="Ticker symbol"
          aria-describedby="tick-err"
          maxLength={10}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus
        />
        <button className="btn" type="submit">Read the brief</button>
      </div>
      <p className="err" id="tick-err" role="alert">{error}</p>
    </form>
  );
}
