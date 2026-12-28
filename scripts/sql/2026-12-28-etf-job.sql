-- 2026-12-28: a 23 MB holdings file (fund IUSB) kept the database busy for 45 minutes and made every page slow.
-- 1) The file is cut as text instead of being read as one XML tree (0.6 s instead of never ending; same result as before for
--    XLE, ARKK, SCHD, QQQ, JEPI, SPY, VOO, IWM, VTI, VXUS and BND). 2) Every fund is saved on its own.

create or replace function briefing.parse_nport(p_doc text) returns jsonb
language plpgsql set search_path to 'briefing', 'public' as $$
declare pre text; gen xml; fund xml; n int; top jsonb;
begin
  if position('<invstOrSec>' in p_doc) = 0 then
    pre := substring(p_doc from '<([A-Za-z0-9]+:)invstOrSec>');
    if pre is null then raise exception 'no holdings in the report'; end if;
    p_doc := replace(replace(p_doc, '<' || pre, '<'), '</' || pre, '</');
  end if;
  gen := ('<genInfo>' || split_part(split_part(p_doc, '<genInfo>', 2), '</genInfo>', 1) || '</genInfo>')::xml;
  fund := ('<fundInfo>' || split_part(split_part(left(p_doc, position('<invstOrSec>' in p_doc)), '<fundInfo>', 2), '</fundInfo>', 1) || '</fundInfo>')::xml;
  with cut as materialized (
    select o, split_part(c, '</invstOrSec>', 1) c from string_to_table(p_doc, '<invstOrSec>') with ordinality s(c, o) where o > 1
  ), val as materialized (
    select o, nullif(substring(c from '<valUSD>([^<]*)<'), '')::numeric v from cut
  ), big as (
    select row_number() over (order by v desc, o) rk, o, v from val where v > 0 order by v desc, o limit 50
  ), x as (
    select b.rk, b.v, ('<h>' || c.c || '</h>')::xml x from big b join cut c using (o)
  )
  select (select count(*) from cut), jsonb_agg(jsonb_build_object('rank', rk, 'v', v,
    'name', unent((xpath('/h/name/text()', x))[1]::text), 'title', unent((xpath('/h/title/text()', x))[1]::text),
    'cusip', nullif((xpath('/h/cusip/text()', x))[1]::text, '000000000'), 'isin', (xpath('/h/identifiers/isin/@value', x))[1]::text,
    'pct', round(nullif((xpath('/h/pctVal/text()', x))[1]::text, '')::numeric, 4), 'ac', (xpath('/h/assetCat/text()', x))[1]::text,
    'ic', (xpath('/h/issuerCat/text()', x))[1]::text, 'co', (xpath('/h/invCountry/text()', x))[1]::text) order by rk)
  into n, top from x;
  return jsonb_build_object('n', n, 'top', coalesce(top, '[]'),
    'name', unent(coalesce(nullif(nullif((xpath('/genInfo/seriesName/text()', gen))[1]::text, 'N/A'), ''), (xpath('/genInfo/regName/text()', gen))[1]::text)),
    'rep_date', nullif((xpath('/genInfo/repPdDate/text()', gen))[1]::text, ''),
    'net_assets', nullif((xpath('/fundInfo/netAssets/text()', fund))[1]::text, '')::numeric,
    'total_assets', nullif((xpath('/fundInfo/totAssets/text()', fund))[1]::text, '')::numeric,
    'returns', (select jsonb_agg(jsonb_build_object('class', (xpath('/*/@classId', m))[1]::text, 'r1', (xpath('/*/@rtn1', m))[1]::text::numeric, 'r2', (xpath('/*/@rtn2', m))[1]::text::numeric, 'r3', (xpath('/*/@rtn3', m))[1]::text::numeric)) from unnest(xpath('//monthlyTotReturn', fund)) m));
end $$;
revoke all on function briefing.parse_nport(text) from public, anon, authenticated;

create or replace function briefing.fetch_nport(p_ticker text) returns text
language plpgsql security definer set search_path to 'briefing', 'public', 'extensions' as $$
declare e etfs; r record; atom text; acc text; v_filed date; j jsonb; why text;
begin
  select * into e from etfs where ticker = p_ticker;
  if not found then return 'unknown'; end if;
  perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '30000');
  select status, content into r from http((('GET',
    format('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=%s&type=NPORT-P&dateb=&owner=include&count=10&output=atom', e.fund_key),
    ARRAY[http_header('User-Agent','EconGlance research econglance.pages.dev')],null,null)::http_request));
  atom := r.content;
  acc := substring(atom from '<accession-number>([0-9-]+)</accession-number>');
  v_filed := substring(atom from '<filing-date>([0-9-]+)</filing-date>')::date;
  why := case when r.status <> 200 then 'atom ' || r.status when acc is null then 'no N-PORT' when acc = e.accn then 'unchanged'
    when substring(atom from '<size>(\d+) MB</size>')::int > 40 then 'too large' end;
  if why is null then
    select status, content into r from http((('GET', format('https://www.sec.gov/Archives/edgar/data/%s/%s/primary_doc.xml',
      substring(atom from 'Archives/edgar/data/(\d+)/'), replace(acc, '-', '')),
      ARRAY[http_header('User-Agent','EconGlance research econglance.pages.dev')],null,null)::http_request));
    if r.status <> 200 then why := 'doc ' || r.status; end if;
  end if;
  if why is not null then   -- a fund that already has data stays on the site as it is
    update etfs set status = case when rep_date is not null or why = 'unchanged' then 'ok' else why end, checked_at = now() where ticker = p_ticker;
    return why;
  end if;
  j := parse_nport(r.content);
  delete from etf_holdings where ticker = p_ticker;
  insert into etf_holdings (ticker, rank, name, title, cusip, isin, value_usd, pct, asset_cat, issuer_cat, country)
    select p_ticker, (x->>'rank')::int, x->>'name', x->>'title', x->>'cusip', x->>'isin', (x->>'v')::numeric, (x->>'pct')::numeric, x->>'ac', x->>'ic', x->>'co'
    from jsonb_array_elements(j->'top') x;
  update etfs set
    name = coalesce(regexp_replace(j->>'name', '\((R|TM|SM)\)|[®™]', '', 'gi'), name),
    net_assets = (j->>'net_assets')::numeric, total_assets = (j->>'total_assets')::numeric, rep_date = (j->>'rep_date')::date,
    filed = v_filed, accn = acc, n_holdings = (j->>'n')::int,
    top10_pct = (select sum(pct) from etf_holdings where ticker = p_ticker and rank <= 10),
    returns = nullif(j->'returns', 'null'), status = 'ok', checked_at = now(), updated_at = now()
  where ticker = p_ticker;
  return 'ok';
end $$;

-- A procedure, so that every fund is saved on its own. A fund is marked as tried before the work starts: one bad file can cost
-- a single run, never block the queue. (Before, a timeout undid the mark, and the same 23 MB file came first again every half hour.)
drop function if exists briefing.refresh_etfs(int);
create or replace procedure briefing.refresh_etfs(p_n int default 15) language plpgsql as $$
declare t text; got int := 0; res text; began timestamptz := clock_timestamp();
begin
  for t in select ticker from briefing.etfs where checked_at is null or checked_at < now() - interval '1 day' order by checked_at nulls first limit p_n loop
    exit when clock_timestamp() - began > interval '60 seconds';
    update briefing.etfs set checked_at = clock_timestamp() where ticker = t;
    commit;
    begin
      res := briefing.fetch_nport(t);
      if res = 'ok' then got := got + 1; end if;
    exception when others then
      update briefing.etfs set status = case when rep_date is not null then status else left('error: ' || sqlerrm, 200) end where ticker = t;
    end;
    commit;
  end loop;
  if got > 0 then perform briefing.link_etf_holdings(); end if;
end $$;
revoke all on procedure briefing.refresh_etfs(int) from public, anon, authenticated;

-- Away from the minutes when four other jobs start.
select cron.alter_job((select jobid from cron.job where jobname = 'etf-nport'), schedule := '12,42 * * * *', command := 'call briefing.refresh_etfs(15)', active := true);

-- Two more checks for the watch: a job that never ends, and a list on a home page with nothing in it.
do $do$
declare s text;
begin
  s := pg_get_functiondef('watch.uptime()'::regprocedure);
  if s not like '%cron-stuck%' then
    s := replace(s, $a$  insert into beat values ('uptime'$a$, $b$  -- a job that runs on and on slows every page down; a run the server lost at a restart does not count
  select string_agg(c.jobname || ' (' || round(extract(epoch from now() - d.start_time) / 60) || '분째)', ', '), count(*) into bad, n
    from cron.job_run_details d join cron.job c using (jobid) where d.end_time is null and d.start_time < now() - interval '12 minutes' and d.start_time > pg_postmaster_start_time();
  perform put('db', 'cron-stuck', case when n > 0 then 2 else 0 end, coalesce('끝나지 않는 예약 작업 — ' || bad, 'ok'));
  insert into beat values ('uptime'$b$);
    if s not like '%cron-stuck%' then raise exception 'uptime: place not found'; end if;
    execute s;
  end if;
  s := pg_get_functiondef('watch.daily_site(text)'::regprocedure);
  if s not like '%empty-list%' then
    s := replace(s, $a$  select * into r from grab(s.base || '/');
  bad := '{}';
$a$, $b$  select * into r from grab(s.base || '/');
  -- a list or table the server sent empty (ones a script fills later carry an id, a data- mark or "hidden")
  select count(*), string_agg(m[1], ', ') into n, p from regexp_matches(r.body, '<(?:ol|ul|tbody|dl)(?: class="([^"]*)")?>\s*</(?:ol|ul|tbody|dl)>', 'g') m;
  perform put(s.id, 'empty-list', case when n > 0 then 1 else 0 end, case when n > 0 then '첫 화면에 내용이 빈 칸이 ' || n || '개 있어요: ' || coalesce(p, '') else 'ok' end);
  bad := '{}';
$b$);
    if s not like '%empty-list%' then raise exception 'daily_site: place not found'; end if;
    execute s;
  end if;
end $do$;
