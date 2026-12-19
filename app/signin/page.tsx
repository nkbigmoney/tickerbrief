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
  OAuthCallbackError: "That sign-in was cancelled or didn't finish. Try again.",
  AccessDenied: "That account can't sign in here.",
  MissingCSRF: "This page was open too long. Try signing in again.",
  Configuration: "Sign-in isn't set up correctly on this site right now. Try again later.",
  default: "Sign-in did not go through. Please try again.",
};

/**
 * Where to go after signing in: the page that sent the visitor here, when it is one of this site's own
 * signed-in pages. Only the path and query are kept, so a crafted link can never send anyone to another site.
 */
function nextPath(raw: unknown): string {
  if (typeof raw !== "string" || !raw || raw.length > 500) return "/dashboard";
  try {
    const u = new URL(raw, "http://internal");
    return /^\/(dashboard|company|compare|portfolio|settings)(\/|$)/.test(u.pathname) ? u.pathname + u.search : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

/** The sign-in page again with an error, still remembering where the visitor was headed. */
const retry = (error: string, next: string) => `/signin?error=${error}${next === "/dashboard" ? "" : `&callbackUrl=${encodeURIComponent(next)}`}`;

/** Google's own "G" mark, unchanged, as its sign-in guidelines ask. */
function GoogleMark() {
  return (
    <svg className="btn-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg className="btn-mark" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

async function guestAction(formData: FormData) {
  "use server";
  const next = nextPath(formData.get("next"));
  if (!signinLimiter(`signin:${await clientIp()}`).ok) redirect(retry("rate", next));
  const parsed = guestNameSchema.safeParse(formData.get("name"));
  if (!parsed.success) redirect(retry("name", next));
  try {
    await signIn("guest", { name: parsed.data, redirectTo: next });
  } catch (err) {
    if (err instanceof AuthError) redirect(retry("default", next));
    throw err; // Next.js redirects are thrown; let them through
  }
}

async function oauthAction(formData: FormData) {
  "use server";
  const next = nextPath(formData.get("next"));
  if (!signinLimiter(`signin:${await clientIp()}`).ok) redirect(retry("rate", next));
  const provider = formData.get("provider");
  if (provider !== "github" && provider !== "google") redirect(retry("default", next));
  await signIn(provider as string, { redirectTo: next });
}

type Search = { error?: string | string[]; callbackUrl?: string | string[] };

export default async function SignIn({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await auth();
  const query = await searchParams;
  const next = nextPath(query.callbackUrl);
  if (session?.user) redirect(next);
  const error = typeof query.error === "string" ? query.error : query.error ? "default" : undefined;
  // Looked up as an own key only: "?error=constructor" must not reach for something built into every object.
  const problem = error ? (Object.prototype.hasOwnProperty.call(ERRORS, error) ? ERRORS[error] : ERRORS.default) : null;
  const oauth = githubEnabled || googleEnabled;
  const none = !oauth && !guestEnabled;
  const via = [googleEnabled ? "Google" : null, githubEnabled ? "GitHub" : null].filter(Boolean).join(" or ");

  return (
    <div className="signin">
      <h1>Sign in to TickerBrief</h1>
      <p className="sub">Signing in keeps lookups fair for everyone and lets us limit abuse of the data feed.</p>
      {problem ? <div className="alert" role="alert">{problem}</div> : null}
      {none ? (
        <div className="alert" role="alert">
          No sign-in method is configured. Set <code>ENABLE_GUEST_LOGIN=true</code> or add GitHub/Google OAuth keys in
          your environment variables.
        </div>
      ) : null}

      {oauth ? (
        <form action={oauthAction} className="stack">
          <input type="hidden" name="next" value={next} />
          {googleEnabled ? (
            <button className="btn wide" name="provider" value="google">
              <GoogleMark />
              Continue with Google
            </button>
          ) : null}
          {githubEnabled ? (
            <button className={`btn wide${googleEnabled ? " ghost" : ""}`} name="provider" value="github">
              <GitHubMark />
              Continue with GitHub
            </button>
          ) : null}
        </form>
      ) : null}
      {oauth && guestEnabled ? <div className="or">or</div> : null}
      {guestEnabled ? (
        <form action={guestAction} className="stack">
          <input type="hidden" name="next" value={next} />
          <div>
            <label className="lbl" htmlFor="name">Display name</label>
            <input className="input" id="name" name="name" required maxLength={40} autoComplete="nickname" placeholder="e.g. Sam" />
          </div>
          <button className={`btn wide${oauth ? " ghost" : ""}`} type="submit">Continue as guest</button>
        </form>
      ) : null}
      <p className="fine">
        {oauth
          ? `Signing in with ${via} shares your name and email address with TickerBrief. Only your name and an account ID are kept, in an encrypted cookie that expires after 8 hours.`
          : "A guest session keeps only the name you type, in an encrypted cookie that expires after 8 hours."}{" "}
        {oauth && guestEnabled ? "A guest session keeps just the name you type. " : ""}
        No passwords are collected and no account is stored on a server. <a href="/privacy">Privacy</a>
      </p>
    </div>
  );
}
