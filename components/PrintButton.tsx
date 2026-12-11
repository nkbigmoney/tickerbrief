"use client";

/** Opens the browser's print window, where "Save as PDF" is one of the choices. The page has its own print layout. */
export function PrintButton() {
  return (
    <button type="button" className="btn sm ghost" onClick={() => window.print()}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="btn-ico">
        <path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 20h14" />
      </svg>
      Save as PDF
    </button>
  );
}
