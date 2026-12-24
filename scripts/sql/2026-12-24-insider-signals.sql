-- Companies whose officers or directors bought on the open market lately, with the signs Seyhun found useful:
-- who bought, how many shares, how many people, and whether anyone sold in the 90 days before. Owners of 10% alone are left out,
-- as are purchases under a 10b5-1 plan. Used by /playbooks/seyhun-insider-buying-test (functions/_seyhun.js).
create or replace function public.tt_insider_signals(p_days integer default 45, p_limit integer default 60) returns jsonb
language sql stable security definer set search_path to 'briefing', 'public' as $$
  with b as (
    select f.ticker, f.issuer, f.owner_cik, f.owner, f.shares, f.value, f.price, f.filed, f.d1,
      briefing.insider_role(f) role, briefing.insider_role(f) ~* '\m(ceo|cfo|chief executive|chief financial|president|chair)' and briefing.insider_role(f) !~* 'vice' top
    from insider_filings f
    where f.code = 'P' and not coalesce(f.plan, false) and f.filed > current_date - p_days and f.ticker is not null and f.price >= 1
      and briefing.insider_role(f) <> '10% owner'
  ), g as (
    select ticker, max(issuer) issuer, count(distinct owner_cik) n, sum(shares) shares, sum(value) value, round(sum(value) / nullif(sum(shares), 0), 2) price,
      bool_or(top) top, max(filed) filed, count(distinct owner_cik) filter (where shares > 1000) big
    from b group by ticker
  ), s as (
    select ticker, count(distinct owner_cik) n, sum(value) value from insider_filings where code = 'S' and price > 0 and filed > current_date - 90 - p_days and ticker in (select ticker from g) group by ticker
  ), m as ( -- one company, one vote: how many have net buying in the past 30 days
    select issuer_cik, sum(case when code = 'P' then shares else -shares end) net from insider_filings f
    where code in ('P', 'S') and not coalesce(plan, false) and price >= 1 and filed > current_date - 30 and briefing.insider_role(f) <> '10% owner' group by 1
  )
  select jsonb_build_object('since', (select min(filed) from insider_trades), 'n', (select count(*) from g),
    'market', (select jsonb_build_object('days', 30, 'n', count(*), 'buy', count(*) filter (where net > 0)) from m),
    'rows', (select coalesce(jsonb_agg(r), '[]'::jsonb) from (
      select g.*, coalesce(s.n, 0) sellers, briefing.company_has_page(g.ticker) has_page from g left join s using (ticker)
      where g.big >= 2 and 2 * g.big >= g.n and g.top and g.price >= 5 and g.value >= 250000 and coalesce(s.n, 0) = 0 order by g.value desc limit p_limit) r))
$$;
revoke all on function public.tt_insider_signals(integer, integer) from public, anon, authenticated;
grant execute on function public.tt_insider_signals(integer, integer) to service_role;
