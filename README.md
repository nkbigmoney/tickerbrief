<p align="center">
  <img src="public/logo.svg" alt="TickerBrief" height="48">
</p>

<p align="center">
  <strong>Company financials, explained in plain English.</strong><br>
  Type a ticker and get a one-page brief: six graded measures, five years of charts, and a clear read on what the numbers mean.
</p>

<p align="center">
  <a href="https://tickerbrief-orpin.vercel.app"><strong>Live demo</strong></a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#deploy-to-vercel">Deploy</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15-black" alt="Next.js 15">
  <img src="https://img.shields.io/badge/React-19-61dafb" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License">
</p>

![TickerBrief home page](docs/home.png)

## Why TickerBrief

Annual reports are long, and most stock sites bury the useful numbers under jargon. TickerBrief pulls the figures that matter from a company's income statement, balance sheet and cash flow statement, grades each one against simple rules of thumb, and tells you in a sentence or two what it means and what to ask next. It is built for people who want to understand a business before they think about buying its shares.

## Screenshots

| The brief | The scorecard |
| --- | --- |
| ![A company brief for Apple](docs/brief.png) | ![Six graded measures with plain-English explanations](docs/scorecard.png) |

| Compare companies | Your portfolio |
| --- | --- |
| ![Apple, Microsoft and Coca-Cola side by side](docs/compare.png) | ![Portfolio totals, buy strength and allocation charts](docs/portfolio.png) |

## Features

**Understand a company**
- **Scorecard.** Sales growth, profit margin, P/E, debt-to-equity, current ratio and return on equity, each with a grade, a one-line explanation and a question worth asking.
- **Buy strength.** A single score out of 100 that combines the six measures at today's share price, with a breakdown of where the points came from.
- **Deeper sections.** Profit vs. cash, what changed this year, warning signs, dividends and buybacks, share price history, P/E through the years, and similar companies.

**Compare and track**
- **Compare.** Two to four companies side by side, with the strongest figure in each row highlighted and a relative price chart.
- **Watchlist and portfolio.** Track companies and holdings (funds such as VOO or QQQ included), see allocation by company and sector, and try "what if I added…" scenarios. Everything is stored in your browser.
- **Share a brief.** Public links such as `/share/AAPL` open without signing in and show a rich preview card in Slack, iMessage or LinkedIn.

**Built for everyday use**
- Search by company name or ticker, with a <kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>K</kbd> command palette.
- 14 display currencies, light and dark themes, and sections you can switch on or off.
- Backup and restore to move your data between devices, and installable as a home-screen app.
- A glossary of every term the app uses.

## Tech stack

- [Next.js 15](https://nextjs.org) (App Router) with React 19 and TypeScript
- [Auth.js](https://authjs.dev) for guest, GitHub and Google sign-in
- [Recharts](https://recharts.org) for charts, [Zod](https://zod.dev) for validation
- [Financial Modeling Prep](https://site.financialmodelingprep.com) for market data, [Frankfurter](https://frankfurter.dev) for exchange rates
- [Vitest](https://vitest.dev) for tests

## Getting started

You'll need **Node.js 20 or newer**.

```bash
git clone https://github.com/nkbigmoney/tickerbrief.git
cd tickerbrief
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), choose **Continue as guest**, and search for `AAPL`.

No setup is needed to try it. In development the app uses a built-in secret, enables guest sign-in, and runs on demo data for AAPL, MSFT, KO and TSLA. To use live data or your own sign-in providers, copy the example settings file and fill it in:

```bash
cp .env.example .env.local
```

Generate a value for `AUTH_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Settings (environment variables)

All settings live in `.env.local` on your computer and in **Project Settings → Environment Variables** on Vercel. `.env.local` is git-ignored, so secrets never reach GitHub.

| Variable | Needed? | What it does |
| --- | --- | --- |
| `AUTH_SECRET` | Yes, when deployed | Encrypts the sign-in cookie. A random string of 32 or more characters. Production builds stop with a clear error if it is missing or still the example value. |
| `FMP_API_KEY` | No | Market-data key. Without it the app runs in demo mode. |
| `ENABLE_GUEST_LOGIN` | No | `true` shows the "Continue as guest" form. Off by default when deployed. |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | No | Turns on "Continue with GitHub". |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | No | Turns on "Continue with Google". |
| `AUTH_TRUST_HOST` | Rarely | Set to `true` only for `npm start` on your own machine or a host other than Vercel. |

Turn on at least one sign-in method, or nobody can get in.

### Live market data

1. Create a free account at [Financial Modeling Prep](https://site.financialmodelingprep.com/developer/docs) and copy the API key from your dashboard.
2. Put it in `.env.local` (and later in Vercel) as `FMP_API_KEY=your_key`.
3. Restart the app. The dashboard will say "Live data is on".

The free plan allows 250 requests a day and up to five years of annual statements for US companies. One company costs four requests (profile, income statement, balance sheet, cash flow), and results are cached for six hours, so that is roughly 60 new companies a day. The profile is asked for first, so a fund or a mistyped ticker costs one request, not four. Sections switched off in Settings cost nothing: with Profit vs cash, Dividends and buybacks, Warning signs and What changed this year all off, the cash flow statement is skipped, and the same goes for the price history, similar companies, today's biggest moves and the compare chart. Name searches that the built-in list cannot answer cost one more request each and are cached for a day. The price history costs one request per company (cached six hours) and is shared by the share price chart, "ups and downs", the P/E history and the Compare chart. "Similar companies" costs one per company outside the built-in groups (cached a day). All of these can be switched off in Settings. Public share pages are limited to 20 a minute per visitor so strangers cannot use up the quota. If the limit is hit, the four demo companies keep working.

The key is read only in `lib/company.ts`, which runs on the server. It is never sent to the browser.

Visitors can also add their own key under **Settings → Your own data key**. It is checked once, kept in an http-only cookie in their browser, and used on the server for their lookups only, so they spend their own allowance instead of the site's. It is never saved against an account or included in a backup file; because it is part of each data request's address, it can sit in the server's short-term cache of answers for up to a day.

### Sign-in

- **Guest** (`ENABLE_GUEST_LOGIN=true`): visitors type a display name and get an 8-hour session. No password, no stored accounts. Set it to `false` if you want only real accounts.
- **GitHub**: go to [GitHub → Settings → Developer settings → OAuth Apps](https://github.com/settings/developers) → **New OAuth App**. Set the callback URL to `https://YOUR-SITE/api/auth/callback/github` (use `http://localhost:3000/...` for local work). Copy the client ID and a new client secret into `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`.
- **Google**:
  1. In the [Google Cloud console](https://console.cloud.google.com/), create a project (any name, for example TickerBrief).
  2. Open **APIs & Services → OAuth consent screen** (also called **Google Auth Platform**). Choose **External**, enter the app name and your support email, and save. Basic sign-in asks only for name, email and profile, so Google does not need to review the app.
  3. Under **Audience**, press **Publish app** so anyone with a Google account can sign in. While it stays in **Testing**, only the test users you list there can.
  4. Open **Credentials → Create credentials → OAuth client ID**, choose **Web application**, and add the authorised redirect URI `https://YOUR-SITE/api/auth/callback/google` (add `http://localhost:3000/api/auth/callback/google` too for local work).
  5. Copy the client ID and client secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`, then redeploy.

  The "Continue with Google" button appears once both are set. Google shares the person's name and email address; TickerBrief keeps only the name and an account ID in the encrypted session cookie.

OAuth sign-in works on the address you registered. Vercel preview deployments have different addresses, so test OAuth on the production URL.

### Exchange rates

Currency conversion uses daily reference rates from [Frankfurter](https://frankfurter.dev) (European Central Bank data). It needs no key and is fetched on the server, cached for 12 hours. If it cannot be reached, approximate built-in rates from `lib/currency.ts` are used. Past years are converted at today's rate, not the rate of the time.

## Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new), sign in with GitHub and import this repository.
2. Before pressing Deploy, open **Environment Variables** and add:
   - `AUTH_SECRET` = a random string of 32 or more characters (the `node -e ...` command above prints one)
   - `ENABLE_GUEST_LOGIN` = `true`
   - `FMP_API_KEY` = your key (optional; skip it to launch in demo mode)
3. Press **Deploy**. Vercel detects Next.js; no other settings are needed.
4. Optional: once you know the site address, set up Google or GitHub sign-in as described above, add its two variables, and redeploy.

Every push to `main` redeploys automatically.

## Security

What is in place:

- **Secrets stay on the server.** The market-data key and `AUTH_SECRET` are read from environment variables in server-only code. `.env*` files are git-ignored, and a production build refuses to run with a missing or example `AUTH_SECRET`.
- **Sign-in required.** Middleware plus a second check inside each page and API route protect `/dashboard`, `/company/*` and `/api/company/*`.
- **Sessions.** Encrypted JWT in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` on HTTPS) that expires after 8 hours. Auth.js and Next.js Server Actions provide CSRF protection.
- **Input validation.** Tickers must match `^[A-Z0-9][A-Z0-9.-]{0,9}$` on the client and again on the server. Guest names and provider names are validated with Zod. Data from the provider is type-checked and length-capped before use.
- **Rate limiting.** 90 lookups a minute per user, 240 per IP address, and 20 sign-in attempts a minute per IP address.
- **Security headers.** Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, Referrer-Policy and Permissions-Policy on every response.
- **No open redirects.** Sign-in always lands on `/dashboard`.

Honest limits:

- The rate limiter keeps its counts in memory. On Vercel each server instance counts separately, so treat it as a first line of defence. For strict limits, back `lib/ratelimit.ts` with a shared store such as Upstash Redis.
- The CSP allows inline scripts because Next.js needs them without a per-request nonce. It still blocks third-party scripts, framing and outside connections.
- Guest mode is a convenience, not an identity check. Anyone with the link can use it.

## Per-share figures

Earnings per share, dividends per share and the P/E only make sense if every year counts shares the same way as today's share price does. `lib/shares.ts` checks that before anything else uses the numbers:

- If the share count implied by today's price and market value is far from the count in the latest report, every year is rescaled to today's quoted share. This covers US-listed shares of foreign companies (one listed share can stand for several ordinary ones), companies with two share classes, and a split since the latest report.
- If the count jumps from one year to the next by a standard split ratio and the balance sheet shows no matching money raised or spent, the earlier years are restated for the split. A real share issue or buyback changes the balance sheet, so it is left alone.

## How the grades work

Grades use fixed rules of thumb from `lib/metrics.ts`. They are not adjusted by industry, which the app says on every page.

| Measure | Formula | Bands |
| --- | --- | --- |
| Sales growth | this year's sales ÷ last year's − 1 | ≥ 10% growing fast · ≥ 2% steady · ≥ −2% flat · below: shrinking |
| Profit margin | net income ÷ sales | ≥ 15% very profitable · ≥ 5% profitable · ≥ 0 thin · below: losing money |
| P/E | share price ÷ diluted earnings per share | < 12 low expectations · 12–25 typical · 25–40 high · ≥ 40 very high |
| Debt-to-equity | total debt ÷ shareholder equity | ≤ 0.5 lightly borrowed · ≤ 1.5 moderate · above: heavily borrowed |
| Short-term cushion | current assets ÷ current liabilities | ≥ 1.5 comfortable · ≥ 1 adequate · below: tight |
| Return on equity | net income ÷ shareholder equity | ≥ 15% efficient · ≥ 8% reasonable · below: weak |

P/E is described rather than judged: a high P/E is not "bad" and a low one is not "good", so the scorecard never lists it as a strength. The buy strength score below does count price: paying less for each $1 of profit earns more points.

### Buy strength

`lib/strength.ts` turns the same six measures into points and adds them up to a score out of 100. Each measure earns points on a straight line between a "nothing" level and a "full marks" level. Measures that cannot be calculated are left out and the rest are scaled back up to 100; fewer than three gives no score.

| Measure | Points | Scores nothing at | Full marks at |
| --- | --- | --- | --- |
| Sales growth | 20 | −5% | 15% |
| Profit margin | 20 | 0% | 20% |
| Price (P/E) | 20 | 45× or no profit | 12× |
| Debt-to-equity | 15 | 2.5× or negative equity | 0 |
| Short-term cushion | 10 | 0.5× | 2× |
| Return on equity | 15 | 0% | 20% |

70 and up is strong, 50 moderate, 30 weak, below that very weak. The score is a summary of past results at the current price. It is not a forecast and not a recommendation.

## Project layout

```
app/                    pages and API routes
  api/company/[ticker]  JSON endpoint (signed-in users only)
  company/[ticker]      the brief
  share/[ticker]        public share page and its preview image (no sign-in)
  glossary              every term in plain English (public)
  manifest.ts           lets phones add the site to the home screen
  error.tsx, */loading.tsx   the "something went wrong" page and loading outlines
  settings              currency, light/dark mode, username, sections
  portfolio             holdings, totals and the portfolio check-up
  compare               side-by-side comparison of two to four companies
  dashboard, signin     search and sign-in
  api/search            search suggestions (signed-in users only)
components/             scorecard, buy strength, watchlist, compare form, charts, sliders
lib/
  company.ts            market-data fetching, the only place the API key is used
  demo-data.ts          sample companies for demo mode
  metrics.ts            ratios, grades, plain-English text, what-if arithmetic
  strength.ts           the 0-100 buy strength score
  prefs.ts              the settings cookie; prefs-server.ts reads it on the server
  currency.ts, fx.ts    converting figures into the display currency; exchange rates
  terms.ts              Wikipedia links for each measure
  cash.ts               profit vs cash and free cash flow
  search.ts, popular.ts search matching; built-in list of well-known companies
  recent.ts             recently viewed, kept in the browser
  changes.ts, flags.ts  what changed this year; warning signs
  dividends.ts          dividend per share, yield and payout; buybacks
  shares.ts             keeps per-share figures in step with today's share (splits, foreign listings)
  about.ts              the plain facts about a company
  peers.ts, prices.ts   similar companies; share price history, biggest fall, year range
  pehistory.ts          P/E at each year-end
  compare.ts            share prices from a common starting point, for the Compare chart
  csv.ts                broker CSV import
  glossary.ts           glossary entries
  portfolio.ts          portfolio totals, the notes on what stands out, funds, and "what if I added"
  found.ts              turns a looked-up ticker (a company or a fund) into a holding
  backup.ts             the backup file: building it and checking one before restoring
  holdings.ts           holdings kept in the browser's local storage
  notes.ts              private notes kept in the browser's local storage
  palette.ts            the search pop-up's page jumps and compare command
  watchlist.ts          watchlist kept in the browser's local storage
  guard.ts              sign-in check, validation and rate limiting for every lookup
  ratelimit.ts, validate.ts, format.ts
public/icons/           home-screen icons
auth.ts, middleware.ts  Auth.js setup and route protection
tests/                  unit tests
```

## Tests

```bash
npm test            # 186 unit tests: validation, rate limiting, ratios, wording, data mapping,
                    # share-count fixes, price history, portfolio check-ups, backups and notes
npm run typecheck
npm run build
```

The data-mapping tests feed the code responses shaped like the provider's and check error handling for plan limits, quota and bad keys. They do not call the real service, so do one live lookup yourself after adding a key.

## Contributing

Issues and pull requests are welcome. Before opening a pull request, please make sure `npm run typecheck`, `npm test` and `npm run build` all pass.

## License

Released under the [MIT License](LICENSE).

## Disclaimer

TickerBrief is for information and education only. It is not financial, investment, tax or legal advice, and nothing in it is a recommendation to buy or sell any security. Data may be delayed, incomplete or inaccurate. Demo figures are approximate and use made-up share prices.

Live data is provided by Financial Modeling Prep. Review their terms before running a public instance: free plans are intended for personal use and may require attribution or a paid plan for public display.
