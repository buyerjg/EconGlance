-- "What America searched" on the home page was empty on days when the morning brief could not read Google's list.
-- The database now reads the public feed itself every hour, and the brief takes its list from here.

create table if not exists briefing.search_trends (
  at timestamptz primary key default now(),
  items jsonb not null            -- [{rank, keyword, traffic, news: [{title, source, url}]}], the most searched first
);
alter table briefing.search_trends enable row level security;
revoke all on briefing.search_trends from anon, authenticated;

create or replace function briefing.refresh_trends() returns int
language plpgsql set search_path to 'briefing', 'public', 'extensions' as $$
declare r record; v jsonb; n int;
begin
  perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  select status, content into r from http_get('https://trends.google.com/trending/rss?geo=US');
  if r.status <> 200 or length(r.content) > 2000000 then raise exception 'Google Trends feed: status %, % characters', r.status, length(r.content); end if;
  with item as (
    select o, i from regexp_split_to_table(r.content, '<item>') with ordinality x(i, o) where o > 1
  ), one as (
    select o, trim(unent(substring(i from '<title>([^<]*)</title>'))) kw, substring(i from '<ht:approx_traffic>([0-9]+\+?)') traffic,
      (select coalesce(jsonb_agg(jsonb_build_object('title', unent(substring(w from '<ht:news_item_title>([^<]*)<')), 'source', unent(substring(w from '<ht:news_item_source>([^<]*)<')), 'url', unent(substring(w from '<ht:news_item_url>(https://[^<]*)<'))) order by k), '[]')
         from regexp_split_to_table(i, '<ht:news_item>') with ordinality y(w, k) where k > 1) news
    from item
  ), ranked as (   -- words without a Latin letter or a digit cannot be read by the page's readers
    select row_number() over (order by coalesce(rtrim(traffic, '+')::int, 0) desc, o) rk, kw, traffic, news from one where kw ~ '[A-Za-z0-9]' and length(kw) <= 80
  )
  select jsonb_agg(jsonb_build_object('rank', rk, 'keyword', kw, 'traffic', traffic, 'news', news) order by rk), count(*) into v, n from ranked where rk <= 10;
  if n < 5 then raise exception 'Google Trends feed: only % searches found', n; end if;
  insert into search_trends (items) values (v);
  delete from search_trends where at < now() - interval '14 days';
  return n;
end $$;
revoke all on function briefing.refresh_trends() from public, anon, authenticated;

-- Google's feed also names small and spammy sites. Only outlets a US reader knows get a link.
create or replace function briefing.known_news(u text) returns boolean
language sql immutable set search_path to '' as $$
  select coalesce(substring(u from '^https://([^/]+)/') ~ ('(^|\.)((apnews|reuters|cnn|nytimes|washingtonpost|wsj|bloomberg|cnbc|bbc|npr|pbs|cbsnews|abcnews|nbcnews|msnbc|foxnews|foxbusiness|usatoday|today|latimes|axios|politico|thehill|newsweek|time|forbes|fortune|businessinsider|marketwatch|barrons|investopedia|kiplinger'
    || '|espn|cbssports|foxsports|nbcsports|si|nfl|nba|mlb|nhl|wnba|mlssoccer|ncaa|people|variety|deadline|hollywoodreporter|rollingstone|billboard|ew|ign|theverge|techcrunch|wired|engadget|cnet|weather|accuweather|aljazeera|theguardian|yahoo|huffpost|nypost|sfchronicle|sfgate|chicagotribune|bostonglobe|seattletimes|miamiherald|dallasnews|azcentral|freep|nj|cleveland|oregonlive|scientificamerican|nationalgeographic|smithsonianmag|nbc[a-z]+|abc[0-9]+[a-z]*|fox[0-9]+[a-z]*|cbs[a-z]+)\.com|(npr|pbs|ncaa|kff|mayoclinic)\.org|bbc\.co\.uk|[a-z0-9-]+\.(gov|edu))$'), false) $$;
revoke all on function briefing.known_news(text) from public, anon, authenticated;

-- The list for the page: the brief's own (it says why each search is popular) while it is under 12 hours old, else the newest automatic one.
create or replace function briefing.trends_now(p_brief jsonb, p_made timestamptz) returns jsonb
language sql stable set search_path to 'briefing' as $$
  select case
    when jsonb_array_length(coalesce(nullif(p_brief->'trends', 'null'), '[]')) > 0 and p_made > now() - interval '12 hours' then '{}'::jsonb
    else coalesce((
      select jsonb_build_object(
        'trend_time', to_char(at at time zone 'America/New_York', 'YYYY-MM-DD HH24:MI') || ' ET',
        'trends', (select jsonb_agg((x - 'news') || coalesce(l.j, '{}') order by (x->>'rank')::int) from jsonb_array_elements(items) x
          left join lateral (select jsonb_build_object('src', w->>'source', 'url', w->>'url') j from jsonb_array_elements(x->'news') with ordinality q(w, k)
            where known_news(w->>'url') and w->>'source' <> '' order by k limit 1) l on true))
      from search_trends where at > now() - interval '2 days' order by at desc limit 1), '{}'::jsonb)
  end $$;
revoke all on function briefing.trends_now(jsonb, timestamptz) from public, anon, authenticated;

create or replace function public.tt_today() returns jsonb
language sql stable security definer set search_path to 'briefing', 'public' as $$
  select jsonb_build_object(
    'brief_date', b.brief_date,
    'updated_at', b.created_at,
    'brief', b.data || briefing.trends_now(b.data, b.created_at),
    'official', coalesce((select jsonb_agg(to_jsonb(o) order by o.sort) from briefing.official_latest_mv o), '[]'::jsonb),
    'releases', public.tt_releases(14),
    'mood', public.tt_mood()
  )
  from (select * from briefing.us_daily order by brief_date desc limit 1) b;
$$;

-- Every hour, away from the busy minutes; the site watch reports it when no run has worked for four hours.
select cron.schedule('search-trends', '23 * * * *', 'select briefing.refresh_trends()');
insert into watch.job (jobname, max_age) values ('search-trends', interval '4 hours') on conflict (jobname) do update set max_age = excluded.max_age;
