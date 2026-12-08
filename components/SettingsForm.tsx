"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CURRENCIES, SECTIONS, writeClientPrefs, type Prefs, type SectionId } from "@/lib/prefs";
import { currencySymbol } from "@/lib/format";
import { guestNameSchema } from "@/lib/validate";

export function SettingsForm({ initial, signedInName }: { initial: Prefs; signedInName: string }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Prefs>(initial);
  const [name, setName] = useState(initial.name);
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Every change is saved immediately; the refresh re-renders the page with the new settings.
  const apply = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    writeClientPrefs(next);
    router.refresh();
  };
  const toggleSection = (id: SectionId, show: boolean) =>
    apply({ hide: show ? prefs.hide.filter((h) => h !== id) : [...prefs.hide.filter((h) => h !== id), id] });

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() === "") {
      apply({ name: "" });
      return setNameMsg({ ok: true, text: signedInName ? `Cleared. You will appear as ${signedInName}.` : "Cleared." });
    }
    const parsed = guestNameSchema.safeParse(name);
    if (!parsed.success) return setNameMsg({ ok: false, text: parsed.error.issues[0]?.message ?? "That name will not work." });
    setName(parsed.data);
    apply({ name: parsed.data });
    setNameMsg({ ok: true, text: `Saved. You now appear as ${parsed.data}.` });
  };

  return (
    <div className="settings">
      <section className="set">
        <div className="set-head">
          <h2>Appearance</h2>
          <p>Light or dark. You can also flip this with the sun and moon button in the top bar.</p>
        </div>
        <div className="presets" role="group" aria-label="Colour mode">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={prefs.theme === t} onClick={() => apply({ theme: t })}>
              {t === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </section>

      <section className="set">
        <div className="set-head">
          <h2>Currency</h2>
          <p>Every price and money figure is shown in this currency, converted at today&apos;s exchange rate.</p>
        </div>
        <select className="input set-select" aria-label="Display currency" value={prefs.currency} onChange={(e) => apply({ currency: e.target.value })}>
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} · {c.name} ({currencySymbol(c.code).trim()})
            </option>
          ))}
        </select>
      </section>

      <section className="set">
        <div className="set-head">
          <h2>Username</h2>
          <p>The name shown in the top bar and on your dashboard. Leave it empty to use the name you signed in with.</p>
        </div>
        <form className="set-name" onSubmit={saveName} noValidate>
          <input
            className="input"
            value={name}
            onChange={(e) => { setName(e.target.value); setNameMsg(null); }}
            placeholder={signedInName || "Your name"}
            aria-label="Username"
            maxLength={40}
            autoComplete="nickname"
          />
          <button className="btn" type="submit">Save name</button>
        </form>
        <p className={nameMsg?.ok ? "set-ok" : "err"} role="status">{nameMsg?.text ?? ""}</p>
      </section>

      <section className="set">
        <div className="set-head">
          <h2>Simple mode</h2>
          <p>Swaps each company page for six everyday questions with short answers and one overall score. No charts, no jargon.</p>
        </div>
        <label className="switch">
          <input type="checkbox" checked={prefs.simple} onChange={(e) => apply({ simple: e.target.checked })} />
          <span>Use super simple mode</span>
        </label>
      </section>

      <section className="set">
        <div className="set-head">
          <h2>What a company page shows</h2>
          <p>Untick anything you do not want to see on the full brief.{prefs.simple ? " These apply when simple mode is off." : ""}</p>
        </div>
        <div className="set-checks">
          {SECTIONS.map((s) => (
            <label className="switch" key={s.id}>
              <input type="checkbox" checked={!prefs.hide.includes(s.id)} onChange={(e) => toggleSection(s.id, e.target.checked)} />
              <span>
                {s.label}
                <small>{s.hint}</small>
              </span>
            </label>
          ))}
        </div>
      </section>

      <p className="watch-foot">Settings are saved in this browser, so they will not follow you to another device.</p>
    </div>
  );
}
