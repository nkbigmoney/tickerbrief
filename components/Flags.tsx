import type { Flags as FlagsView } from "@/lib/flags";

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Easy-to-miss patterns in the annual reports, or a note that none turned up. */
export function Flags({ view }: { view: FlagsView }) {
  return (
    <ul className="pf-notes flags">
      {view.flags.length ? (
        view.flags.map((f) => (
          <li key={f.id} className="caution">
            <b>{f.title}</b>
            <p>{f.detail}</p>
          </li>
        ))
      ) : (
        <li className="good">
          <b>None of the warning signs we check for</b>
          <p>We looked for {list(view.checked)}. Nothing turned up in the figures shown here, which is not the same as nothing to worry about.</p>
        </li>
      )}
    </ul>
  );
}
