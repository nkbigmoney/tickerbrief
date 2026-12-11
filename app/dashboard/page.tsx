import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { TickerSearch } from "@/components/TickerSearch";
import { Watchlist } from "@/components/Watchlist";
import { liveAvailable } from "@/lib/company";
import { DEMO } from "@/lib/demo-data";
import { getPrefs } from "@/lib/prefs-server";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  const live = await liveAvailable();
  const prefs = await getPrefs();
  const first = (prefs.name || (session.user.name ?? "")).split(" ")[0];

  return (
    <>
      <section className="dash">
        <span className="kicker">Dashboard</span>
        <h1>{first ? `Which company, ${first}?` : "Which company?"}</h1>
        <p className="lede">Search for a company by name or ticker and get its brief: what it earns, what it owes, and how the market prices it.</p>
        <TickerSearch showRecent={!prefs.hide.includes("recent")} />
        <p className="kbd-hint">Tip: press <kbd>/</kbd> on any page to jump back to this search.</p>
        <div className="kicker" style={{ marginTop: 6 }}>{live ? "Or start with" : "Available in demo mode"}</div>
        <div className="chips">
          {Object.values(DEMO).map((c) => (
            <Link key={c.symbol} className="chip" href={`/company/${c.symbol}`} title={c.name}>
              {c.symbol}
            </Link>
          ))}
        </div>
        <Watchlist />
        <p className="kbd-hint dash-learn">
          Still learning the words? Look one up in the <Link href="/glossary">glossary</Link>, or test yourself with the{" "}
          <Link href="/quiz">quiz</Link>.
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
