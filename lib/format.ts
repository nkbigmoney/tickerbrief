const SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", JPY: "¥", INR: "₹", CAD: "C$", AUD: "A$", CNY: "CN¥", HKD: "HK$", SGD: "S$",
  MXN: "MX$", BRL: "R$", KRW: "₩", CHF: "CHF ",
};
/** Currencies normally written without cents. */
const WHOLE = new Set(["JPY", "KRW"]);

/** The sign written in front of an amount: "$", "€", or the code and a space for anything unlisted. */
export function currencySymbol(currency = "USD"): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

/** Large amounts, shortened: $391.0B, €3.54T. */
export function fmtMoney(n: number, currency = "USD"): string {
  if (!Number.isFinite(n)) return "n/a";
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  const sym = SYMBOLS[currency] ?? "";
  const suffix = currency in SYMBOLS ? "" : ` ${currency}`;
  // The cut-offs sit where rounding would otherwise print "1000.0B" or "1000.0M".
  if (a >= 999.95e9) return `${sign}${sym}${(a / 1e12).toFixed(2)}T${suffix}`;
  if (a >= 999.95e6) return `${sign}${sym}${(a / 1e9).toFixed(1)}B${suffix}`;
  if (a >= 1e6) return `${sign}${sym}${(a / 1e6).toFixed(1)}M${suffix}`;
  // Yen and won have no cents, so a converted amount never shows a fraction.
  const whole = WHOLE.has(currency);
  const cents = whole || Number.isInteger(+a.toFixed(2)) ? 0 : 2;
  return `${sign}${sym}${a.toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: whole ? 0 : 2 })}${suffix}`;
}

/** A share price, in full: $230.00, ¥36,950. */
export function fmtPrice(n: number, currency = "USD"): string {
  if (!Number.isFinite(n)) return "n/a";
  const digits = WHOLE.has(currency) ? 0 : 2;
  const body = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${n < 0 ? "-" : ""}${currencySymbol(currency)}${body}`;
}

export function fmtPct(n: number | null, digits = 1): string {
  if (n === null || !Number.isFinite(n)) return "n/a";
  const s = (n * 100).toFixed(digits);
  // A tiny negative rounds to "-0.0": show it as plain zero.
  return `${Number(s) === 0 ? s.replace("-", "") : s}%`;
}

/**
 * The unit a chart of money should be drawn in, from the biggest figure on it. A small company's sales
 * are millions, and Apple's in yen are trillions: neither fits a chart that is always in billions.
 */
export function moneyScale(values: number[]): { unit: number; word: string } {
  const top = Math.max(0, ...values.filter((v) => Number.isFinite(v)).map(Math.abs));
  if (top >= 1e12) return { unit: 1e12, word: "trillions" };
  if (top >= 1e9) return { unit: 1e9, word: "billions" };
  if (top >= 1e6) return { unit: 1e6, word: "millions" };
  return { unit: 1e3, word: "thousands" };
}

/** A tick on a money axis: "$200", "-$1.5". The sign goes in front of the currency sign. */
export function fmtTick(v: number, sym: string): string {
  return `${v < 0 ? "-" : ""}${sym}${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/** A count of shares: 15.20B, 17.5M, 950,000. Most companies have far fewer than a billion. */
export function fmtCount(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  if (a >= 999.95e6) return `${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  return Math.round(n).toLocaleString("en-US");
}

/** A slice of a whole, to the nearest percent. A real but tiny slice reads "under 1%", never "0%". */
export function fmtShare(n: number): string {
  return n > 0 && n < 0.005 ? "under 1%" : fmtPct(n, 0);
}

export function fmtX(n: number | null, digits = 1): string {
  if (n === null || !Number.isFinite(n)) return "n/a";
  return `${n.toFixed(digits)}×`;
}

/** A name as an owner: "Apple's", and "McDonald's" stays as it is. */
export const owned = (name: string): string => (/['’]s$/i.test(name) ? name : `${name}'s`);

/** "A", "A and B", "A, B and C" (or with "or"). */
export const joinWords = (xs: string[], word: "and" | "or" = "and"): string =>
  xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${word} ${xs[xs.length - 1]}`;

/** "1 second", "12 seconds". */
export const seconds = (n: number): string => `${n} second${n === 1 ? "" : "s"}`;
