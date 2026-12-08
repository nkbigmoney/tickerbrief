import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { Masthead } from "@/components/Masthead";
import { Motion } from "@/components/Motion";
import { getPrefs } from "@/lib/prefs-server";

export const metadata: Metadata = {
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
