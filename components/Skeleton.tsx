/** Grey placeholder shapes shown while a page's numbers are being fetched, so the layout does not jump. */

function Head({ pills = 4 }: { pills?: number }) {
  return (
    <header className="co-head" aria-hidden="true">
      <span className="sk sk-line" style={{ width: 130 }} />
      <span className="sk sk-title" />
      <div className="facts">
        {[168, 142, 176, 150].slice(0, pills).map((w, i) => (
          <span key={i} className="sk sk-pill" style={{ width: w }} />
        ))}
      </div>
    </header>
  );
}

export function BriefSkeleton({ label, cards = 6 }: { label: string; cards?: number }) {
  return (
    <div className="sk-page" role="status" aria-busy="true">
      <span className="sr">{label}</span>
      <Head />
      <div className="sk sk-block" style={{ height: 132 }} aria-hidden="true" />
      <div className="sk-head" aria-hidden="true">
        <span className="sk sk-line" style={{ width: 220, height: 22 }} />
        <span className="sk sk-line" style={{ width: 320 }} />
      </div>
      <div className="cards" aria-hidden="true">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="sk sk-block" style={{ height: 210 }} />
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ label, rows = 7 }: { label: string; rows?: number }) {
  return (
    <div className="sk-page" role="status" aria-busy="true">
      <span className="sr">{label}</span>
      <Head pills={0} />
      <div className="sk-table" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-row">
            <span className="sk sk-line" style={{ width: "58%" }} />
            <span className="sk sk-line" style={{ width: "72%" }} />
            <span className="sk sk-line" style={{ width: "64%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
