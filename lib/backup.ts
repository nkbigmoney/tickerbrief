import { cleanHoldings, type Holding } from "./holdings";
import { cleanNotes, type Note } from "./notes";
import { parsePrefs, type Prefs } from "./prefs";
import { cleanRecent, type RecentItem } from "./recent";
import { cleanWatchlist, type WatchItem } from "./watchlist";

/**
 * Everything TickerBrief keeps in the browser, as one small file the user can download
 * and load again in another browser or on another device. Nothing is uploaded anywhere.
 */
export type Backup = {
  /** When the file was made, as an ISO date and time. Null if the file does not say. */
  savedAt: string | null;
  /** Null when the file carries no settings. */
  prefs: Prefs | null;
  holdings: Holding[];
  watchlist: WatchItem[];
  recent: RecentItem[];
  /** Null when the file is from before notes existed, so restoring it leaves the notes alone. */
  notes: Note[] | null;
};

/** A backup is a few kilobytes, more with long notes (200 notes of 2,000 characters is under 2 MB). Anything bigger is some other file. */
export const BACKUP_MAX_BYTES = 2_000_000;
const VERSION = 1;

export function backupFileName(now = new Date()): string {
  return `tickerbrief-backup-${now.toISOString().slice(0, 10)}.json`;
}

export function buildBackup(parts: Omit<Backup, "savedAt">, now = new Date()): string {
  return JSON.stringify({ app: "tickerbrief", version: VERSION, savedAt: now.toISOString(), prefs: parts.prefs, holdings: parts.holdings, watchlist: parts.watchlist, recent: parts.recent, notes: parts.notes }, null, 2);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Reads a backup file. Every list goes through the same checks as data read from storage,
 * so a damaged or hand-edited file can only ever restore well-formed entries.
 */
export function parseBackup(text: string): { ok: true; backup: Backup } | { ok: false; error: string } {
  const wrong = "That file is not a TickerBrief backup. Choose the .json file downloaded from this page.";
  if (text.length > BACKUP_MAX_BYTES) return { ok: false, error: "That file is too large to be a TickerBrief backup." };
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return { ok: false, error: wrong };
  }
  if (!isObject(v) || v.app !== "tickerbrief") return { ok: false, error: wrong };
  if (typeof v.version !== "number" || v.version < 1) return { ok: false, error: wrong };
  if (v.version > VERSION) return { ok: false, error: "That backup was made by a newer version of TickerBrief than this one." };

  const backup: Backup = {
    savedAt: typeof v.savedAt === "string" && !Number.isNaN(Date.parse(v.savedAt)) ? new Date(v.savedAt).toISOString() : null,
    prefs: isObject(v.prefs) ? parsePrefs(JSON.stringify(v.prefs)) : null,
    holdings: cleanHoldings(v.holdings),
    watchlist: cleanWatchlist(v.watchlist),
    recent: cleanRecent(v.recent),
    notes: Array.isArray(v.notes) ? cleanNotes(v.notes) : null,
  };
  if (!backup.prefs && !backup.holdings.length && !backup.watchlist.length && !backup.recent.length && !backup.notes?.length) {
    return { ok: false, error: "That backup has nothing in it to restore." };
  }
  return { ok: true, backup };
}

/** "3 holdings, 12 watchlist companies and your settings". */
export function describeBackup(b: Backup): string {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const parts: string[] = [];
  if (b.holdings.length) parts.push(n(b.holdings.length, "holding", "holdings"));
  if (b.watchlist.length) parts.push(n(b.watchlist.length, "watchlist company", "watchlist companies"));
  if (b.recent.length) parts.push(n(b.recent.length, "recently viewed company", "recently viewed companies"));
  if (b.notes?.length) parts.push(n(b.notes.length, "note", "notes"));
  if (b.prefs) parts.push("your settings");
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
