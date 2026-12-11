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
  if (a >= 1e12) return `${sign}${sym}${(a / 1e12).toFixed(2)}T${suffix}`;
  if (a >= 1e9) return `${sign}${sym}${(a / 1e9).toFixed(1)}B${suffix}`;
  if (a >= 1e6) return `${sign}${sym}${(a / 1e6).toFixed(1)}M${suffix}`;
  const cents = Number.isInteger(+a.toFixed(2)) ? 0 : 2;
  return `${sign}${sym}${a.toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: 2 })}${suffix}`;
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
  return `${(n * 100).toFixed(digits)}%`;
}

export function fmtX(n: number | null, digits = 1): string {
  if (n === null || !Number.isFinite(n)) return "n/a";
  return `${n.toFixed(digits)}×`;
}
