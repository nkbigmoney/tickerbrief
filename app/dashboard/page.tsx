import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { Movers } from "@/components/Movers";
import { NotesList } from "@/components/NotesList";
import { TickerSearch } from "@/components/TickerSearch";
import { Watchlist } from "@/components/Watchlist";
import { getMovers, liveAvailable } from "@/lib/company";
import { fxFactor } from "@/lib/currency";
import { getRates } from "@/lib/fx";
import { DEMO } from "@/lib/demo-data";
import { getPrefs } from "@/lib/prefs-server";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  const live = await liveAvailable();
  const prefs = await getPrefs();
  const first = (prefs.name || (session.user.name ?? "")).split(" ")[0];
  const movers = prefs.hide.includes("movers") ? null : await getMovers();
  // The lists are in US dollars; show them in the currency picked in Settings.
  const factor = movers && prefs.currency !== "USD" ? fxFactor("USD", prefs.currency, await getRates()) : 1;

  return (
    <>
      <section className="dash">
        <h1>{first ? `Which company, ${first}?` : "Which company?"}</h1>
        <p className="lede">Search for a company by name or ticker and get its brief: what it earns, what it owes, and how the market prices it.</p>
        <TickerSearch showRecent={!prefs.hide.includes("recent")} />
        <p className="kbd-hint">Tip: press <kbd>⌘K</kbd> (<kbd>Ctrl K</kbd> on Windows) on any page to search from there.</p>
        <div className="kicker" style={{ marginTop: 6 }}>{live ? "Or start with" : "Available in demo mode"}</div>
        <div className="chips">
          {Object.values(DEMO).map((c) => (
            <Link key={c.symbol} className="chip" href={`/company/${c.symbol}`} title={c.name}>
              {c.symbol}
            </Link>
          ))}
        </div>
        <Watchlist />
        {movers ? <Movers movers={movers} currency={factor === null ? "USD" : prefs.currency} factor={factor ?? 1} /> : null}
        {prefs.on.includes("notes") ? <NotesList /> : null}
        <p className="kbd-hint dash-learn">
          Still learning the words? Look one up in the <Link href="/glossary">glossary</Link>.
        </p>
        <p className="status">
          {live ? (
            <>Live data is on. Statements come from Financial Modeling Prep and are cached for six hours.</>
          ) : (
            <>
              Demo mode: no market-data key is set, so only the four sample companies above work. Add your own free key in{" "}
              <Link href="/settings">Settings</Link> to look up any public company.
            </>
          )}
        </p>
      </section>
      <Disclaimer />
    </>
  );
}
