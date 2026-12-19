/**
 * A visitor's own Financial Modeling Prep key, if they choose to add one in Settings.
 * It is kept in a cookie the page's scripts cannot read, and is used only on the server
 * to fetch that visitor's data. It is never saved against an account, logged, or put in a backup.
 * It is part of the address of each data request, and the server's cache of answers keeps those
 * addresses for as long as it keeps the answers (up to a day).
 */
export const KEY_COOKIE = "tb_fmpkey";
export const KEY_MAX_AGE = 60 * 60 * 24 * 365;

/** The key with stray spaces removed, or null when it cannot be a real key. */
export function cleanKey(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const key = raw.trim();
  return /^[A-Za-z0-9]{20,64}$/.test(key) ? key : null;
}

/** Enough of the key to recognise it by, and no more. */
export function maskKey(key: string): string {
  return `••••${key.slice(-4)}`;
}
