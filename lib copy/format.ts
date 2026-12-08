export function fmtMoney(n: number, currency = "USD"): string {
  if (!Number.isFinite(n)) return "n/a";
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  const sym = currency === "USD" ? "$" : "";
  const suffix = currency === "USD" ? "" : ` ${currency}`;
  if (a >= 1e12) return `${sign}${sym}${(a / 1e12).toFixed(2)}T${suffix}`;
  if (a >= 1e9) return `${sign}${sym}${(a / 1e9).toFixed(1)}B${suffix}`;
  if (a >= 1e6) return `${sign}${sym}${(a / 1e6).toFixed(1)}M${suffix}`;
  return `${sign}${sym}${a.toLocaleString("en-US", { maximumFractionDigits: 2 })}${suffix}`;
}

export function fmtPct(n: number | null, digits = 1): string {
  if (n === null || !Number.isFinite(n)) return "n/a";
  return `${(n * 100).toFixed(digits)}%`;
}

export function fmtX(n: number | null, digits = 1): string {
  if (n === null || !Number.isFinite(n)) return "n/a";
  return `${n.toFixed(digits)}×`;
}
