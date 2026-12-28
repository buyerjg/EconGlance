-- ETF holdings refresh (pg_cron job "etf-nport", every 30 min) has failed every run since
-- 2026-12-27 19:00 UTC with "canceling statement due to statement timeout" (2 min).
--
-- First guess at the cause (later found wrong, see 2026-12-28-etf-nport-size-cap.sql): that
-- several of the 15 funds had new N-PORT filings and together took longer than the
-- 2-minute statement timeout. In fact only IUSB had one, and it alone exceeds the timeout. A timeout is not caught by "exception when others", so the
-- whole run rolls back, checked_at is never saved, and the next run picks the same 15 funds
-- again. No fund has been updated since 2026-12-26 14:00 UTC.
--
-- Fix: stop starting new funds once 60 seconds have passed. The funds done so far commit,
-- and the rest wait for the next run. Same signature, so the cron command stays as it is.

create or replace function briefing.refresh_etfs(p_n integer default 15)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'briefing', 'public'
as $function$
declare t text; res text; out jsonb := '{}';
  -- statement_timeout is 2 min; leave room for the last fund and link_etf_holdings().
  budget constant interval := interval '60 seconds';
begin
  for t in select ticker from etfs
           where checked_at is null or checked_at < now() - interval '1 day'
           order by checked_at nulls first limit p_n loop
    if clock_timestamp() - statement_timestamp() > budget then
      out := jsonb_set(out, '{deferred}', to_jsonb(coalesce((out->>'deferred')::int, 0) + 1));
      continue;
    end if;
    begin
      res := fetch_nport(t);
    exception when others then
      res := 'error';
      -- A failed refresh keeps a fund that already has data visible (status stays 'ok');
      -- only a fund with no data yet is marked as an error.
      update etfs set checked_at = now(),
             status = case when rep_date is not null then status else left('error: ' || sqlerrm, 200) end
       where ticker = t;
    end;
    out := jsonb_set(out, array[res], to_jsonb(coalesce((out->>res)::int, 0) + 1));
  end loop;
  if out - 'deferred' <> '{}' then perform link_etf_holdings(); end if;
  return out;
end $function$;
