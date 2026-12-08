import type { Metadata } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { Masthead } from "@/components/Masthead";
import { Motion } from "@/components/Motion";

export const metadata: Metadata = {
  title: { default: "TickerBrief", template: "%s · TickerBrief" },
  description: "Company financial statements and valuation ratios, translated into plain-English scorecards. Educational only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Masthead />
        <main className="wrap">{children}</main>
        <Motion />
      </body>
    </html>
  );
}
