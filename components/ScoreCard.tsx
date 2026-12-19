import type { ScoreItem } from "@/lib/types";
import { TermTitle } from "./TermTitle";

export function ScoreCards({ items }: { items: ScoreItem[] }) {
  return (
    <div className="cards">
      {items.map((i) => (
        <article className="card" key={i.id}>
          <TermTitle id={i.id} label={i.label} className="label" />
          {/* The count-up animation can be mid-way through this number when the page becomes interactive. */}
          <div className="val" suppressHydrationWarning>{i.display}</div>
          <span className={`grade ${i.tone}`}>{i.grade}</span>
          <p className="here">{i.here}</p>
          <p className="ask">
            <span>Worth asking</span>
            {i.ask}
          </p>
          <details>
            <summary>What is this measure?</summary>
            <p>{i.meaning}</p>
          </details>
        </article>
      ))}
    </div>
  );
}
