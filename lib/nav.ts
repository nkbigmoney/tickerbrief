/** The name of the event that says "a page change has started". The top bar's line listens for it. */
export const NAV_START = "tb:nav-start";

/**
 * Call this just before sending the reader to another page from code (a search box, a shortcut), so the
 * line in the top bar starts moving while the page is fetched. Links announce themselves; this is only
 * for moves a link did not make. A move that stays on the same page (only what comes after the "?"
 * changes) is not announced, because nothing would tell the line that it had finished.
 */
export function announceNav(href: string) {
  if (typeof window === "undefined") return;
  try {
    if (new URL(href, window.location.href).pathname === window.location.pathname) return;
  } catch {
    return;
  }
  window.dispatchEvent(new Event(NAV_START));
}

/** The parts of an address that decide whether following a link is a page change. */
type Place = { origin: string; pathname: string };

/**
 * Does following this link leave the open page for another page of this site? Links that open elsewhere
 * (a new tab, a download, another site) and jumps within the open page do not.
 */
export function leavesPage(link: Place & { target?: string; download?: boolean }, here: Place): boolean {
  if (link.download || (link.target && link.target !== "_self")) return false;
  return link.origin === here.origin && link.pathname !== here.pathname;
}

/** The tab a page belongs to: its own address, or a page beneath it. None for pages outside the tabs. */
export function tabFor(pathname: string, hrefs: readonly string[]): string | null {
  return hrefs.find((h) => pathname === h || pathname.startsWith(`${h}/`)) ?? null;
}
