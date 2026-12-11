import { Fragment } from "react";
import Link from "next/link";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { QuipPill } from "@/components/QuipPill";
import { DEMO } from "@/lib/demo-data";
import { buildScorecard, computeMetrics, shortName, splitHundred } from "@/lib/metrics";
import { randomQuipIndex } from "@/lib/quips";

const BAR = { cost: "#3b3f47", opex: "#a2742a", other: "#b5473b", profit: "#2fa86d" } as const;

export default async function Home() {
  const session = await auth();
  const sample = DEMO.KO;
  const cards = buildScorecard(sample, computeMetrics(sample)).filter((c) => ["growth", "margin", "pe", "de"].includes(c.id));
  const last = sample.years[sample.years.length - 1];
  const parts = splitHundred(last)?.filter((p) => p.dollars > 0) ?? [];
  const href = session?.user ? "/dashboard" : "/signin";
  // Public pages anyone can open, so a visitor can see a real brief before making an account.
  const samples = Object.values(DEMO);

  return (
    <>
      <section className="hero">
        <QuipPill start={randomQuipIndex()} />
        <h1>
          What the numbers say,
          <br />
          <span className="dim">in plain English.</span>
        </h1>
        <p className="lede">
          Type a ticker. TickerBrief reads the income statement and balance sheet and hands back a one-page brief: graded
          measures, clear charts, and sliders that show what moves a share price.
        </p>
        <div className="hero-cta">
          <Link className="btn lg" href={href}>{session?.user ? "Open the dashboard" : "Get started, it's free"}</Link>
          <a className="btn lg ghost" href="#how">How it works</a>
        </div>
        <p className="hero-try">
          No account needed to look around. Open a sample brief:{" "}
          {samples.map((c, i) => (
            <Fragment key={c.symbol}>
              {i > 0 ? " · " : ""}
              <Link href={`/share/${c.symbol}`}>{shortName(c.name)}</Link>
            </Fragment>
          ))}
        </p>
      </section>

      <section className="shot" aria-label={`Sample brief for ${sample.name}`}>
        <div className="glow" aria-hidden="true" />
        <div className="window">
          <div className="window-bar">
            <span className="dots"><i /><i /><i /></span>
            <span className="addr">tickerbrief / company / {sample.symbol}</span>
          </div>
          <div className="window-body">
            <div className="shot-head">
              <div>
                <span className="kicker">Sample brief · {sample.symbol}</span>
                <h3>{sample.name}</h3>
              </div>
              <div className="shot-price">
                <span className="kicker">Share price</span>
                <b>${sample.price.toFixed(2)}</b>
              </div>
            </div>
            <div className="mini-cards">
              {cards.map((c) => (
                <div key={c.id} className="mini">
                  <span className="mini-label">{c.label}</span>
                  <span className="mini-val">{c.display}</span>
                  <span className={`grade ${c.tone}`}>{c.grade}</span>
                </div>
              ))}
            </div>
            {parts.length ? (
              <div className="mini-hundred">
                <span className="kicker">Where $100 of sales went, {last.year}</span>
                <div className="hundred">
                  {parts.map((p) => (
                    <span key={p.key} style={{ width: `${p.dollars}%`, background: BAR[p.key] }}>{p.dollars >= 8 ? `$${p.dollars}` : ""}</span>
                  ))}
                </div>
              </div>
            ) : null}
            <Link className="shot-open" href={`/share/${sample.symbol}`}>
              Open this sample brief
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
          </div>
        </div>
      </section>

      <section className="features" id="how">
        <div className="sec-intro">
          <span className="kicker">How it works</span>
          <h2>Built to explain, not to sell you a trade.</h2>
        </div>
        <div className="bento">
          <div className="feat">
            <span className="feat-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" /></svg>
            </span>
            <b>Graded, with the reason</b>
            <p>Each ratio gets a grade and one sentence about this company, such as how many dollars of every $100 in sales end up as profit.</p>
          </div>
          <div className="feat">
            <span className="feat-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M5 19v-7M11 19V5M17 19v-5M3 19h18" /></svg>
            </span>
            <b>Five years on one page</b>
            <p>Sales, profit, margins and the balance sheet side by side, labelled in everyday words instead of accounting terms.</p>
          </div>
          <div className="feat">
            <span className="feat-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M3 7h12M19 7h2M3 17h4M11 17h10" /><circle cx="17" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
            </span>
            <b>Assumptions you can drag</b>
            <p>Move growth, margin and P/E sliders and watch the arithmetic change. Learn what drives a valuation without being told what to buy.</p>
          </div>
        </div>
        <p className="learn-row">
          New to the vocabulary? Every term is in the <Link href="/glossary">glossary</Link>, and the{" "}
          <Link href="/quiz">quiz</Link> lets you test yourself on real company numbers.
        </p>
        <div className="cta-band">
          <h2>Pick a company. Read it in a minute.</h2>
          <Link className="btn lg" href={href}>{session?.user ? "Open the dashboard" : "Get started"}</Link>
        </div>
      </section>
      <Disclaimer />
    </>
  );
}
