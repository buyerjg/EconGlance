-- One-off requests from the owner, picked up by the site's ten-minute round (functions/_kit.js kitWeeklyDraft).
-- To see the weekly brief: insert into watch.ask (name) values ('weekly-draft'); a draft appears in Kit and goes to nobody.
create table if not exists watch.ask (name text primary key, at timestamptz not null default now());
alter table watch.ask enable row level security;
create or replace function public.tt_watch_ask_claim(p_name text) returns boolean
language sql volatile security definer set search_path to 'watch' as $$
  with d as (delete from ask where name = p_name returning 1) select exists (select 1 from d);
$$;
revoke all on function public.tt_watch_ask_claim(text) from public, anon, authenticated;
grant execute on function public.tt_watch_ask_claim(text) to service_role;

-- With nobody subscribed, a mail that goes to no one is not a fault: tt_watch_kit reports aborted mails only when someone is on the list.
do $do$
declare s text := pg_get_functiondef('public.tt_watch_kit(jsonb)'::regprocedure);
  a text := $a$if jsonb_typeof(p->'mails') = 'array' and exists (select 1 from jsonb_array_elements(p->'mails') m where m->>'status' = 'aborted'$a$;
begin
  if position(a in s) > 0 then
    execute replace(s, a, $b$if jsonb_typeof(p->'mails') = 'array' and coalesce((f->>'active')::int, 0) > 0 and exists (select 1 from jsonb_array_elements(p->'mails') m where m->>'status' = 'aborted'$b$);
  end if;
end $do$;
