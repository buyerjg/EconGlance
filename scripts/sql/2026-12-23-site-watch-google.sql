-- Site watch, Google part: what Search Console says about each site. The Worker reads it (functions/_gsc.js, read-only key)
-- and hands it over here; the judging is done in watch.gsc_judge().
create table if not exists watch.gsc_page (
  site text not null, url text not null, verdict text, state text, crawled_at timestamptz, checked_at timestamptz,
  was_in boolean not null default false, lost_at timestamptz, primary key (site, url)
);
create table if not exists watch.gsc_map (site text not null, path text not null, read_at timestamptz, errors int, warnings int, pages int, checked_at timestamptz not null default now(), primary key (site, path));
alter table watch.site add column if not exists gsc_at timestamptz;

create or replace function watch.key_urls(p_site text) returns setof text language sql stable set search_path to 'watch' as $f$
  select s.base || (e->>'p') from site s, jsonb_array_elements(s.pages) e
  where s.id = p_site and coalesce((e->>'noindex')::boolean, false) = false and e->>'p' !~ '(\.json|^/api/)'
$f$;

-- Next piece of work: one site whose daily numbers are due, and up to p_n pages to look up. Key pages every day, the rest weekly.
create or replace function public.tt_watch_gsc_next(p_n int default 10) returns jsonb
language sql stable security definer set search_path to 'watch' as $f$
  select jsonb_build_object(
    'site', (select jsonb_build_object('id', id, 'gsc', gsc) from site where active and gsc is not null and coalesce(gsc_at, '-infinity') < now() - interval '11 hours' order by gsc_at nulls first, sort limit 1),
    'pages', coalesce((select jsonb_agg(q) from (
      select s.id, s.gsc, u.url from site s
        join lateral (select k.url, true as key from key_urls(s.id) k(url) union select w.url, false from url w where w.site = s.id and w.gone_at is null) u on true
        left join gsc_page g on g.site = s.id and g.url = u.url
      where s.active and s.gsc is not null and coalesce(g.checked_at, '-infinity') < now() - case when u.key then interval '23 hours' else interval '7 days' end
      group by s.id, s.gsc, u.url, g.checked_at order by bool_or(u.key) desc, g.checked_at nulls first, u.url limit p_n) q), '[]'::jsonb))
$f$;

create or replace function public.tt_watch_gsc_save(p jsonb) returns void
language plpgsql security definer set search_path to 'watch' as $f$
declare s text := p->>'site'; x record;
begin
  if s is not null and p ? 'days' then
    insert into day (site, day, clicks, impressions, position)
      select s, (e->>'day')::date, (e->>'clicks')::numeric::int, (e->>'impressions')::numeric::int, round((e->>'position')::numeric, 1) from jsonb_array_elements(p->'days') e
      on conflict (site, day) do update set clicks = excluded.clicks, impressions = excluded.impressions, position = excluded.position;
    insert into gsc_map (site, path, read_at, errors, warnings, pages, checked_at)
      select s, e->>'path', (e->>'read_at')::timestamptz, (e->>'errors')::int, (e->>'warnings')::int, (e->>'pages')::int, now() from jsonb_array_elements(p->'maps') e
      on conflict (site, path) do update set read_at = excluded.read_at, errors = excluded.errors, warnings = excluded.warnings, pages = excluded.pages, checked_at = now();
    update site set gsc_at = now() where id = s;
    perform put('google', 'link', 0, 'ok');
    perform gsc_judge(s);
  end if;
  for x in select e->>'id' id, e->>'url' url, e->>'verdict' verdict, e->>'state' state, (e->>'crawled_at')::timestamptz crawled_at from jsonb_array_elements(coalesce(p->'pages', '[]'::jsonb)) e loop
    insert into gsc_page (site, url, verdict, state, crawled_at, checked_at, was_in) values (x.id, x.url, x.verdict, x.state, x.crawled_at, now(), x.verdict = 'PASS')
    on conflict (site, url) do update set verdict = excluded.verdict, state = excluded.state, crawled_at = excluded.crawled_at, checked_at = now(),
      lost_at = case when excluded.verdict = 'PASS' then null when gsc_page.was_in and gsc_page.lost_at is null then now() else gsc_page.lost_at end,
      was_in = gsc_page.was_in or excluded.verdict = 'PASS';
  end loop;
  if p ? 'error' then
    update site set gsc_at = now() - interval '10 hours' where id = s;
    perform put('google', 'link', 1, '구글 서치 콘솔을 읽지 못했어요: ' || left(p->>'error', 200));
  end if;
end $f$;

create or replace function watch.gsc_judge(p_site text, p_today date default (now() at time zone 'America/Los_Angeles')::date) returns void
language plpgsql set search_path to 'watch' as $f$
declare today date := p_today; a numeric; b numeric; l numeric; n int; m int; t text;
begin
  -- Fewer impressions. Yesterday against the five days before it (fast, large drops only), and three days against the week before.
  select impressions into l from day where site = p_site and day = today - 1;
  select avg(coalesce(d.impressions, 0)) into a from generate_series(today - 6, today - 2, interval '1 day') g left join day d on d.site = p_site and d.day = g::date;
  select avg(coalesce(d.impressions, 0)) into b from generate_series(today - 4, today - 2, interval '1 day') g left join day d on d.site = p_site and d.day = g::date;
  l := coalesce(l, 0);
  if a >= 100 and l < a * 0.3 then
    perform put(p_site, 'g:impressions', 2, '구글 노출이 하루 새 크게 줄었어요: 평소 ' || round(a) || '회 → 어제 ' || round(l) || '회');
  else
    select avg(coalesce(d.impressions, 0)) into a from generate_series(today - 11, today - 5, interval '1 day') g left join day d on d.site = p_site and d.day = g::date;
    if a >= 30 and b < a * 0.5 then
      perform put(p_site, 'g:impressions', 2, '구글 노출이 줄었어요: 그 전 주 하루 ' || round(a) || '회 → 최근 사흘 하루 ' || round(b) || '회');
    else perform put(p_site, 'g:impressions', 0, 'ok'); end if;
  end if;
  -- Sitemaps Google has not opened for a while, or cannot read
  select count(*), string_agg(path || ' (' || coalesce(to_char(read_at at time zone 'Asia/Seoul', 'MM-DD') || ' 이후 안 읽음', '읽은 적 없음') || ')', ', ') into n, t
    from gsc_map where site = p_site and checked_at > now() - interval '3 days' and path !~ 'recrawl' and coalesce(read_at, '-infinity') < now() - interval '9 days';
  select count(*) into m from gsc_map where site = p_site and checked_at > now() - interval '3 days' and errors > 0;
  if m > 0 then perform put(p_site, 'g:sitemap', 2, '구글이 사이트맵에서 오류를 찾았어요 (' || m || '개)');
  elsif not exists (select 1 from gsc_map where site = p_site) then perform put(p_site, 'g:sitemap', 1, '구글에 제출된 사이트맵이 없어요');
  elsif n > 0 then perform put(p_site, 'g:sitemap', 1, '구글이 9일 넘게 다시 읽지 않은 사이트맵: ' || left(t, 400));
  else perform put(p_site, 'g:sitemap', 0, 'ok'); end if;
  -- Key pages that dropped out of the index, and key pages never in it
  select count(*), string_agg(replace(g.url, s.base, ''), ', ' order by g.url) into n, t from gsc_page g join site s on s.id = g.site where g.site = p_site and g.lost_at is not null and g.url in (select key_urls(p_site));
  perform put(p_site, 'g:lost', case when n > 0 then 2 else 0 end, case when n > 0 then '핵심 페이지가 구글 등록에서 빠졌어요: ' || t else 'ok' end);
  select count(*), string_agg(replace(g.url, s.base, ''), ', ' order by g.url) into n, t from gsc_page g join site s on s.id = g.site where g.site = p_site and g.lost_at is null and g.verdict is distinct from 'PASS' and g.url in (select key_urls(p_site));
  perform put(p_site, 'g:not-in', case when n > 0 then 1 else 0 end, case when n > 0 then '구글에 아직 등록되지 않은 핵심 페이지 ' || n || '개: ' || t else 'ok' end);
end $f$;

revoke all on all functions in schema watch from public, anon, authenticated;
revoke all on all tables in schema watch from public, anon, authenticated;
revoke all on function public.tt_watch_gsc_next(int), public.tt_watch_gsc_save(jsonb) from public, anon, authenticated;
grant execute on function public.tt_watch_gsc_next(int), public.tt_watch_gsc_save(jsonb) to service_role;
