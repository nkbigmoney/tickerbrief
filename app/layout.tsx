import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { Masthead } from "@/components/Masthead";
import { Motion } from "@/components/Motion";
import { getPrefs } from "@/lib/prefs-server";

/** The site's own address, so share-link preview images get full URLs. */
function siteUrl(): URL {
  const raw = process.env.AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  try {
    return new URL(new URL(raw).origin);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "TickerBrief", template: "%s · TickerBrief" },
  description: "Company financial statements and valuation ratios, translated into plain-English scorecards. Educational only.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { theme } = await getPrefs();
  return (
    <html lang="en" data-theme={theme}>
      <body>
        <div className="bg-grid" aria-hidden="true" />
        <Masthead />
        <main className="wrap">{children}</main>
        <Motion />
      </body>
    </html>
  );
}
