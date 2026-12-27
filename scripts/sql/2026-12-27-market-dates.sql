-- Conferences and meetings that markets watch, shown on /economic-calendar. One row per event, checked against the organizer's
-- own page every Monday (watch.market_dates). "pat" must match that page's text. For an expected date it is the text that will
-- appear once the date is official. 13F deadlines are not here: they follow from the 45-day rule (functions/econ-calendar.js).
create table if not exists briefing.market_events (
  id text primary key, d date not null, d2 date, label text, name text not null, place text, why text not null,
  url text not null, pat text not null, expected boolean not null default false, check_url text, ok_at timestamptz, bad_at timestamptz
);
alter table briefing.market_events enable row level security;

insert into briefing.market_events (id, d, d2, label, name, place, why, url, pat, expected) values
('ces-2027', '2027-01-06', '2027-01-09', null, 'CES', 'Las Vegas', 'The year’s first big technology show. Chip, car and robot makers use it to say what they will sell and when.', 'https://www.ces.tech/About-CES.aspx', 'CES 2027:\s*Jan\. 6-9, 2027', false),
('jpm-health-2027', '2027-01-11', '2027-01-14', null, 'J.P. Morgan Healthcare Conference', 'San Francisco', 'Drug makers update their forecasts and trial dates here. Takeovers are often announced on the first morning.', 'https://www.jpmorgan.com/about-us/events-conferences/health-care-conference', 'January 11-14, 2027', false),
('mwc-2027', '2027-03-01', '2027-03-04', null, 'MWC', 'Barcelona', 'The main show for phone companies and the firms that build their networks.', 'https://www.mwcbarcelona.com/', '1 . 4 March 2027', false),
('gtc-2027', '2027-03-15', '2027-03-18', null, 'Nvidia GTC', 'San Jose', 'Nvidia usually presents its next chips here, and its suppliers’ shares move with it. The Fed decides on interest rates in the same week, on March 17.', 'https://www.nvidia.com/gtc/', '"startDate":\s*"2027-03-15"', false),
('computex-2027', '2027-06-01', '2027-06-04', null, 'Computex', 'Taipei', 'The companies that build AI servers show what they can deliver and how soon.', 'https://www.computextaipei.com.tw/en/index.html', 'June 1 . 4, 2027', false),
('jackson-hole-2027', '2027-08-26', null, 'Late August', 'Jackson Hole symposium', 'Wyoming', 'Central bankers meet, and the Fed chair usually speaks. Past chairs have used the speech to signal a change in policy.', 'https://www.kansascityfed.org/research/jackson-hole-economic-symposium/jackson-hole-faqs/', 'The 2027 [A-Za-z ]*Symposium will take place', true),
('ifa-2027', '2027-09-03', '2027-09-07', null, 'IFA', 'Berlin', 'Europe’s biggest show for consumer electronics, just before the holiday season.', 'https://www.ifa-berlin.com/', '"startDate":\s*"2027-09-03"', false)
on conflict (id) do update set d = excluded.d, d2 = excluded.d2, label = excluded.label, name = excluded.name, place = excluded.place, why = excluded.why, url = excluded.url, pat = excluded.pat, expected = excluded.expected;

create or replace function public.tt_market_dates() returns jsonb language sql stable security definer set search_path = briefing, public as $$
  select coalesce(jsonb_agg(jsonb_build_object('d', d, 'd2', d2, 'label', label, 'name', name, 'place', place, 'why', why, 'url', url, 'tba', expected) order by d), '[]'::jsonb)
  from market_events where coalesce(d2, d) >= (now() at time zone 'America/New_York')::date;
$$;
revoke all on function public.tt_market_dates() from public, anon, authenticated;
grant execute on function public.tt_market_dates() to service_role;

-- Reads every organizer's page again. Reports a date that is gone from the page, a page that has not loaded for 15 days,
-- an expected date that has become official, and a list that is running out.
create or replace function watch.market_dates() returns void language plpgsql security definer set search_path = watch, briefing, extensions, public as $$
declare e record; r record; t text; hit boolean; bad text; n int;
begin
  for e in select * from briefing.market_events where coalesce(d2, d) >= current_date loop
    select * into r from watch.grab(coalesce(e.check_url, e.url));
    if r.status = 200 then
      t := regexp_replace(regexp_replace(r.body, '<[^>]+>', ' ', 'g'), '(\s|&nbsp;)+', ' ', 'g');
      hit := t ~ e.pat;
      update briefing.market_events set ok_at = case when hit <> e.expected then now() else ok_at end, bad_at = case when hit = e.expected then now() end where id = e.id;
    end if;
  end loop;
  select string_agg(name || case when bad_at is null then ' (주최 측 페이지를 15일 넘게 확인하지 못함)' when expected then ' (날짜가 발표된 것 같음)' else ' (주최 측 페이지에서 날짜가 안 보임)' end, ', '), count(*) into bad, n
    from briefing.market_events where coalesce(d2, d) >= current_date and (bad_at is not null or coalesce(ok_at, '-infinity') < now() - interval '15 days');
  if (select count(*) from briefing.market_events where d >= current_date) < 2 then n := n + 1; bad := concat_ws(', ', bad, '남은 행사가 거의 없음, 다음 해 날짜를 넣을 때'); end if;
  perform watch.put('econglance', 'market-dates', case when n > 0 then 1 else 0 end, coalesce('캘린더 시장 행사: ' || bad, 'ok'));
end $$;
revoke all on function watch.market_dates() from public, anon, authenticated;

-- Mondays, inside the daily check that already runs and reports by email.
do $do$
declare s text := pg_get_functiondef('watch.daily_db()'::regprocedure);
begin
  if s not like '%market_dates%' then
    s := replace(s, '  -- scheduled GitHub runs (public repository)', E'  -- conference dates on the economic calendar, once a week\n  if extract(isodow from now()) = 1 then perform watch.market_dates(); end if;\n  -- scheduled GitHub runs (public repository)');
    if s not like '%market_dates%' then raise exception 'daily_db: place not found'; end if;
    execute s;
  end if;
end $do$;

-- Later the same day: summits, elections and party congresses. Dates and what is at stake for markets only, no opinions.
-- "check_url" is a second page to watch when the linked page will not carry the final date.
alter table briefing.market_events add column if not exists check_url text;
insert into briefing.market_events (id, d, d2, label, name, place, why, url, check_url, pat, expected) values
('two-sessions-2027', '2027-03-04', '2027-03-12', 'Early March', 'China’s Two Sessions', 'Beijing', 'The government sets its growth target and budget for the year. Commodity prices and companies that sell a lot in China react to both.', 'https://en.wikipedia.org/wiki/Two_Sessions', 'https://zh.wikipedia.org/wiki/%E7%AC%AC%E5%8D%81%E5%9B%9B%E5%B1%8A%E5%85%A8%E5%9B%BD%E4%BA%BA%E6%B0%91%E4%BB%A3%E8%A1%A8%E5%A4%A7%E4%BC%9A', '2027年3月\d+日', true),
('france-2027', '2027-04-11', '2027-04-25', 'Apr 11 and 25', 'French presidential election', null, 'Two rounds, two weeks apart. Investors compare the candidates’ budget plans, because those move French bond yields and the euro.', 'https://www.elysee.fr/emmanuel-macron/2026/12/23/communique-de-presse-1', null, '11 avril 2027.{0,250}25 avril 2027', false),
('g7-2027', '2027-06-15', '2027-07-31', 'Mid-2027', 'G7 summit', 'United States', 'Leaders of seven large economies meet, usually in June. Tariffs and supplies of key minerals have come up at recent summits.', 'https://en.wikipedia.org/wiki/G7', null, '53rd \( ?(?!TBA)[A-Z]', true),
('china-congress-2027', '2027-10-15', '2027-12-31', 'Second half', 'China’s Communist Party congress', 'Beijing', 'Held every five years. It chooses the party’s leaders and sets priorities, including for chip making and private companies.', 'https://www.chinadailyhk.com/hk/article/641958', 'https://en.wikipedia.org/wiki/21st_National_Congress_of_the_Chinese_Communist_Party', 'Begins ([A-Z][a-z]+ \d{1,2}, 2027|\d{1,2} [A-Z][a-z]+ 2027)', true),
('g20-2027', '2027-11-27', '2027-11-28', null, 'G20 summit', 'Manchester', 'Leaders of the largest economies, the US and China among them. Talks on the sidelines can move companies that depend on trade.', 'https://www.gov.uk/government/news/manchester-to-host-world-leaders-at-the-2027-g20-summit', null, '27 and 28 November 2027', false)
on conflict (id) do nothing;
-- public.tt_market_dates() also returns 'tba' (expected); watch.market_dates() reads coalesce(check_url, url).
