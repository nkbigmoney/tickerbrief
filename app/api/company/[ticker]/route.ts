import { NextResponse } from "next/server";
import { guardedLookup } from "@/lib/guard";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await ctx.params;
  const result = await guardedLookup(ticker);
  const headers: Record<string, string> = { "Cache-Control": "private, no-store" };
  if (!result.ok) {
    if (result.retryAfterSec) headers["Retry-After"] = String(result.retryAfterSec);
    return NextResponse.json({ error: result.message, ...(result.listing ? { listing: result.listing } : {}) }, { status: result.status, headers });
  }
  return NextResponse.json(result.data, { headers });
}
