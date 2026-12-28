-- ETF holdings refresh (pg_cron job "etf-nport") still failed after the 60-second budget
-- (2026-12-28 03:30 UTC run). Checked against SEC on 2026-12-28: of the 15 funds in the stuck
-- batch, only IUSB has a filing the database hasn't read yet. It is 23 MB (filed 2026-12-23).
-- Turning that 23 MB file into XML and reading its 18,372 holdings takes longer than the
-- 2-minute statement timeout on its own, so every run is cancelled and rolled back.
-- The largest filing the job has read before is about 16 MB (AGG).
--
-- Fix: skip filings over 20 MB, as it already does over 40 MB. IUSB has never had data, so it
-- shows "too large 23 MB" like the 30+ other large funds. Only that one number changes.

create or replace function briefing.fetch_nport(p_ticker text)
 returns text
 language plpgsql
 security definer
 set search_path to 'briefing', 'public', 'extensions'
as $function$
declare e etfs; r record; atom text; acc text; v_filed date; d xml; url text; sz text;
begin
  select * into e from etfs where ticker = p_ticker;
  if not found then return 'unknown'; end if;
  select status, content into r from http((('GET',
    format('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=%s&type=NPORT-P&dateb=&owner=include&count=10&output=atom', e.fund_key),
    ARRAY[http_header('User-Agent','EconGlance research econglance.pages.dev')],null,null)::http_request));
  if r.status <> 200 then update etfs set status = case when rep_date is not null then 'ok' else 'atom ' || r.status end, checked_at = now() where ticker = p_ticker; return 'atom ' || r.status; end if;
  atom := r.content;
  acc := substring(atom from '<accession-number>([0-9-]+)</accession-number>');
  v_filed := substring(atom from '<filing-date>([0-9-]+)</filing-date>')::date;
  sz := substring(atom from '<size>([^<]+)</size>');
  if acc is null then update etfs set status = case when rep_date is not null then 'ok' else 'no N-PORT' end, checked_at = now() where ticker = p_ticker; return 'no N-PORT'; end if;
  if acc = e.accn then update etfs set status = 'ok', checked_at = now() where ticker = p_ticker; return 'unchanged'; end if;
  if sz ~ '^\d+ MB$' and substring(sz from '^(\d+)')::int > 20 then
    update etfs set status = case when rep_date is not null then 'ok' else 'too large ' || sz end, checked_at = now() where ticker = p_ticker; return 'too large';
  end if;
  url := format('https://www.sec.gov/Archives/edgar/data/%s/%s/primary_doc.xml',
    substring(atom from 'Archives/edgar/data/(\d+)/'), replace(acc, '-', ''));
  select status, content into r from http((('GET', url,
    ARRAY[http_header('User-Agent','EconGlance research econglance.pages.dev')],null,null)::http_request));
  if r.status <> 200 then update etfs set status = case when rep_date is not null then 'ok' else 'doc ' || r.status end, checked_at = now() where ticker = p_ticker; return 'doc ' || r.status; end if;
  d := r.content::xml;

  delete from etf_holdings where ticker = p_ticker;
  with h as (
    select x,
      nullif((xpath('/*/*[local-name()="valUSD"]/text()', x))[1]::text, '')::numeric v
    from unnest(xpath('//*[local-name()="invstOrSec"]', d)) x
  ), top as (
    select row_number() over (order by v desc) rk, x, v from h where v > 0 order by v desc limit 50
  )
  insert into etf_holdings (ticker, rank, name, title, cusip, isin, value_usd, pct, asset_cat, issuer_cat, country)
  select p_ticker, rk,
    unent((xpath('/*/*[local-name()="name"]/text()', x))[1]::text),
    unent((xpath('/*/*[local-name()="title"]/text()', x))[1]::text),
    nullif((xpath('/*/*[local-name()="cusip"]/text()', x))[1]::text, '000000000'),
    (xpath('/*/*[local-name()="identifiers"]/*[local-name()="isin"]/@value', x))[1]::text,
    v,
    round(nullif((xpath('/*/*[local-name()="pctVal"]/text()', x))[1]::text, '')::numeric, 4),
    (xpath('/*/*[local-name()="assetCat"]/text()', x))[1]::text,
    (xpath('/*/*[local-name()="issuerCat"]/text()', x))[1]::text,
    (xpath('/*/*[local-name()="invCountry"]/text()', x))[1]::text
  from top;

  update etfs set
    name = unent(coalesce(nullif(nullif((xpath('//*[local-name()="genInfo"]/*[local-name()="seriesName"]/text()', d))[1]::text, 'N/A'), ''),
                    (xpath('//*[local-name()="genInfo"]/*[local-name()="regName"]/text()', d))[1]::text, name)),
    net_assets = nullif((xpath('//*[local-name()="fundInfo"]/*[local-name()="netAssets"]/text()', d))[1]::text, '')::numeric,
    total_assets = nullif((xpath('//*[local-name()="fundInfo"]/*[local-name()="totAssets"]/text()', d))[1]::text, '')::numeric,
    rep_date = nullif((xpath('//*[local-name()="genInfo"]/*[local-name()="repPdDate"]/text()', d))[1]::text, '')::date,
    filed = v_filed, accn = acc,
    n_holdings = array_length(xpath('//*[local-name()="invstOrSec"]', d), 1),
    top10_pct = (select sum(pct) from etf_holdings where ticker = p_ticker and rank <= 10),
    returns = (select jsonb_agg(jsonb_build_object('class', (xpath('/*/@classId', m))[1]::text,
                 'r1', (xpath('/*/@rtn1', m))[1]::text::numeric, 'r2', (xpath('/*/@rtn2', m))[1]::text::numeric, 'r3', (xpath('/*/@rtn3', m))[1]::text::numeric))
               from unnest(xpath('//*[local-name()="monthlyTotReturn"]', d)) m),
    status = 'ok', checked_at = now(), updated_at = now()
  where ticker = p_ticker;
  return 'ok';
end $function$;
