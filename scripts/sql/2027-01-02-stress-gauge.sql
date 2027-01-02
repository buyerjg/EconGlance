-- Stress gauge: the St. Louis Fed index as published. Indicator pages: a latest value for every series.
-- Applied as migration stress_gauge_raw_and_hidden_latest.

CREATE OR REPLACE FUNCTION public.tt_mood()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'briefing', 'public'
AS $function$
  -- The St. Louis Fed index as published: zero is normal, negative is below-average stress. No ranking and no score of our own.
  with h as (select obs_date, value from observations where series_id = 'STLFSI4' and value is not null and obs_date >= current_date - 500),
  l as (select * from h order by obs_date desc limit 1)
  select jsonb_build_object('as_of', l.obs_date, 'value', l.value,
    'week', (select value from h where obs_date <= l.obs_date - 7 order by obs_date desc limit 1),
    'month', (select value from h where obs_date <= l.obs_date - 28 order by obs_date desc limit 1),
    'year', (select value from h where obs_date <= l.obs_date - 364 order by obs_date desc limit 1)) from l $function$
;

CREATE OR REPLACE FUNCTION public.tt_series(p_id text, p_start date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'briefing', 'public'
AS $function$
  with s as (select * from briefing.series where series_id = p_id),
  t as (
    select o.obs_date,
      case s.display
        when 'yoy' then (o.value / nullif(lag(o.value, case s.frequency when 'monthly' then 12 when 'quarterly' then 4 else 52 end) over w, 0) - 1) * 100
        when 'diff' then o.value - lag(o.value) over w
        else o.value end as dv
    from briefing.observations o join s on s.series_id = o.series_id
    window w as (order by o.obs_date)
  ),
  -- Worked out here, not read from official_latest_mv: that table leaves out the series kept off the indicator list (VIX, state unemployment...).
  r as (select obs_date, dv, lag(dv) over (order by obs_date) prev from t where dv is not null),
  l as (select * from r order by obs_date desc limit 1)
  select case when not exists (select 1 from s) then null else jsonb_build_object(
    'series', (select to_jsonb(s) from s),
    'latest', (select jsonb_build_object('series_id', p_id, 'as_of', l.obs_date, 'value', round(l.dv, 2), 'chg', round(l.dv - l.prev, 2),
       'year_ago', (select round(r.dv, 2) from r where r.obs_date <= l.obs_date - interval '1 year' order by r.obs_date desc limit 1)) from l),
    'points', coalesce((select jsonb_agg(jsonb_build_array(t.obs_date, round(t.dv, 4)) order by t.obs_date)
                        from t where t.obs_date >= p_start and t.dv is not null), '[]'::jsonb)
  ) end $function$
;
