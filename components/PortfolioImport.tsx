"use client";

import { useRef, useState } from "react";
import { importHoldings, MAX_FILE_BYTES, mergeImport, type ImportResult } from "@/lib/csv";
import { fmtPrice } from "@/lib/format";
import { HOLDINGS_MAX, readHoldings, writeHoldings, type Holding } from "@/lib/holdings";

const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 });

/** Reads a broker's positions export in the browser and adds it to the portfolio. Nothing is uploaded. */
export function PortfolioImport() {
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [file, setFile] = useState("");
  const [done, setDone] = useState("");

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setDone("");
    if (!f) return;
    setFile(f.name);
    if (f.size > MAX_FILE_BYTES) {
      setResult({ holdings: [], skipped: [], error: "That file is too big. A positions export is usually well under 1 MB." });
      return;
    }
    let text: string;
    try {
      text = await f.text();
    } catch {
      // A cloud-drive placeholder that fails to download, or a file moved since it was picked.
      setResult({ holdings: [], skipped: [], error: "That file could not be read. Download it again and try once more." });
      return;
    }
    setResult(importHoldings(text));
  }

  function reset() {
    setResult(null);
    setFile("");
    if (input.current) input.current.value = "";
  }

  function apply(mode: "add" | "replace") {
    if (!result?.holdings.length) return;
    const incoming: Holding[] = result.holdings.map((h) => ({ ...h, cur: "USD" }));
    const { list, dropped } = mergeImport(readHoldings(), incoming, mode, HOLDINGS_MAX);
    writeHoldings(list);
    const added = incoming.length - dropped.filter((d) => incoming.some((i) => i.symbol === d)).length;
    setDone(
      `Imported ${added} ${added === 1 ? "holding" : "holdings"}.` +
        (dropped.length ? ` Left out ${dropped.join(", ")}: a portfolio holds up to ${HOLDINGS_MAX} companies.` : ""),
    );
    reset();
  }

  return (
    <details className="pf-import">
      <summary>Import from your broker</summary>
      <div className="pf-import-body">
        <p>
          Most brokers (Fidelity, Schwab, Vanguard, E*TRADE, Merrill and others) let you download your positions as a CSV
          file, usually from the positions or holdings page. Choose that file here. It is read in this browser and never
          uploaded. Prices paid are read as US dollars.
        </p>
        <label className="btn sm ghost pf-file">
          <input ref={input} type="file" accept=".csv,.txt,text/csv,text/plain" onChange={pick} />
          Choose a CSV file
        </label>
        {file ? <span className="pf-file-name">{file}</span> : null}

        {result?.error ? <p className="err" role="alert">{result.error}</p> : null}
        {result && result.holdings.length ? (
          <>
            <div className="cmp pf-preview">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Ticker</th>
                    <th scope="col">Shares</th>
                    <th scope="col">Price paid per share</th>
                  </tr>
                </thead>
                <tbody>
                  {result.holdings.map((h) => (
                    <tr key={h.symbol}>
                      <th scope="row"><b>{h.symbol}</b></th>
                      <td>{count(h.shares)}</td>
                      <td className={h.cost === null ? "cmp-none" : undefined}>{h.cost === null ? "not in the file" : fmtPrice(h.cost, "USD")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.skipped.length ? (
              <details className="pf-skipped">
                <summary>{result.skipped.length} {result.skipped.length === 1 ? "row was" : "rows were"} left out</summary>
                <ul>
                  {result.skipped.slice(0, 12).map((s) => (
                    <li key={s.line}>Line {s.line} ({s.text}): {s.reason}</li>
                  ))}
                </ul>
              </details>
            ) : null}
            <div className="co-actions">
              <button type="button" className="btn sm" onClick={() => apply("add")}>Add these to my portfolio</button>
              <button type="button" className="btn sm ghost" onClick={() => apply("replace")}>Replace my portfolio with these</button>
              <button type="button" className="btn sm ghost" onClick={reset}>Cancel</button>
            </div>
          </>
        ) : null}
        {done ? <p className="status" role="status">{done}</p> : null}
      </div>
    </details>
  );
}
