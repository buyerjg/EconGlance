-- Site watch: checks the owner's sites and this database from the outside in, keeps the state of every check, and queues a
-- mail only when something changes. The list of sites and the address for alerts live in tables, not in this public file.
--   watch.uptime()  every 10 minutes: home page + /api/health of each site, last success of each cron job
--   watch.daily()   once a day: key pages, robots.txt, sitemap (new and lost pages), a rotating sample, scripts and styles,
--                   domain expiry, Google ranking updates, data freshness, scheduled GitHub runs
--   watch.digest()  once a day: warnings that are new since the last mail; Mondays a short report even when all is well
-- Mail leaves through the Worker (functions/_ops.js), which also raises the alarm when these jobs stop.
create schema if not exists watch;
revoke all on schema watch from public, anon, authenticated;

create table if not exists watch.setting (k text primary key, v text not null);
create table if not exists watch.site (
  id text primary key, name text not null, base text not null,
  pages jsonb not null default '[]',   -- [{"p":"/pricing","has":"text that must be there","noindex":true}]
  health text,                         -- path of the site's own health report, or null
  domain text, gsc text, max_new int not null default 20, sort int not null default 0,
  active boolean not null default true, baseline_at timestamptz
);
create table if not exists watch.state (
  site text not null, key text not null, level int not null, msg text not null default '',
  since timestamptz not null default now(), seen_at timestamptz not null default now(),
  notified int not null default 0, notified_at timestamptz, primary key (site, key)
);
create table if not exists watch.log (id bigint generated always as identity primary key, at timestamptz not null default now(), site text, key text, level int, msg text);
create table if not exists watch.url (
  site text not null, url text not null, first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  gone_at timestamptz, checked_at timestamptz, problem text, primary key (site, url)
);
create table if not exists watch.day (site text not null, day date not null, pages int, new_pages int, gone_pages int, clicks int, impressions int, position numeric, primary key (site, day));
create table if not exists watch.job (jobname text primary key, max_age interval not null, last_ok timestamptz);
create table if not exists watch.notice (id text primary key, title text not null, began timestamptz, ended timestamptz, mailed int not null default 0);
create table if not exists watch.outbox (id bigint generated always as identity primary key, at timestamptz not null default now(), subject text not null, body text not null, sent_at timestamptz, tries int not null default 0, err text);
create table if not exists watch.beat (name text primary key, at timestamptz not null default now(), note text);

create or replace function watch.grab(p_url text, out status int, out body text, out ctype text, out ms int, out err text)
language plpgsql set search_path to 'extensions', 'public' as $f$
declare t timestamptz := clock_timestamp(); r record;
begin
  perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  perform http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '8000');
  select h.status, h.content, h.content_type into r
    from http(('GET', p_url, array[http_header('User-Agent', 'SiteWatch/1.0 (uptime bot)')], null, null)::http_request) h;
  status := r.status; body := coalesce(r.content, ''); ctype := r.content_type;
  ms := extract(epoch from clock_timestamp() - t) * 1000;
exception when others then
  status := 0; body := ''; err := left(sqlerrm, 200); ms := extract(epoch from clock_timestamp() - t) * 1000;
end $f$;

create or replace function watch.put(p_site text, p_key text, p_level int, p_msg text) returns void
language plpgsql set search_path to 'watch' as $f$
declare old int;
begin
  select level into old from state where site = p_site and key = p_key;
  insert into state (site, key, level, msg) values (p_site, p_key, p_level, coalesce(p_msg, ''))
  on conflict (site, key) do update set level = excluded.level, msg = excluded.msg, seen_at = now(),
    since = case when state.level = excluded.level then state.since else now() end;
  if old is distinct from p_level and (old is not null or p_level > 0) then
    insert into log (site, key, level, msg) values (p_site, p_key, p_level, p_msg);
  end if;
end $f$;

-- What is wrong with a page, or null. Reads the page as a visitor and a search engine would.
create or replace function watch.page_problem(p_url text, p_has text default null, p_noindex boolean default false) returns text
language plpgsql set search_path to 'watch' as $f$
declare r record; canon text; t text;
begin
  select * into r from grab(p_url);
  if r.status <> 200 then return case when r.status = 0 then '열리지 않음 (' || coalesce(r.err, '') || ')' else '응답 코드 ' || r.status end; end if;
  if p_has is not null and position(p_has in r.body) = 0 then return '있어야 할 내용이 없음: ' || left(p_has, 40); end if;
  if r.ctype !~* 'html' then return null; end if;
  t := substring(r.body from '(?i)<title[^>]*>([^<]*)');
  if coalesce(trim(t), '') = '' then return '제목이 비어 있음'; end if;
  if r.body ~ '>\s*(undefined|NaN|\[object Object\])\s*<' then return '화면에 undefined·NaN이 보임'; end if;
  if r.body ~* 'temporarily unavailable' then return '일시적으로 사용할 수 없다는 화면'; end if;
  if (r.body ~* '<meta[^>]*name="robots"[^>]*noindex') is distinct from p_noindex then
    return case when p_noindex then '검색에서 빼야 할 페이지인데 noindex가 없음' else '검색 차단(noindex)이 걸려 있음' end;
  end if;
  if not p_noindex then
    canon := coalesce(substring(r.body from '(?i)<link[^>]*rel="canonical"[^>]*href="([^"]+)"'), substring(r.body from '(?i)<link[^>]*href="([^"]+)"[^>]*rel="canonical"'));
    if canon is null then return '표준 주소(canonical)가 없음'; end if;
    if rtrim(replace(canon, '&amp;', '&'), '/') <> rtrim(p_url, '/') then return '표준 주소가 다른 곳을 가리킴: ' || left(canon, 80); end if;
  end if;
  return null;
end $f$;

create or replace function watch.uptime() returns void
language plpgsql set search_path to 'watch' as $f$
declare s record; r record; k text; v jsonb; j jsonb; bad text; n int;
begin
  for s in select * from site where active order by sort loop
    select * into r from grab(s.base || '/');
    if r.status <> 200 or length(r.body) < 1000 then
      perform pg_sleep(8);
      select * into r from grab(s.base || '/');
    end if;
    if r.status <> 200 or length(r.body) < 1000 then
      perform put(s.id, 'home', 2, '첫 화면이 열리지 않아요 (' || case when r.status = 0 then coalesce(r.err, '응답 없음') else '코드 ' || r.status end || ')');
    else
      perform put(s.id, 'home', case when r.ms > 8000 then 1 else 0 end, case when r.ms > 8000 then '첫 화면이 느려요 (' || round(r.ms / 1000.0, 1) || '초)' else 'ok' end);
    end if;
    if s.health is not null then
      select * into r from grab(s.base || s.health);
      if r.status = 0 or r.status >= 500 then perform pg_sleep(5); select * into r from grab(s.base || s.health); end if;
      begin
        j := r.body::jsonb->'checks';
        if r.status <> 200 or j is null then raise exception 'no report'; end if;
        perform put(s.id, 'health', 0, 'ok');
        for k, v in select * from jsonb_each(j) loop
          perform put(s.id, 'h:' || k, (v->>'level')::int, coalesce(v->>'msg', ''));
        end loop;
      exception when others then
        perform put(s.id, 'health', 2, '사이트 내부 점검에 응답이 없어요 (코드 ' || r.status || ')');
      end;
    end if;
  end loop;
  -- cron jobs of this database: remember the last success, then look for failures and for jobs that stopped
  insert into job (jobname, max_age) select jobname, interval '26 hours' from cron.job where active on conflict do nothing;
  update job w set last_ok = x.t from (select c.jobname, max(d.start_time) t from cron.job_run_details d join cron.job c using (jobid) where d.status = 'succeeded' group by 1) x
    where x.jobname = w.jobname and x.t > coalesce(w.last_ok, '-infinity');
  select string_agg(c.jobname || ': ' || left(regexp_replace(x.return_message, '\s+', ' ', 'g'), 90), ' / '), count(*) into bad, n
    from cron.job c join lateral (select status, return_message from cron.job_run_details d where d.jobid = c.jobid and d.end_time is not null order by d.start_time desc limit 1) x on true
    where c.active and x.status = 'failed';
  perform put('db', 'cron-failed', case when n > 0 then 1 else 0 end, coalesce('마지막 실행이 실패한 예약 작업 — ' || bad, 'ok'));
  select string_agg(w.jobname || coalesce(' (마지막 성공 ' || to_char(w.last_ok at time zone 'Asia/Seoul', 'MM-DD HH24:MI') || ')', ' (성공 기록 없음)'), ', '), count(*) into bad, n
    from job w join cron.job c on c.jobname = w.jobname and c.active where coalesce(w.last_ok, '-infinity') < now() - w.max_age;
  perform put('db', 'cron-late', case when n > 0 then 1 else 0 end, coalesce('제때 성공하지 못한 예약 작업 — ' || bad, 'ok'));
  insert into beat values ('uptime', now(), null) on conflict (name) do update set at = now();
  perform alert();
end $f$;

create or replace function watch.sitemap(p_site text) returns void
language plpgsql set search_path to 'watch' as $f$
declare s record; r record; c record; urls text[] := '{}'; first boolean; n int; nw int; wk int; gone int; ex text;
begin
  select * into s from site where id = p_site;
  select * into r from grab(s.base || '/sitemap.xml');
  if r.status <> 200 then perform put(s.id, 'sitemap', 2, '사이트맵이 열리지 않아요 (코드 ' || r.status || ')'); return; end if;
  if r.body ~ '<sitemapindex' then
    for c in select replace(m[1], '&amp;', '&') u from regexp_matches(r.body, '<loc>\s*([^<\s]+)', 'g') m loop
      select * into r from grab(c.u);
      if r.status <> 200 then perform put(s.id, 'sitemap', 2, '사이트맵 일부가 열리지 않아요: ' || c.u); return; end if;
      urls := urls || array(select replace(m[1], '&amp;', '&') from regexp_matches(r.body, '<loc>\s*([^<\s]+)', 'g') m);
    end loop;
  else
    urls := array(select replace(m[1], '&amp;', '&') from regexp_matches(r.body, '<loc>\s*([^<\s]+)', 'g') m);
  end if;
  n := coalesce(array_length(urls, 1), 0);
  if n = 0 then perform put(s.id, 'sitemap', 2, '사이트맵이 비어 있어요'); return; end if;
  first := s.baseline_at is null;
  insert into url (site, url) select distinct s.id, u from unnest(urls) u
    on conflict (site, url) do update set last_seen = now(), first_seen = case when url.gone_at < now() - interval '30 days' then now() else url.first_seen end, gone_at = null;
  update url set gone_at = now() where site = s.id and gone_at is null and last_seen < now();
  get diagnostics gone = row_count;
  if first then update site set baseline_at = now() where id = s.id; nw := 0; wk := 0;
  else
    select count(*) filter (where first_seen > now() - interval '24 hours'), count(*) into nw, wk
      from url where site = s.id and gone_at is null and first_seen > greatest(s.baseline_at, now() - interval '7 days');
  end if;
  insert into day (site, day, pages, new_pages, gone_pages) values (s.id, (now() at time zone 'Asia/Seoul')::date, n, nw, gone)
    on conflict (site, day) do update set pages = excluded.pages, new_pages = greatest(day.new_pages, excluded.new_pages), gone_pages = coalesce(day.gone_pages, 0) + excluded.gone_pages;
  select string_agg(replace(u.url, s.base, ''), ', ') into ex from (select url from url where site = s.id and gone_at is null and first_seen > greatest(s.baseline_at, now() - interval '24 hours') order by url limit 4) u;
  if nw > s.max_new then perform put(s.id, 'new-pages', 2, '하루 새 이 검색용 페이지가 ' || nw || '개 늘었어요 (한도 ' || s.max_new || '개): ' || ex || ' …');
  elsif wk > s.max_new * 3 then perform put(s.id, 'new-pages', 1, '일주일 새 검색용 페이지가 ' || wk || '개 늘었어요');
  else perform put(s.id, 'new-pages', 0, 'ok'); end if;
  if gone > 5 and gone > n * 0.05 then perform put(s.id, 'lost-pages', 1, '사이트맵에서 ' || gone || '개가 한꺼번에 빠졌어요 (남은 것 ' || n || '개)');
  else perform put(s.id, 'lost-pages', 0, 'ok'); end if;
  perform put(s.id, 'sitemap', 0, n || '개');
end $f$;

create or replace function watch.daily_site(p_site text) returns void
language plpgsql set search_path to 'watch' as $f$
declare s record; r record; x record; p text; bad text[]; n int; exp timestamptz; days int;
begin
  select * into s from site where id = p_site;
  -- key pages
  bad := '{}';
  for x in select value->>'p' p, value->>'has' has, coalesce((value->>'noindex')::boolean, false) noi from jsonb_array_elements(s.pages) loop
    p := page_problem(s.base || x.p, x.has, x.noi);
    if p is not null and p ~ '(열리지|응답 코드)' then perform pg_sleep(4); p := page_problem(s.base || x.p, x.has, x.noi); end if;
    if p is not null then bad := bad || (x.p || ' — ' || p); end if;
  end loop;
  perform put(s.id, 'key-pages', case when cardinality(bad) > 0 then 2 else 0 end, case when cardinality(bad) > 0 then '핵심 페이지 문제 ' || cardinality(bad) || '건: ' || array_to_string(bad[1:4], ' / ') else 'ok' end);
  -- robots.txt
  select * into r from grab(s.base || '/robots.txt');
  if r.status <> 200 then perform put(s.id, 'robots', 1, 'robots.txt가 열리지 않아요 (코드 ' || r.status || ')');
  elsif exists (select 1 from regexp_split_to_table(r.body, '(?i)user-agent:') g where g ~* '^\s*(\*|googlebot|bingbot|yeti)\s*\n' and g ~* '\n\s*disallow:\s*/\s*(\r?\n|$)') then perform put(s.id, 'robots', 2, 'robots.txt가 사이트 전체를 막고 있어요');
  elsif r.body !~* 'sitemap:' then perform put(s.id, 'robots', 1, 'robots.txt에 사이트맵 주소가 없어요');
  else perform put(s.id, 'robots', 0, 'ok'); end if;
  -- scripts and styles the home page asks for
  select * into r from grab(s.base || '/');
  bad := '{}';
  for x in select distinct m[1] f from regexp_matches(r.body, '(?:src|href)="(/[^"/][^"]*\.(?:js|css|mjs)(?:\?[^"]*)?)"', 'g') m limit 10 loop
    select * into r from grab(s.base || replace(x.f, '&amp;', '&'));
    if r.status <> 200 or length(r.body) = 0 or r.ctype ~* 'html' then bad := bad || (x.f || ' (코드 ' || r.status || ')'); end if;
  end loop;
  perform put(s.id, 'files', case when cardinality(bad) > 0 then 2 else 0 end, case when cardinality(bad) > 0 then '첫 화면이 쓰는 파일이 안 열려요: ' || array_to_string(bad, ', ') else 'ok' end);
  -- sitemap, then pages with a known problem and the ones not looked at for the longest time
  perform sitemap(s.id);
  for x in select url from url where site = s.id and gone_at is null order by (problem is null), checked_at nulls first, url limit 14 loop
    p := page_problem(x.url);
    update url set checked_at = now(), problem = p where site = s.id and url = x.url;
  end loop;
  select count(*), string_agg(replace(url, s.base, '') || ' — ' || problem, ' / ' order by url) filter (where rn <= 3) into n, p
    from (select url, problem, row_number() over (order by url) rn from url where site = s.id and gone_at is null and problem is not null) q;
  perform put(s.id, 'sample', case when n > 0 then 1 else 0 end, case when n > 0 then '사이트맵에 있는데 문제가 있는 페이지 ' || n || '개: ' || p else 'ok' end);
  -- domain registration
  if s.domain is not null then
    select * into r from grab('https://rdap.verisign.com/com/v1/domain/' || s.domain);
    begin
      select (e->>'eventDate')::timestamptz into exp from jsonb_array_elements(r.body::jsonb->'events') e where e->>'eventAction' = 'expiration';
      days := extract(day from exp - now());
      if days is not null then
        perform put(s.id, 'domain', case when days < 14 then 2 when days < 45 then 1 else 0 end, case when days < 45 then '도메인이 ' || days || '일 뒤 만료돼요 (자동 갱신·카드 확인)' else days || '일 남음' end);
      end if;
    exception when others then null; end;
  end if;
end $f$;

-- One-time or catch-up pass over the whole sitemap, a slice at a time.
create or replace function watch.sweep(p_site text, p_n int) returns int
language plpgsql set search_path to 'watch' as $f$
declare x record; p text; c int := 0; t timestamptz := clock_timestamp();
begin
  for x in select url from url where site = p_site and gone_at is null and (checked_at is null or checked_at < now() - interval '12 hours') order by checked_at nulls first, url limit p_n loop
    p := page_problem(x.url);
    update url set checked_at = clock_timestamp(), problem = p where site = p_site and url = x.url;
    c := c + 1;
    exit when clock_timestamp() - t > interval '50 seconds';
  end loop;
  return c;
end $f$;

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

create or replace function watch.daily() returns void
language plpgsql set search_path to 'watch' as $f$
declare s record;
begin
  for s in select id from site where active order by sort loop
    begin perform daily_site(s.id); perform put(s.id, 'daily', 0, 'ok');
    exception when others then perform put(s.id, 'daily', 1, '하루 점검이 중간에 멈췄어요: ' || left(sqlerrm, 150)); end;
  end loop;
  begin perform daily_db(); perform put('db', 'daily', 0, 'ok');
  exception when others then perform put('db', 'daily', 1, '하루 점검이 중간에 멈췄어요: ' || left(sqlerrm, 150)); end;
  insert into beat values ('daily', now(), null) on conflict (name) do update set at = now();
end $f$;

create or replace function watch.name_of(p text) returns text language sql stable set search_path to 'watch' as
$f$ select coalesce((select name from site where id = p), case p when 'db' then 'EconGlance 자료 창고' when 'google' then '구글' else p end) $f$;

create or replace function watch.footer() returns text language sql immutable as
$f$ select E'Claude에게 이 메일을 보여 주며 "확인해줘"라고 하면 원인을 찾아 고칩니다.\n(Claude용: Supabase phurihuyuocghixzgkfe의 watch.state, 설명서는 EconGlance 저장소의 docs/site-watch.md)' $f$;

-- Right away: things that are broken now, and that they work again.
create or replace function watch.alert() returns void
language plpgsql set search_path to 'watch' as $f$
declare bad text; good text; who text;
begin
  select string_agg('■ ' || name_of(site) || E'\n' || msg || E'\n시작: ' || to_char(since at time zone 'Asia/Seoul', 'MM-DD HH24:MI'), E'\n\n' order by site, key), string_agg(distinct name_of(site), ', ') into bad, who
    from state where level = 2 and notified < 2;
  select string_agg('■ ' || name_of(site) || ' — 다시 정상이에요 (' || case key when 'home' then '첫 화면' when 'key-pages' then '핵심 페이지' else key end || ')', E'\n' order by site, key) into good from state where level = 0 and notified = 2;
  if bad is not null then
    insert into outbox (subject, body) values ('[사이트 경보] ' || who || ' 확인이 필요해요', bad || coalesce(E'\n\n' || good, '') || E'\n\n' || footer());
  elsif good is not null then
    insert into outbox (subject, body) values ('[사이트 경보] 다시 정상이에요', good);
  end if;
  update state set notified = 2, notified_at = now() where level = 2 and notified < 2;
  update state set notified = 0, notified_at = now() where level = 0 and notified > 0;
end $f$;

-- Once a day: new warnings, breakage still open after two days, Google updates. Mondays always, as proof that the watch runs.
create or replace function watch.digest(p_force boolean default false) returns void
language plpgsql set search_path to 'watch' as $f$
declare w text; o text; g text; rep text; monday boolean := extract(isodow from now() at time zone 'Asia/Seoul') = 1 or p_force;
begin
  perform alert();
  select string_agg('■ ' || name_of(site) || E'\n' || msg, E'\n\n' order by site, key) into w from state where level = 1 and (notified < 1 or monday);
  select string_agg('■ ' || name_of(site) || E'\n' || msg || E'\n' || to_char(since at time zone 'Asia/Seoul', 'MM-DD') || '부터 계속', E'\n\n' order by site, key) into o from state where level = 2 and since < now() - interval '2 days';
  select string_agg('· ' || title || ': ' || to_char(began at time zone 'Asia/Seoul', 'MM-DD') || coalesce(' ~ ' || to_char(ended at time zone 'Asia/Seoul', 'MM-DD') || ' 끝남', ' 시작 또는 예고'), E'\n' order by began) into g from notice where mailed = 0;
  if monday then
    select string_agg('· ' || s.name || ': ' || case when x.n = 0 then '이상 없음' else '확인할 것 ' || x.n || '건' end || ', 검색용 페이지 ' || coalesce(d.pages, 0) || '개 (일주일 새 +' || coalesce(k.nw, 0) || ')' || coalesce(', 구글 노출 ' || k.imp || '회·클릭 ' || k.clk || '회', ''), E'\n' order by s.sort) into rep
      from site s left join lateral (select count(*) n from state t where t.site = s.id and t.level > 0) x on true
      left join lateral (select pages from day where site = s.id order by day desc limit 1) d on true
      left join lateral (select sum(new_pages) nw, sum(impressions) imp, sum(clicks) clk from day where site = s.id and day > current_date - 8) k on true where s.active;
  end if;
  if w is null and o is null and g is null and rep is null then return; end if;
  insert into outbox (subject, body) values (
    case when w is null and o is null then '[사이트 점검] ' || case when monday then '주간 보고: 이상 없음' else '구글 업데이트 소식' end else '[사이트 점검] 확인할 것이 있어요' end,
    concat_ws(E'\n\n', o, w, E'구글 검색 업데이트\n' || g, E'이번 주 상태\n' || rep, case when w is not null or o is not null then footer() end));
  update state set notified = 1, notified_at = now() where level = 1 and notified < 1;
  update notice set mailed = 1 where mailed = 0;
end $f$;

-- For the Worker (service key only): unsent mail and how long ago the checks last ran.
create or replace function public.tt_watch_mail() returns jsonb
language sql stable security definer set search_path to 'watch' as $f$
  select jsonb_build_object('to', (select v from setting where k = 'alert_to'),
    'minutes', (select round(extract(epoch from now() - at) / 60) from beat where name = 'uptime'),
    'mail', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'subject', subject, 'body', body) order by id) from (select * from outbox where sent_at is null and tries < 12 order by id limit 4) m), '[]'::jsonb))
$f$;
create or replace function public.tt_watch_mailed(p_id bigint, p_err text default null) returns void
language sql security definer set search_path to 'watch' as $f$
  update outbox set tries = tries + 1, sent_at = case when p_err is null then now() end, err = left(p_err, 300) where id = p_id
$f$;
-- For the GitHub watchdog (public, says nothing about the sites).
create or replace function public.tt_watch_alive() returns jsonb
language sql stable security definer set search_path to 'watch' as $f$
  select jsonb_build_object('minutes', (select round(extract(epoch from now() - at) / 60) from beat where name = 'uptime'),
    'daily_hours', (select round(extract(epoch from now() - at) / 3600) from beat where name = 'daily'),
    'stuck_mail', (select count(*) from outbox where sent_at is null and at < now() - interval '3 hours'))
$f$;
revoke all on all functions in schema watch from public, anon, authenticated;
revoke all on all tables in schema watch from public, anon, authenticated;
revoke all on function public.tt_watch_mail(), public.tt_watch_mailed(bigint, text) from public, anon, authenticated;
grant execute on function public.tt_watch_mail(), public.tt_watch_mailed(bigint, text) to service_role;
revoke all on function public.tt_watch_alive() from public;
grant execute on function public.tt_watch_alive() to anon, authenticated, service_role;
