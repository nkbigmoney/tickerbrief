import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { About } from "@/components/About";
import { CompanyName } from "@/components/CompanyName";
import { Notes } from "@/components/Notes";
import { PrintButton } from "@/components/PrintButton";
import { BuyStrength } from "@/components/BuyStrength";
import { CashFlow } from "@/components/CashFlow";
import { Changes } from "@/components/Changes";
import { Dividends } from "@/components/Dividends";
import { Flags } from "@/components/Flags";
import { Payouts } from "@/components/Payouts";
import { PeHistory } from "@/components/PeHistory";
import { PriceChart } from "@/components/PriceChart";
import { Ride } from "@/components/Ride";
import { ShareButton } from "@/components/ShareButton";
import { RecordVisit } from "@/components/RecordVisit";
import { SectionIndex } from "@/components/SectionIndex";
import { Term } from "@/components/Term";
import { Charts } from "@/components/Charts";
import { Disclaimer } from "@/components/Disclaimer";
import { Hundred } from "@/components/Hundred";
import { ScoreCards } from "@/components/ScoreCard";
import { WatchButton } from "@/components/WatchButton";
import { WhatIf } from "@/components/WhatIf";
import { buildCash } from "@/lib/cash";
import { buildChanges } from "@/lib/changes";
import { getPeers, getPriceHistory } from "@/lib/company";
import { buildDividends, buildPayouts } from "@/lib/dividends";
import { buildFlags } from "@/lib/flags";
import { buildPeHistory } from "@/lib/pehistory";
import { compareHref } from "@/lib/peers";
import { biggestFall, growthSince, yearRange } from "@/lib/prices";
import { currencySymbol, fmtMoney, fmtPrice } from "@/lib/format";
import { guardedLookup } from "@/lib/guard";
import { shortName } from "@/lib/metrics";
import { needsCashFlow, SECTIONS } from "@/lib/prefs";
import { getPrefs } from "@/lib/prefs-server";
import { parseTicker } from "@/lib/validate";

type Params = { params: Promise<{ ticker: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const symbol = parseTicker((await params).ticker);
  return { title: symbol ?? "Company" };
}

export default async function CompanyPage({ params }: Params) {
  const prefs = await getPrefs();
  // Sections switched off in Settings don't cost data requests: the cash flow statement is only asked for when
  // something on the page uses it, and the same goes for similar companies and the price history below.
  const result = await guardedLookup((await params).ticker, { cashFlow: needsCashFlow(prefs.hide) });
  if (!result.ok) {
    if (result.status === 401) redirect("/signin");
    const l = result.listing;
    if (l) {
      return (
        <section className="errbox">
          <h1>{l.fund ? `${l.name} is a fund, so there is no brief.` : `There is no brief for ${l.name}.`}</h1>
          <p>
            {/* The reason differs: not covered by the data plan, no reports on file, or reports with no sales yet. */}
            {l.fund ? "A fund holds shares in many companies at once. It has no sales, profit or debt of its own for TickerBrief to grade." : result.message}{" "}
            Its latest price is <b>{fmtPrice(l.price, l.currency)}</b>, and it still counts toward the totals in your portfolio.
          </p>
          <div className="co-actions">
            <Link className="btn" href={`/portfolio?add=${encodeURIComponent(l.symbol)}`}>Add to portfolio</Link>
            <Link className="btn ghost" href="/dashboard">Back to the dashboard</Link>
          </div>
        </section>
      );
    }
    return (
      <section className="errbox">
        <h1>{result.status === 429 ? "Too many lookups in a row" : result.status === 400 ? "That ticker doesn't look right" : "This brief isn't available"}</h1>
        <p>{result.message}</p>
        <Link className="btn" href="/dashboard">Back to the dashboard</Link>
      </section>
    );
  }

  const { company: c, metrics: m, scorecard, summary, strength, priceFactor } = result.data;
  const last = c.years[c.years.length - 1];
  const short = shortName(c.name);
  const sym = currencySymbol(c.currency);
  // The share price can be in another currency than the reports when no exchange rate is known for the pair.
  // It is then labelled in its own currency, and nothing that sets the price against profit is worked out.
  const priceMoney = c.priceCurrency ?? c.currency;
  const comparable = priceMoney === c.currency;
  const show = (id: (typeof prefs.hide)[number]) => !prefs.hide.includes(id);
  const cash = buildCash(c);
  const changes = buildChanges(c);
  const flags = buildFlags(c);
  const dividends = buildDividends(c);
  const payouts = buildPayouts(c);
  // Both are optional extras: they come back empty in demo mode or if the provider has no data.
  // One price history feeds the chart, the ups and downs and the P/E history.
  const [peers, history] = await Promise.all([
    show("peers") ? getPeers(c.symbol) : Promise.resolve([]),
    show("price") || show("ride") || show("pehist") ? getPriceHistory(c.symbol) : Promise.resolve(null),
  ]);
  // In the display currency, like every other figure on the page.
  const prices = history ? history.map((x) => ({ d: x.d, p: x.p * priceFactor })) : null;
  const ride = prices && show("ride") ? { fall: biggestFall(prices), range: yearRange(prices), growth: growthSince(prices) } : null;
  const peHistory = prices && show("pehist") && comparable ? buildPeHistory(c, prices, m.pe) : null;
  // The index is a way around the page, not a part of it, so it does not count here.
  const nothingShown = SECTIONS.filter((s) => s.where === "company" && s.id !== "index").every((s) => prefs.hide.includes(s.id));

  return (
    <>
      <RecordVisit symbol={c.symbol} name={c.name} />
      <header className="co-head">
        <span className="kicker">
          <Link href="/dashboard">Dashboard</Link> / {c.symbol}
        </span>
        <CompanyName name={c.name} website={c.about?.website} />
        <div className="facts">
          {c.sector ? <span>{[c.sector, c.industry].filter(Boolean).join(", ")}</span> : null}
          <span>Share price <b>{fmtPrice(c.price, priceMoney)}</b></span>
          <span><Term id="market-cap">Company value</Term> <b>{fmtMoney(c.marketCap, priceMoney)}</b></span>
          <span><Term id="fiscal-year">Latest report</Term> <b>{last.year}</b></span>
        </div>
        <div className="co-actions">
          <WatchButton symbol={c.symbol} name={c.name} price={c.price} currency={priceMoney} score={strength.score} label={strength.label} tone={strength.tone} />
          <Link className="btn sm ghost" href={`/compare?t=${encodeURIComponent(c.symbol)}`}>Compare with another company</Link>
          <Link className="btn sm ghost" href={`/portfolio?add=${encodeURIComponent(c.symbol)}`}>Add to portfolio</Link>
          <ShareButton symbol={c.symbol} name={c.name} />
          <PrintButton />
        </div>
        {peers.length ? (
          <div className="peers">
            <span>Similar companies</span>
            {peers.map((p) => (
              <Link key={p.symbol} className="chip" href={`/company/${encodeURIComponent(p.symbol)}`} title={p.name}>
                {p.symbol}
              </Link>
            ))}
            <Link className="peers-cmp" href={compareHref(c.symbol, peers)}>
              Compare all {Math.min(4, peers.length + 1)} side by side
            </Link>
          </div>
        ) : null}
        {c.note ? <p className="notice">{c.note}</p> : null}
        {c.source === "live" || c.convertedFrom ? (
          <p className="source">
            {c.source === "live" ? (
              <>
                Data provided by{" "}
                <a href="https://financialmodelingprep.com/" target="_blank" rel="noopener noreferrer">Financial Modeling Prep</a>.
                Figures come from the latest annual report and may lag the news.{" "}
              </>
            ) : null}
            {c.convertedFrom ? `Shown in ${c.currency}, converted from ${c.convertedFrom} at today's exchange rate.` : null}
          </p>
        ) : null}
      </header>

      {show("brief") ? (
        <section className="brief" id="sec-brief" data-sec="The brief">
          <span className="kicker">The brief</span>
          <p>{summary}</p>
        </section>
      ) : null}

      {prefs.on.includes("notes") ? <Notes symbol={c.symbol} name={c.name} /> : null}

      {show("about") && c.about ? (
        <section className="sec" id="sec-about" data-sec="About">
          <div className="sec-head">
            <h2>About {short}</h2>
            <p>What the company does, and a few facts about it.</p>
          </div>
          <About about={c.about} live={c.source === "live"} />
        </section>
      ) : null}

      {show("changes") && changes ? (
        <section className="sec" id="sec-changes" data-sec="What changed">
          <div className="sec-head">
            <h2>What changed since {changes.since}</h2>
            <p>The {changes.latest} annual report next to the one before it.</p>
          </div>
          <Changes view={changes} />
        </section>
      ) : null}

      {show("strength") ? (
        <section className="sec" id="sec-strength" data-sec="Buy strength">
          <div className="sec-head">
            <h2>Buy strength right now</h2>
            <p>One score out of 100 that rolls the six measures below together at today&apos;s share price.</p>
          </div>
          <BuyStrength strength={strength} price={c.price} year={last.year} currency={priceMoney} />
        </section>
      ) : null}

      {show("scorecard") ? (
        <section className="sec" id="sec-scorecard" data-sec="Scorecard">
          <div className="sec-head">
            <h2>Scorecard</h2>
            <p>Six measures from the latest annual report, each with a grade, a plain-English reading and a question to dig into. Point at or tap a title to see what it means.</p>
          </div>
          <ScoreCards items={scorecard} />
        </section>
      ) : null}

      {show("flags") ? (
        <section className="sec" id="sec-flags" data-sec="Warning signs">
          <div className="sec-head">
            <h2>Warning signs</h2>
            <p>Patterns across the last {c.years.length === 1 ? "year" : `${c.years.length} years`} that are easy to miss in a single report. Reasons to dig deeper, not verdicts.</p>
          </div>
          <Flags view={flags} />
        </section>
      ) : null}

      {show("price") && prices ? (
        <section className="sec" id="sec-price" data-sec="Share price">
          <div className="sec-head">
            <h2>Share price</h2>
            <p>What the market has paid for one share, day by day. Hover or tap the line for a date.</p>
          </div>
          <PriceChart points={prices} currency={priceMoney} name={short} />
        </section>
      ) : null}

      {ride && (ride.fall || ride.range || ride.growth) ? (
        <section className="sec" id="sec-ride" data-sec="Ups and downs">
          <div className="sec-head">
            <h2>Ups and downs</h2>
            <p>How rough the ride has been for someone holding the shares over the last few years.</p>
          </div>
          <Ride view={ride} currency={priceMoney} name={short} pays={!!dividends?.pays} converted={priceFactor !== 1} />
        </section>
      ) : null}

      {peHistory ? (
        <section className="sec" id="sec-pehist" data-sec="P/E history">
          <div className="sec-head">
            <h2>Price compared with profit, through the years</h2>
            <p>The P/E from the scorecard, worked out at the end of each financial year and again today.</p>
          </div>
          <PeHistory view={peHistory} currency={c.currency} />
        </section>
      ) : null}

      {show("cash") && cash ? (
        <section className="sec" id="sec-cash" data-sec="Profit vs cash">
          <div className="sec-head">
            <h2>Profit vs cash</h2>
            <p>Profit is worked out by accountants. Cash is what actually came in. Healthy businesses usually turn most of their profit into cash.</p>
          </div>
          <CashFlow view={cash} currency={c.currency} />
        </section>
      ) : null}

      {show("dividends") && (dividends || payouts) ? (
        <section className="sec" id="sec-dividends" data-sec="Dividends">
          <div className="sec-head">
            <h2>{payouts ? "Dividends and buybacks" : "Dividends"}</h2>
            <p>
              {payouts
                ? "The two ways a company hands cash to its shareholders: paying it out, or buying back its own shares. Worked out from its cash flow statement."
                : "Cash the company pays its shareholders each year, worked out from its cash flow statement."}
            </p>
          </div>
          {dividends ? <Dividends view={dividends} currency={c.currency} /> : null}
          {payouts ? <Payouts view={payouts} currency={c.currency} /> : null}
        </section>
      ) : null}

      {show("hundred") ? (
        <section className="sec" id="sec-hundred" data-sec="Where sales went">
          <div className="sec-head">
            <h2>Where {sym}100 of sales went</h2>
            <p>{last.year}, scaled so the whole year&apos;s sales equal {sym}100.</p>
          </div>
          <Hundred row={last} currency={c.currency} />
        </section>
      ) : null}

      {show("charts") ? (
        <section className="sec" id="sec-charts" data-sec="Charts">
          <div className="sec-head">
            <h2>{["", "One year", "Two years", "Three years", "Four years", "Five years"][c.years.length] ?? `${c.years.length} years`} of results</h2>
            <p>Hover or tap a bar for exact figures.</p>
          </div>
          <Charts years={c.years} currency={c.currency} />
        </section>
      ) : null}

      {show("whatif") && comparable ? (
        <section className="sec no-print" id="sec-whatif" data-sec="What if?">
          <div className="sec-head">
            <h2>What if?</h2>
            <p>Drag the assumptions and see what they imply. A way to learn what moves a valuation.</p>
          </div>
          <WhatIf
            name={short}
            revenue={last.revenue}
            price={c.price}
            shares={m.shares}
            currency={c.currency}
            base={{ growth: m.revenueGrowth ?? m.revenueCagr ?? 0.05, margin: m.netMargin ?? 0.1, multiple: m.pe ?? 20 }}
          />
        </section>
      ) : null}

      {nothingShown ? (
        <p className="status" style={{ marginTop: 0 }}>
          Every section is switched off. Turn some back on in <Link href="/settings">Settings</Link>.
        </p>
      ) : null}
      <Disclaimer />
      {show("index") ? <SectionIndex /> : null}
    </>
  );
}
