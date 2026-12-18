import Link from "next/link";
import { auth, signOut } from "@/auth";
import { CommandSearch } from "./CommandSearch";
import { SlashSearch } from "./SlashSearch";

/** The mark: a small chart inside a speech bubble, for "the numbers, in plain English". Follows the theme. */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path className="mark-bubble" d="M9 4.5H23A5.5 5.5 0 0 1 28.5 10V17.5A5.5 5.5 0 0 1 23 23H14.5L9.5 27.5V23H9A5.5 5.5 0 0 1 3.5 17.5V10A5.5 5.5 0 0 1 9 4.5Z" strokeWidth="1.5" strokeLinejoin="round" />
      <path className="mark-line" d="M8.5 18L12.5 14.2 15.8 16.2 20.5 10.8" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="mark-dot" cx="22.6" cy="9.6" r="2.4" />
    </svg>
  );
}

export async function Masthead() {
  const session = await auth();
  const user = session?.user;
  return (
    <header className="mast">
      <div className="mast-in">
        <Link href={user ? "/dashboard" : "/"} className="brand" aria-label={user ? "TickerBrief dashboard" : "TickerBrief home"}>
          <LogoMark />
          <span>Ticker<span className="brand-b">Brief</span></span>
        </Link>
        <nav className="mast-nav" aria-label="Main">
          {user ? (
            <>
              <Link href="/dashboard" className="navlink hide-xs">Dashboard</Link>
              <Link href="/compare" className="navlink">Compare</Link>
              <Link href="/portfolio" className="navlink">Portfolio</Link>
              <Link href="/glossary" className="navlink hide-sm">Glossary</Link>
              <Link href="/settings" className="navlink">Settings</Link>
            </>
          ) : (
            <>
              <a href="/#how" className="navlink hide-sm">How it works</a>
              <a href="/#samples" className="navlink hide-sm">Sample briefs</a>
              <Link href="/glossary" className="navlink hide-sm">Glossary</Link>
            </>
          )}
        </nav>
        <div className="mast-right">
          {user ? (
            <>
              <CommandSearch />
              <SlashSearch />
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
              <Link href="/signin" className="navlink">Log in</Link>
              <Link href="/signin" className="btn sm">Get started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
