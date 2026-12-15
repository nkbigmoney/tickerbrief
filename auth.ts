import NextAuth, { type NextAuthConfig } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { guestNameSchema } from "@/lib/validate";

const isProd = process.env.NODE_ENV === "production";

// The secret encrypts session cookies. In production it must be a real, private value:
// refuse to start with a missing, short or example secret rather than run with forgeable sessions.
const rawSecret = (process.env.AUTH_SECRET ?? "").trim();
const secretOk = rawSecret.length >= 32 && !rawSecret.startsWith("replace_me");
if (isProd && !secretOk) {
  throw new Error(
    "[TickerBrief] AUTH_SECRET is missing, shorter than 32 characters, or still the example value. " +
      "Set it to a long random string (see README: Settings), then build again.",
  );
}
// Development only: lets `npm run dev` work before any setup. Never used in production (see the check above).
const DEV_ONLY_SECRET = "tickerbrief-local-development-only-secret";

export const githubEnabled = Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET);
export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
// Guest sign-in is opt-in. In development it also switches on when nothing at all is configured.
export const guestEnabled =
  process.env.ENABLE_GUEST_LOGIN === "true" ||
  (!isProd && process.env.ENABLE_GUEST_LOGIN === undefined && !githubEnabled && !googleEnabled);

const providers: Provider[] = [];
if (googleEnabled) providers.push(Google);
if (githubEnabled) providers.push(GitHub);
if (guestEnabled) {
  providers.push(
    Credentials({
      id: "guest",
      name: "Guest",
      credentials: { name: { label: "Display name", type: "text" } },
      authorize(credentials) {
        const parsed = guestNameSchema.safeParse(credentials?.name);
        if (!parsed.success) return null;
        return { id: `guest_${crypto.randomUUID()}`, name: parsed.data };
      },
    }),
  );
}

const PROTECTED = /^\/(dashboard|company|compare|portfolio|settings|api\/company|api\/search)(\/|$)/;

export const config: NextAuthConfig = {
  providers,
  secret: secretOk ? rawSecret : DEV_ONLY_SECRET,
  // Sessions are signed, encrypted JWTs in an httpOnly, SameSite=Lax cookie (Secure on HTTPS).
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    // The cookie keeps only what the app uses: the account's ID and display name.
    // Google and GitHub also send an email address and a profile photo; those are dropped here.
    jwt({ token }) {
      delete token.email;
      delete token.picture;
      return token;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (!PROTECTED.test(pathname) || auth?.user) return true;
      if (pathname.startsWith("/api/")) {
        return Response.json({ error: "Sign in required." }, { status: 401 });
      }
      return false; // redirects to /signin
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(config);
