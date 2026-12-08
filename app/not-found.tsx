import Link from "next/link";

export default function NotFound() {
  return (
    <section className="errbox">
      <span className="kicker">404</span>
      <h1>This page doesn&apos;t exist.</h1>
      <p>The address may be mistyped, or the page may have moved.</p>
      <Link className="btn" href="/">Back home</Link>
    </section>
  );
}
