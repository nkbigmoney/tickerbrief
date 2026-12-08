import type { ScoreItem } from "@/lib/types";

export function ScoreCards({ items }: { items: ScoreItem[] }) {
  return (
    <div className="cards">
      {items.map((i) => (
        <article className="card" key={i.id}>
          <h3 className="label">{i.label}</h3>
          <div className="val">{i.display}</div>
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
