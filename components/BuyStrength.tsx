import { currencySymbol, fmtPrice } from "@/lib/format";
import type { Strength } from "@/lib/strength";
import { Term } from "./Term";

export function BuyStrength({ strength: s, price, year, currency = "USD" }: { strength: Strength; price: number; year: string; currency?: string }) {
  // With a measure missing (banks have no short-term cushion, for one) the points on offer total less than 100.
  const got = s.parts.reduce((a, p) => a + p.shown, 0);
  const outOf = s.parts.reduce((a, p) => a + p.max, 0);
  return (
    <div className="strength">
      <div className="strength-main">
        {/* The count-up animation can be mid-way through this number when the page becomes interactive. */}
        <div className="strength-score" suppressHydrationWarning>
          {s.score ?? "n/a"}
          {s.score !== null ? <small>/100</small> : null}
        </div>
        <span className={`grade ${s.tone}`}>{s.label}</span>
        <div className="meter" role="img" aria-label={s.score === null ? "No score" : `${s.score} out of 100`}>
          <i className={s.tone} style={{ width: `${s.score ?? 0}%` }} />
        </div>
        <p className="strength-note">
          {s.score === null
            ? "Too few of the six measures could be calculated to give a score."
            : `Worked out at ${fmtPrice(price, currency)} a share from the ${year} report. It moves when the share price moves or a new report comes out.`}
        </p>
      </div>
      <div className="strength-side">
        <ul className="strength-parts">
          {s.parts.map((p) => (
            <li key={p.id}>
              <span>
                <Term id={p.id}>{p.label}</Term>
              </span>
              <div className="meter sm" aria-hidden="true">
                <i style={{ width: `${(p.points / p.max) * 100}%` }} />
              </div>
              <b>
                {p.shown}/{p.max}
              </b>
            </li>
          ))}
        </ul>
        <p className="strength-note">
          Points come from the six scorecard measures: 80 for the health of the business and 20 for how much you pay for
          each {currencySymbol(currency)}1 of profit. A rule-of-thumb score from past results, not a prediction or a recommendation.
          {s.score !== null && outOf < 100
            ? ` Only ${s.parts.length} of the six measures could be worked out here, so ${got} of ${outOf} points is scaled up to a score out of 100.`
            : ""}
        </p>
      </div>
    </div>
  );
}
