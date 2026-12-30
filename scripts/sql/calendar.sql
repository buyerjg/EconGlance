-- Economic calendar: one table of release dates, filled every day from the agencies' own schedules.
-- The calendar page, the report pages (through functions/_schedule.js) and the result refresh all read this table.
-- Parts: cal_kinds (what we track), cal_events (dates and results), cal_sources (did each source load),
-- cal_second (a second source to compare with), cal_ack (problems a person has looked at and accepted).

create table if not exists briefing.cal_kinds (
  kind text primary key, src text not null, freq text not null default 'm',   -- m monthly, q quarterly, w weekly, x irregular
  gap int,                      -- the longest normal wait between two releases, in days; null = no such rule
  snap text[],                  -- series shown in the calendar, main one first
  load text[],                  -- every series our pages use from this release, refreshed right after it
  fred_release int              -- FRED release id, for the second-source check
);
create table if not exists briefing.cal_events (
  id text primary key, kind text not null references briefing.cal_kinds, period text not null, est text,
  ts timestamptz not null, title text, url text, extra jsonb, src text not null,
  first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  moved_from timestamptz, moved_at timestamptz, snap jsonb, done_at timestamptz, last_try timestamptz
);
create index if not exists cal_events_ts on briefing.cal_events (ts);
create table if not exists briefing.cal_sources (src text primary key, last_ok timestamptz, last_try timestamptz, n int, err text);
create table if not exists briefing.cal_second (kind text, day date, src text, primary key (kind, day, src));
create table if not exists briefing.cal_ack (msg text primary key, note text, at timestamptz not null default now());
alter table briefing.cal_kinds enable row level security; alter table briefing.cal_events enable row level security;
alter table briefing.cal_sources enable row level security; alter table briefing.cal_second enable row level security;
alter table briefing.cal_ack enable row level security;

-- ---------- helpers ----------
create or replace function briefing.cal_get(p_url text) returns text language plpgsql set search_path to 'briefing','extensions','public' as $$
declare r extensions.http_response;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '40');
  r := extensions.http(('GET', p_url, array[extensions.http_header('User-Agent','EconGlance calendar check hello@econglance.com')], null, null)::extensions.http_request);
  if r.status <> 200 then raise exception 'HTTP % from %', r.status, split_part(p_url,'?',1); end if;
  return r.content;
end $$;

create or replace function briefing.cal_ts(p_day date, p_time text) returns timestamptz language sql immutable set search_path to 'briefing','public' as $$
  select (p_day::text || ' ' || upper(replace(p_time, '.', '')))::timestamp at time zone 'America/New_York' $$;

create or replace function briefing.cal_plain(p text) returns text language sql immutable set search_path to 'briefing','public' as $$
  select btrim(regexp_replace(regexp_replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(p,
    '&lt;','<'),'&gt;','>'),'&quot;','"'),'&#39;',''''),'&#8217;','’'),'&#8216;','‘'),'&#8220;','“'),'&#8221;','”'),'&nbsp;',' '),'&amp;','&'),
    '<[^>]+>|&#\d+;', ' ', 'g'), '\s+', ' ', 'g')) $$;

-- '2026-11' -> 2026-11-01, '2026Q3' -> 2026-07-01, '2026-12-19' stays.
create or replace function briefing.cal_day(p text) returns date language sql immutable set search_path to 'briefing','public' as $$
  select case when p ~ '^\d{4}-\d{2}-\d{2}$' then p::date when p ~ '^\d{4}-\d{2}$' then (p || '-01')::date
    when p ~ '^\d{4}Q[1-4]$' then make_date(left(p,4)::int, right(p,1)::int * 3 - 2, 1) end $$;

create or replace function briefing.cal_quarter(p text) returns text language sql immutable set search_path to 'briefing','public' as $$
  select (regexp_match(p,'(\d{4})'))[1] || 'Q' || case lower((regexp_match(p,'(first|second|third|fourth)','i'))[1]) when 'first' then 1 when 'second' then 2 when 'third' then 3 else 4 end $$;

-- Saves what one source lists. Guard: if the list lost many dates we already had, or many dates moved at once,
-- nothing is saved and the source is marked with an error (the old dates stay and the daily check reports it).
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

-- ---------- one reader per source ----------
create or replace function briefing.cal_read_bls() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare k record; m text[]; out jsonb := '[]'; per text; est text; got int;
begin
  for k in select * from (values ('cpi','cpi'),('jobs','empsit'),('ppi','ppi'),('jolts','jolts'),('importprices','ximpim'),('eci','eci'),('productivity','prod2')) v(kind, page) loop
    got := 0;
    for m in select regexp_matches(briefing.cal_get('https://www.bls.gov/schedule/news_release/' || k.page || '.htm'),
        '<td>\s*([A-Z][a-z]+(?: Quarter)? \d{4}(?: \([PR]\))?)\s*</td>\s*<td>\s*([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4})\s*</td>\s*<td>\s*(\d{1,2}:\d{2} [AP]M)', 'g') loop
      est := (regexp_match(m[1], '\(([PR])\)'))[1];
      per := case when m[1] ~ 'Quarter' then briefing.cal_quarter(m[1]) else to_char(to_date(m[1], 'FMMonth YYYY'), 'YYYY-MM') end;
      out := out || jsonb_build_object('id', concat_ws('|', k.kind, per, est), 'kind', k.kind, 'period', per, 'est', est,
        'ts', briefing.cal_ts(to_date(m[2] || ' ' || m[3] || ' ' || m[4], 'Mon DD YYYY'), m[5]));
      got := got + 1;
    end loop;
    if got = 0 then raise exception 'no dates found on the % page', k.page; end if;
  end loop;
  return out;
end $$;

create or replace function briefing.cal_read_bea() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare c text; x text; s text; t timestamptz; m text[]; out jsonb := '[]'; per text;
begin
  c := replace(regexp_replace(replace(briefing.cal_get('https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics'), E'\r', ''), E'\n[ \t]', '', 'g'), '\,', ',');
  foreach x in array regexp_split_to_array(c, 'BEGIN:VEVENT') loop
    s := (regexp_match(x, 'SUMMARY:([^\n]+)'))[1]; m := regexp_match(x, 'DTSTART[^:\n]*:(\d{8})T(\d{6})Z');
    continue when s is null or m is null;
    t := to_timestamp(m[1] || m[2], 'YYYYMMDDHH24MISS')::timestamp at time zone 'UTC';
    if s ~ '^Personal Income and Outlays, [A-Z]' then
      per := to_char(to_date((regexp_match(s, 'Outlays, ([A-Z][a-z]+ \d{4})'))[1], 'FMMonth YYYY'), 'YYYY-MM');
      out := out || jsonb_build_object('id', 'pce|' || per, 'kind', 'pce', 'period', per, 'ts', t);
    elsif s ~ 'International Trade in Goods and Services, [A-Z]' then
      m := regexp_match(s, 'Services, ([A-Z][a-z]+)[^\d]*(\d{4})');
      per := to_char(to_date(m[1] || ' ' || m[2], 'FMMonth YYYY'), 'YYYY-MM');
      out := out || jsonb_build_object('id', 'trade|' || per, 'kind', 'trade', 'period', per, 'ts', t);
    elsif s ~ '^(GDP|Gross Domestic Product)' and s ~ '(Advance|Second|Third|Initial|Updated) Estimate' and s ~ '[1-4](st|nd|rd|th) Quarter' then
      m := regexp_match(s, '(Advance|Second|Third|Initial|Updated) Estimate.*?([1-4])(?:st|nd|rd|th) Quarter[^\d]*(\d{4})');
      if m is null then m := (select array[(regexp_match(s,'(Advance|Second|Third|Initial|Updated) Estimate'))[1], (regexp_match(s,'([1-4])(?:st|nd|rd|th) Quarter'))[1], (regexp_match(s,'Quarter[^\d]*(\d{4})'))[1]]); end if;
      per := m[3] || 'Q' || m[2];
      out := out || jsonb_build_object('id', 'gdp|' || per || '|' || m[1], 'kind', 'gdp', 'period', per, 'est', m[1], 'ts', t);
    end if;
  end loop;
  return out;
end $$;

create or replace function briefing.cal_read_census() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare c text; x text; a text[]; out jsonb := '[]'; per text; k text; u text;
begin
  foreach u in array array['https://www.census.gov/economic-indicators/calendar-listview.html',
      'https://www.census.gov/economic-indicators/calendar-listview-' || to_char(now() at time zone 'America/New_York', 'YYYY') || '.html'] loop
    begin c := briefing.cal_get(u); exception when others then if u ~ 'view\.html' then raise; end if; continue; end;
    foreach x in array regexp_split_to_array(c, '<tr') loop
      a := array(select briefing.cal_plain(y) from unnest(regexp_split_to_array(regexp_replace(x, '^[^>]*>', ''), '</td>')) y);
      continue when coalesce(array_length(a, 1), 0) < 4 or a[2] !~ '^[A-Z][a-z]+ \d{1,2}, \d{4}$' or a[3] !~ '^\d{1,2}:\d{2} [AP]M$';
      k := case when a[1] ~ '^Advance Monthly Sales for Retail' then 'retail' when a[1] ~ '^New Residential Construction' then 'housing'
        when a[1] ~ '^New Residential Sales' then 'newhome' when a[1] ~ '^Advance Report on Durable Goods' then 'durable'
        when a[1] ~ '^Full Report - Manufacturers' then 'factory' when a[1] ~ '^Construction Spending' then 'construction'
        when a[1] ~ '^Manufacturing and Trade: Inventories' then 'businv' when a[1] ~ '^U\.S\. International Trade in Goods' then 'trade2' end;
      continue when k is null or a[4] !~ '^[A-Z][a-z]+ \d{4}$';
      per := to_char(to_date(a[4], 'FMMonth YYYY'), 'YYYY-MM');
      if k = 'trade2' then insert into cal_second values ('trade', to_date(a[2], 'FMMonth DD, YYYY'), 'Census') on conflict do nothing; continue; end if;
      out := out || jsonb_build_object('id', k || '|' || per, 'kind', k, 'period', per, 'ts', briefing.cal_ts(to_date(a[2], 'FMMonth DD, YYYY'), a[3]));
    end loop;
  end loop;
  return out;
end $$;

create or replace function briefing.cal_read_fed() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare j jsonb; x jsonb; out jsonb := '[]'; c text; y text; seg text; m text[]; d date; t timestamptz; per text; ttl text; ds text; loc text;
begin
  delete from cal_second where src = 'Fed calendar';
  j := (ltrim(briefing.cal_get('https://www.federalreserve.gov/json/calendar.json'), chr(65279)))::jsonb -> 'events';
  for x in select e from jsonb_array_elements(j) e where e->>'month' >= '2026-10' and e->>'days' ~ '^\d{1,2}$' loop
    d := (x->>'month' || '-' || lpad(x->>'days', 2, '0'))::date; ttl := briefing.cal_plain(x->>'title'); ds := briefing.cal_plain(coalesce(x->>'description','')); loc := briefing.cal_plain(coalesce(x->>'location',''));
    if x->>'type' = 'Other' and ttl ~ '^Holiday' then
      out := out || jsonb_build_object('id', 'holiday|' || d, 'kind', 'holiday', 'period', d::text, 'ts', briefing.cal_ts(d, '12:00 am'), 'title', btrim(regexp_replace(ttl, '^Holiday\s*-\s*', '')));
      continue;
    end if;
    continue when coalesce(x->>'time','') !~ '^\d{1,2}:\d{2} [ap]\.?m';
    t := briefing.cal_ts(d, x->>'time');
    if ttl = 'FOMC Meeting' then
      insert into cal_second values ('fomc', d, 'Fed calendar') on conflict do nothing;
    elsif x->>'type' in ('Speeches','Testimony') then
      out := out || jsonb_build_object('id', 'speech|' || left(md5(ttl || ds || loc), 12), 'kind', 'speech', 'period', d::text, 'ts', t,
        'title', btrim(regexp_replace(ttl, '\s+', ' ', 'g')), 'extra', jsonb_build_object('topic', ds, 'where', loc));
    elsif ttl = 'FOMC Minutes' then
      out := out || jsonb_build_object('id', 'minutes|' || to_char(d, 'YYYY-MM'), 'kind', 'minutes', 'period', d::text, 'ts', t, 'extra', jsonb_build_object('of', regexp_replace(ds, '^Meeting of ', '')));
    elsif ttl = 'Beige Book' then
      out := out || jsonb_build_object('id', 'beige|' || to_char(d, 'YYYY-MM'), 'kind', 'beige', 'period', d::text, 'ts', t);
    elsif ttl ~ '^G\.17' then
      insert into cal_second values ('indpro', d, 'Fed calendar') on conflict do nothing;
    elsif ttl ~ '^G\.19' then
      out := out || jsonb_build_object('id', 'credit|' || to_char(d - interval '2 months', 'YYYY-MM'), 'kind', 'credit', 'period', to_char(d - interval '2 months', 'YYYY-MM'), 'ts', t);
    end if;
  end loop;
  -- Industrial production has its own list of dates (the general calendar left out September 2027).
  c := regexp_replace(regexp_replace(briefing.cal_get('https://www.federalreserve.gov/releases/g17/release_dates.htm'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g');
  for m in select regexp_matches(c, '[A-Z][a-z]+ \d{4} (\d{1,2})-([A-Z][a-z]+)-(\d{4})', 'g') loop
    continue when m[3]::int < 2026;
    d := to_date(m[1] || ' ' || m[2] || ' ' || m[3], 'DD FMMonth YYYY'); per := to_char(d - interval '1 month', 'YYYY-MM');
    out := out || jsonb_build_object('id', 'indpro|' || per, 'kind', 'indpro', 'period', per, 'ts', briefing.cal_ts(d, '9:15 am'));
  end loop;
  -- Meeting dates: the FOMC calendar page (it covers next year too). The policy strategy meeting has no rate decision.
  c := regexp_replace(regexp_replace(briefing.cal_get('https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g');
  for y in select generate_series(2026, extract(year from now())::int + 1)::text loop
    seg := split_part(split_part(split_part(c, y || ' FOMC Meetings', 2), ' FOMC Meetings', 1), ' Note: ', 1);   -- the note names a meeting of the year after
    for m in select regexp_matches(seg, '(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})-(\d{1,2})(\*?)( Monetary Policy Strategy Meeting)?', 'g') loop
      continue when m[5] is not null;
      d := to_date(m[1] || ' ' || m[3] || ' ' || y, 'FMMonth DD YYYY');
      out := out || jsonb_build_object('id', 'fomc|' || to_char(d, 'YYYY-MM'), 'kind', 'fomc', 'period', d::text, 'ts', briefing.cal_ts(d, '2:00 pm'), 'extra', jsonb_build_object('sep', m[4] = '*'));
    end loop;
  end loop;
  return out;
end $$;

-- Weekly claims: every Thursday, except the dates the Labor Department lists as moved.
create or replace function briefing.cal_read_dol() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare c text; m text[]; ex date[] := '{}'; d date; r date; out jsonb := '[]';
begin
  c := regexp_replace(regexp_replace(briefing.cal_get('https://oui.doleta.gov/unemploy/claims_arch.asp'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g');
  if c !~ 'each week on Thursday morning at 8:30' then raise exception 'the claims schedule page changed its wording'; end if;
  for m in select regexp_matches(split_part(split_part(c, 'other than Thursday', 2), 'Latest News Release', 1), '(?:Mon|Tues|Wednes|Fri)day, ([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?, (\d{4})', 'g') loop
    ex := ex || to_date(m[1] || ' ' || m[2] || ' ' || m[3], 'FMMonth DD YYYY');
  end loop;
  for d in select g::date from generate_series('2026-10-29'::date, (now() + interval '75 days')::date, interval '7 days') g loop
    r := coalesce((select e from unnest(ex) e where e between d - 3 and d + 1 limit 1), d);
    out := out || jsonb_build_object('id', 'claims|' || (d - 5), 'kind', 'claims', 'period', (d - 5)::text, 'ts', briefing.cal_ts(r, '8:30 am'));
  end loop;
  return out;
end $$;

-- Treasury note and bond auctions: the tentative half-year schedule, then the announced time and size, then the result.
create or replace function briefing.cal_read_tsy() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare x text; j jsonb; out jsonb := '[]'; d date; term text; u text; t text;
begin
  foreach u in array array['auctioned?format=json&days=100', 'upcoming?format=json'] loop
    for j in select e from jsonb_array_elements(briefing.cal_get('https://www.treasurydirect.gov/TA_WS/securities/' || u)::jsonb) e where e->>'securityType' in ('Note','Bond') loop
      d := left(j->>'competitiveAuctionCloseDate', 10)::date; continue when d is null;
      term := coalesce(nullif(j->>'originalSecurityTerm', ''), j->>'securityTerm') || case j->>'type' when 'TIPS' then ' TIPS' when 'FRN' then ' FRN' else '' end;
      t := coalesce(nullif(j->>'competitiveAuctionCloseTime', ''), nullif(j->>'closingTimeCompetitive', ''), '01:00 PM');
      out := out || jsonb_build_object('id', 'auction|' || d || '|' || term, 'kind', 'auction', 'period', term, 'ts', briefing.cal_ts(d, t),
        'extra', jsonb_strip_nulls(jsonb_build_object('amt', nullif(j->>'offeringAmount', '')::numeric, 're', j->>'reopening' = 'Yes',
          'hy', nullif(coalesce(nullif(j->>'highYield', ''), j->>'highDiscountMargin'), '')::numeric, 'btc', nullif(j->>'bidToCoverRatio', '')::numeric)));
    end loop;
  end loop;
  foreach x in array regexp_split_to_array(briefing.cal_get('https://home.treasury.gov/system/files/221/Tentative-Auction-Schedule.xml'), '<AuctionCalendarDate>') loop
    continue when x !~ '<SecurityType>(NOTE|BOND)</SecurityType>';
    d := (regexp_match(x, '<AuctionDate>(\d{4}-\d{2}-\d{2})'))[1]::date;
    term := initcap((regexp_match(x, '<SecurityTermWeekYear>([^<]+)'))[1]) || case when x ~ '<TIPS>Y' then ' TIPS' when x ~ '<FloatingRate>Y' then ' FRN' else '' end;
    if not exists (select 1 from jsonb_array_elements(out) o where o->>'id' = 'auction|' || d || '|' || term) then
      out := out || jsonb_build_object('id', 'auction|' || d || '|' || term, 'kind', 'auction', 'period', term, 'ts', briefing.cal_ts(d, case when term ~ 'FRN' then '11:30 am' else '1:00 pm' end), 'extra', jsonb_build_object('re', x ~ '<ReOpeningIndicator>Y'));
    end if;
  end loop;
  return out;
end $$;

-- University of Michigan sentiment: the page only announces its next date.
create or replace function briefing.cal_read_umich() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare c text; m text[]; d date; per text;
begin
  c := regexp_replace(regexp_replace(briefing.cal_get('http://www.sca.isr.umich.edu/'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g');
  m := regexp_match(c, 'Next data release: [A-Za-z]+, ([A-Z][a-z]+) (\d{1,2}), (\d{4}) for (Preliminary|Final) ([A-Z][a-z]+) data at (\d{1,2}) ?([ap]m)');
  if m is null then raise exception 'the next release line was not found'; end if;
  d := to_date(m[1] || ' ' || m[2] || ' ' || m[3], 'FMMonth DD YYYY');
  per := to_char(d, 'YYYY-MM');
  return jsonb_build_array(jsonb_build_object('id', 'umich|' || per || '|' || m[4], 'kind', 'umich', 'period', per, 'est', m[4], 'ts', briefing.cal_ts(d, m[6] || ':00 ' || m[7])));
end $$;

-- Private publishers. Their figures belong to them, so we keep the dates only, each read from the publisher's own schedule.
create or replace function briefing.cal_text(p_url text) returns text language sql set search_path to 'briefing','public' as $$
  -- script and style one at a time: in Postgres an alternation makes the whole pattern greedy, and everything between the first and last tag would go
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(briefing.cal_get(p_url), '<script[^>]*?>.*?</script>', ' ', 'g'), '<style[^>]*?>.*?</style>', ' ', 'g'), '<[^>]+>|&nbsp;|&#160;', ' ', 'g'), '\s+', ' ', 'g')) $$;

-- 'Tue', 2027, 'Jan', 5 -> 2027-01-05. A weekday that does not fit means the page was read wrong.
create or replace function briefing.cal_date(p_dow text, p_year int, p_mon text, p_day text) returns date language plpgsql immutable set search_path to 'briefing','public' as $$
declare d date := to_date(p_year || ' ' || left(p_mon, 3) || ' ' || p_day, 'YYYY Mon DD');
begin
  if to_char(d, 'Dy') <> left(p_dow, 3) then raise exception '% % % is not a %', p_mon, p_day, p_year, p_dow; end if;
  return d;
end $$;

-- ISM turns away automatic readers, so this is the one list kept by hand: once a year, copied from
-- https://www.ismworld.org/supply-management-news-and-reports/reports/rob-report-calendar/ (2027 read on December 30, 2026).
-- Services comes out on the third business day of the month, manufacturing on the first; January 2027 is one day later for both.
-- When the list runs out, cal_health reports "ismman: no future date": add the next year here.
create or replace function briefing.cal_read_ism() returns jsonb language sql stable set search_path to 'briefing','public' as $$
  select jsonb_agg(jsonb_build_object('id', k || '|' || to_char(d - interval '1 month', 'YYYY-MM'), 'kind', k, 'period', to_char(d - interval '1 month', 'YYYY-MM'), 'ts', briefing.cal_ts(d, '10:00 am')))
  from (select 'ismman' k, unnest('{2027-01-05,2027-02-01,2027-03-01,2027-04-01,2027-05-03,2027-06-01,2027-07-01,2027-08-02,2027-09-01,2027-10-01,2027-11-01,2027-12-01}'::date[]) d
    union all select 'ismsvc', unnest('{2027-01-07,2027-02-03,2027-03-03,2027-04-05,2027-05-05,2027-06-03,2027-07-06,2027-08-04,2027-09-03,2027-10-05,2027-11-03,2027-12-03}'::date[])) q $$;

-- National Association of Realtors: existing home sales and pending home sales, this year's remaining dates and next year's.
create or replace function briefing.cal_read_nar() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare b text; m text[]; d date; per date; k text; out jsonb := '[]';
begin
  for b in select x from regexp_split_to_table(briefing.cal_text('https://www.nar.realtor/newsroom/nar-statistical-news-release-schedule'), '(?=20\d\d Statistical News Release Schedule)') x where x ~ '^20\d\d Statistical' loop
    for m in select regexp_matches(b, '(Mon|Tue|Wed|Thu|Fri)[a-z]*\.?,? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (Existing|Pending).Home Sales', 'g') loop
      d := briefing.cal_date(m[1], left(b, 4)::int, m[2], m[3]);
      per := to_date(to_char(d, 'YYYY') || ' ' || left(m[4], 3), 'YYYY Mon');
      if per > d then per := (per - interval '1 year')::date; end if;
      k := case m[5] when 'Existing' then 'ehs' else 'phs' end;
      out := out || jsonb_build_object('id', k || '|' || to_char(per, 'YYYY-MM'), 'kind', k, 'period', to_char(per, 'YYYY-MM'), 'ts', briefing.cal_ts(d, '10:00 am'));
    end loop;
  end loop;
  if jsonb_array_length(out) = 0 then raise exception 'no dates found on the NAR schedule'; end if;
  return out;
end $$;

-- ADP: the monthly report only. The list ends where the weekly figures begin.
create or replace function briefing.cal_read_adp() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare x text; d date; per text; out jsonb := '[]';
begin
  for x in select e->>'reportDate' from jsonb_array_elements(briefing.cal_get('https://adpemploymentreport.com/ner_production.json')::jsonb->'futureReports') e loop
    exit when x ~* 'weekly';
    continue when x !~ '^[A-Z][a-z]+ \d{1,2}, \d{4}$';
    d := to_date(x, 'FMMonth DD, YYYY'); per := to_char(d - 20, 'YYYY-MM');   -- out between the end of the month and the fifth of the next
    out := out || jsonb_build_object('id', 'adp|' || per, 'kind', 'adp', 'period', per, 'ts', briefing.cal_ts(d, '8:15 am'));
  end loop;
  return out;
end $$;

-- Conference Board consumer confidence: the page only announces its next date, without the year.
create or replace function briefing.cal_read_cb() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare m text[]; d date; per text;
begin
  m := regexp_match(briefing.cal_text('https://www.conference-board.org/topics/consumer-confidence'), 'next release is ([A-Z][a-z]+day), ([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)? at (\d{1,2}) ?([AP]M) ET');
  if m is null then raise exception 'the next release line was not found'; end if;
  select x into d from generate_series(-1, 1) y, lateral (select to_date((extract(year from current_date)::int + y) || ' ' || left(m[2], 3) || ' ' || m[3], 'YYYY Mon DD') x) q where to_char(x, 'Dy') = left(m[1], 3) order by abs(x - current_date) limit 1;
  if d is null or abs(d - current_date) > 75 then raise exception 'the next release line makes no sense: % % %', m[1], m[2], m[3]; end if;
  per := to_char(d, 'YYYY-MM');
  return jsonb_build_array(jsonb_build_object('id', 'confidence|' || per, 'kind', 'confidence', 'period', per, 'ts', briefing.cal_ts(d, m[4] || ':00 ' || m[5])));
end $$;

-- Chicago PMI: one year of dates.
create or replace function briefing.cal_read_mni() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare c text; y text; m text[]; d date; out jsonb := '[]';
begin
  c := briefing.cal_text('https://www.mnimarkets.com/articles/chicago-business-barometer-aka-chicago-pmi-publication-calendar');
  y := (regexp_match(c, 'upcoming (20\d\d) release dates for the Chicago Business Barometer'))[1];
  if y is null then raise exception 'the year of the Chicago PMI dates was not found'; end if;
  for m in select regexp_matches(split_part(c, 'release dates for the Chicago Business Barometer', 2), '(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}) (\d\d:\d\d)', 'g') loop
    d := to_date(y || ' ' || left(m[1], 3) || ' ' || m[2], 'YYYY Mon DD');
    out := out || jsonb_build_object('id', 'chicago|' || to_char(d, 'YYYY-MM'), 'kind', 'chicago', 'period', to_char(d, 'YYYY-MM'), 'ts', briefing.cal_ts(d, m[3] || ' am'));
  end loop;
  return out;
end $$;

-- Home price indexes and the New York Fed's factory survey: the publishers' dates as listed by FRED. Also fills the second-source table from FRED.
create or replace function briefing.cal_read_fred() returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare k text; j jsonb; out jsonb; o jsonb; q date;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'fred_api_key' limit 1;
  j := briefing.cal_get('https://api.stlouisfed.org/fred/releases/dates?file_type=json&realtime_start=' || to_char(now() - interval '60 days', 'YYYY-MM-DD') ||
    '&realtime_end=' || to_char(now() + interval '40 days', 'YYYY-MM-DD') || '&include_release_dates_with_no_data=true&sort_order=desc&limit=1000&api_key=' || k)::jsonb;
  delete from cal_second where src = 'FRED';
  insert into cal_second select c.kind, (r->>'date')::date, 'FRED' from jsonb_array_elements(j->'release_dates') r join cal_kinds c on c.fred_release = (r->>'release_id')::int
    where (r->>'date')::date >= current_date and c.src <> 'fred' on conflict do nothing;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.kind || '|' || per, 'kind', c.kind, 'period', per, 'ts', briefing.cal_ts(d, case kind when 'empire' then '8:30 am' else '9:00 am' end))), '[]') into out
    from (select c0.kind, (r->>'date')::date d, to_char((r->>'date')::date - case c0.kind when 'empire' then interval '0' else interval '2 months' end, 'YYYY-MM') per
      from jsonb_array_elements(j->'release_dates') r join cal_kinds c0 on c0.fred_release = (r->>'release_id')::int and c0.src = 'fred') c;
  -- The Atlanta Fed's running GDP estimate, shown until the first official figure is out.
  o := briefing.cal_get('https://api.stlouisfed.org/fred/series/observations?file_type=json&series_id=GDPNOW&sort_order=desc&limit=1&api_key=' || k)::jsonb #> '{observations,0}';
  q := (o->>'date')::date;
  update cal_events set extra = coalesce(extra, '{}') || jsonb_build_object('now', (o->>'value')::numeric, 'nowd', left(briefing.cal_get('https://api.stlouisfed.org/fred/series?file_type=json&series_id=GDPNOW&api_key=' || k)::jsonb #>> '{seriess,0,last_updated}', 10))
    where id = 'gdp|' || extract(year from q) || 'Q' || extract(quarter from q) || '|Advance' and ts > now() and o->>'value' ~ '^-?\d';
  return out;
end $$;

-- Reads every source (or one). A source that fails keeps its old dates and is reported by the daily check.
create or replace function briefing.cal_sync(p_only text default null, p_force boolean default false) returns jsonb language plpgsql set search_path to 'briefing','public' as $$
declare s text; n int; rows jsonb; res jsonb := '{}';
begin
  -- The sources come from cal_kinds, so a new one can't be forgotten here. The Fed first (holidays), FRED last (it adds to the others).
  for s in select src from cal_kinds group by 1 order by case src when 'fed' then 0 when 'fred' then 2 else 1 end, 1 loop
    continue when p_only is not null and s <> p_only;
    begin
      if s = 'census' then delete from cal_second where src = 'Census'; end if;
      execute format('select briefing.cal_read_%s()', s) into rows;
      n := briefing.cal_put(s, rows, p_force);
      insert into cal_sources values (s, now(), now(), n, null) on conflict (src) do update set last_ok = now(), last_try = now(), n = excluded.n, err = null;
      res := res || jsonb_build_object(s, n);
    exception when others then
      insert into cal_sources values (s, null, now(), null, sqlerrm) on conflict (src) do update set last_try = now(), err = excluded.err;
      res := res || jsonb_build_object(s, sqlerrm);
    end;
  end loop;
  return res;
end $$;

-- ---------- results ----------
-- Values as published on release day (FRED keeps every vintage), so later revisions don't change what the calendar shows.
create or replace function briefing.cal_snap(p_id text) returns boolean language plpgsql set search_path to 'briefing','public' as $$
declare e cal_events; k cal_kinds; s text; key text; d date; o jsonb; out jsonb := '{}'; prior jsonb := '{}'; full_ boolean := true; target date; upd timestamptz; first_ boolean; done_ boolean;
begin
  select * into e from cal_events where id = p_id; select * into k from cal_kinds where kind = e.kind;
  select decrypted_secret into key from vault.decrypted_secrets where name = 'fred_api_key' limit 1;
  d := (e.ts at time zone 'America/New_York')::date; target := briefing.cal_day(e.period);
  first_ := e.est is null or e.est in ('Advance','Initial','P');
  if not first_ and e.ts > now() - interval '2 days' then
    -- A revision: wait until FRED has loaded it. FRED leaves a series alone when its number did not change
    -- (Q3 2026 growth stayed 4.3%), so look at every series of the release, and after an hour at the release itself.
    select max((briefing.cal_get('https://api.stlouisfed.org/fred/series?file_type=json&series_id=' || x || '&api_key=' || key)::jsonb #>> '{seriess,0,last_updated}')::timestamptz)
      into upd from unnest(k.snap || coalesce(k.load, '{}')) x;
    if upd < e.ts and now() > e.ts + interval '1 hour' and k.fred_release is not null then
      upd := (briefing.cal_get('https://api.stlouisfed.org/fred/release/series?file_type=json&release_id=' || k.fred_release || '&order_by=last_updated&sort_order=desc&limit=1&api_key=' || key)::jsonb #>> '{seriess,0,last_updated}')::timestamptz;
    end if;
    if upd < e.ts or upd > now() - interval '4 minutes' then return false; end if;
  end if;
  foreach s in array k.snap loop
    select coalesce(jsonb_object_agg(x->>'date', (x->>'value')::numeric), '{}') into o from jsonb_array_elements(briefing.cal_get(
      'https://api.stlouisfed.org/fred/series/observations?file_type=json&series_id=' || s || '&realtime_start=' || d || '&realtime_end=' || d || '&sort_order=desc&limit=15&api_key=' || key)::jsonb -> 'observations') x where x->>'value' ~ '^-?\d+(\.\d+)?$';
    out := out || jsonb_build_object(s, o);
    if not o ? target::text and not (s = 'CCSA' and o ? (target - 7)::text) then full_ := false; if s = k.snap[1] then return false; end if; end if;
    if not first_ then
      prior := prior || jsonb_build_object(s, (select (x->>'value')::numeric from jsonb_array_elements(briefing.cal_get(
        'https://api.stlouisfed.org/fred/series/observations?file_type=json&series_id=' || s || '&realtime_start=' || (d - 1) || '&realtime_end=' || (d - 1) || '&observation_start=' || target || '&observation_end=' || target || '&api_key=' || key)::jsonb -> 'observations') x where x->>'value' ~ '^-?\d+(\.\d+)?$' limit 1));
    end if;
  end loop;
  if prior <> '{}' then out := out || jsonb_build_object('prior', prior); end if;
  update cal_events set snap = out, done_at = case when full_ then now() end where id = p_id;
  return true;
end $$;

-- The Fed's decision, read from its own statement.
create or replace function briefing.cal_fomc(p_id text) returns boolean language plpgsql set search_path to 'briefing','public' as $$
declare e cal_events; c text; m text[]; lo numeric; hi numeric;
begin
  select * into e from cal_events where id = p_id;
  c := briefing.cal_get('https://www.federalreserve.gov/newsevents/pressreleases/monetary' || replace(e.period, '-', '') || 'a.htm');
  c := regexp_replace(regexp_replace(c, '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g');
  m := regexp_match(c, 'target range for the federal funds rate[^.]{0,60}? (?:at|to) (\d+(?:-\d/\d)?|\d/\d) to (\d+(?:-\d/\d)?|\d/\d) percent');
  if m is null then return false; end if;
  lo := briefing.cal_frac(m[1]); hi := briefing.cal_frac(m[2]);
  if hi - lo <> 0.25 or hi > 12 then raise exception 'unexpected target range % to %', lo, hi; end if;
  update cal_events set extra = coalesce(extra, '{}') || jsonb_build_object('lo', lo, 'hi', hi), url = 'https://www.federalreserve.gov/newsevents/pressreleases/monetary' || replace(period, '-', '') || 'a.htm', done_at = now() where id = p_id;
  return true;
end $$;
create or replace function briefing.cal_frac(p text) returns numeric language sql immutable set search_path to 'briefing','public' as $$
  select case when p ~ '^\d+$' then p::numeric when p ~ '^\d/\d$' then left(p,1)::numeric / right(p,1)::numeric
    else split_part(p,'-',1)::numeric + left(split_part(p,'-',2),1)::numeric / right(p,1)::numeric end $$;

-- Runs every few minutes on weekdays: fills in the result of anything released and not yet filled in.
create or replace function briefing.cal_results(p_max int default 6) returns jsonb language plpgsql set search_path to 'briefing','extensions','public' as $$
declare e record; s text; ok boolean; log jsonb := '[]'; tsy boolean := false; loaded boolean := false;
begin
  for e in select v.*, k.load, k.snap as ids from cal_events v join cal_kinds k using (kind)
      where v.done_at is null and v.ts <= now() and v.ts > now() - interval '75 days' and (k.snap is not null or v.kind in ('fomc','auction'))
        and (v.last_try is null or v.last_try < now() - case when now() - v.ts < interval '4 hours' then interval '4 minutes' else interval '50 minutes' end)
      order by v.ts desc limit p_max loop
    update cal_events set last_try = now() where id = e.id;
    begin
      if e.kind = 'auction' then
        if not tsy then perform briefing.cal_sync('tsy'); tsy := true; end if;
        update cal_events set done_at = now() where id = e.id and extra ? 'hy' returning true into ok;
      elsif e.kind = 'fomc' then
        ok := briefing.cal_fomc(e.id);
        if ok then foreach s in array e.load loop perform briefing.fetch_fred(s, current_date - 60); end loop; loaded := true; end if;
      else
        ok := briefing.cal_snap(e.id);
        if ok and e.ts > now() - interval '3 days' then
          foreach s in array e.load loop
            begin perform briefing.fetch_fred(s, current_date - 800); exception when others then raise warning 'load % failed: %', s, sqlerrm; end;
          end loop;
          loaded := true;
        end if;
      end if;
      log := log || jsonb_build_array(e.id, coalesce(ok, false));
    exception when others then log := log || jsonb_build_array(e.id, sqlerrm); end;
    ok := null;
  end loop;
  if loaded then refresh materialized view concurrently briefing.official_latest_mv; end if;
  return log;
end $$;

-- ---------- daily check ----------
create or replace function briefing.cal_health() returns jsonb language plpgsql stable set search_path to 'briefing','public' as $$
declare p text[] := '{}'; r record; n int;
begin
  -- 1. every source loaded within the last 30 hours
  for r in select s.src, c.last_ok, c.err from (select distinct src from cal_kinds) s left join cal_sources c using (src) loop
    if r.err is not null then p := p || format('Source %s: %s', r.src, r.err); end if;
    if r.last_ok is null or r.last_ok < now() - interval '30 hours' then p := p || format('Source %s has not loaded since %s', r.src, coalesce(to_char(r.last_ok, 'YYYY-MM-DD HH24:MI'), 'ever')); end if;
  end loop;
  -- 2. nothing missing: a next date for every release, no overlong gap, no skipped month or quarter
  for r in select k.kind, k.gap, min(e.ts) filter (where e.ts > now()) nxt from cal_kinds k left join cal_events e using (kind) where k.gap is not null group by 1, 2 loop
    if r.nxt is null then p := p || format('%s: no future date', r.kind);
    elsif r.nxt > now() + make_interval(days => r.gap) then p := p || format('%s: the next date is %s, later than it should be', r.kind, r.nxt::date); end if;
  end loop;
  -- publishers that announce one date (or one year) at a time
  for r in select k.kind, max(e.ts)::date last from cal_kinds k left join cal_events e using (kind) where k.kind in ('umich','confidence','chicago') group by 1 having coalesce(max(e.ts), '-infinity') < now() - interval '12 days' loop
    p := p || format('%s: no new date since %s', r.kind, coalesce(r.last::text, 'ever'));
  end loop;
  for r in select kind, ts::date d, lead(ts) over (partition by kind order by ts)::date nd, k.gap from cal_events join cal_kinds k using (kind) where k.gap is not null and ts > now() - interval '60 days' loop
    if r.nd - r.d > r.gap then p := p || format('%s: nothing between %s and %s', r.kind, r.d, r.nd); end if;
  end loop;
  for r in select e.kind, string_agg(to_char(g, 'YYYY-MM'), ', ') miss from (select kind, min(briefing.cal_day(period)) a, max(briefing.cal_day(period)) b from cal_events join cal_kinds k using (kind) where k.freq = 'm' group by 1) e,
      generate_series(e.a, e.b, interval '1 month') g where not exists (select 1 from cal_events x where x.kind = e.kind and briefing.cal_day(x.period) = g::date) group by 1 loop
    p := p || format('%s: no release for %s', r.kind, r.miss);
  end loop;
  for r in select period, count(*) c from cal_events where kind = 'gdp' group by 1 having count(*) < 3 and period not in (select min(period) from cal_events where kind = 'gdp' union select max(period) from cal_events where kind = 'gdp') loop
    p := p || format('gdp: only %s of 3 estimates for %s', r.c, r.period);
  end loop;
  -- 3. a date the agency no longer lists
  for r in select e.id, e.ts::date d from cal_events e join cal_sources s using (src) join cal_kinds k using (kind) where e.ts > now() + interval '1 day' and e.kind not in ('speech','auction') and e.src not in ('umich','cb','fred') and e.last_seen < s.last_ok - interval '6 hours' loop
    p := p || format('%s (%s) is no longer on the agency''s schedule', r.id, r.d);
  end loop;
  -- a release on a weekend or a federal holiday
  for r in select e.id, (e.ts at time zone 'America/New_York')::date d from cal_events e where e.ts > now() and e.kind not in ('holiday','speech') loop
    if extract(isodow from r.d) > 5 or exists (select 1 from cal_events h where h.kind = 'holiday' and h.period = r.d::text) then p := p || format('%s falls on a day off (%s)', r.id, r.d); end if;
  end loop;
  -- 4. a result that has not arrived
  for r in select e.id, e.ts from cal_events e join cal_kinds k using (kind) where e.done_at is null and (k.snap is not null or e.kind in ('fomc','auction')) and e.ts < now() - interval '5 hours' and e.ts > now() - interval '75 days' loop
    p := p || format('%s was released %s but has no result', r.id, to_char(r.ts at time zone 'America/New_York', 'Mon DD HH24:MI "ET"'));
  end loop;
  -- 5. the second source has another date
  for r in select e.id, e.kind, (e.ts at time zone 'America/New_York')::date d, (select string_agg(distinct x.day::text, ', ') from cal_second x where x.kind = e.kind and abs(x.day - (e.ts at time zone 'America/New_York')::date) <= 10) other
      from cal_events e where e.ts > now() and e.ts < now() + interval '60 days' and e.kind <> 'claims' loop
    if r.other is not null and position(r.d::text in r.other) = 0 then p := p || format('%s: we have %s, the second source has %s', r.id, r.d, r.other); end if;
  end loop;
  p := array(select x from unnest(p) x where x not in (select msg from cal_ack));
  return jsonb_build_object('problems', to_jsonb(p),
    'moved', (select coalesce(jsonb_agg(jsonb_build_array(id, moved_from, ts)), '[]') from cal_events where moved_at > now() - interval '25 hours' and kind not in ('speech','auction')),
    'upcoming', (select jsonb_object_agg(kind, c) from (select kind, count(*) c from cal_events where ts > now() group by 1) q));
end $$;

-- ---------- what the site and the daily job read ----------
create or replace function public.tt_calendar(p_back int default 21) returns jsonb language sql stable security definer set search_path to 'briefing','public' as $$
  with ev as (
    select e.*, k.freq, k.snap as ids, row_number() over (partition by e.kind, (e.done_at is not null), case when e.kind = 'auction' then e.period end order by e.ts desc) rn
    from cal_events e join cal_kinds k using (kind) join cal_sources s on s.src = e.src
    where not (e.kind in ('speech','auction') and e.ts > now() and e.last_seen < s.last_ok - interval '6 hours')
  ), pick as (
    select * from ev where ts > now() - make_interval(days => p_back) or (done_at is not null and rn <= case when kind = 'auction' then 3 else 1 end) or (kind = 'fomc' and ts > now() - interval '120 days')
  )
  select jsonb_build_object('at', now(), 'events', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', kind, 'p', period, 'e', est, 't', extract(epoch from ts)::bigint, 'n', title, 'u', url, 'x', extra,
    'mv', case when moved_at > now() - interval '45 days' and ts > now() and moved_from::date <> ts::date then moved_from::date end,
    'v', case when snap is not null then (select jsonb_object_agg(s, jsonb_build_array(snap->s->>(d::text), snap->s->>((d - st)::date::text), snap->s->>((d - 2 * st)::date::text), snap->s->>((d - interval '12 months')::date::text), snap->s->>((d - interval '13 months')::date::text)))
        from unnest(ids) s, (select briefing.cal_day(period) d, case freq when 'q' then interval '3 months' when 'w' then interval '7 days' else interval '1 month' end st) z) end,
    'pr', snap->'prior')) order by ts), '[]')) from pick;
$$;

-- [period, date, estimate] per release: written to functions/_schedule.js by the daily job.
create or replace function public.tt_calendar_schedule() returns jsonb language sql stable security definer set search_path to 'briefing','public' as $$
  select jsonb_object_agg(kind, a) from (select kind, jsonb_agg(case when est is null then jsonb_build_array(period, d) else jsonb_build_array(period, d, est) end order by d, period) a
    from (select kind, period, case when kind = 'fomc' and (extra->>'sep')::boolean then 'SEP' else est end est, (ts at time zone 'America/New_York')::date d from cal_events where kind in ('cpi','jobs','gdp','pce','ppi','retail','housing','newhome','trade','fomc','jolts','durable','indpro')) q group by 1) z;
$$;
create or replace function public.tt_calendar_health() returns jsonb language sql stable security definer set search_path to 'briefing','public' as $$ select briefing.cal_health() $$;
revoke all on function public.tt_calendar(int), public.tt_calendar_schedule(), public.tt_calendar_health() from public, anon, authenticated;
grant execute on function public.tt_calendar(int), public.tt_calendar_schedule(), public.tt_calendar_health() to service_role;

-- ---------- what we track ----------
insert into briefing.cal_kinds (kind, src, freq, gap, snap, load, fred_release) values
 ('cpi','bls','m',46,'{CPIAUCNS,CPIAUCSL,CPILFENS,CPILFESL}','{CPIAUCNS,CPIAUCSL,CPILFESL,CPIUFDSL,CUSR0000SAF11,CUSR0000SEFV,CPIENGSL,CUSR0000SETB01,CUSR0000SEHF01,CUSR0000SEHF02,CUSR0000SACL1E,CUSR0000SETA01,CUSR0000SETA02,CPIAPPSL,CUSR0000SASLE,CUSR0000SAH1,CUSR0000SEHA,CUSR0000SEHC,CPIMEDSL,CUSR0000SAS4,CUSR0000SETG01}',10),
 ('jobs','bls','m',46,'{PAYEMS,UNRATE,CES0500000003}','{PAYEMS,UNRATE,U6RATE,CIVPART,EMRATIO,CES0500000003,USMINE,USCONS,MANEMP,USTPU,USINFO,USFIRE,USPBS,USEHS,USLAH,USSERV,USGOVT}',50),
 ('ppi','bls','m',46,'{PPIFIS,PPIFID,PPIFES}','{PPIFIS,PPIFES,PPICOR,PPIFDG,PPIFDF,PPIFDE,PPIFDS,PPIIDC}',46),
 ('jolts','bls','m',46,'{JTSJOL,JTSQUL}','{JTSJOL}',192),
 ('importprices','bls','m',46,'{IR,IQ}','{IR,IQ,IREXFUELS}',188),
 ('eci','bls','q',100,'{ECIALLCIV}','{ECIALLCIV}',11),
 ('productivity','bls','q',100,'{PRS85006092,PRS85006112}','{}',47),
 ('gdp','bea','q',46,'{A191RL1Q225SBEA,DPCERL1Q225SBEA}','{A191RL1Q225SBEA,A191RO1Q156NBEA,A191RP1Q027SBEA,DPCERY2Q224SBEA,A006RY2Q224SBEA,A014RY2Q224SBEA,A822RY2Q224SBEA,A019RY2Q224SBEA}',53),
 ('pce','bea','m',46,'{PCEPI,PCEPILFE,PI,PCE}','{PCEPI,PCEPILFE,DGDSRG3M086SBEA,DSERRG3M086SBEA,DFXARG3M086SBEA,DNRGRG3M086SBEA,PCE,PCEC96,PI,DSPIC96,PSAVERT}',54),
 ('trade','bea','m',46,'{BOPGSTB}','{BOPGSTB,BOPTEXP,BOPTIMP,BOPGTB,BOPSTB}',51),
 ('retail','census','m',46,'{RSAFS,RSFSXMV}','{RSAFS,RSFSXMV,RRSFS,RSMVPD,RSNSR,RSFSDP,RSDBS,RSGMS,RSGASS,RSHPCS,RSBMGESD,RSCCAS,RSMSR,RSFHFS,RSEAS,RSSGHBMS}',9),
 ('housing','census','m',46,'{HOUST,PERMIT}','{HOUST,HOUST1F,PERMIT,COMPUTSA,HOUSTNE,HOUSTMW,HOUSTS,HOUSTW}',27),
 ('newhome','census','m',46,'{HSN1F}','{HSN1F,MSPNHSUS,MSACSR}',97),
 ('durable','census','m',46,'{DGORDER,ADXTNO}','{}',95),
 ('factory','census','m',46,'{AMTMNO}','{}',95),
 ('construction','census','m',46,'{TTLCONS}','{}',229),
 ('businv','census','m',46,'{BUSINV}','{ISRATIO}',25),
 ('indpro','fed','m',46,'{INDPRO,TCU}','{INDPRO}',13),
 ('credit','fed','m',46,'{TOTALSL}','{}',14),
 ('fomc','fed','x',75,null,'{DFEDTARU,DFEDTARL,DPRIME}',null),
 ('minutes','fed','x',null,null,null,null),
 ('beige','fed','x',null,null,null,null),
 ('speech','fed','x',null,null,null,null),
 ('holiday','fed','x',null,null,null,null),
 ('claims','dol','w',9,'{ICSA,CCSA}','{ICSA,CCSA}',null),
 ('auction','tsy','x',21,null,null,null),
 ('umich','umich','x',null,null,null,null),
 ('caseshiller','fred','m',null,null,null,199),
 ('fhfa','fred','m',null,'{HPIPONM226S}','{HPIPONM226S}',171),
 ('empire','fred','m',null,null,null,321),
 ('ismman','ism','m',46,null,null,null),
 ('ismsvc','ism','m',46,null,null,null),
 ('adp','adp','m',46,null,null,194),
 ('confidence','cb','x',null,null,null,null),
 ('ehs','nar','m',46,null,null,null),
 ('phs','nar','m',46,null,null,null),
 ('chicago','mni','x',null,null,null,null)
on conflict (kind) do update set src = excluded.src, freq = excluded.freq, gap = excluded.gap, snap = excluded.snap, load = excluded.load, fred_release = excluded.fred_release;

-- ---------- schedule ----------
-- Dates twice a day; results every five minutes while releases come out, plus one nightly sweep.
select cron.schedule('cal-sync', '40 10,20 * * *', $$set statement_timeout = '5min'; select briefing.cal_sync()$$);
select cron.schedule('cal-results', '*/5 12-22 * * 1-5', $$set statement_timeout = '4min'; select briefing.cal_results(6)$$);
select cron.schedule('cal-results-night', '10 3 * * *', $$set statement_timeout = '10min'; select briefing.cal_results(30)$$);
-- Replaced by cal-results (which follows the calendar, so there is no second list of dates to keep).
select cron.alter_job(jobid, active := false) from cron.job where jobname like 'release-refresh-%';
