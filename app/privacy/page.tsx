import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What TickerBrief keeps about you, where it is kept, and how to remove it.",
};

const REPO = "https://github.com/nkbigmoney/tickerbrief";

export default function PrivacyPage() {
  return (
    <>
      <header className="co-head">
        <h1>Privacy</h1>
        <p className="source">What TickerBrief keeps about you, where, and for how long. Last updated December 15, 2026.</p>
      </header>

      <div className="privacy">
        <h2>Signing in</h2>
        <p>
          When you sign in with Google or GitHub, that service shares your name, email address and profile photo with
          TickerBrief. TickerBrief keeps only your name and an account ID, in an encrypted cookie in your browser that
          expires after 8 hours. The email address and photo are discarded as soon as they arrive.
        </p>
        <p>
          As a guest, only the display name you type is kept, in the same kind of cookie. There are no passwords and no
          account records on a server. Signing out deletes the cookie.
        </p>

        <h2>What stays in your browser</h2>
        <ul>
          <li>
            Your portfolio, watchlist, notes and recently viewed companies are saved in this browser only. When a page
            needs prices or figures for them, the tickers are sent to the server to look them up; the lists themselves
            are not saved there.
          </li>
          <li>
            Your settings (theme, currency, display name and which sections show) are kept in a cookie so pages load in
            the right style. They are not stored anywhere else.
          </li>
          <li>
            If you add your own data key in Settings, it is kept in a secure cookie that only the server can read, and
            used only for your lookups. It is part of each request for your data, and the server&apos;s short-term
            cache of those requests can hold it for up to a day.
          </li>
          <li>A backup file you download contains these lists and settings. It stays on your device unless you share it.</li>
        </ul>

        <h2>Company data</h2>
        <p>
          Company figures come from Financial Modeling Prep and exchange rates from Frankfurter (European Central Bank
          data). The server asks them for a company by its ticker. Nothing about you is included in those requests.
        </p>

        <h2>Limits and logs</h2>
        <p>
          To stop abuse, the server counts requests per account ID and per network address for about a minute at a
          time, in memory only. The site is hosted by Vercel, which keeps standard request logs such as network address
          and the page requested for a short time; see{" "}
          <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">
            Vercel&apos;s privacy policy
          </a>
          .
        </p>

        <h2>What TickerBrief doesn&apos;t do</h2>
        <p>
          There are no ads and no tracking or analytics scripts. Your information is never sold, rented or shared.
          Information received from Google is used only to sign you in, and its use follows the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Google API Services User Data Policy
          </a>
          , including its Limited Use requirements.
        </p>

        <h2>Removing your data</h2>
        <ul>
          <li>Sign out to delete the sign-in cookie.</li>
          <li>
            Clear this site&apos;s data in your browser settings to remove your portfolio, watchlist, notes and
            settings.
          </li>
          <li>
            To stop Google sharing your details with TickerBrief, remove it from{" "}
            <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">
              your Google account&apos;s connected apps
            </a>
            .
          </li>
        </ul>

        <h2>Questions</h2>
        <p>
          Open an issue on{" "}
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">
            TickerBrief&apos;s GitHub page
          </a>
          .
        </p>
      </div>
    </>
  );
}
