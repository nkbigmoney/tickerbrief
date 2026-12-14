import Link from "next/link";

export default function NotFound() {
  return (
    <section className="errbox">
      <h1>Page not found</h1>
      <p>The address may be mistyped, or the page may have moved.</p>
      <Link className="btn" href="/">Back home</Link>
    </section>
  );
}
