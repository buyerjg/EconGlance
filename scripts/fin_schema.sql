-- Local Postgres schema for the financials pipeline (scripts/financials.py), run inside GitHub Actions.
-- The views and functions are copied from the Supabase project (schema "briefing") so results match exactly.
create schema if not exists briefing;
set search_path to briefing, public;

create table companies (cik int primary key, ticker text, tickers text[], name text, exchange text, list_order int,
  in_universe boolean, updated_at timestamptz, kind text);
create table fin_tags (taxonomy text, tag text primary key, uom text, metric text, priority int, kind text, quarterly boolean);
create table fin_bad (cik int, tag text, period text, reason text, primary key (cik, tag, period));
create table fin_raw (cik int, tag text, period text, start_date date, end_date date, val numeric, accn text,
  fetched_at timestamptz, repaired text, primary key (cik, tag, period));
create index on fin_raw (tag, period);
create table company_latest (cik int primary key, ticker text, name text, exchange text, fy_period text, fy_end date,
  revenue numeric, revenue_prev numeric, revenue_growth numeric, net_income numeric, net_income_prev numeric, net_margin numeric,
  operating_income numeric, op_margin numeric, eps_diluted numeric, rnd numeric, op_cash_flow numeric, capex numeric, fcf numeric,
  dividends numeric, buybacks numeric, assets numeric, equity numeric, cash numeric, long_term_debt numeric,
  revenue_rank int, net_income_rank int, updated_at timestamptz, kind text, latest_assets numeric, latest_assets_date date);
create table dividend_years (cik int, year int, dps numeric, shares numeric, adj_dps numeric, primary key (cik, year));
create table dividend_stats (cik int primary key, last_year int, dps numeric, streak int, paid_years int, cagr5 numeric,
  payout numeric, fcf_cover numeric, total_paid numeric);

-- One figure per company, measure and period: the tag with the best priority. For revenue, a tag that covers only a part of the
-- business (General Mills: 'Revenues' is a segment, a tenth of net sales) loses against a total at least 1.67 times as large.
create view fin_metrics as
 SELECT DISTINCT ON (cik, metric, period) cik, metric, period, start_date, end_date, val, accn, tag
   FROM (SELECT r.cik, t.metric, r.period, r.start_date, r.end_date, r.val, r.accn, t.tag, t.priority,
           t.metric = 'revenue' AND r.cik <> 1413329 -- Philip Morris International: the larger figure includes excise tax
             AND (r.val < 0.6 * max(r.val) FILTER (WHERE t.tag <> 'RevenueFromContractWithCustomerIncludingAssessedTax') OVER (PARTITION BY r.cik, t.metric, r.period)
                  OR r.val < 0.2 * max(r.val) OVER (PARTITION BY r.cik, t.metric, r.period)) AS part
         FROM fin_raw r JOIN fin_tags t ON t.tag = r.tag
         WHERE NOT (EXISTS (SELECT 1 FROM fin_bad b WHERE b.cik = r.cik AND b.tag = r.tag AND b.period = r.period))
           AND NOT (t.uom = 'USD' AND t.kind = 'duration' AND abs(r.val) > CASE WHEN t.metric = 'revenue' THEN 1200000000000::numeric ELSE 400000000000::numeric END)
           AND NOT (t.metric = 'eps_diluted' AND abs(r.val) > 5000::numeric)) x
  ORDER BY cik, metric, period, part IS TRUE, priority;

create view fin_values as
 WITH base AS (SELECT cik, metric, period, start_date, end_date, val, accn, tag FROM fin_metrics),
 bank AS (
   SELECT cik, period, max(start_date) AS start_date, max(end_date) AS end_date,
     COALESCE(max(val) FILTER (WHERE metric = 'net_interest_income'), max(val) FILTER (WHERE metric = 'interest_income') - max(val) FILTER (WHERE metric = 'interest_expense'))
       + max(val) FILTER (WHERE metric = 'noninterest_income') AS rev
   FROM base WHERE metric = ANY (ARRAY['interest_income','interest_expense','noninterest_income','net_interest_income'])
   GROUP BY cik, period),
 r AS (SELECT * FROM base WHERE metric = 'revenue')
 SELECT cik, metric, period, start_date, end_date, val, accn, tag FROM base
  WHERE metric <> ALL (ARRAY['revenue','interest_income','interest_expense','noninterest_income','net_interest_income'])
 UNION ALL
 SELECT COALESCE(r.cik, b.cik), 'revenue', COALESCE(r.period, b.period),
   CASE WHEN u.use_bank THEN b.start_date ELSE r.start_date END,
   CASE WHEN u.use_bank THEN b.end_date ELSE r.end_date END,
   CASE WHEN u.use_bank THEN b.rev ELSE r.val END,
   CASE WHEN u.use_bank THEN NULL ELSE r.accn END,
   CASE WHEN u.use_bank THEN 'derived:net interest income + noninterest income' ELSE r.tag END
 FROM r FULL JOIN bank b ON b.cik = r.cik AND b.period = r.period
 CROSS JOIN LATERAL (SELECT COALESCE(b.rev > 0 AND (r.val IS NULL OR (r.tag <> ALL (ARRAY['Revenues','RevenuesNetOfInterestExpense']) AND b.rev > r.val)), false) AS use_bank) u
 WHERE CASE WHEN u.use_bank THEN b.rev ELSE r.val END IS NOT NULL;

-- Suspect annual figures to check against the 10-K (same rules as briefing.repair_suspects).
create function suspects(p_max int) returns table (cik int, tag text, period text) language sql as $$
  with a as (
    select r.cik, r.tag, r.period, r.val, substr(r.period,3,4)::int y, t.metric
    from fin_raw r join fin_tags t using (tag)
    where r.period ~ '^CY\d{4}$' and t.metric in ('revenue','net_income','operating_income') and r.repaired is null
  ), q as (
    select r.cik, r.tag, substr(r.period,3,4)::int y, r.val from fin_raw r where r.period ~ '^CY\d{4}Q\d$'
  ), s1 as (
    select distinct a.cik, a.tag, a.period from a join q on q.cik = a.cik and q.tag = a.tag and q.y = a.y and q.val = a.val where a.val <> 0
  ), s2 as (
    select a.cik, a.tag, a.period from a join q on q.cik = a.cik and q.tag = a.tag and q.y = a.y
    where a.metric = 'revenue' group by a.cik, a.tag, a.period, a.val having max(q.val) > 0 and a.val < 1.5 * max(q.val)
  ), s3 as (
    select a.cik, a.tag, a.period from a
    left join a p on p.cik = a.cik and p.tag = a.tag and p.y = a.y - 1
    left join a n on n.cik = a.cik and n.tag = a.tag and n.y = a.y + 1
    where a.metric = 'revenue' and p.val > 0 and a.val < 0.4 * p.val and (n.val is null or a.val < 0.4 * n.val)
  )
  select * from s1 union select * from s2 union select * from s3 limit p_max
$$;

CREATE FUNCTION flag_bad_facts() RETURNS integer LANGUAGE plpgsql AS $function$
declare n int;
begin
  delete from fin_bad where reason like 'auto:%' and reason <> 'auto:suspect, no 10-K fact';
  insert into fin_bad (cik, tag, period, reason)
  select p.cik, p.tag, p.period, 'auto:profit>3x revenue'
  from fin_metrics p join fin_metrics r on r.cik = p.cik and r.period = p.period and r.metric = 'revenue'
  where p.metric in ('net_income','operating_income','op_cash_flow')
    and abs(p.val) > 5e9 and abs(p.val) > 3 * abs(r.val)
  on conflict do nothing;
  insert into fin_bad (cik, tag, period, reason)
  select m.cik, m.tag, m.period, 'auto:100x outlier'
  from fin_metrics m
  join companies c on c.cik = m.cik and c.kind = 'company'
  join (select cik, metric, percentile_cont(0.5) within group (order by abs(val)) med, count(*) cnt
        from fin_metrics where period ~ '^CY\d{4}$' group by cik, metric) s
    on s.cik = m.cik and s.metric = m.metric
  where m.period ~ '^CY\d{4}$' and s.cnt >= 3 and s.med > 0 and abs(m.val) > 100 * s.med and abs(m.val) > 5e9
  on conflict do nothing;
  select count(*) into n from fin_bad;
  return n;
end $function$;

CREATE FUNCTION rebuild_company_latest() RETURNS integer LANGUAGE plpgsql AS $function$
declare n int;
begin
  truncate company_latest;
  create temp table _m on commit drop as
    select fv.* from fin_values fv join companies c on c.cik = fv.cik and c.in_universe
    where fv.period ~ '^CY\d{4}(Q\dI)?$';
  -- Latest full fiscal year. Prefer the latest year that has revenue: a stray annual-looking
  -- net_income fact (e.g. a trailing-12-month figure in a 10-Q) must not hide the real fiscal year.
  with latest as (
    select cik, coalesce(max(period) filter (where metric = 'revenue'), max(period)) p from _m
    where metric in ('revenue','net_income') and period ~ '^CY\d{4}$' and end_date > current_date - 730
    group by cik
  ), la as (
    select distinct on (m.cik) m.cik, m.val, m.end_date from _m m join companies c using (cik)
    where m.period ~ 'I$' and m.metric = case when c.kind = 'fund' then 'fund_holdings' else 'assets' end
    order by m.cik, m.end_date desc
  ), la2 as (
    select distinct on (m.cik) m.cik, m.val, m.end_date from _m m
    where m.period ~ 'I$' and m.metric = 'assets' order by m.cik, m.end_date desc
  ), w as (
    select l.cik, l.p,
      max(end_date) filter (where m.period = l.p and metric in ('revenue','net_income')) fy_end,
      max(val) filter (where m.period = l.p and metric='revenue') revenue,
      max(val) filter (where m.period = 'CY'||(substr(l.p,3)::int-1) and metric='revenue') revenue_prev,
      max(val) filter (where m.period = l.p and metric='net_income') net_income,
      max(val) filter (where m.period = 'CY'||(substr(l.p,3)::int-1) and metric='net_income') net_income_prev,
      max(val) filter (where m.period = l.p and metric='operating_income') operating_income,
      max(val) filter (where m.period = l.p and metric='eps_diluted') eps,
      max(val) filter (where m.period = l.p and metric='rnd') rnd,
      max(val) filter (where m.period = l.p and metric='op_cash_flow') ocf,
      max(val) filter (where m.period = l.p and metric='capex') capex,
      max(val) filter (where m.period = l.p and metric='dividends') dividends,
      max(val) filter (where m.period = l.p and metric='buybacks') buybacks,
      max(val) filter (where m.period = l.p||'Q4I' and metric='assets') assets,
      max(val) filter (where m.period = l.p||'Q4I' and metric='equity') equity,
      max(val) filter (where m.period = l.p||'Q4I' and metric='cash') cash,
      max(val) filter (where m.period = l.p||'Q4I' and metric='long_term_debt') ltd
    from latest l join _m m on m.cik = l.cik
    group by l.cik, l.p
  )
  insert into company_latest (cik, ticker, name, exchange, fy_period, fy_end, revenue, revenue_prev, revenue_growth,
    net_income, net_income_prev, net_margin, operating_income, op_margin, eps_diluted, rnd, op_cash_flow, capex, fcf,
    dividends, buybacks, assets, equity, cash, long_term_debt, revenue_rank, net_income_rank, updated_at,
    kind, latest_assets, latest_assets_date)
  select c.cik, c.ticker, c.name, c.exchange, w.p, w.fy_end,
    w.revenue, w.revenue_prev,
    case when w.revenue_prev > 0 and w.revenue > 0 then round((w.revenue / w.revenue_prev - 1) * 100, 2) end,
    w.net_income, w.net_income_prev,
    case when w.revenue > 0 and abs(w.net_income) <= w.revenue then round(w.net_income / w.revenue * 100, 2) end,
    w.operating_income,
    case when w.revenue > 0 and abs(w.operating_income) <= w.revenue then round(w.operating_income / w.revenue * 100, 2) end,
    w.eps, w.rnd, w.ocf, w.capex,
    case when w.ocf is not null and w.capex is not null then w.ocf - w.capex end,
    w.dividends, w.buybacks, w.assets, w.equity, w.cash, w.ltd,
    case when c.kind = 'company' then rank() over (partition by c.kind order by w.revenue desc nulls last) end,
    case when c.kind = 'company' then rank() over (partition by c.kind order by w.net_income desc nulls last) end,
    now(), c.kind,
    coalesce(la.val, la2.val), coalesce(la.end_date, la2.end_date)
  from companies c
  left join w using (cik)
  left join la using (cik)
  left join la2 using (cik)
  where c.in_universe and (w.cik is not null or (c.kind = 'fund' and coalesce(la.val, la2.val) is not null));
  get diagnostics n = row_count;
  return n;
end $function$;

CREATE FUNCTION rebuild_dividends() RETURNS integer LANGUAGE plpgsql AS $function$
declare n int;
begin
  delete from dividend_years;
  insert into dividend_years (cik, year, dps, shares)
  select d.cik, d.y, d.dps, p.val from (
    select distinct on (f.cik, substr(f.period, 3, 4)::int) f.cik, substr(f.period, 3, 4)::int y, f.val dps
    from fin_raw f join fin_tags t on t.tag = f.tag and t.metric = 'dps'
    where f.period ~ '^CY[0-9]{4}$' and f.val > 0 and f.val < 1000 and coalesce(f.repaired, '') <> 'bad'
    order by f.cik, substr(f.period, 3, 4)::int, t.priority, f.fetched_at desc) d
  left join lateral (select abs(val) val from fin_raw x where x.cik = d.cik and x.tag in ('PaymentsOfDividendsCommonStock', 'PaymentsOfDividends') and x.period = 'CY' || d.y and x.val <> 0
                     order by (x.tag = 'PaymentsOfDividendsCommonStock') desc limit 1) p on true;

  delete from dividend_stats;
  insert into dividend_stats (cik, last_year, dps, streak, paid_years, cagr5, payout, fcf_cover, total_paid)
  select c.cik, l.year, l.dps,
    l.year - coalesce((select max(g.year) from generate_series((select min(year) from dividend_years where cik = c.cik), l.year) g(year)
                       where not exists (select 1 from dividend_years y where y.cik = c.cik and y.year = g.year)), (select min(year) - 1 from dividend_years where cik = c.cik)),
    (select count(*) from dividend_years where cik = c.cik),
    (select case when f.shares > 0 and l.shares > 0 then round((power(l.shares / f.shares, 1.0 / 5) - 1) * 100, 1) end from dividend_years f where f.cik = c.cik and f.year = l.year - 5),
    case when cl.net_income > 0 and cl.dividends is not null then round(100 * abs(cl.dividends) / cl.net_income, 1) end,
    case when cl.dividends <> 0 and cl.fcf is not null then round(cl.fcf / abs(cl.dividends), 2) end,
    coalesce(abs(cl.dividends), l.shares)
  from (select distinct cik from dividend_years) c
  join lateral (select year, dps, shares from dividend_years where cik = c.cik order by year desc limit 1) l on true
  left join company_latest cl on cl.cik = c.cik
  where l.year >= extract(year from current_date)::int - 2;
  get diagnostics n = row_count;
  return n;
end $function$;

-- fin_values materialized once per run (the view is too slow to query per company).
create table fv (cik int, metric text, period text, start_date date, end_date date, val numeric, accn text, tag text);
create index on fv (cik, period);

-- Full history for one company, same shape as tt_company(p_full := true) minus the summary/peers,
-- which the site still reads from Supabase (company_latest).
create function company_history(p_cik int, p_kind text) returns jsonb language sql as $$
  select jsonb_build_object(
    'years_available', (select count(distinct period) from fv where cik = p_cik and period ~ '^CY\d{4}$'),
    'annual', (select coalesce(jsonb_agg(row_to_json(a) order by a.period desc), '[]') from (
        select period, max(end_date) filter (where metric in ('revenue','net_income')) end_date, jsonb_object_agg(metric, val) vals
        from fv where cik = p_cik and period ~ '^CY\d{4}$' group by period order by period desc limit 50) a),
    'balance', (select coalesce(jsonb_agg(row_to_json(b) order by b.period desc), '[]') from (
        select period, max(end_date) end_date, jsonb_object_agg(metric, val) vals
        from fv where cik = p_cik and period ~ '^CY\d{4}Q4I$' group by period order by period desc limit 50) b),
    'holdings', case when p_kind = 'fund' then (select coalesce(jsonb_agg(row_to_json(h) order by h.end_date desc), '[]') from (
        select period, max(end_date) end_date, jsonb_object_agg(metric, val) vals
        from fv where cik = p_cik and period ~ 'I$' group by period order by max(end_date) desc limit 80) h) end,
    'quarterly', (select coalesce(jsonb_agg(row_to_json(q) order by q.period desc), '[]') from (
        select period, max(start_date) start_date, max(end_date) end_date, jsonb_object_agg(metric, val) vals
        from fv where cik = p_cik and period ~ '^CY\d{4}Q\d$' group by period order by period desc limit 50) q)
  )
$$;
