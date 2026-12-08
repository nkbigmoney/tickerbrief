import { z } from "zod";

/** Tickers: 1–10 chars, letters/digits plus "." or "-" (e.g. BRK.B, RDS-A). */
export const tickerSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9.\-]{0,9}$/, "Enter a ticker like AAPL or BRK.B");

export function parseTicker(input: unknown): string | null {
  const r = tickerSchema.safeParse(input);
  return r.success ? r.data : null;
}

export const guestNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(40, "Keep it under 40 characters")
  .regex(/^[\p{L}\p{N} .'\-]+$/u, "Letters, numbers and spaces only");
