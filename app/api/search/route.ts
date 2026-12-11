import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { liveAvailable, searchCompanies } from "@/lib/company";
import { DEMO } from "@/lib/demo-data";
import { POPULAR } from "@/lib/popular";
import { searchLimiter } from "@/lib/ratelimit";
import { cleanQuery, mergeSuggestions, rankLocal } from "@/lib/search";

export const dynamic = "force-dynamic";

const DEMO_LIST = Object.values(DEMO).map((c) => [c.symbol, c.name] as const);

/** Suggestions for the search box. Signed-in users only; the market-data key never leaves the server. */
export async function GET(req: Request) {
  const headers: Record<string, string> = { "Cache-Control": "private, no-store" };
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers });

  const q = cleanQuery(new URL(req.url).searchParams.get("q"));
  if (!q) return NextResponse.json({ results: [] }, { headers });

  const limit = searchLimiter(`u:${session.user.email ?? session.user.id ?? "anon"}`);
  if (!limit.ok) {
    headers["Retry-After"] = String(limit.retryAfterSec);
    return NextResponse.json({ error: "Too many searches. Slow down a little." }, { status: 429, headers });
  }

  // Demo mode only covers the sample companies, so only suggest those.
  if (!(await liveAvailable())) return NextResponse.json({ results: rankLocal(q, DEMO_LIST) }, { headers });

  const local = rankLocal(q, POPULAR);
  // Only ask the provider when the built-in list comes up short, to protect the daily quota.
  const remote = local.length < 5 && q.length >= 2 ? await searchCompanies(q) : [];
  return NextResponse.json({ results: mergeSuggestions(local, remote) }, { headers });
}
