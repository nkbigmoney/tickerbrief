import { simpleRows, simpleVerdict } from "@/lib/simple";
import type { Strength } from "@/lib/strength";
import type { ScoreItem } from "@/lib/types";
import { TermTitle } from "./TermTitle";

/** Super simple mode: one overall line, then six everyday questions with short answers. */
export function SimpleBrief({ name, items, strength }: { name: string; items: ScoreItem[]; strength: Strength }) {
  return (
    <div className="simple">
      <div className={`simple-top ${strength.tone}`}>
        <div className="simple-score">
          {strength.score ?? "?"}
          {strength.score !== null ? <small>out of 100</small> : null}
        </div>
        <div>
          <b>{simpleVerdict(strength.score)}</b>
          <p>
            This score adds up the six answers below for {name}. Higher is better. It describes the company&apos;s past
            numbers and is not advice to buy or sell.
          </p>
        </div>
      </div>
      <ul className="simple-list">
        {simpleRows(items).map((r) => (
          <li key={r.id} className={r.tone}>
            <i aria-hidden="true" />
            <div>
              <TermTitle id={r.id} label={r.question} className="simple-q" />
              <b className="simple-a">{r.answer}</b>
              <p>{r.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
