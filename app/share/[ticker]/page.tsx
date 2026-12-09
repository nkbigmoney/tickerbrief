import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { fmtMoney, fmtPrice } from "@/lib/format";
import { sharedBrief } from "./lookup";

type Params = { params: Promise<{ ticker: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const r = await sharedBrief((await params).ticker);
  if (!r.ok) return { title: "Shared brief", robots: { index: false } };
  const { company: c, strength, summary } = r.data;
  const title = `${c.name} (${c.symbol})${strength.score !== null ? `: buy strength ${strength.score}/100` : ""}`;
  const description = summary.length > 200 ? `${summary.slice(0, 197).trimEnd()}…` : summary;
  return {
    title,
    description,
    openGraph: { title, description, type: "article", siteName: "TickerBrief", url: `/share/${encodeURIComponent(c.symbol)}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** A public, read-only summary of one company's brief, made to be shared as a link. */
export default async function SharePage({ params }: Params) {
  const [r, session] = await Promise.all([sharedBrief((await params).ticker), auth()]);
  if (!r.ok) {
    return (
      <section className="errbox">
        <span className="kicker">{r.status === 429 ? "Slow down" : "Shared brief"}</span>
        <h1>{r.status === 429 ? "That was a lot of requests." : "This brief is not available."}</h1>
        <p>{r.message}</p>
        <Link className="btn" href="/">Go to TickerBrief</Link>
      </section>
    );
  }
  const { company: c, scorecard, strength, summary } = r.data;
  const last = c.years[c.years.length - 1];
  const full = `/company/${encodeURIComponent(c.symbol)}`;

  return (
    <>
      <header className="co-head share">
        <span className="kicker">Shared brief · {c.symbol}</span>
        <h1>{c.name}</h1>
        <div className="facts">
          {c.sector ? <span>{[c.sector, c.industry].filter(Boolean).join(" · ")}</span> : null}
          <span>Share price <b>{fmtPrice(c.price, c.currency)}</b></span>
          <span>Company value <b>{fmtMoney(c.marketCap, c.currency)}</b></span>
          <span>Latest report <b>{last.year}</b></span>
        </div>
        {c.note ? <p className="notice">{c.note}</p> : null}
      </header>

      <section className="share-body">
        <div className="share-score">
          <span className="mini-label">Buy strength</span>
          <span className="share-num">
            {strength.score ?? "n/a"}
            {strength.score !== null ? <small>/100</small> : null}
          </span>
          <span className={`grade ${strength.tone}`}>{strength.label}</span>
          <p>One score that rolls six measures together at today&apos;s share price. A summary of past results, not a forecast.</p>
        </div>
        <ul className="share-tiles">
          {scorecard.map((i) => (
            <li key={i.id}>
              <span className="mini-label">{i.label}</span>
              <b>{i.display}</b>
              <span className={`grade ${i.tone}`}>{i.grade}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="brief">
        <span className="kicker">The brief</span>
        <p>{summary}</p>
      </section>

      <div className="co-actions share-cta">
        <Link className="btn" href={full}>Read the full brief</Link>
        {session?.user ? null : <Link className="btn ghost" href="/signin">Sign up free to look up any company</Link>}
      </div>
      <Disclaimer />
    </>
  );
}
