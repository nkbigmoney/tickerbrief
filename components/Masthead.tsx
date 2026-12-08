import Link from "next/link";
import { auth, signOut } from "@/auth";

export async function Masthead() {
  const session = await auth();
  const user = session?.user;
  return (
    <header className="mast">
      <div className="wrap mast-in">
        <Link href={user ? "/dashboard" : "/"} className="brand">
          Ticker<i>Brief</i>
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
