-- Fear and greed index (0 fear, 100 greed), our own, from data that is free to use. Equal weights:
--   vix  Cboe VIX against its 50-day average      pc  Cboe equity put/call ratio, 5-day average
--   cr   OFR Financial Stress Index, credit part   eq  the same index, equity valuation part (US Treasury's Office of Financial Research)
-- Score = 50 - 15 x standard deviations from its own 252-day average. The 15 was chosen on 47 CNN readings (April-December 2026).
-- S&P 500 prices and ICE junk bond spreads are left out on purpose: both need a licence.
-- Runs three times a day (cron job fear-greed); watch.daily_db() warns when the newest day is over five days old.
create table if not exists briefing.fg_data (k text not null, d date not null, v numeric not null, primary key (k, d));
create table if not exists briefing.fg_index (d date primary key, score int not null, parts jsonb not null);
alter table briefing.fg_data enable row level security;
alter table briefing.fg_index enable row level security;

CREATE OR REPLACE FUNCTION briefing.fg_load(p_from date, p_to date)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'briefing', 'public', 'extensions'
AS $function$
-- Put/call ratios, one file per trading day; days already stored are skipped.
declare r record; g record; x numeric; n int := 0;
begin
  for r in select t::date d from generate_series(p_from, p_to, interval '1 day') t where extract(isodow from t) < 6 and not exists (select 1 from fg_data where k = 'pc' and d = t::date) loop
    select * into g from watch.grab('https://cdn.cboe.com/data/us/options/market_statistics/daily/' || to_char(r.d, 'YYYY-MM-DD') || '_daily_options');
    continue when g.status <> 200 or left(g.body, 1) <> '{';
    select (e->>'value')::numeric into x from jsonb_array_elements(g.body::jsonb->'ratios') e where e->>'name' = 'EQUITY PUT/CALL RATIO' and e->>'value' ~ '^[0-9.]+$';
    if x > 0 then insert into fg_data values ('pc', r.d, x) on conflict do nothing; n := n + 1; end if;
  end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION briefing.fg_refresh()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'briefing', 'public', 'extensions'
AS $function$
declare g record;
begin
  select * into g from watch.grab('https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv');
  if g.status <> 200 or left(g.body, 4) <> 'DATE' then raise exception 'VIX file: %', g.status; end if;
  insert into fg_data select 'vix', to_date(split_part(l, ',', 1), 'MM/DD/YYYY'), split_part(l, ',', 5)::numeric from regexp_split_to_table(g.body, E'\r?\n') l
    where l ~ '^\d\d/\d\d/20(2[4-9]|[3-9]\d),' on conflict (k, d) do update set v = excluded.v;
  select * into g from watch.grab('https://www.financialresearch.gov/financial-stress-index/data/fsi.csv');
  if g.status <> 200 or g.body !~ '^Date,OFR FSI,Credit,Equity valuation,' then raise exception 'OFR file: %', g.status; end if;
  insert into fg_data select c.k, split_part(l, ',', 1)::date, split_part(l, ',', c.i)::numeric from regexp_split_to_table(g.body, E'\r?\n') l, (values ('cr', 3), ('eq', 4)) c(k, i)
    where l ~ '^20(2[4-9]|[3-9]\d)-' and split_part(l, ',', c.i) ~ '^-?[0-9.]+$' on conflict (k, d) do update set v = excluded.v;
  perform fg_load(current_date - 10, current_date);
  insert into fg_index
  with x as (
    select k, d, case k when 'vix' then v / avg(v) over (partition by k order by d rows 49 preceding) when 'pc' then avg(v) over (partition by k order by d rows 4 preceding) else v end x,
      row_number() over (partition by k order by d) rn from fg_data),
  y as (select * from x where rn > case k when 'vix' then 50 when 'pc' then 4 else 0 end),
  z as (select k, d, x, count(*) over w n, avg(x) over w m, stddev_pop(x) over w s from y window w as (partition by k order by d rows 251 preceding)),
  p as (select k, d, greatest(0, least(100, 50 - 15 * (x - m) / nullif(s, 0))) s from z where n >= 60),
  days as (select d from fg_data where k = 'vix'),
  q as (select days.d, c.k, l.s, l.d pd from days cross join (values ('vix'), ('pc'), ('cr'), ('eq')) c(k) cross join lateral (select p.s, p.d from p where p.k = c.k and p.d <= days.d and p.d > days.d - 8 order by p.d desc limit 1) l)
  select d, round(avg(s)), jsonb_object_agg(k, jsonb_build_array(round(s), pd)) from q group by d having count(*) = 4
  on conflict (d) do update set score = excluded.score, parts = excluded.parts;
  return (select jsonb_build_object('d', d, 'score', score, 'parts', parts) from fg_index order by d desc limit 1);
end $function$
;

CREATE OR REPLACE FUNCTION public.tt_fear_greed()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'briefing', 'public'
AS $function$
  select jsonb_build_object('d', l.d, 'score', l.score, 'parts', l.parts,
    'week', (select score from fg_index where d <= l.d - 7 order by d desc limit 1),
    'month', (select score from fg_index where d <= l.d - 30 order by d desc limit 1),
    'year', (select score from fg_index where d <= l.d - 365 order by d desc limit 1))
  from (select * from fg_index order by d desc limit 1) l where l.d > current_date - 7 $function$
;

select cron.schedule('fear-greed', '35 1,13,22 * * *', $$set statement_timeout = '4min'; select briefing.fg_refresh()$$);
