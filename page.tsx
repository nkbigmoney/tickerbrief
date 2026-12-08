import Link from "next/link";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { DEMO } from "@/lib/demo-data";
import { buildScorecard, computeMetrics } from "@/lib/metrics";

export default async function Home() {
  const session = await auth();
  const sample = DEMO.KO;
  const cards = buildScorecard(sample, computeMetrics(sample)).filter((c) => ["margin", "pe", "de"].includes(c.id));
  return (
    <>
      <section className="hero">
        <div>
          <span className="kicker">Financial statements, translated</span>
          <h1>
            What the numbers say, <em>in plain English.</em>
          </h1>
          <p className="lede">
            Type a ticker. TickerBrief reads the company&apos;s income statement and balance sheet and hands back a
            one-page brief: six graded measures, four charts, and sliders that show how assumptions move a share price.
          </p>
          <div className="hero-cta">
            <Link className="btn" href={session?.user ? "/dashboard" : "/signin"}>
              {session?.user ? "Open the dashboard" : "Sign in to start"}
            </Link>
            <a className="btn ghost" href="#how">How it reads</a>
          </div>
        </div>
        <aside className="clip" aria-label="Sample scorecard">
          <span className="kicker">Sample · {sample.symbol}</span>
          <h3>{sample.name}</h3>
          {cards.map((c) => (
            <div key={c.id} style={{ borderTop: "1px solid var(--rule)", padding: "12px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 14, color: "var(--soft)" }}>{c.label}</span>
                <span className={`grade ${c.tone}`}>{c.grade}</span>
              </div>
              <div style={{ font: "500 24px var(--mono)", letterSpacing: "-0.03em" }}>{c.display}</div>
            </div>
          ))}
        </aside>
      </section>

      <section className="three" id="how">
        <div>
          <span className="num">01</span>
          <b>Graded, with the reason</b>
          <p>Each ratio gets a grade and a sentence about this company, such as how many dollars of every $100 in sales end up as profit.</p>
        </div>
        <div>
          <span className="num">02</span>
          <b>Five years on one page</b>
          <p>Sales, profit, margins and the balance sheet drawn side by side, labelled in everyday words instead of accounting terms.</p>
        </div>
        <div>
          <span className="num">03</span>
          <b>Assumptions you can drag</b>
          <p>Move growth, margin and P/E sliders and watch the arithmetic change. It teaches what drives a valuation without telling you what to buy.</p>
        </div>
      </section>
      <Disclaimer />
    </>
  );
}
