-- The site can report its own trouble (functions/_subscribe.js): a failed email sign-up mails the owner at the next ten-minute check.
create or replace function public.tt_watch_note(p_key text, p_level int, p_msg text) returns void
language plpgsql security definer set search_path to 'watch' as $$
begin
  if p_key not in ('subscribe', 'alert13f', 'weekly', 'splits') or p_level not between 0 and 2 then return; end if;
  if p_level = 0 and not exists (select 1 from state where site = 'econglance' and key = p_key and level > 0) then return; end if;
  perform put('econglance', p_key, p_level, left(p_msg, 300));
end $$;
revoke all on function public.tt_watch_note(text, int, text) from public, anon, authenticated;
grant execute on function public.tt_watch_note(text, int, text) to service_role;

-- Once a day the site writes down what the email service says about itself (functions/_kit.js, kitCheck).
create table if not exists watch.kit (at timestamptz primary key default now(), data jsonb not null);
create or replace function public.tt_watch_kit(p jsonb) returns void
language plpgsql security definer set search_path to 'watch' as $$
declare bad text[] := '{}'; f jsonb := p->'on_form';
begin
  insert into kit (data) values (p);
  delete from kit where at < now() - interval '60 days';
  if jsonb_typeof(p->'account') <> 'object' then bad := bad || ('Kit에 연결되지 않아요: ' || left(p->>'account', 100)); end if;
  if jsonb_typeof(p->'account') = 'object' and not exists (select 1 from jsonb_array_elements(p->'account'->'senders') s where (s->>'main')::boolean and (s->>'verified')::boolean) then
    bad := bad || '보내는 주소가 확인되지 않았어요'::text; end if;
  if jsonb_typeof(p->'form') <> 'object' or (p->'form'->>'archived')::boolean then bad := bad || '가입 양식이 없거나 보관 처리됐어요'::text; end if;
  if f->>'inactive' ~ '^\d+$' and f->>'active' ~ '^\d+$' and (f->>'inactive')::int >= 3 and (f->>'active')::int = 0 then
    bad := bad || ('가입한 ' || (f->>'inactive') || '명 중 확인을 마친 사람이 없어요 (확인 메일이 안 나갈 수 있음)'); end if;
  if jsonb_typeof(p->'mails') = 'array' and exists (select 1 from jsonb_array_elements(p->'mails') m where m->>'status' = 'aborted' or (m->>'status' in ('scheduled', 'draft') and (m->>'send_at')::timestamptz < now() - interval '3 hours')) then
    bad := bad || '예약한 메일이 나가지 않았어요'::text; end if;
  if jsonb_typeof(p->'mails') = 'array' and coalesce((f->>'active')::int, 0) > 0 and not exists (select 1 from jsonb_array_elements(p->'mails') m where (m->>'send_at')::timestamptz > now() - interval '8 days') then
    bad := bad || '8일 넘게 나간 메일이 없어요 (주간 메일은 매주 월요일)'::text; end if;
  perform put('econglance', 'email', case when cardinality(bad) > 0 then 1 else 0 end, case when cardinality(bad) > 0 then '이메일 발송: ' || array_to_string(bad, ' / ') else 'ok' end);
end $$;
revoke all on function public.tt_watch_kit(jsonb) from public, anon, authenticated;
grant execute on function public.tt_watch_kit(jsonb) to service_role;
alter table watch.kit enable row level security;

-- Dividends per share on today's share basis (scripts/splits.py fills adj_dps only where a split changed the figure).
do $do$
declare s text := pg_get_functiondef('public.tt_dividend_company(text)'::regprocedure);
begin
  if s not like '%adj_dps%' then
    execute replace(s, $a$'dps', y.dps, 'paid'$a$, $b$'dps', coalesce(y.adj_dps, y.dps), 'paid'$b$);
  end if;
end $do$;
