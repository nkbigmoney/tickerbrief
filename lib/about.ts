import type { About } from "./types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Words that end in a full stop without ending the sentence. */
const ABBREVIATIONS = /\b(Inc|Corp|Co|Ltd|plc|Mr|Mrs|Ms|Dr|St|No|vs|U\.S|U\.K|L\.P|N\.A|S\.A)\.$/;

/**
 * Cut a long description at the end of a sentence, so the page opens with a short read
 * and the rest sits behind "Read more".
 */
export function splitDescription(text: string, max = 340): { lead: string; rest: string } {
  const t = text.trim();
  if (t.length <= max) return { lead: t, rest: "" };
  let cut = -1;
  const ends = /[.!?](?= +[A-Z0-9“"(])/g;
  for (let m = ends.exec(t); m !== null; m = ends.exec(t)) {
    const end = m.index + 1;
    if (end > max) break;
    if (!ABBREVIATIONS.test(t.slice(0, end))) cut = end;
  }
  if (cut >= 80) return { lead: t.slice(0, cut), rest: t.slice(cut).trim() };
  const space = t.lastIndexOf(" ", max);
  const at = space >= 80 ? space : max;
  return { lead: `${t.slice(0, at).replace(/[,;:\s]+$/, "")}…`, rest: t.slice(at).trim() };
}

/** "1980-12-12" becomes "December 1980". */
export function monthYear(iso: string): string {
  const m = Number(iso.slice(5, 7));
  return m >= 1 && m <= 12 ? `${MONTHS[m - 1]} ${iso.slice(0, 4)}` : iso.slice(0, 4);
}

/** A web address without the clutter: "https://www.apple.com/" becomes "apple.com". */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export type Fact = { label: string; value: string; href?: string };

/** The short list of facts shown next to the description. Only what the profile actually has. */
export function aboutFacts(a: About): Fact[] {
  const facts: Fact[] = [];
  if (a.hq) facts.push({ label: "Head office", value: a.hq });
  if (a.ceo) facts.push({ label: "Chief executive", value: a.ceo });
  if (a.employees) facts.push({ label: "Employees", value: a.employees.toLocaleString("en-US") });
  if (a.listed) facts.push({ label: "On the stock market since", value: monthYear(a.listed) });
  if (a.exchange) facts.push({ label: "Shares trade on", value: a.exchange });
  const host = a.website ? hostOf(a.website) : "";
  if (a.website && host) facts.push({ label: "Website", value: host, href: a.website });
  return facts;
}
