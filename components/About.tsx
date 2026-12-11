import { aboutFacts, splitDescription } from "@/lib/about";
import type { About as AboutData } from "@/lib/types";

/** What the company does and a few plain facts about it. */
export function About({ about, live }: { about: AboutData; live: boolean }) {
  const facts = aboutFacts(about);
  const text = about.description ? splitDescription(about.description) : null;
  return (
    <div className={`about${text && facts.length ? "" : " one"}`}>
      {text ? (
        <div className="about-text">
          <p>{text.lead}</p>
          {text.rest ? (
            <details>
              <summary>Read more</summary>
              <p>{text.rest}</p>
            </details>
          ) : null}
          {live ? <p className="about-src">Description from the data provider, in its own words.</p> : null}
        </div>
      ) : null}
      {facts.length ? (
        <dl className="about-facts">
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>
                {f.href ? (
                  <a href={f.href} target="_blank" rel="noopener noreferrer nofollow">{f.value}</a>
                ) : (
                  f.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
