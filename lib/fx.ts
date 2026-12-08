import "server-only";
import { FALLBACK_RATES, type Rates } from "./currency";

/**
 * Daily reference exchange rates from Frankfurter (European Central Bank data, no key needed).
 * Cached for 12 hours. If the service is unreachable the built-in approximate rates are used instead.
 */
export async function getRates(): Promise<Rates> {
  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=USD", {
      next: { revalidate: 60 * 60 * 12 },
      signal: AbortSignal.timeout(4000),
      headers: { accept: "application/json" },
    });
    if (!res.ok) return FALLBACK_RATES;
    const json: unknown = await res.json();
    const raw = typeof json === "object" && json !== null ? (json as { rates?: unknown }).rates : null;
    if (typeof raw !== "object" || raw === null) return FALLBACK_RATES;
    const live: Rates = {};
    for (const [code, v] of Object.entries(raw)) {
      if (/^[A-Z]{3}$/.test(code) && typeof v === "number" && Number.isFinite(v) && v > 0) live[code] = v;
    }
    return { ...FALLBACK_RATES, ...live, USD: 1 };
  } catch {
    return FALLBACK_RATES;
  }
}
