import { currencySymbol } from "@/lib/format";
import { splitHundred } from "@/lib/metrics";
import type { YearRow } from "@/lib/types";

const PARTS = {
  cost: { label: "Making the product", hint: "materials, factories, delivery", color: "var(--bar-cost)" },
  opex: { label: "Running the business", hint: "staff, research, marketing", color: "var(--bar-opex)" },
  other: { label: "Taxes, interest, other", hint: "what governments and lenders take", color: "var(--bar-other)" },
  profit: { label: "Profit kept", hint: "what is left for shareholders", color: "var(--bar-profit)" },
} as const;

export function Hundred({ row, currency = "USD" }: { row: YearRow; currency?: string }) {
  const sym = currencySymbol(currency);
  const parts = splitHundred(row)?.filter((p) => p.dollars > 0 || p.key === "profit");
  if (!parts) {
    return <p className="status">The company did not make a profit in {row.year}, so there is no profit slice to show.</p>;
  }
  return (
    <div>
      <div className="hundred" role="img" aria-label={parts.map((p) => `${PARTS[p.key].label}: ${sym}${p.dollars}`).join(", ")}>
        {parts.map((p) =>
          p.dollars > 0 ? (
            <span key={p.key} data-k={p.key} style={{ width: `${p.dollars}%`, background: PARTS[p.key].color }}>
              {p.dollars >= 5 ? `${sym}${p.dollars}` : ""}
            </span>
          ) : null,
        )}
      </div>
      <div className="legend">
        {parts.map((p) => (
          <div key={p.key}>
            <i style={{ background: PARTS[p.key].color }} />
            <b>{sym}{p.dollars}</b> {PARTS[p.key].label}
            <small>{PARTS[p.key].hint}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
