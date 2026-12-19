# TickerBrief (Beta)

Financial statements and earnings, made simple.

**Live site:** https://tickerbrief-orpin.vercel.app



![TickerBrief home page](docs/home.png)


## What is in the box

- **Scorecard.** Sales growth, profit margin, P/E, debt-to-equity, short-term cushion (current ratio) and return on equity. Each card has the number, a grade, a sentence about this company, and a question worth asking next.
- **Buy strength.** One score out of 100 that rolls the six scorecard measures together at today's share price, with the points each measure contributed.
- **Compare.** Put two to four companies side by side: buy strength, every scorecard measure, price and size, dividend yield, cash for each 1 of profit and the number of warning signs, with the strongest figure in each row marked. One chart shows every company's share price from the same starting point, as a percentage change over one or five years (live data only).
- **Watchlist.** Save companies from their brief and see them on the dashboard with their last price and buy strength. Stored in the browser, so it needs no database.
- **Portfolio.** Enter the shares you own (and, optionally, what you paid) to see the total value, each holding's share of it, an overall buy strength, pie charts of where the money sits by company and by sector, and notes on what stands out: too much in one company or sector, weak holdings, big moves since purchase. Funds such as VOO or QQQ count toward the totals at their latest price, marked as a fund with no score. Stored in the browser; only tickers are sent to the server.
- **What if I added…** In the portfolio, type a ticker and an amount of money to see how the total, the mix, the overall score and the yearly dividends would shift, and which notes would appear or go away. It is arithmetic on your own numbers; nothing is saved.
- **Settings.** Display currency (14 to choose from, converted at the day's exchange rate), light or dark mode, the name your dashboard greets you by, and which parts of the app show (company page sections, recently viewed, the compare chart, portfolio charts and what-if). Saved in a browser cookie.
- **Back up and move devices.** Settings can download the watchlist, portfolio, notes, recently viewed list and settings as one small file, and load that file in another browser. The file goes from the browser to your own device and back; nothing is uploaded.
- **Install on your phone.** A web app manifest and icons let phones and computers add TickerBrief to the home screen and open it full-screen. There is no offline mode: numbers always come fresh from the server.
- **Search by name.** Type "coca cola" or "KO". Common companies are matched from a built-in list; others are looked up with the data provider. Clicking the empty search bar shows recently viewed companies.
- **Profit vs cash.** Compares each year's profit with the cash that actually came in from running the business, and shows free cash flow (cash left after spending on equipment and buildings).
- **What changed this year.** The latest annual report next to the one before: sales, profit, margin, debt, cash, share count and dividend, each with the change.
- **Warning signs.** Flags for patterns that are easy to miss: more shares every year, margins falling three years running, debt growing faster than sales, profit not turning into cash, losses, shrinking sales, owing more than it owns, and dividends bigger than profit.
- **Dividends and buybacks.** What the company paid per share each year, as a share of today's price and of its profit, and whether it has been growing. Next to it, what the company spent taking its own shares off the market, and the two together as a share of profit. Worked out from the cash flow statement, so it costs no extra requests.
- **About the company.** What it does, where it is based, who runs it, how many people work there, its website and when its shares first traded, from the listing profile the brief already fetches.
- **Share price chart.** One and five years of daily closing prices (live data only).
- **Ups and downs.** The biggest fall in the price history and how long it took to get back, where today's price sits between the year's low and high, and what 1,000 put in at the start would be worth now (live data only).
- **Price compared with profit, through the years.** The P/E at each financial year-end next to today's, described and never judged (live data only).
- **Similar companies.** Competitors to open or compare in one click. Common companies come from built-in groups; others are looked up once a day.
- **Share a brief.** A Share button copies a public link (`/share/AAPL`) that anyone can open without signing in. Pasted into LinkedIn, iMessage or Slack it shows a preview card with the company, buy strength and three grades.
- **Glossary.** Every term the app uses, in plain English, with a search box and Wikipedia links. Public.
- **Search from anywhere.** Press Cmd+K (Ctrl+K on Windows), or use the Search button in the top bar, to look up a company from any page. Type a page's name (portfolio, settings, glossary) to jump there, or type "compare" and then two to four companies with commas between them to open them side by side.
- **Section index.** A jump list for the company page: a rail at the right edge on wide screens, a Sections button in the corner on phones. It can be switched off in Settings.
- **Open the company's own website.** Double-click (or double-tap) the company's name at the top of its page.
- **Save a brief as a PDF.** A Save as PDF button opens the print window with a clean, light layout made for paper.
- **Private notes.** Off by default. Switched on in Settings, each company page gets a notes box saved in the browser and included in the backup file, and the dashboard lists every company you have written about.
- **Words explained where they appear.** On the company page, the measure names and labels like Company value or Debt are glossary words: point at one or tap it for a short explanation, with links to the glossary and Wikipedia.
- **Since you added it.** Each watchlist company shows how its price and buy strength have moved since you saved it.
- **Today's biggest moves.** The dashboard lists the day's five biggest rises and five biggest falls among shares on the New York Stock Exchange and Nasdaq priced at $5 or more, so penny stocks and over-the-counter shares stay out. Two requests, cached for an hour. It only appears with live data, and only if the data plan offers the lists. It can be switched off in Settings.
- **Moving sand.** The home page sits on a faint pattern of wind ripples in sand, drawn in the page's own colours, that drifts slowly and parts around the pointer. A fainter strip of the same sand runs through the top bar. It holds still for anyone who has reduced motion turned on, is left out when printing, and can be switched off in Settings.
- **Try it without signing in.** The home page shows a sample brief you can click through (the scorecard, where the sales money went, five years of sales and profit, and a working what-if slider), built from the same demo data and the same code as a real brief. Below it are cards for the four demo companies, which open the public share pages.
- **Loading screens.** The company, compare and share pages show a grey outline of the page while the numbers are fetched.
- **Keyboard.** Press `/` on any page to jump to the search box.
- **Broker import.** Load the positions CSV that Fidelity, Schwab, Vanguard, E*TRADE and most brokers export. The file is read in the browser and never uploaded.
- **Dividend income.** The portfolio adds up what your holdings pay each year at the latest rate.
- **Wikipedia links.** Click the title of any scorecard measure for a pop-up that links to the Wikipedia article on that term.
- **Charts.** Sales and profit, three margins, and what the company owns versus owes, labelled in everyday words. The same numbers are available as a table.
- **What-if sliders.** Drag growth, margin, P/E and time horizon and watch the arithmetic. They start from last year's numbers, and with growth set to zero the result lands on today's share price.
- **Sign-in.** Auth.js with GitHub and Google OAuth, plus an optional guest mode for quick testing.
- **Demo mode.** Works with no API key using sample data for AAPL, MSFT, KO and TSLA.

Built with Next.js 15 (App Router), TypeScript, Auth.js v5, Recharts and Zod.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000, choose **Continue as guest**, and try `AAPL`. With no setup at all, development mode uses a built-in development secret, guest sign-in and demo data.

To add your own keys, copy the example settings file and edit the copy:

```bash
cp .env.example .env.local
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # paste the output after AUTH_SECRET=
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
npm test            # 162 unit tests: validation, rate limiting, ratios, wording, data mapping,
                    # share-count fixes, price history, portfolio check-ups, backups and notes
npm run typecheck
npm run build
```

The data-mapping tests feed the code responses shaped like the provider's and check error handling for plan limits, quota and bad keys. They do not call the real service, so do one live lookup yourself after adding a key.

## Disclaimer

TickerBrief is for information and learning only. It is not financial, investment, tax or legal advice, and nothing in it is a recommendation to buy or sell anything. Data can be delayed, incomplete or wrong. The demo figures are rough and hand-entered, with made-up share prices.

Live data is provided by Financial Modeling Prep. Check their terms before sharing the site widely: free plans are meant for personal use and may require attribution or a different plan for public display.
