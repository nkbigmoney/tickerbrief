"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseAmount } from "@/lib/csv";
import type { Rates } from "@/lib/currency";
import { fmtMoney, fmtPct, fmtPrice, fmtShare } from "@/lib/format";
import { HOLDINGS_MAX, useHoldings } from "@/lib/holdings";
import { fetchHolding, toPosition, type Found } from "@/lib/found";
import { checkPortfolio, type Position } from "@/lib/portfolio";
import { PortfolioCharts } from "./PortfolioCharts";
import { PortfolioImport } from "./PortfolioImport";
import { PortfolioWhatIf } from "./PortfolioWhatIf";

const PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,9}$/;

type Entry = { state: "loading" } | { state: "error"; message: string } | { state: "ok"; found: Found };

const signed = (n: number) => `${n >= 0 ? "+" : "-"}${fmtPct(Math.abs(n), 1)}`;
const shareCount = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 });

type Props = {
  initialTicker?: string;
  /** Show the pie charts (a setting). */
  showCharts?: boolean;
  /** Show the "what if I added" panel (a setting). */
  showWhatIf?: boolean;
  /** Display currency and the rates used to convert prices paid into it. */
  currency: string;
  rates: Rates;
};

export function Portfolio({ initialTicker = "", showCharts = true, showWhatIf = true, currency, rates }: Props) {
  const { items, ready, save, remove } = useHoldings();
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const asked = useRef(new Set<string>());

  const [ticker, setTicker] = useState(initialTicker);
  const [shares, setShares] = useState("");
  const [cost, setCost] = useState("");
  const [error, setError] = useState("");

  // Fetch the brief for each holding once. Only the ticker is sent; share counts stay in the browser.
  useEffect(() => {
    for (const h of items) {
      const symbol = h.symbol;
      if (asked.current.has(symbol)) continue;
      asked.current.add(symbol);
      setEntries((p) => ({ ...p, [symbol]: { state: "loading" } }));
      fetchHolding(symbol)
        .then((found) => setEntries((p) => ({ ...p, [symbol]: { state: "ok", found } })))
        .catch((err: unknown) => {
          const message = err instanceof Error && err.message ? err.message : "This company could not be loaded.";
          setEntries((p) => ({ ...p, [symbol]: { state: "error", message } }));
        });
    }
  }, [items]);

  const positions = useMemo(() => {
    const out: Position[] = [];
    for (const h of items) {
      const e = entries[h.symbol];
      if (e?.state === "ok") out.push(toPosition(h.symbol, h.shares, h.cost, h.cur, e.found, rates));
    }
    return out;
  }, [items, entries, rates]);
  const check = useMemo(() => checkPortfolio(positions), [positions]);

  const loading = items.some((h) => (entries[h.symbol]?.state ?? "loading") === "loading");
  const full = items.length >= HOLDINGS_MAX;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = ticker.trim().toUpperCase();
    // People type "1,000" and "$150.00"; read them the way the broker import does.
    const n = parseAmount(shares) ?? NaN;
    const c = cost.trim() === "" ? null : parseAmount(cost) ?? NaN;
    if (!PATTERN.test(t)) return setError("Enter a ticker symbol like AAPL or BRK.B.");
    if (!Number.isFinite(n) || n <= 0 || n > 1e12) return setError("Enter how many shares you own, as a number above zero.");
    if (c !== null && (!Number.isFinite(c) || c <= 0 || c > 1e12)) return setError("Price paid should be a number above zero, or left empty.");
    if (full && !items.some((i) => i.symbol === t)) return setError(`A portfolio holds up to ${HOLDINGS_MAX} companies.`);
    asked.current.delete(t); // re-check the company if it failed to load before
    save({ symbol: t, shares: n, cost: c, cur: currency });
    setTicker("");
    setShares("");
    setCost("");
    setError("");
  }

  if (!ready) return <section className="pf" aria-busy="true" />;

  return (
    <section className="pf">
      <form className="pf-form" onSubmit={submit} noValidate>
        <label>
          <span>Ticker</span>
          <input className="input tick" value={ticker} onChange={(e) => { setTicker(e.target.value); setError(""); }} placeholder="AAPL" maxLength={10} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </label>
        <label>
          <span>Shares you own</span>
          <input className="input" value={shares} onChange={(e) => { setShares(e.target.value); setError(""); }} placeholder="10" inputMode="decimal" autoComplete="off" />
        </label>
        <label>
          <span>Price paid per share, in {currency} (optional)</span>
          <input className="input" value={cost} onChange={(e) => { setCost(e.target.value); setError(""); }} placeholder="150.00" inputMode="decimal" autoComplete="off" />
        </label>
        <button className="btn" type="submit">Add holding</button>
      </form>
      <p className="err" role="alert">{error}</p>
      <PortfolioImport />

      {items.length === 0 ? (
        <p className="watch-empty">
          No holdings yet. Add a ticker and how many shares you own to see what your portfolio is worth and what stands out
          in it. To change a holding, add the same ticker again with the new numbers.
        </p>
      ) : (
        <>
          <div className="pf-stats">
            <div className="mini">
              <span className="mini-label">Total value</span>
              <span className="pf-big">{check.total > 0 ? fmtMoney(check.total, currency) : loading ? "…" : "n/a"}</span>
              {check.gain !== null && check.paid !== null ? (
                <span className={`grade ${check.gain >= 0 ? "good" : "caution"}`}>{signed(check.gain)} on {fmtMoney(check.paid, currency)} paid</span>
              ) : (
                <span className="pf-sub">at current share prices</span>
              )}
            </div>
            <div className="mini">
              <span className="mini-label">Overall buy strength</span>
              <span className="pf-big">{check.score ?? (loading ? "…" : "n/a")}{check.score !== null ? <small>/100</small> : null}</span>
              <span className={`grade ${check.tone}`}>{check.label}</span>
              {check.score !== null && check.rows.some((r) => r.score === null) ? (
                <span className="pf-sub">{check.rows.every((r) => r.score !== null || r.fund) ? "funds are" : "holdings without a score are"} left out of this score</span>
              ) : null}
            </div>
            <div className="mini">
              <span className="mini-label">Yearly dividends</span>
              <span className="pf-big">{check.income !== null ? fmtMoney(check.income, currency) : loading ? "…" : "n/a"}</span>
              <span className="pf-sub">
                {check.income === null
                  ? "not known for these companies"
                  : `${check.incomeYield !== null ? `${fmtPct(check.incomeYield)} of their value, ` : ""}at the latest yearly rate${check.incomeMissing ? `; ${check.incomeMissing} not known` : ""}`}
              </span>
            </div>
            <div className="mini">
              <span className="mini-label">Holdings</span>
              <span className="pf-big">{items.length}</span>
              <span className="pf-sub">{check.rows[0] ? `largest: ${check.rows[0].symbol} at ${fmtPct(check.rows[0].weight, 0)}` : "loading prices"}</span>
            </div>
          </div>

          {showCharts ? <PortfolioCharts rows={check.rows} currency={currency} /> : null}

          <div className="cmp pf-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Company</th>
                  <th scope="col">Shares</th>
                  <th scope="col">Price</th>
                  <th scope="col">Value</th>
                  <th scope="col">Share of portfolio</th>
                  <th scope="col">Since you bought</th>
                  <th scope="col">Dividends a year</th>
                  <th scope="col">Buy strength</th>
                  <th scope="col"><span className="sr">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((h) => {
                  const e = entries[h.symbol];
                  const row = check.rows.find((r) => r.symbol === h.symbol);
                  return (
                    <tr key={h.symbol}>
                      <th scope="row">
                        <Link href={`/company/${encodeURIComponent(h.symbol)}`} className="cmp-co">
                          <b>{h.symbol}</b>
                          <span>{e?.state === "ok" ? (e.found.kind === "brief" ? e.found.brief.company.name : e.found.listing.name) : e?.state === "error" ? e.message : "Loading…"}</span>
                        </Link>
                      </th>
                      <td>{shareCount(h.shares)}</td>
                      {row ? (
                        <>
                          <td>{fmtPrice(row.price, currency)}</td>
                          <td><b>{fmtMoney(row.value, currency)}</b></td>
                          <td>
                            {fmtShare(row.weight)}
                            <div className="meter sm pf-weight" aria-hidden="true"><i style={{ width: `${row.weight * 100}%` }} /></div>
                          </td>
                          <td className={row.gain === null ? "cmp-none" : row.gain >= 0 ? "pf-up" : "pf-down"}>{row.gain === null ? "not entered" : signed(row.gain)}</td>
                          <td className={row.income ? undefined : "cmp-none"}>{row.income === null ? "not known" : row.income === 0 ? "none" : fmtMoney(row.income, currency)}</td>
                          <td><span className={`grade ${row.tone}`}>{row.score === null ? row.label || "No score" : `${row.label} (${row.score})`}</span></td>
                        </>
                      ) : (
                        <td colSpan={6} className="cmp-none">{e?.state === "error" ? "Not counted in the totals." : "Loading…"}</td>
                      )}
                      <td>
                        <button type="button" className="watch-x" onClick={() => remove(h.symbol)} aria-label={`Remove ${h.symbol} from the portfolio`}>
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="sec-head pf-notes-head">
            <h2>What stands out</h2>
            <p>Worked out from your holdings and each company&apos;s latest numbers. Things to look into, not instructions to trade.</p>
          </div>
          {check.notes.length === 0 ? (
            <p className="watch-empty">{loading ? "Loading your companies…" : "None of your holdings could be loaded, so there is nothing to check yet."}</p>
          ) : (
            <ul className="pf-notes">
              {check.notes.map((n) => (
                <li key={n.id} className={n.tone}>
                  <b>{n.title}</b>
                  <p>{n.detail}</p>
                </li>
              ))}
            </ul>
          )}
          {showWhatIf && check.rows.length > 0 ? <PortfolioWhatIf positions={positions} currency={currency} rates={rates} /> : null}
          <p className="watch-foot">
            Your holdings are saved in this browser only and are never sent to TickerBrief. Amounts are shown in {currency},
            converted at today&apos;s exchange rate. Funds count toward the totals at their latest price, without a score.
          </p>
        </>
      )}
    </section>
  );
}
