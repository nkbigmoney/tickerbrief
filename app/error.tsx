"use client";

import Link from "next/link";

/** Shown when a page hits an unexpected problem. The details stay on the server; the visitor gets a way forward. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="errbox">
      <h1>This page didn&apos;t load</h1>
      <p>Something went wrong on our side. Trying again usually fixes it.</p>
      <div className="co-actions">
        <button className="btn" type="button" onClick={() => reset()}>Try again</button>
        <Link className="btn ghost" href="/">Go to the start</Link>
      </div>
    </section>
  );
}
