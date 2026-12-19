import { currencySymbol, fmtPct, fmtPrice, owned } from "@/lib/format";
import { fmtDay, spanWords, type Fall, type Growth, type YearRange } from "@/lib/prices";
import { TermTitle } from "./TermTitle";

export type RideView = { fall: Fall | null; range: YearRange | null; growth: Growth | null };

const signed = (n: number, digits = 0) => `${n >= 0 ? "+" : "-"}${fmtPct(Math.abs(n), digits)}`;
const YEAR_WORDS = ["", "a year", "two years", "three years", "four years", "five years"];

/** How rough the share price has been: the biggest fall, how long it took to come back, and what 1,000 became. */
export function Ride({ view, currency, name, pays, converted }: { view: RideView; currency: string; name: string; pays: boolean; converted: boolean }) {
  const { fall, range, growth } = view;
  const sym = currencySymbol(currency);
  const money = (n: number) => fmtPrice(n, currency);
  const whole = (n: number) => `${sym}${Math.round(n).toLocaleString("en-US")}`;
  const ago = growth ? (growth.years >= 4.75 ? YEAR_WORDS[5] : Math.abs(growth.years - Math.round(growth.years)) < 0.15 && YEAR_WORDS[Math.round(growth.years)] ? YEAR_WORDS[Math.round(growth.years)] : spanWords(growth.from.d, growth.to.d)) : "";

  return (
    <div className="ride">
      <ul className="ride-tiles">
        {fall ? (
          <li>
            <TermTitle id="drawdown" label="Biggest fall" className="label" />
            <b>{signed(fall.drop)}</b>
            <p>
              From {money(fall.peak.p)} on {fmtDay(fall.peak.d)} to {money(fall.trough.p)} on {fmtDay(fall.trough.d)}, over {spanWords(fall.peak.d, fall.trough.d)}.
            </p>
          </li>
        ) : null}
        {fall ? (
          <li>
            <h3 className="label">Time to get back</h3>
            <b>{fall.recovered ? spanWords(fall.trough.d, fall.recovered.d) : "Not yet"}</b>
            <p>
              {fall.recovered
                ? `It was back at the earlier high on ${fmtDay(fall.recovered.d)}, ${spanWords(fall.peak.d, fall.recovered.d)} after that high.`
                : `It has not been back to that high since. The latest price is ${fmtPct(Math.abs(fall.gap), 0)} below it.`}
            </p>
          </li>
        ) : null}
        {range ? (
          <li>
            <h3 className="label">The last 12 months</h3>
            <b>{money(range.low.p)} to {money(range.high.p)}</b>
            <div className="ride-range" role="img" aria-label={`The latest price, ${money(range.last.p)}, is ${fmtPct(range.position, 0)} of the way from the year's low to its high.`}>
              <i style={{ left: `${Math.min(100, Math.max(0, range.position * 100))}%` }} />
            </div>
            <p>
              The latest price, {money(range.last.p)}, is {fmtPct(range.position, 0)} of the way from the low to the high.
            </p>
          </li>
        ) : null}
        {growth ? (
          <li>
            <h3 className="label">{sym}1,000 put in {ago} ago</h3>
            <b>{whole(1000 * growth.multiple)}</b>
            <p>
              {signed(growth.multiple - 1)} since {fmtDay(growth.from.d)}
              {growth.perYear !== null ? `, the same as ${signed(growth.perYear, 1)} every year` : ""}. Share price only{pays ? ": dividends would add to it" : ""}
              {converted ? ", and changes in the exchange rate are left out" : ""}.
            </p>
          </li>
        ) : null}
      </ul>
      <p className="ride-foot">
        Worked out from {owned(name)} closing prices: daily for the last year, weekly before that. Past prices say nothing certain about future ones.
      </p>
    </div>
  );
}
