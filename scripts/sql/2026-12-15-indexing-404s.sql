-- 2026-12-15: stop linking to pages that answer 404 (Search Console "Not found (404)").
--
-- 1. ETF pages and ETF pair pages flapped between live and 404. fetch_nport wrote its error
--    ('too large 53 MB', 'no N-PORT', 'atom 503', 'doc 503') into etfs.status even for funds
--    that already had holdings, and every ETF page, pair page and sitemap entry requires
--    status = 'ok'. A failed refresh now keeps a fund with data visible, the same rule
--    refresh_etfs already uses when fetch_nport throws.
-- 2. A company page exists only when the company is in_universe and has a company_latest row
--    (tt_company_meta). Insider, congress, 13F, investor and ETF lists linked to company pages
--    with weaker tests (any row in companies, or in_universe alone), so Google found ~1,500
--    company links that 404. They now use the same test as the page.
-- 3. ETF pages and pair pages linked to similar funds and peer pairs that were not 'ok'.
--
-- Run once in the SQL editor (or via the Supabase MCP). It patches the live function
-- definitions in place and stops with an error, changing nothing, if any expected text is
-- not found exactly as many times as expected. Set dry_run := true to check without saving.

do $mig$
declare
  dry_run boolean := false;
  has_page constant text := 'exists (select 1 from company_latest l where l.cik = c.cik)';
  p record;
  fn oid;
  def text;
  hits int;
  stuck int;
begin
  execute $f$
    create or replace function briefing.company_has_page(p_ticker text) returns boolean
    language sql stable set search_path = briefing, public as $b$
      select exists (select 1 from companies c join company_latest l on l.cik = c.cik
                     where c.in_universe and c.ticker = p_ticker)
    $b$ $f$;

  for p in
    select * from (values
      -- (schema, function, old text, new text, expected count)
      ('briefing', 'fetch_nport', $s$set status = 'atom ' || r.status, checked_at$s$,
        $s$set status = case when rep_date is not null then 'ok' else 'atom ' || r.status end, checked_at$s$, 1),
      ('briefing', 'fetch_nport', $s$set status = 'no N-PORT', checked_at$s$,
        $s$set status = case when rep_date is not null then 'ok' else 'no N-PORT' end, checked_at$s$, 1),
      ('briefing', 'fetch_nport', $s$set status = 'too large ' || sz, checked_at$s$,
        $s$set status = case when rep_date is not null then 'ok' else 'too large ' || sz end, checked_at$s$, 1),
      ('briefing', 'fetch_nport', $s$set status = 'doc ' || r.status, checked_at$s$,
        $s$set status = case when rep_date is not null then 'ok' else 'doc ' || r.status end, checked_at$s$, 1),

      ('public', 'tt_insider_company', 'exists (select 1 from companies c where c.ticker = upper(p_ticker))',
        'briefing.company_has_page(upper(p_ticker))', 1),
      ('public', 'tt_congress_ticker', 'exists (select 1 from companies c where c.ticker = upper(p_ticker))',
        'briefing.company_has_page(upper(p_ticker))', 1),
      ('public', 'tt_insider_feed', 'exists (select 1 from companies c where c.ticker = f.ticker)',
        'briefing.company_has_page(f.ticker)', 1),
      ('public', 'tt_insider_clusters', 'exists (select 1 from companies c where c.ticker = f.ticker)',
        'briefing.company_has_page(f.ticker)', 1),

      ('public', 'tt_etf', 'left join companies c on c.cik = h.company_cik and c.in_universe',
        'left join companies c on c.cik = h.company_cik and c.in_universe and ' || has_page, 1),
      ('public', 'tt_investor', 'left join companies c on c.cik = p.company_cik and c.in_universe',
        'left join companies c on c.cik = p.company_cik and c.in_universe and ' || has_page, 2),
      ('public', 'tt_13f_feed', 'coalesce(c.in_universe, false)',
        'coalesce(c.in_universe and ' || has_page || ', false)', 2),
      ('public', 'tt_13f_quarter', 'coalesce(c.in_universe, false)',
        'coalesce(c.in_universe and ' || has_page || ', false)', 1),
      ('public', 'tt_investor', 'coalesce(c.in_universe, false)',
        'coalesce(c.in_universe and ' || has_page || ', false)', 2),
      ('public', 'tt_investors', $s$'ticker', c.ticker, 'pct'$s$,
        $s$'ticker', case when c.in_universe and $s$ || has_page || $s$ then c.ticker end, 'pct'$s$, 1),
      ('public', 'tt_etf_compare', 'max(c.ticker) co',
        'max(c.ticker) filter (where c.in_universe and ' || has_page || ') co', 1),

      ('public', 'tt_etf', 'join etfs oe on oe.ticker = o.ticker',
        $s$join etfs oe on oe.ticker = o.ticker and oe.status = 'ok'$s$, 1),
      ('public', 'tt_etf_compare', 'from etf_pairs where upper(p_a) in (a, b)',
        $s$from etf_pairs where upper(p_a) in (a, b) and a in (select ticker from etfs where status = 'ok') and b in (select ticker from etfs where status = 'ok')$s$, 1),
      ('public', 'tt_etf_compare', 'from etf_pairs where upper(p_b) in (a, b)',
        $s$from etf_pairs where upper(p_b) in (a, b) and a in (select ticker from etfs where status = 'ok') and b in (select ticker from etfs where status = 'ok')$s$, 1)
    ) v(sch, fname, old, new, expect)
  loop
    select pr.oid into strict fn from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace
      where n.nspname = p.sch and pr.proname = p.fname;
    def := pg_get_functiondef(fn);
    hits := (length(def) - length(replace(def, p.old, ''))) / length(p.old);
    if hits <> p.expect then
      raise exception '%.%: expected % of [%], found %', p.sch, p.fname, p.expect, p.old, hits;
    end if;
    execute replace(def, p.old, p.new);
  end loop;

  -- Funds whose last refresh failed but that still have holdings go back on the site.
  update briefing.etfs set status = 'ok' where rep_date is not null and status <> 'ok';
  get diagnostics stuck = row_count;
  raise notice 'etfs put back: %', stuck;

  if dry_run then
    raise exception 'DRY RUN OK (nothing saved). etfs put back: %', stuck;
  end if;
end $mig$;
