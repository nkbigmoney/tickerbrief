import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { auth, githubEnabled, googleEnabled, guestEnabled, signIn } from "@/auth";
import { clientIp } from "@/lib/guard";
import { signinLimiter } from "@/lib/ratelimit";
import { guestNameSchema } from "@/lib/validate";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  name: "Enter a display name using letters, numbers and spaces (up to 40 characters).",
  rate: "Too many attempts. Wait a minute and try again.",
  default: "Sign-in did not go through. Please try again.",
};

async function guestAction(formData: FormData) {
  "use server";
  if (!signinLimiter(`signin:${await clientIp()}`).ok) redirect("/signin?error=rate");
  const parsed = guestNameSchema.safeParse(formData.get("name"));
  if (!parsed.success) redirect("/signin?error=name");
  try {
    await signIn("guest", { name: parsed.data, redirectTo: "/dashboard" });
  } catch (err) {
    if (err instanceof AuthError) redirect("/signin?error=default");
    throw err; // Next.js redirects are thrown; let them through
  }
}

async function oauthAction(formData: FormData) {
  "use server";
  if (!signinLimiter(`signin:${await clientIp()}`).ok) redirect("/signin?error=rate");
  const provider = formData.get("provider");
  if (provider !== "github" && provider !== "google") redirect("/signin?error=default");
  await signIn(provider as string, { redirectTo: "/dashboard" });
}

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if (session?.user) redirect("/dashboard");
  const { error } = await searchParams;
  const oauth = githubEnabled || googleEnabled;
  const none = !oauth && !guestEnabled;

  return (
    <div className="signin">
      <span className="kicker">Members&apos; entrance</span>
      <h1>Sign in</h1>
      <p className="sub">Signing in keeps lookups fair for everyone and lets us limit abuse of the data feed.</p>
      {error ? <div className="alert" role="alert">{ERRORS[error] ?? ERRORS.default}</div> : null}
      {none ? (
        <div className="alert" role="alert">
          No sign-in method is configured. Set <code>ENABLE_GUEST_LOGIN=true</code> or add GitHub/Google OAuth keys in
          your environment variables.
        </div>
      ) : null}

      {oauth ? (
        <form action={oauthAction} className="stack">
          {githubEnabled ? <button className="btn wide" name="provider" value="github">Continue with GitHub</button> : null}
          {googleEnabled ? <button className="btn ghost wide" name="provider" value="google">Continue with Google</button> : null}
        </form>
      ) : null}
      {oauth && guestEnabled ? <div className="or">or</div> : null}
      {guestEnabled ? (
        <form action={guestAction} className="stack">
          <div>
            <label className="lbl" htmlFor="name">Display name</label>
            <input className="input" id="name" name="name" required maxLength={40} autoComplete="nickname" placeholder="e.g. Sam from Econ" />
          </div>
          <button className={`btn wide${oauth ? " ghost" : ""}`} type="submit">Continue as guest</button>
        </form>
      ) : null}
      <p className="fine">
        Guest sessions store only the name you type, in an encrypted cookie that expires after 8 hours. No passwords are
        collected.
      </p>
    </div>
  );
}
