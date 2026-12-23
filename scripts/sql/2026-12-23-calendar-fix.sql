-- Copies of two functions changed on December 23, 2026 (sources: calendar.sql, 2026-12-23-site-watch.sql), to run on their own.
create or replace function briefing.cal_put(p_src text, p_rows jsonb, p_force boolean default false) returns int language plpgsql set search_path to 'briefing','public' as $$
declare n int; had int; kept int; moved int;
begin
  create temp table if not exists cal_in (id text primary key, kind text, period text, est text, ts timestamptz, title text, url text, extra jsonb) on commit drop;
  truncate cal_in;
  -- Only the dates we use (see the insert below): older entries include annual updates that belong to no month.
  if exists (select 1 from jsonb_to_recordset(p_rows) as x(id text, ts timestamptz) where x.id is null and x.ts >= '2026-10-01') then
    raise exception 'a release has no readable period (%)', (select min(x.ts)::date from jsonb_to_recordset(p_rows) as x(id text, ts timestamptz) where x.id is null and x.ts >= '2026-10-01');
  end if;
  -- One release can't have two dates: that means the page was read wrong.
  if exists (select 1 from jsonb_to_recordset(p_rows) as x(id text, kind text, ts timestamptz) where x.kind <> 'speech' and x.ts >= '2026-10-01' group by id having count(distinct ts) > 1) then
    raise exception 'two dates for %', (select string_agg(id, ', ') from (select x.id from jsonb_to_recordset(p_rows) as x(id text, kind text, ts timestamptz) where x.kind <> 'speech' and x.ts >= '2026-10-01' group by id having count(distinct ts) > 1 limit 5) q);
  end if;
  insert into cal_in select distinct on (id) id, kind, period, est, ts, title, url, extra
    from jsonb_to_recordset(p_rows) as x(id text, kind text, period text, est text, ts timestamptz, title text, url text, extra jsonb)
    where ts >= '2026-10-01' order by id, ts;
  select count(*) into n from cal_in;
  if n = 0 then raise exception 'the list came back empty'; end if;
  if exists (select 1 from cal_in where ts > now() + interval '800 days') then raise exception 'a date is more than two years away'; end if;
  select count(*), count(i.id), count(*) filter (where i.ts <> e.ts) into had, kept, moved
    from cal_events e left join cal_in i using (id) where e.src = p_src and e.ts > now() + interval '1 hour';
  if not p_force and had >= 5 then
    if kept < had * 0.7 then raise exception 'only % of % upcoming dates are still listed; kept the old list', kept, had; end if;
    if moved > greatest(3, had * 0.25) then raise exception '% of % upcoming dates moved at once; kept the old list', moved, had; end if;
  end if;
  insert into cal_events as e (id, kind, period, est, ts, title, url, extra, src)
    select id, kind, period, est, ts, title, url, extra, p_src from cal_in
  on conflict (id) do update set
    period = excluded.period,
    moved_from = case when e.ts <> excluded.ts then e.ts else e.moved_from end,
    moved_at = case when e.ts <> excluded.ts then now() else e.moved_at end,
    ts = excluded.ts, title = coalesce(excluded.title, e.title), url = coalesce(excluded.url, e.url),
    extra = coalesce(e.extra, '{}'::jsonb) || coalesce(excluded.extra, '{}'::jsonb), last_seen = now();
  return n;
end $$;

create or replace function watch.daily_db() returns void
language plpgsql set search_path to 'watch' as $f$
declare r record; j jsonb; bad text; n int; mb numeric;
begin
  -- Google's own list of ranking updates
  select * into r from grab('https://status.search.google.com/incidents.json');
  begin
    insert into notice (id, title, began, ended)
      select e->>'id', e->>'external_desc', (e->>'begin')::timestamptz, (e->>'end')::timestamptz from jsonb_array_elements(r.body::jsonb) e
      where (e->>'begin')::timestamptz > now() - interval '60 days'
      on conflict (id) do update set title = excluded.title, ended = excluded.ended, mailed = case when notice.ended is null and excluded.ended is not null then 0 else notice.mailed end;
    perform put('google', 'feed', 0, 'ok');
  exception when others then perform put('google', 'feed', 1, '구글 업데이트 공지를 읽지 못했어요'); end;
  -- database size (free plan: 500 MB)
  mb := pg_database_size(current_database()) / 1048576.0;
  perform put('db', 'size', case when mb > 425 then 2 when mb > 350 then 1 else 0 end, round(mb) || 'MB / 500MB');
  -- freshness of what the pages show
  select string_agg(series_id || ' (' || d || ')', ', '), count(*) into bad, n from (select series_id, max(obs_date) d from briefing.observations where series_id in ('DGS10', 'DGS2', 'DFF', 'SOFR', 'MORTGAGE30US') group by 1) q
    where d < current_date - case when series_id = 'MORTGAGE30US' then 12 else 8 end;
  perform put('econglance', 'fresh-rates', case when n > 0 then 1 else 0 end, coalesce('금리 자료가 오래됐어요: ' || bad, 'ok'));
  select current_date - max(brief_date) into n from briefing.us_daily;
  perform put('econglance', 'fresh-brief', case when n > 4 then 1 else 0 end, case when n > 4 then '아침 브리핑이 ' || n || '일째 새로 올라오지 않았어요' else 'ok' end);
  -- the economic calendar's own check: missing or moved dates, a source that will not load, results that did not arrive
  select string_agg(x, ' / '), count(*) into bad, n from (select jsonb_array_elements_text(public.tt_calendar_health()->'problems') x limit 4) q;
  perform put('econglance', 'calendar', case when n > 0 then 1 else 0 end, coalesce('경제 캘린더: ' || bad, 'ok'));
  -- scheduled GitHub runs (public repository)
  select * into r from grab('https://api.github.com/repos/buyerjg/EconGlance/actions/runs?event=schedule&per_page=60');
  if r.status = 200 then
    select string_agg(name || ' (' || conclusion || ')', ', '), count(*) into bad, n from (
      select distinct on (e->>'name') e->>'name' name, e->>'conclusion' conclusion from jsonb_array_elements(r.body::jsonb->'workflow_runs') e where e->>'status' = 'completed' order by e->>'name', e->>'created_at' desc) q
      where conclusion not in ('success', 'skipped', 'cancelled');
    perform put('econglance', 'github', case when n > 0 then 1 else 0 end, coalesce('실패한 깃허브 예약 작업: ' || bad, 'ok'));
  end if;
  delete from log where at < now() - interval '180 days';
  delete from outbox where sent_at < now() - interval '90 days';
  delete from url where gone_at < now() - interval '120 days';
end $f$;
