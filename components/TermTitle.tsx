import { Term } from "./Term";

/** A measure's title. Pointing at it or tapping it shows what the term means. */
export function TermTitle({ id, label, className }: { id: string; label: string; className?: string }) {
  return (
    <h3 className={className}>
      <Term id={id} icon>
        {label}
      </Term>
    </h3>
  );
}
