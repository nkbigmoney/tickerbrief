import type { Metadata, Viewport } from "next";
// The optical-size cut: the same Inter, drawn tighter and finer at headline sizes.
import "@fontsource-variable/inter/opsz.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { Intro } from "@/components/Intro";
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
  title: { default: "TickerBrief", template: "%s | TickerBrief" },
  description: "Company financial statements and valuation ratios, translated into plain-English scorecards. Educational only.",
  applicationName: "TickerBrief",
  // On an iPhone home screen it opens full-screen under this name.
  appleWebApp: { capable: true, title: "TickerBrief", statusBarStyle: "black" },
  // Stops phones from turning large figures into "call this number" links.
  formatDetection: { telephone: false },
};

/** The colour phones use for the bar around the page, matched to the chosen theme. */
export async function generateViewport(): Promise<Viewport> {
  const { theme } = await getPrefs();
  return { themeColor: theme === "light" ? "#f5f5f7" : "#000000" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { theme } = await getPrefs();
  return (
    <html lang="en" data-theme={theme} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <Intro />
        <Masthead />
        <main className="wrap">{children}</main>
        <Motion />
      </body>
    </html>
  );
}
