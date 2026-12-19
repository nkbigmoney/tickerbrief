"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeDataKey, saveDataKey, type KeyResult } from "@/app/settings/actions";

/**
 * Optional: use your own Financial Modeling Prep key instead of the one the site shares between everyone.
 * `saved` is the masked key ("••••abcd") when one is already stored, never the key itself.
 */
export function DataKeyPanel({ saved }: { saved: string | null }) {
  const router = useRouter();
  const [current, setCurrent] = useState(saved);
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();

  const run = (job: () => Promise<KeyResult>) =>
    start(async () => {
      try {
        const r = await job();
        setMsg({ ok: r.ok, text: r.text });
        if (r.ok) {
          setCurrent(r.saved);
          setValue("");
          router.refresh();
        }
      } catch {
        setMsg({ ok: false, text: "That did not go through. Try again." });
      }
    });

  return (
    <section className="set">
      <div className="set-head">
        <h2>Your own data key</h2>
        <p>
          Optional. Everyone on TickerBrief shares one free allowance of company lookups a day. Add your own free key from{" "}
          <a href="https://site.financialmodelingprep.com/developer/docs" target="_blank" rel="noopener noreferrer">Financial Modeling Prep</a>{" "}
          and your lookups come out of your own allowance instead.
        </p>
      </div>
      {current && (
        <p className="set-key-now">
          Using your key <code>{current}</code>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => run(removeDataKey)}>
            Remove it
          </button>
        </p>
      )}
      <form
        className="set-name"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveDataKey(value));
        }}
      >
        <input
          className="input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          maxLength={80}
          aria-label="Financial Modeling Prep key"
          placeholder={current ? "Paste a different key" : "Paste your key"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="btn" disabled={busy || value.trim() === ""}>
          {busy ? "Checking…" : "Save key"}
        </button>
      </form>
      <p className={msg && !msg.ok ? "err" : "set-ok"} role="status">
        {msg?.text ?? ""}
      </p>
      <div className="set-key-how">
        <h3>How to get a key</h3>
        <ol className="set-steps">
          <li>
            Go to{" "}
            <a href="https://site.financialmodelingprep.com/developer/docs" target="_blank" rel="noopener noreferrer">financialmodelingprep.com</a>{" "}
            and press <b>Sign Up</b>. The free plan needs an email address and no card.
          </li>
          <li>Confirm your email if it asks you to, then sign in.</li>
          <li>
            Open your <b>Dashboard</b> there. Your key is the long run of letters and numbers under <b>API Keys</b>.
          </li>
          <li>Copy it, paste it into the box above and press <b>Save key</b>.</li>
        </ol>
        <p className="set-key-note">
          The free plan gives 250 requests a day. Opening a company you have not looked at recently uses about five, and a fund uses one, so that is
          roughly 50 companies a day. The count starts again each day.
        </p>
      </div>
      <p className="set-key-note">
        The key is tried once when you save it, then kept in this browser in a form the page cannot read back. It is sent to TickerBrief only to fetch
        your data. The site keeps no copy on your account, never shows it again and never puts it in a backup file; the address of each data request,
        which includes the key, can sit in the server&apos;s short-term cache of answers for up to a day.
      </p>
    </section>
  );
}
