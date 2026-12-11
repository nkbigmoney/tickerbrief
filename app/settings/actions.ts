"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { checkKey } from "@/lib/company";
import { keyLimiter } from "@/lib/ratelimit";
import { cleanKey, KEY_COOKIE, KEY_MAX_AGE, maskKey } from "@/lib/userkey";

export type KeyResult = { ok: boolean; text: string; saved: string | null };

/** Try the visitor's own data key once and, if the provider accepts it, keep it in a cookie scripts cannot read. */
export async function saveDataKey(raw: string): Promise<KeyResult> {
  const session = await auth();
  if (!session?.user) return { ok: false, text: "Sign in first.", saved: null };
  if (!keyLimiter(`key:${session.user.email ?? session.user.id ?? "anon"}`).ok) return { ok: false, text: "Too many tries. Wait a minute and try again.", saved: null };

  const key = cleanKey(raw);
  if (!key) return { ok: false, text: "That does not look like a Financial Modeling Prep key. It is a run of letters and numbers with no spaces.", saved: null };

  const verdict = await checkKey(key);
  if (verdict === "rejected") return { ok: false, text: "Financial Modeling Prep did not accept that key. Copy it again from your dashboard there.", saved: null };
  if (verdict === "down") return { ok: false, text: "The key could not be checked just now. Try again in a minute.", saved: null };

  (await cookies()).set(KEY_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: KEY_MAX_AGE,
  });
  const saved = maskKey(key);
  return verdict === "limit"
    ? { ok: true, text: `Saved ${saved}. It has already reached its limit for today, so it will start working tomorrow.`, saved }
    : { ok: true, text: `Saved ${saved}. Your lookups now use your own key.`, saved };
}

export async function removeDataKey(): Promise<KeyResult> {
  const session = await auth();
  if (!session?.user) return { ok: false, text: "Sign in first.", saved: null };
  (await cookies()).delete(KEY_COOKIE);
  return { ok: true, text: "Removed. Your lookups use the site's key again.", saved: null };
}
