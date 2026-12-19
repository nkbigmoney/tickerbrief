"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { flushSync } from "react-dom";
import { CURRENCIES, EXTRAS, SECTION_GROUPS, SECTIONS, writeClientPrefs, type ExtraId, type Prefs, type SectionId } from "@/lib/prefs";
import { currencySymbol } from "@/lib/format";
import { guestNameSchema } from "@/lib/validate";
import { BackupPanel } from "./BackupPanel";
import { DataKeyPanel } from "./DataKeyPanel";

export function SettingsForm({ initial, signedInName, dataKey }: { initial: Prefs; signedInName: string; dataKey: string | null }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Prefs>(initial);
  const [name, setName] = useState(initial.name);
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Every change is saved immediately; the refresh re-renders the page with the new settings.
  const apply = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    const save = () => {
      writeClientPrefs(next);
      router.refresh();
    };
    // Light and dark cross-fade instead of flipping, where the browser can do that and motion is welcome.
    const fade =
      next.theme !== prefs.theme &&
      typeof document.startViewTransition === "function" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fade) {
      setPrefs(next);
      return save();
    }
    document.startViewTransition(() => {
      flushSync(() => setPrefs(next));
      save();
    });
  };
  const toggleSection = (id: SectionId, show: boolean) =>
    apply({ hide: show ? prefs.hide.filter((h) => h !== id) : [...prefs.hide.filter((h) => h !== id), id] });

  const toggleExtra = (id: ExtraId, on: boolean) => apply({ on: on ? [...prefs.on.filter((x) => x !== id), id] : prefs.on.filter((x) => x !== id) });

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
          <p>Light or dark.</p>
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
              {c.name} ({c.code}, {currencySymbol(c.code).trim()})
            </option>
          ))}
        </select>
      </section>

      <section className="set">
        <div className="set-head">
          <h2>Username</h2>
          <p>The name your dashboard greets you by. Leave it empty to use the name you signed in with.</p>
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
          <h2>What you see</h2>
          <p>Untick anything you do not want to see.</p>
        </div>
        {SECTION_GROUPS.map((g) => (
          <div className="set-group" key={g.where}>
            <h3>{g.title}</h3>
            <div className="set-checks">
              {SECTIONS.filter((s) => s.where === g.where).map((s) => (
                <label className="switch" key={s.id}>
                  <input type="checkbox" checked={!prefs.hide.includes(s.id)} onChange={(e) => toggleSection(s.id, e.target.checked)} />
                  <span>
                    {s.label}
                    <small>{s.hint}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
        <div className="set-group">
          <h3>Extras, off until you switch them on</h3>
          <div className="set-checks">
            {EXTRAS.map((x) => (
              <label className="switch" key={x.id}>
                <input type="checkbox" checked={prefs.on.includes(x.id)} onChange={(e) => toggleExtra(x.id, e.target.checked)} />
                <span>
                  {x.label}
                  <small>{x.hint}</small>
                </span>
              </label>
            ))}
          </div>
        </div>
      </section>

      <DataKeyPanel saved={dataKey} />

      <BackupPanel
        prefs={prefs}
        onRestore={(p) => {
          setName(p.name);
          setNameMsg(null);
          apply(p);
        }}
      />

      <section className="set">
        <div className="set-head">
          <h2>Put TickerBrief on your phone</h2>
          <p>It can sit on your home screen and open full-screen, like an app. There is nothing to download from a store.</p>
        </div>
        <ul className="set-steps">
          <li><b>iPhone or iPad:</b> open this site in Safari, tap the Share button, then &ldquo;Add to Home Screen&rdquo;.</li>
          <li><b>Android:</b> open this site in Chrome, tap the three-dot menu, then &ldquo;Add to Home screen&rdquo; or &ldquo;Install app&rdquo;.</li>
          <li><b>Computer:</b> in Chrome or Edge, use the install icon at the right of the address bar.</li>
        </ul>
      </section>

      <p className="watch-foot">Settings are saved in this browser. Use the backup above to carry them to another device.</p>
    </div>
  );
}
