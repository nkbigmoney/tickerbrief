import type { Changes as ChangesView } from "@/lib/changes";
import { Term } from "./Term";

/** The glossary entry behind each figure. */
const GLOSSARY: Record<string, string> = { sales: "revenue", profit: "net-income", margin: "margin", debt: "debt", cash: "ocf", shares: "dilution", dividend: "dividend" };

function Arrow({ direction }: { direction: "up" | "down" | "flat" }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="chg-arrow">
      {direction === "flat" ? <path d="M2 6h8" /> : direction === "up" ? <path d="M6 10V2M2.5 5.5L6 2l3.5 3.5" /> : <path d="M6 2v8M2.5 6.5L6 10l3.5-3.5" />}
    </svg>
  );
}

/** This year's annual report against last year's, one tile per figure. */
export function Changes({ view }: { view: ChangesView }) {
  return (
    <div className="chg">
      {view.summary ? <p className="chg-sum">{view.summary}</p> : null}
      <ul className="chg-list">
        {view.items.map((i) => (
          <li key={i.id}>
            <span className="chg-label">{GLOSSARY[i.id] ? <Term id={GLOSSARY[i.id]}>{i.label}</Term> : i.label}</span>
            <span className="chg-to">{i.to}</span>
            <span className={`chg-delta ${i.tone}`}>
              <Arrow direction={i.direction} />
              {i.change}
            </span>
            <span className="chg-from">
              {view.since}: {i.from}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
