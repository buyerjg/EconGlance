-- The watch sends a private key to the health address of each listed site. With the key a site also says what its errors were
-- (text, page, device, count, last time), so the mail can show them. Without it the address answers as before.
-- The key lives only in watch.setting; the sites' code holds its SHA-256 fingerprint.
insert into watch.setting (k, v) values ('health_key', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (k) do nothing;

CREATE OR REPLACE FUNCTION watch.grab(p_url text, OUT status integer, OUT body text, OUT ctype text, OUT ms integer, OUT err text)
 RETURNS record
 LANGUAGE plpgsql
 SET search_path TO 'extensions', 'public'
AS $function$
declare t timestamptz := clock_timestamp(); r record; h http_header[] := array[http_header('User-Agent', 'SiteWatch/1.0 (uptime bot)')]; k text;
begin
  -- only the health address of a listed site gets the key; with it the site adds what the errors were
  if exists (select 1 from watch.site s where s.health is not null and s.base || s.health = p_url and s.base ~ '^https://') then
    select v into k from watch.setting where setting.k = 'health_key';
    if k is not null then h := h || http_header('x-watch-key', k); end if;
  end if;
  perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  perform http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '8000');
  select x.status, x.content, x.content_type into r
    from http(('GET', p_url, h, null, null)::http_request) x;
  status := r.status; body := coalesce(r.content, ''); ctype := r.content_type;
  ms := extract(epoch from clock_timestamp() - t) * 1000;
exception when others then
  status := 0; body := ''; err := left(sqlerrm, 200); ms := extract(epoch from clock_timestamp() - t) * 1000;
end $function$;

-- A newer error while the warning is still on is mailed again the next morning, instead of waiting for Monday.
CREATE OR REPLACE FUNCTION watch.put(p_site text, p_key text, p_level integer, p_msg text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'watch'
AS $function$
declare old int;
begin
  select level into old from state where site = p_site and key = p_key;
  insert into state (site, key, level, msg) values (p_site, p_key, p_level, coalesce(p_msg, ''))
  on conflict (site, key) do update set level = excluded.level, msg = excluded.msg, seen_at = now(),
    since = case when state.level = excluded.level then state.since else now() end,
    -- a newer error (the first time in the list, newest first) while the warning is still on: mail again next morning
    notified = case when state.level = 1 and excluded.level = 1
      and substring(excluded.msg from '마지막 (\d\d-\d\d \d\d:\d\d)') is distinct from substring(state.msg from '마지막 (\d\d-\d\d \d\d:\d\d)')
      and excluded.msg ~ '마지막 \d\d-\d\d \d\d:\d\d' then 0 else state.notified end;
  if old is distinct from p_level and (old is not null or p_level > 0) then
    insert into log (site, key, level, msg) values (p_site, p_key, p_level, p_msg);
  end if;
end $function$;
