# TickerBrief

Financial statements and earnings, made simple.

Type a stock ticker and TickerBrief turns the company's income statement, balance sheet and valuation ratios into a one-page brief: six graded measures in plain English, a "where $100 of sales went" bar, five-year charts, and sliders that show how assumptions move a share price. It explains; it never tells anyone what to buy or sell.

![A TickerBrief scorecard](docs/scorecard.png)

![The what-if sliders](docs/what-if.png)

## What is in the box

- **Scorecard.** Sales growth, profit margin, P/E, debt-to-equity, short-term cushion (current ratio) and return on equity. Each card has the number, a grade, a sentence about this company, and a question worth asking next.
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

The free plan allows 250 requests a day and up to five years of annual statements for US companies. One company costs three requests, and results are cached for six hours, so that is roughly 80 new companies a day. If the limit is hit, the four demo companies keep working.

The key is read only in `lib/company.ts`, which runs on the server. It is never sent to the browser.

### Sign-in

- **Guest** (`ENABLE_GUEST_LOGIN=true`): visitors type a display name and get an 8-hour session. No password, no stored accounts. Handy for a classroom test; set it to `false` if you want only real accounts.
- **GitHub**: go to [GitHub → Settings → Developer settings → OAuth Apps](https://github.com/settings/developers) → **New OAuth App**. Set the callback URL to `https://YOUR-SITE/api/auth/callback/github` (use `http://localhost:3000/...` for local work). Copy the client ID and a new client secret into `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`.
- **Google**: create an OAuth client in the [Google Cloud console](https://console.cloud.google.com/apis/credentials) with the redirect URI `https://YOUR-SITE/api/auth/callback/google`, then fill in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

OAuth sign-in works on the address you registered. Vercel preview deployments have different addresses, so test OAuth on the production URL.

## Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new), sign in with GitHub and import this repository.
2. Before pressing Deploy, open **Environment Variables** and add:
   - `AUTH_SECRET` = a random string of 32 or more characters (the `node -e ...` command above prints one)
   - `ENABLE_GUEST_LOGIN` = `true`
   - `FMP_API_KEY` = your key (optional; skip it to launch in demo mode)
3. Press **Deploy**. Vercel detects Next.js; no other settings are needed.
4. Optional: once you know the site address, create the GitHub OAuth app described above, add `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`, and redeploy.

Every push to `main` redeploys automatically.

## Security

What is in place:

- **Secrets stay on the server.** The market-data key and `AUTH_SECRET` are read from environment variables in server-only code. `.env*` files are git-ignored, and a production build refuses to run with a missing or example `AUTH_SECRET`.
- **Sign-in required.** Middleware plus a second check inside each page and API route protect `/dashboard`, `/company/*` and `/api/company/*`.
- **Sessions.** Encrypted JWT in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` on HTTPS) that expires after 8 hours. Auth.js and Next.js Server Actions provide CSRF protection.
- **Input validation.** Tickers must match `^[A-Z0-9][A-Z0-9.-]{0,9}$` on the client and again on the server. Guest names and provider names are validated with Zod. Data from the provider is type-checked and length-capped before use.
- **Rate limiting.** 30 lookups a minute per user, 120 per IP address, and 20 sign-in attempts a minute per IP address.
- **Security headers.** Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, Referrer-Policy and Permissions-Policy on every response.
- **No open redirects.** Sign-in always lands on `/dashboard`.

Honest limits:

- The rate limiter keeps its counts in memory. On Vercel each server instance counts separately, so treat it as a first line of defence. For strict limits, back `lib/ratelimit.ts` with a shared store such as Upstash Redis.
- The CSP allows inline scripts because Next.js needs them without a per-request nonce. It still blocks third-party scripts, framing and outside connections.
- Guest mode is a convenience, not an identity check. Anyone with the link can use it.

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

P/E is described rather than judged: a high P/E is not "bad" and a low one is not "good", so it never appears as a strength.

## Project layout

```
app/                    pages and API routes
  api/company/[ticker]  JSON endpoint (signed-in users only)
  company/[ticker]      the brief
  dashboard, signin     search and sign-in
components/             scorecard, charts, sliders, search box
lib/
  company.ts            market-data fetching, the only place the API key is used
  demo-data.ts          sample companies for demo mode
  metrics.ts            ratios, grades, plain-English text, what-if arithmetic
  guard.ts              sign-in check, validation and rate limiting for every lookup
  ratelimit.ts, validate.ts, format.ts
auth.ts, middleware.ts  Auth.js setup and route protection
tests/                  unit tests
```

## Tests

```bash
npm test            # 24 unit tests: validation, rate limiting, ratios, wording, data mapping
npm run typecheck
npm run build
```

The data-mapping tests feed the code responses shaped like the provider's and check error handling for plan limits, quota and bad keys. They do not call the real service, so do one live lookup yourself after adding a key.

## Ideas for a usability study

To compare TickerBrief with a standard finance site, give two groups the same short quiz about one company (for example: "Did sales grow last year?", "Does it owe more than it owns?", "Is the market expecting fast growth?"). Record time to answer, number correct, and a 1–5 confidence rating, then swap companies and tools so each person uses both.

## Disclaimer

TickerBrief is an educational project. It is not financial, investment, tax or legal advice, and nothing in it is a recommendation to buy or sell anything. Data can be delayed, incomplete or wrong. The demo figures are rough and hand-entered, with made-up share prices.

Live data is provided by Financial Modeling Prep. Check their terms before sharing the site widely: free plans are meant for personal use and may require attribution or a different plan for public display.
