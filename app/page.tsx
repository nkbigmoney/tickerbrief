import Link from "next/link";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { LogoMark } from "@/components/Masthead";
import { SandBackground } from "@/components/SandBackground";
import { Showcase } from "@/components/Showcase";
import { DEMO } from "@/lib/demo-data";
import { fmtPrice } from "@/lib/format";
import { buildScorecard, computeMetrics, shortName, splitHundred } from "@/lib/metrics";
import { getPrefs } from "@/lib/prefs-server";
import { buildStrength } from "@/lib/strength";

const BAR = {
  cost: { label: "Making the product", color: "#3b3f47" },
  opex: { label: "Running the business", color: "#a2742a" },
  other: { label: "Taxes, interest, other", color: "#b5473b" },
  profit: { label: "Profit kept", color: "#2fa86d" },
} as const;

/** The dim keys around the four facts: a calculator's, since this is a page about numbers. */
const KEYS = { top: ["7", "8", "9", "÷", "%", "C"], bottom: ["0", ".", "=", "+", "−", "±"] } as const;

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export default async function Home() {
  const session = await auth();
  const prefs = await getPrefs();
  const href = session?.user ? "/dashboard" : "/signin";
  const cta = session?.user ? "Open the dashboard" : "Get started";

  // Everything shown on this page is worked out from the built-in sample companies, the same way a real brief is.
  const briefs = Object.values(DEMO).map((c) => {
    const metrics = computeMetrics(c);
    return { c, scorecard: buildScorecard(c, metrics), strength: buildStrength(c, metrics) };
  });
  const main = briefs.find((b) => b.c.symbol === "KO") ?? briefs[0];
  const sample = main.c;
  const last = sample.years[sample.years.length - 1];
  const pick = (b: (typeof briefs)[number], ids: string[]) => ids.flatMap((id) => b.scorecard.filter((x) => x.id === id));
  const [left, right] = [briefs.find((b) => b.c.symbol === "AAPL") ?? briefs[0], briefs.find((b) => b.c.symbol === "MSFT") ?? briefs[1]];

  return (
    <>
      {prefs.hide.includes("sand") ? null : <SandBackground />}
      <section className="hero">
        <h1>Company numbers, in plain English.</h1>
        <p className="lede">
          Type a company or a ticker and get a one-page brief: six graded measures, five years of charts and sliders
          that show what moves the share price.
        </p>
        <div className="hero-cta">
          <Link className="btn" href={href}>{cta}</Link>
          <a className="hero-try" href="#how">See how it works</a>
        </div>
        <Link className="hero-note" href={`/share/${sample.symbol}`}>
          <span className="hero-note-ico"><LogoMark size={26} /></span>
          <span>
            <b>See a finished brief</b>
            <span>{shortName(sample.name)}, graded and explained</span>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M8 16l8-8M9.5 8H16v6.5" /></svg>
        </Link>
      </section>

      <section className="showcase" id="how">
        <div className="sec-intro">
          <h2>One page per company.</h2>
          <p>Built from the annual report, in everyday words.</p>
        </div>
        <Showcase
          symbol={sample.symbol}
          name={sample.name}
          price={fmtPrice(sample.price, sample.currency)}
          currency={sample.currency}
          cards={pick(main, ["growth", "margin", "pe", "de"]).map(({ id, label, display, grade, tone }) => ({ id, label, display, grade, tone }))}
          here={main.scorecard.find((x) => x.id === "margin")?.here ?? ""}
          parts={(splitHundred(last) ?? []).filter((p) => p.dollars > 0).map((p) => ({ key: p.key, dollars: p.dollars, ...BAR[p.key] }))}
          years={sample.years.map((y) => ({ year: y.year, sales: y.revenue, profit: y.netIncome }))}
        />
      </section>

      <section className="pitch">
        <div className="pitch-copy">
          <h2>It never tells you what to buy.</h2>
          <p>It shows what the numbers say and leaves the decision with you.</p>
          <Link className="btn" href={href}>{cta}</Link>
        </div>
        <div className="keys">
          {KEYS.top.map((k, i) => <span key={k} className={`key${i > 3 ? " extra" : ""}`} aria-hidden="true">{k}</span>)}
          <span className="key extra" aria-hidden="true">4</span>
          <span className="key extra" aria-hidden="true">5</span>
          <div className="key fact">
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M4 6h10M4 12h16M4 18h12" /></svg>
            <span><b>Plain.</b> Every term explained.</span>
          </div>
          <div className="key fact">
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 12.5l2.5 2.5 4.5-5.5" /></svg>
            <span><b>Graded.</b> Six measures, each with a reason.</span>
          </div>
          <span className="key extra" aria-hidden="true">1</span>
          <div className="key fact">
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            <span><b>Private.</b> No account kept on a server.</span>
          </div>
          <div className="key fact">
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M12 4v16M5 8h14M5 8l-2 6a3 3 0 0 0 6 0L7 8M19 8l2 6a3 3 0 0 1-6 0l2-6" /></svg>
            <span><b>Neutral.</b> No buy or sell calls.</span>
          </div>
          <span className="key extra" aria-hidden="true">×</span>
          {KEYS.bottom.map((k, i) => <span key={k} className={`key${i > 3 ? " extra" : ""}`} aria-hidden="true">{k}</span>)}
        </div>
      </section>

      <section className="samples" id="samples">
        <div className="sec-intro left">
          <h2>Start with a company you know.</h2>
          <p>Four sample briefs, open to anyone.</p>
        </div>
        <div className="sample-cards">
          {briefs.map((b) => (
            <Link key={b.c.symbol} className={`sample ${b.strength.tone}`} href={`/share/${b.c.symbol}`}>
              <span className="sample-head">
                <span className="sample-tick">{b.c.symbol}</span>
                <span className="sample-name">{shortName(b.c.name)}</span>
                <span className="sample-go"><svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M10 7l5 5-5 5" /></svg></span>
              </span>
              <span className="sample-score">
                <span className="kicker">Buy strength</span>
                <b>{b.strength.score}<small>/100</small></b>
                <span className={`grade ${b.strength.tone}`}>{b.strength.label}</span>
              </span>
              <span className="sample-rows">
                {pick(b, ["growth", "margin", "de"]).map((x) => (
                  <span key={x.id}>
                    <span>{x.label}</span>
                    <b>{x.display}</b>
                  </span>
                ))}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="more">
        <div className="sec-intro">
          <h2>More than one company.</h2>
          <p>Search, compare and keep track of what you own.</p>
        </div>
        <div className="bento">
          <div className="feat wide">
            <div className="feat-copy">
              <b>
                <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
                Search from anywhere
              </b>
              <p>Type a name or a ticker on any page. The search box opens with one shortcut and remembers the companies you looked at last.</p>
            </div>
            <div className="feat-demo feat-keys" aria-hidden="true">
              <span className="cap"><i>⌘</i>command</span>
              <em>+</em>
              <span className="cap sq">K</span>
            </div>
          </div>
          <div className="feat">
            <div className="feat-demo feat-cmp" aria-hidden="true">
              <span className="cmp-row head"><span /><b>{shortName(left.c.name)}</b><b>{shortName(right.c.name)}</b></span>
              {pick(left, ["growth", "margin", "de"]).map((x) => {
                const other = right.scorecard.find((y) => y.id === x.id);
                return (
                  <span key={x.id} className="cmp-row">
                    <span>{x.label}</span>
                    <b className={x.tone}>{x.display}</b>
                    <b className={other?.tone}>{other?.display}</b>
                  </span>
                );
              })}
            </div>
            <div className="feat-copy">
              <b>
                <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><rect x="4" y="5" width="6.5" height="14" rx="2" /><rect x="13.5" y="5" width="6.5" height="14" rx="2" /></svg>
                Compare side by side
              </b>
              <p>Put up to four companies next to each other and see which one grows faster, earns more on each sale or carries more debt.</p>
            </div>
          </div>
          <div className="feat">
            <div className="feat-demo feat-pf" aria-hidden="true">
              <span className="kicker">Example portfolio, by company</span>
              {[[shortName(briefs[0].c.name), 46], [shortName(briefs[1].c.name), 34], [shortName(main.c.name), 20]].map(([name, pct]) => (
                <span key={name} className="pf-row">
                  <span>{name}</span>
                  <i><u style={{ width: `${pct}%` }} /></i>
                  <b>{pct}%</b>
                </span>
              ))}
            </div>
            <div className="feat-copy">
              <b>
                <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M12 4a8 8 0 1 0 8 8h-8z" /><path d="M15 4.6A8 8 0 0 1 19.4 9H15z" /></svg>
                Your portfolio, explained
              </b>
              <p>Enter what you own to see what it is worth, how your money is split, and what stands out across the whole lot.</p>
            </div>
          </div>
        </div>
        <p className="learn-row">
          New to the vocabulary? Every term is in the <Link href="/glossary">glossary</Link>.
        </p>
      </section>

      <section className="cta-band">
        <h2>Try it on a company you already know.</h2>
        <p>Type a name or a ticker and read the brief.</p>
        <Link className="btn" href={href}>{cta}</Link>
      </section>

      <nav className="foot" aria-label="Site">
        <div className="foot-brand">
          <span className="brand"><LogoMark /><span>Ticker<span className="brand-b">Brief</span></span></span>
          <p>What a company&apos;s numbers say, in plain English.</p>
        </div>
        <div>
          <h3>Product</h3>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/compare">Compare</Link>
          <Link href="/portfolio">Portfolio</Link>
          <Link href="/glossary">Glossary</Link>
        </div>
        <div>
          <h3>Sample briefs</h3>
          {briefs.map((b) => <Link key={b.c.symbol} href={`/share/${b.c.symbol}`}>{shortName(b.c.name)}</Link>)}
        </div>
        <div>
          <h3>About</h3>
          <Link href="/privacy">Privacy</Link>
          <a href="https://github.com/nkbigmoney/tickerbrief" target="_blank" rel="noopener noreferrer">Source code</a>
          <a href="https://financialmodelingprep.com/" target="_blank" rel="noopener noreferrer">Data provider</a>
        </div>
      </nav>
      <Disclaimer />
    </>
  );
}
