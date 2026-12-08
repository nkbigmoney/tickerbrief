import Link from "next/link";
import { auth, signOut } from "@/auth";

export async function Masthead() {
  const session = await auth();
  const user = session?.user;
  return (
    <header className="mast">
      <div className="wrap mast-in">
        <Link href={user ? "/dashboard" : "/"} className="brand">
          <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#1c1a16" />
            <path d="M7 24.5h18" stroke="#f3efe4" strokeOpacity=".35" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M7 19.5l4.5-4.5 4 3 5-6.5" fill="none" stroke="#f3efe4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="24" cy="10" r="2.6" fill="#4f9a7b" />
          </svg>
          <span>Ticker<i>Brief</i></span>
        </Link>
        <div className="mast-right">
          {user ? (
            <>
              <span className="who">{user.name ?? user.email ?? "Signed in"}</span>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button className="linkbtn" type="submit">Sign out</button>
              </form>
            </>
          ) : (
            <Link href="/signin">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
