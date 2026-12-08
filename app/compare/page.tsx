import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CompareForm } from "@/components/CompareForm";
import { Disclaimer } from "@/components/Disclaimer";
import { fmtMoney, fmtPrice } from "@/lib/format";
import { guardedLookup } from "@/lib/guard";
import { shortName } from "@/lib/metrics";
import type { Tone } from "@/lib/types";
import { parseTicker } from "@/lib/validate";

export const metadata: Metadata = { title: "Compare" };

const MAX = 4;

type Props = { searchParams: Promise<{ t?: string | string[] }> };
type Cell = { value: number | null; display: string; grade?: string; tone?: Tone };

/** Which way is "better" for each measure. P/E is left out on purpose: low can mean cheap or troubled. */
const ROWS: { id: string; label: string; better: "high" | "low" | null }[] = [
  { id: "growth", label: "Sales growth", better: "high" },
  { id: "margin", label: "Profit margin", better: "high" },
  { id: "pe", label: "Price-to-earnings (P/E)", better: null },
  { id: "de", label: "Debt-to-equity", better: "low" },
  { id: "current", label: "Short-term cushion", better: "high" },
  { id: "roe", label: "Return on equity", better: "high" },
];

/** Index of the single best value in a row, or -1 when there is no clear winner. */
function bestIndex(cells: (Cell | null)[], better: "high" | "low" | null): number {
  if (!better) return -1;
  const vals = cells.map((c) => (c && c.value !== null ? c.value : null));
  const present = vals.filter((v): v is number => v !== null);
  if (present.length < 2) return -1;
  const top = better === "high" ? Math.max(...present) : Math.min(...present);
  return present.filter((v) => v === top).length === 1 ? vals.indexOf(top) : -1;
}

export default async function ComparePage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/signin");

  const raw = (await searchParams).t;
  const typed = (Array.isArray(raw) ? raw.join(",") : (raw ?? "")).split(",").map((s) => s.trim()).filter(Boolean);
  const symbols = [...new Set(typed.map((s) => parseTicker(s)).filter((s): s is string => s !== null))].slice(0, MAX);

  if (symbols.length < 2) {
    return (
      <>
        <section className="dash">
          <span className="kicker">
            <Link href="/dashboard">Dashboard</Link> / Compare
          </span>
          <h1>Compare companies</h1>
          <p className="lede">
            {symbols.length === 1
              ? `Add one to three more tickers next to ${symbols[0]} to see them side by side.`
              : "Enter two to four tickers to see their buy strength and scorecards side by side."}
          </p>
          <CompareForm initial={symbols.length === 1 ? `${symbols[0]}, ` : ""} />
        </section>
        <Disclaimer />
      </>
    );
  }

  const results = await Promise.all(symbols.map((s) => guardedLookup(s)));
  const cols = symbols.map((symbol, i) => {
    const r = results[i];
    return r.ok ? { symbol, ok: true as const, data: r.data } : { symbol, ok: false as const, message: r.message };
  });
  const good = cols.filter((c) => c.ok);

  const strengthCells: (Cell | null)[] = cols.map((c) =>
    c.ok
      ? { value: c.data.strength.score, display: c.data.strength.score === null ? "n/a" : `${c.data.strength.score}/100`, grade: c.data.strength.label, tone: c.data.strength.tone }
      : null,
  );
  const strengthBest = bestIndex(strengthCells, "high");

  const renderCell = (cell: Cell | null, best: boolean, key: string) => (
    <td key={key} className={best ? "best" : undefined}>
      {cell ? (
        <>
          <span className="cmp-val">{cell.display}</span>
          {cell.grade ? <span className={`grade ${cell.tone ?? "na"}`}>{cell.grade}</span> : null}
        </>
      ) : (
        <span className="cmp-none">n/a</span>
      )}
    </td>
  );

  return (
    <>
      <header className="co-head">
        <span className="kicker">
          <Link href="/dashboard">Dashboard</Link> / Compare
        </span>
        <h1>{cols.map((c) => (c.ok ? shortName(c.data.company.name) : c.symbol)).join(" vs ")}</h1>
        <p className="source">
          Each company is graded on its own latest annual report. A green figure is the strongest in its row. Companies in
          different industries often are not a fair match.
        </p>
      </header>

      {good.length === 0 ? (
        <p className="status" style={{ marginTop: 0 }}>None of these companies could be loaded. {cols.map((c) => (c.ok ? "" : `${c.symbol}: ${c.message}`)).join(" ")}</p>
      ) : (
        <div className="cmp">
          <table>
            <thead>
              <tr>
                <th scope="col"><span className="kicker">Measure</span></th>
                {cols.map((c) => (
                  <th scope="col" key={c.symbol}>
                    <Link href={`/company/${encodeURIComponent(c.symbol)}`} className="cmp-co">
                      <b>{c.symbol}</b>
                      <span>{c.ok ? c.data.company.name : "Not available"}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="cmp-strength">
                <th scope="row">Buy strength</th>
                {cols.map((c, i) => renderCell(strengthCells[i], i === strengthBest, c.symbol))}
              </tr>
              {ROWS.map((row) => {
                const cells: (Cell | null)[] = cols.map((c) => {
                  const item = c.ok ? c.data.scorecard.find((s) => s.id === row.id) : undefined;
                  return item ? { value: item.value, display: item.display, grade: item.grade, tone: item.tone } : null;
                });
                const best = bestIndex(cells, row.better);
                return (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    {cols.map((c, i) => renderCell(cells[i], i === best, c.symbol))}
                  </tr>
                );
              })}
              <tr>
                <th scope="row">Share price</th>
                {cols.map((c) => renderCell(c.ok ? { value: null, display: fmtPrice(c.data.company.price, c.data.company.currency) } : null, false, c.symbol))}
              </tr>
              <tr>
                <th scope="row">Company value</th>
                {cols.map((c) => renderCell(c.ok ? { value: null, display: fmtMoney(c.data.company.marketCap, c.data.company.currency) } : null, false, c.symbol))}
              </tr>
              <tr>
                <th scope="row">Latest report</th>
                {cols.map((c) => renderCell(c.ok ? { value: null, display: c.data.company.years[c.data.company.years.length - 1].year } : null, false, c.symbol))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {cols.some((c) => !c.ok) && good.length > 0 ? (
        <p className="status">
          {cols.filter((c) => !c.ok).map((c) => (c.ok ? "" : `${c.symbol}: ${c.message}`)).join(" ")}
        </p>
      ) : null}

      <section className="sec cmp-again">
        <div className="sec-head">
          <h2>Compare others</h2>
          <p>Two to four tickers, separated by commas.</p>
        </div>
        <CompareForm initial={symbols.join(", ")} />
      </section>
      <Disclaimer />
    </>
  );
}
