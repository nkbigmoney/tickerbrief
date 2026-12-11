"use client";

import Link from "next/link";

/** Shown when a page hits an unexpected problem. The details stay on the server; the visitor gets a way forward. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="errbox">
      <span className="kicker">Something went wrong</span>
      <h1>That page did not load.</h1>
      <p>It is a problem on our side, not something you did. Trying again usually works.</p>
      <div className="co-actions">
        <button className="btn" type="button" onClick={() => reset()}>Try again</button>
        <Link className="btn ghost" href="/">Go to the start</Link>
      </div>
    </section>
  );
}
