"use client";

import { useMemo, useState } from "react";
import { parseAmount } from "@/lib/csv";
import type { Rates } from "@/lib/currency";
import { fmtMoney, fmtPrice } from "@/lib/format";
import { fetchHolding, toPosition, type Found } from "@/lib/found";
import { checkPortfolio, compareCheckups, withExtra, type Position } from "@/lib/portfolio";

const PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

type Trial = { symbol: string; amount: number; found: Found };

/**
 * "What if I added…": try a company and an amount of money and see how the mix would shift.
 * Arithmetic on the user's own holdings. Nothing is saved, and it never says whether to do it.
 */
export function PortfolioWhatIf({ positions, currency, rates }: { positions: Position[]; currency: string; rates: Rates }) {
  const [ticker, setTicker] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [trial, setTrial] = useState<Trial | null>(null);

  const result = useMemo(() => {
    if (!trial) return null;
    const one = toPosition(trial.symbol, 1, null, currency, trial.found, rates);
    if (!(one.price > 0)) return null;
    const extra = { ...one, shares: trial.amount / one.price };
    const before = checkPortfolio(positions);
    const after = checkPortfolio(withExtra(positions, extra));
    return { name: one.name, price: one.price, shares: extra.shares, ...compareCheckups(before, after, trial.symbol, currency) };
  }, [trial, positions, currency, rates]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = ticker.trim().toUpperCase();
    const n = parseAmount(amount) ?? NaN;
    if (!PATTERN.test(t)) return setError("Enter a ticker symbol like MSFT or VOO.");
    if (!Number.isFinite(n) || n <= 0 || n > 1e12) return setError("Enter an amount of money above zero.");
    setError("");
    setBusy(true);
    try {
      setTrial({ symbol: t, amount: n, found: await fetchHolding(t) });
    } catch (err) {
      setTrial(null);
      setError(err instanceof Error && err.message ? err.message : "That one could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pf-what">
      <div className="sec-head pf-notes-head">
        <h2>What if I added…</h2>
        <p>Try a company or a fund and an amount, and see how your mix, overall score and dividends would shift. Nothing is saved.</p>
      </div>
      <form className="pf-form pf-what-form" onSubmit={submit} noValidate>
        <label>
          <span>Ticker</span>
          <input className="input tick" value={ticker} onChange={(e) => { setTicker(e.target.value); setError(""); }} placeholder="MSFT" maxLength={10} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </label>
        <label>
          <span>Amount, in {currency}</span>
          <input className="input" value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} placeholder="1000" inputMode="decimal" autoComplete="off" />
        </label>
        <button className="btn" type="submit" disabled={busy}>{busy ? "Working it out…" : "Show the difference"}</button>
        {trial ? <button className="btn ghost" type="button" onClick={() => { setTrial(null); setTicker(""); setAmount(""); }}>Clear</button> : null}
      </form>
      <p className="err" role="alert">{error}</p>

      {trial && result ? (
        <div className="pf-what-out" aria-live="polite">
          <p className="pf-what-sum">
            {fmtMoney(trial.amount, currency)} of {result.name} ({trial.symbol}) at {fmtPrice(result.price, currency)} a share is about{" "}
            {result.shares.toLocaleString("en-US", { maximumFractionDigits: result.shares < 10 ? 3 : 1 })} shares.
          </p>
          <div className="cmp pf-table pf-what-table">
            <table>
              <thead>
                <tr>
                  <th scope="col"><span className="sr">Measure</span></th>
                  <th scope="col">Now</th>
                  <th scope="col">With {trial.symbol} added</th>
                </tr>
              </thead>
              <tbody>
                {result.lines.map((l) => (
                  <tr key={l.id}>
                    <th scope="row">{l.label}</th>
                    <td>{l.before}</td>
                    <td className={l.changed ? undefined : "cmp-none"}>{l.changed ? <b>{l.after}</b> : "no change"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.appear.length || result.gone.length ? (
            <ul className="pf-notes pf-what-notes">
              {result.appear.map((n) => (
                <li key={`a-${n.id}`} className={n.tone}>
                  <b>Would newly stand out: {n.title}</b>
                  <p>{n.detail}</p>
                </li>
              ))}
              {result.gone.map((n) => (
                <li key={`g-${n.id}`} className="na">
                  <b>Would no longer stand out: {n.title}</b>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="watch-foot">This is arithmetic on your own numbers at today&apos;s prices, not a suggestion. Your saved holdings have not changed.</p>
        </div>
      ) : null}
    </div>
  );
}
