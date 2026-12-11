import type { MetadataRoute } from "next";

/**
 * Lets phones and computers add TickerBrief to the home screen and open it full-screen, like an app.
 * There is no offline mode: the numbers always come fresh from the server.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TickerBrief",
    short_name: "TickerBrief",
    description: "Company financial statements and valuation ratios, translated into plain-English scorecards. Educational only.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#08090a",
    theme_color: "#08090a",
    categories: ["finance", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
