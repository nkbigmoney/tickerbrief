"use client";

import { useRef, useState } from "react";
import { BACKUP_MAX_BYTES, backupFileName, buildBackup, describeBackup, parseBackup, type Backup } from "@/lib/backup";
import { readHoldings, writeHoldings } from "@/lib/holdings";
import { readNotes, writeNotes } from "@/lib/notes";
import type { Prefs } from "@/lib/prefs";
import { fmtDay } from "@/lib/prices";
import { readRecent, writeRecent } from "@/lib/recent";
import { readWatchlist, writeWatchlist } from "@/lib/watchlist";

/**
 * Download everything this browser holds for TickerBrief as one file, or load such a file back.
 * The file goes straight from the browser to the user's own device and back. Nothing is uploaded.
 */
export function BackupPanel({ prefs, onRestore }: { prefs: Prefs; onRestore: (p: Prefs) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function download() {
    const text = buildBackup({ prefs, holdings: readHoldings(), watchlist: readWatchlist(), recent: readRecent(), notes: readNotes() });
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg({ ok: true, text: "Backup downloaded. Keep the file somewhere you will find it again." });
  }

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be chosen again
    setPending(null);
    if (!file) return;
    if (file.size > BACKUP_MAX_BYTES) return setMsg({ ok: false, text: "That file is too large to be a TickerBrief backup." });
    const parsed = parseBackup(await file.text().catch(() => ""));
    if (!parsed.ok) return setMsg({ ok: false, text: parsed.error });
    setMsg(null);
    setPending(parsed.backup);
  }

  function restore() {
    if (!pending) return;
    writeHoldings(pending.holdings);
    writeWatchlist(pending.watchlist);
    writeRecent(pending.recent);
    if (pending.notes) writeNotes(pending.notes);
    if (pending.prefs) onRestore(pending.prefs);
    setPending(null);
    setMsg({ ok: true, text: "Restored. Your portfolio, watchlist, notes and settings now match the backup." });
  }

  return (
    <section className="set">
      <div className="set-head">
        <h2>Back up or move to another device</h2>
        <p>
          Your portfolio, watchlist, notes and settings live in this browser only. Download them as one small file, then load
          that file on another phone or computer to pick up where you left off. The file never goes to TickerBrief.
        </p>
      </div>
      <div className="backup-actions">
        <button className="btn" type="button" onClick={download}>Download a backup</button>
        <button className="btn ghost" type="button" onClick={() => input.current?.click()}>Restore from a backup</button>
        <input ref={input} className="sr" type="file" accept=".json,application/json" onChange={choose} tabIndex={-1} aria-label="Choose a backup file" />
      </div>
      {pending ? (
        <div className="backup-confirm" role="group" aria-label="Confirm restoring the backup">
          <p>
            This backup{pending.savedAt ? ` from ${fmtDay(pending.savedAt.slice(0, 10))}` : ""} has <b>{describeBackup(pending)}</b>. Restoring replaces
            what is in this browser now.
          </p>
          <div className="backup-actions">
            <button className="btn sm" type="button" onClick={restore}>Restore and replace</button>
            <button className="btn sm ghost" type="button" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      ) : null}
      <p className={msg?.ok ? "set-ok" : "err"} role="status">{msg?.text ?? ""}</p>
    </section>
  );
}
