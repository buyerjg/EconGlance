# EconGlance

Runs on Cloudflare Workers (see Deploy below).

Daily US market brief: market closes, what moved markets, official economic data (FRED),
what America searched (Google Trends), and "this day in markets" 1–10 years ago.

## How it works

- **Data** lives in Supabase (project `econglance`, ref `phurihuyuocghixzgkfe`, us-east-1, account econglance@outlook.com; GitHub repo `buyerjg/EconGlance`):
  - `briefing.us_daily` — one row per day, written each morning by a scheduled Claude task.
  - `briefing.series` / `briefing.observations` — 23 official US series pulled from FRED by `pg_cron` twice a day.
  - Site-facing functions `public.tt_today()`, `public.tt_series()`, `public.tt_catalog()` are callable **only** with the secret key.
- **Site** is a Cloudflare Worker with static assets (no build step). `src/worker.js` routes requests to the page and API modules in `functions/`; files in `public/` are served directly. A daily cron in the Worker pings Supabase so the free project never pauses:
  - `/` today's brief, `/indicators`, `/indicator/:id` — rendered on the server for SEO.
  - `/api/*` — data for charts. Blocked for scripts/bots; anonymous visitors get 1 year, signed-in users get full history.
  - `/login` — free account via Supabase email link.

## Deploy (Cloudflare Workers)

1. Cloudflare dashboard → Workers & Pages → Create → Workers → Import a repository → `buyerjg/EconGlance`.
2. Build settings: build command **empty**, deploy command **`npx wrangler deploy`** (the default). Config is in `wrangler.jsonc`.
3. Worker → Settings → Variables and Secrets → add **`SUPABASE_SECRET_KEY`** as type **Secret**
   (Supabase → Project Settings → API Keys → Secret keys). Never commit it. Optional: `CONTACT_EMAIL` (plain text).
4. Supabase → Authentication → URL Configuration: set Site URL to the Worker URL (or your domain) and add `https://<your-domain>/**` to Redirect URLs (the wildcard lets sign-in return people to the page they were on).

## Bot protection (dashboard settings)

- Security → Bots → **Bot Fight Mode: On**.
- Security → WAF → Rate limiting rule: path starts with `/api/` → e.g. 60 requests / 1 minute per IP → Block.
- Optional: Cloudflare Turnstile on `/login` (Supabase Auth → Attack Protection → CAPTCHA).

## Company financials (SEC EDGAR)

- Source: SEC XBRL "frames" API (`data.sec.gov/api/xbrl/frames`) — US government data, free to republish.
- Tables in the `briefing` schema: `companies` (tickers), `fin_tags` (which XBRL tags map to which metric), `fin_raw` (values), `fin_bad` (values rejected as filer errors), `company_latest` (rankings summary).
- Daily job `sec-financials` (22:40 UTC) runs `briefing.refresh_financials()`: refreshes the latest years and quarters, checks suspicious annual values against each company's own 10-K (`repair_suspects`), and rebuilds rankings. Ticker list refreshes weekly (`sec-companies`).
- Pages: `/companies`, `/company/:ticker` (companies and gold/silver/crypto ETFs, `kind = fund`), `/rankings/:metric` (incl. `/rankings/fund-assets`).

## ETFs (SEC Form N-PORT)

- `briefing.etfs` lists ~300 large ETFs (`fund_key` = SEC series ID, or the trust's CIK for unit investment trusts such as SPY, DIA, MDY). `briefing.etf_holdings` keeps each fund's top 50 holdings, linked to `companies` by issuer name where unambiguous.
- Job `etf-nport` (twice an hour) runs `call briefing.refresh_etfs(15)`: checks the 15 least recently checked ETFs for a newer public N-PORT and loads it, saving each fund on its own. Every ETF is checked about once a day.
- Job `search-trends` (every hour) keeps the "What America searched" list on the home page (`briefing.search_trends`).
- Pages: `/etfs`, `/etf/:ticker` (top 10 public, top 50 signed in), and an "ETFs that hold …" table on each company page.

## Investor playbooks

- `/playbooks`, `/playbooks/buffett-indicator`, `/playbooks/druckenmiller-checklist`, `/playbooks/dalio-debt-cycle`.
- Definitions and rules live in `functions/_playbooks.js`; data comes from FRED series in `briefing.series` (building-block series are `hidden` from the indicator list). `?vs=YYYY-MM-DD` compares any past date with today.

## Famous investors (SEC Form 13F)

- `briefing.managers` lists ~24 well-known managers (CIK, slug, person). Job `sec-13f` (every 10 minutes) runs `briefing.refresh_managers(6)`: loads each manager's two latest original 13F-HR filings into `briefing.mgr_holdings` (values normalised to dollars), keeps two quarters, and links holdings to `companies` by CUSIP (via ETF holdings) or issuer name.
- `briefing.mgr_positions` compares the two quarters (new / added / reduced / sold).
- Pages: `/investors`, `/investor/:slug` (top 25 public, all signed in), and "Famous investors who own …" on company pages.

## Mortgage rates, Treasury yields, inflation

Freddie Mac's weekly survey (MORTGAGE30US, MORTGAGE15US; publishing allowed with attribution) and the full Treasury curve come from FRED with the other series. `/mortgage-rates`, `/mortgage/<amount>` (50 loan sizes), `/treasury-yields`, `/inflation-rate`; the mortgage, affordability and refinance calculators start at this week's rate (`tt_rates`).

## ETF comparisons

`briefing.refresh_etf_pairs()` (Sundays) stores the overlap between every two ETFs' top-50 holdings. `/compare-etfs/<a>-vs-<b>` shows a range: the low end counts only the stored top 50, the high end assumes the rest overlaps as much as it could.

## Insider trading (SEC Form 4)

`insider_discover` reads EDGAR's latest-filings feed every 5 minutes, `insider_discover_day` adds anything missed from the daily index, and `insider_process` fetches each filing (newest first, ~90 a minute, under SEC's 10 requests/second). Only open-market purchases (P) and sales (S) are kept. Pages: `/insider-trading`, `/insider-trading/<ticker>`, and a section on each company page.

## Congress trades (STOCK Act)

A GitHub Actions job (`.github/workflows/congress.yml`, twice a day) reads the House Clerk's yearly index and PDFs and the Senate eFD site, then saves through `tt_congress_load`. **It needs one repository secret:** GitHub → Settings → Secrets and variables → Actions → New repository secret, name `SUPABASE_SECRET_KEY`, value = the same Supabase secret key as in Cloudflare. Until it is set, runs are dry runs that only print what they found. To backfill, run the workflow by hand with *dry run* off (and e.g. years `2025,2026`). Pages: `/congress-trades`, `/congress-trades/<member>`, `/congress-trades/stock/<ticker>`.

## Health insurance (CMS Marketplace)

`.github/workflows/aca.yml` downloads the CMS QHP Landscape file each November/December, summarizes premiums by county (cheapest bronze/silver/gold and benchmark silver at the ages CMS lists) and loads them with `tt_aca_load` (needs the same `SUPABASE_SECRET_KEY` repository secret). Tax credit rules live in `functions/_aca.js` (IRS applicable percentages and HHS poverty guidelines) and must be updated each year. Pages: `/health-insurance`, `/health-insurance/<state>`.

## Forecast challenge

`/forecast`: visitors forecast the next core PCE, jobs, unemployment, CPI, Fed decision and advance GDP number. No accounts, no prizes, nothing of value (keep it that way: prizes or redeemable points can make it gambling or a regulated contest).

- Questions come from the release calendars (`functions/_forecast.js`), so new months need no work until the 2027 dates run out.
- `briefing.fc_calls` holds one row per browser ID and question; `briefing.fc_results` holds the last published number before the release and the first published number after it. Functions: `tt_fc_state`, `tt_fc_submit` (at most 60 new forecasts a minute), `tt_fc_tick`.
- The Worker cron (`forecastTick`) stores results every 10 minutes after a release until the number is in. FRED is refreshed right after each release by the calendar (below).
- How many people used it: `select question, count(*) from briefing.fc_calls group by 1`.

## Economic calendar
- One table holds every release date: `briefing.cal_events`. Supabase fills it twice a day from the agencies' own schedules (BLS, BEA, Census, Federal Reserve, Labor Department, Treasury; `briefing.cal_sync()`), and `briefing.cal_results()` fetches each result within minutes of its release. Code: `scripts/sql/calendar.sql`.
- Never type a date by hand. Report pages read `functions/_schedule.js`, which `.github/workflows/calendar.yml` rewrites from the table.
- The same workflow checks the calendar every day (`briefing.cal_health()`): missing months, dates that moved or fall on a day off, results that did not arrive, dates that differ from a second source, and whether the live page shows them. It fails, and GitHub sends an email, when something is wrong.
- A source that comes back empty or suddenly very different is not saved. If the change is real, run `select briefing.cal_sync('bls', true)`. To accept a finding, add its text to `briefing.cal_ack`.
- To add a release: a row in `cal_kinds`, a line in the matching `cal_read_…()` function, and an entry in `functions/_cal.js`.

## Email

- Sign-ups are stored in Supabase (`briefing.subscribers`, `sub_follows`) and, when Kit is set up, sent to **Kit** (kit.com), which is free for up to 10,000 subscribers with unlimited sends.
- Kit setup: create a form with double opt-in ("Incentive email") on, set `KIT_FORM_ID` in `wrangler.jsonc`, add `KIT_API_KEY` as a Secret, set `SITE_URL`, and in Kit set the sending address (e.g. brief@econglance.com, verified with the DNS records Kit gives you) and the postal address Kit requires in every email.
- Tags: `weekly-brief`, `13f-all`, and `13f:<investor-slug>`. The Worker cron sends a Kit broadcast for each new 13F (to that investor's tag + `13f-all`) and the weekly brief on Saturdays.
- Without Kit, the same queue can send through Resend (`RESEND_API_KEY`, `EMAIL_FROM`, `MAIL_ADDRESS`), capped at the free plan's 100 emails a day.

## Annual datasets (no database)

`.github/workflows/datasets.yml` downloads official bulk files that block direct database fetches and commits compact JSON to `data/`, then `scripts/build_data.py` turns them into ES modules the Worker imports:

- `functions/_data_property.js` — Census ACS 5-year B25103/B25077 (property tax by state and county) → `/property-tax`, `/property-tax/:state`
- `functions/_data_rpp.js` — BEA Regional Price Parities (states, 387 metros) → `/cost-of-living`, `/cost-of-living/:metro`
- `functions/_data_scf.js` — Fed Survey of Consumer Finances percentiles by age → `/net-worth-by-age`, `/retirement-savings-by-age`

It runs monthly and on demand (`which` = property, rpp or scf). These pages need no Supabase storage.

## Moving financials to R2 (keeps Supabase under its 500 MB free quota)

The raw SEC fact table `fin_raw` is the largest table in Supabase. The `Company financials` workflow
(`scripts/financials.py`) rebuilds everything in a throwaway Postgres inside GitHub Actions, then writes the
small results (company_latest, dividend tables, fin_bad) to Supabase and the large parts to Cloudflare R2:
`fin/raw.csv.gz`, `fin/company/<cik>.json`, `fin/manifest.json`. The site reads history from R2 through the
`FIN` binding and falls back to the old `tt_company` RPC when the binding is missing.

Stock splits: the SEC keeps a figure as the last filing printed it, so years before a split stay on the old share basis.
`scripts/splits.py` finds each split from figures that were printed twice and restates every per-share figure once, in the
`fv` table, before any page or list is built. Never correct splits on a single page. The run publishes nothing when a
well-known split (NVIDIA, Apple, Tesla …) is missing, and the site watch reports one it could not place.

Cutover:
1. Cloudflare > R2: create bucket `econglance-data`. Create an R2 API token (Object Read & Write, this bucket).
2. GitHub > Settings > Secrets > Actions: add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (= econglance-data).
3. Uncomment `r2_buckets` in `wrangler.jsonc` and deploy.
4. Run the workflow with publish + bootstrap (first copy from Supabase). Check a few company pages.
5. Enable the workflow schedule, unschedule the Supabase cron jobs `sec-financials` and `dividends`,
   then (after confirming) empty `briefing.fin_raw` in Supabase.

`Database size check` runs daily and fails when the database passes 400 MB.
