import Link from "next/link";
import { auth, signOut } from "@/auth";

export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#f7f8f8" />
      <path d="M7 24.5h18" stroke="#08090a" strokeOpacity=".3" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 19.5l4.5-4.5 4 3 5-6.5" fill="none" stroke="#08090a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="10" r="2.7" fill="#2fa86d" />
    </svg>
  );
}

export async function Masthead() {
  const session = await auth();
  const user = session?.user;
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
              <span className="who">{user.name ?? user.email ?? "Signed in"}</span>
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
              <Link href="/signin" className="navlink">Log in</Link>
              <Link href="/signin" className="btn sm">Get started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
