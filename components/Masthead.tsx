import Link from "next/link";
import { auth, signOut } from "@/auth";
import { getPrefs } from "@/lib/prefs-server";
import { ThemeToggle } from "./ThemeToggle";

export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect className="mark-tile" width="32" height="32" rx="8" fill="#f7f8f8" />
      <path className="mark-ink" d="M7 24.5h18" stroke="#08090a" strokeOpacity=".3" strokeWidth="1.5" strokeLinecap="round" />
      <path className="mark-ink" d="M7 19.5l4.5-4.5 4 3 5-6.5" fill="none" stroke="#08090a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="10" r="2.7" fill="#2fa86d" />
    </svg>
  );
}

export async function Masthead() {
  const session = await auth();
  const user = session?.user;
  const prefs = await getPrefs();
  return (
    <header className="mast">
      <div className="wrap mast-in">
        <Link href={user ? "/dashboard" : "/"} className="brand">
          <LogoMark />
          <span>TickerBrief</span>
        </Link>
        <nav className="mast-right">
          {user ? (
            <>
              <Link href="/dashboard" className="navlink">Dashboard</Link>
              <Link href="/compare" className="navlink">Compare</Link>
              <Link href="/portfolio" className="navlink">Portfolio</Link>
              <Link href="/settings" className="iconbtn" aria-label="Settings" title="Settings">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
              </Link>
              <span className="who">{prefs.name || (user.name ?? user.email ?? "Signed in")}</span>
              <ThemeToggle initial={prefs.theme} />
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button className="btn sm ghost" type="submit">Sign out</button>
              </form>
            </>
          ) : (
            <>
              <a href="/#how" className="navlink hide-sm">How it works</a>
              <ThemeToggle initial={prefs.theme} />
              <Link href="/signin" className="navlink">Log in</Link>
              <Link href="/signin" className="btn sm">Get started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
