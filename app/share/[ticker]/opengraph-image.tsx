import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { fmtPrice } from "@/lib/format";
import type { Tone } from "@/lib/types";
import { sharedBrief } from "./lookup";

export const alt = "A TickerBrief company brief: buy strength and three graded measures.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** IBM Plex Sans, read from the repo. If it cannot be read, the image falls back to the built-in font. */
async function fonts() {
  try {
    const dir = join(process.cwd(), "assets/fonts");
    const [regular, semibold] = await Promise.all([
      readFile(join(dir, "ibm-plex-sans-latin-400-normal.woff")),
      readFile(join(dir, "ibm-plex-sans-latin-600-normal.woff")),
    ]);
    return [
      { name: "Plex", data: regular, weight: 400 as const, style: "normal" as const },
      { name: "Plex", data: semibold, weight: 600 as const, style: "normal" as const },
    ];
  } catch {
    return undefined;
  }
}

const C = { bg: "#08090a", card: "#121315", line: "rgba(255,255,255,0.12)", text: "#f7f8f8", muted: "#8a8f98", faint: "#62666d" };
const TONE: Record<Tone, [string, string]> = {
  good: ["#3ecf8e", "rgba(62,207,142,0.14)"],
  neutral: ["#f5b84a", "rgba(245,184,74,0.14)"],
  caution: ["#ff6b5b", "rgba(255,107,91,0.14)"],
  info: ["#b4bcd0", "rgba(180,188,208,0.12)"],
  na: ["#8a8f98", "rgba(138,143,152,0.12)"],
};

function Logo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <svg width="44" height="44" viewBox="0 0 32 32">
        <path d="M9 4.5H23A5.5 5.5 0 0 1 28.5 10V17.5A5.5 5.5 0 0 1 23 23H14.5L9.5 27.5V23H9A5.5 5.5 0 0 1 3.5 17.5V10A5.5 5.5 0 0 1 9 4.5Z" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8.5 18L12.5 14.2 15.8 16.2 20.5 10.8" fill="none" stroke={C.text} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="22.6" cy="9.6" r="2.4" fill="#3ecf8e" />
      </svg>
      <div style={{ display: "flex", fontSize: 32, fontWeight: 600, letterSpacing: -0.5 }}>
        <span style={{ color: C.text }}>Ticker</span>
        <span style={{ color: C.muted }}>Brief</span>
      </div>
    </div>
  );
}

function Pill({ text, tone, big = false }: { text: string; tone: Tone; big?: boolean }) {
  const [fg, bg] = TONE[tone];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: big ? "6px 16px 6px 12px" : "4px 12px 4px 10px", borderRadius: 99, background: bg, color: fg, fontSize: big ? 22 : 17 }}>
      <div style={{ width: big ? 9 : 7, height: big ? 9 : 7, borderRadius: 99, background: fg }} />
      <span>{text}</span>
    </div>
  );
}

/** The picture shown when a share link is pasted into LinkedIn, iMessage, Slack and the like. */
export default async function Image({ params }: { params: Promise<{ ticker: string }> | { ticker: string } }) {
  const { ticker } = await params;
  const [r, font] = await Promise.all([sharedBrief(ticker), fonts()]);
  // By default the picture is sent as "keep for a year, never ask again", yet its address stays the same
  // while the price and score move. An hour is long enough for link previews and short enough to stay true.
  const base = { ...size, ...(font ? { fonts: font } : {}) };
  const opts = { ...base, headers: { "cache-control": "public, max-age=3600" } };
  const frame = { fontFamily: font ? "Plex" : undefined, width: "100%", height: "100%", display: "flex", flexDirection: "column" as const, background: C.bg, color: C.text, padding: "56px 64px", backgroundImage: "radial-gradient(circle at 50% 0%, rgba(62,207,142,0.16), rgba(8,9,10,0) 60%)" };

  if (!r.ok) {
    return new ImageResponse(
      (
        <div style={{ ...frame, alignItems: "center", justifyContent: "center", gap: 28 }}>
          <Logo />
          <div style={{ display: "flex", fontSize: 44, fontWeight: 600, letterSpacing: -1 }}>What the numbers say, in plain English.</div>
        </div>
      ),
      // The stand-in for a brief that could not be loaded just now must not be kept at all.
      { ...base, headers: { "cache-control": "no-store" } },
    );
  }

  const { company: c, scorecard, strength } = r.data;
  const pick = ["growth", "margin", "de"].map((id) => scorecard.find((s) => s.id === id)).filter((s) => s !== undefined);
  const name = c.name.length > 34 ? `${c.name.slice(0, 33)}…` : c.name;

  return new ImageResponse(
    (
      <div style={frame}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Logo />
          <div style={{ display: "flex", fontSize: 22, color: C.muted }}>Company brief</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 52, gap: 32 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, color: C.muted }}>{`${c.symbol}, ${fmtPrice(c.price, c.priceCurrency ?? c.currency)}`}</div>
            {/* Nothing here shrinks to fit, so a long name is set smaller to leave the score its room. */}
            <div style={{ display: "flex", fontSize: name.length > 24 ? 44 : 62, fontWeight: 600, letterSpacing: name.length > 24 ? -1 : -2, marginTop: 6 }}>{name}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 }}>
            <div style={{ display: "flex", fontSize: 22, color: C.muted }}>Buy strength</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <span style={{ fontSize: 76, fontWeight: 600, letterSpacing: -2, lineHeight: 1 }}>{strength.score === null ? "n/a" : String(strength.score)}</span>
              {strength.score !== null ? <span style={{ fontSize: 28, color: C.faint }}>/100</span> : null}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 40 }}>
          {pick.map((s) => (
            <div key={s.id} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10, padding: "22px 24px", borderRadius: 18, background: C.card, border: `1px solid ${C.line}` }}>
              <div style={{ display: "flex", fontSize: 20, color: C.muted }}>{s.label}</div>
              <div style={{ display: "flex", fontSize: 44, fontWeight: 600, letterSpacing: -1 }}>{s.display}</div>
              <div style={{ display: "flex" }}>
                <Pill text={s.grade} tone={s.tone} />
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto", fontSize: 19, color: C.faint }}>
          <span>{`From the ${c.years[c.years.length - 1].year} annual report. For learning, not advice.`}</span>
          <Pill text={strength.label} tone={strength.tone} big />
        </div>
      </div>
    ),
    opts,
  );
}
