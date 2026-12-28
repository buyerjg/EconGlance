-- The site can report its own trouble (functions/_subscribe.js): a failed email sign-up mails the owner at the next ten-minute check.
create or replace function public.tt_watch_note(p_key text, p_level int, p_msg text) returns void
language plpgsql security definer set search_path to 'watch' as $$
begin
  if p_key not in ('subscribe') or p_level not between 0 and 2 then return; end if;
  if p_level = 0 and not exists (select 1 from state where site = 'econglance' and key = p_key and level > 0) then return; end if;
  perform put('econglance', p_key, p_level, left(p_msg, 300));
end $$;
revoke all on function public.tt_watch_note(text, int, text) from public, anon, authenticated;
grant execute on function public.tt_watch_note(text, int, text) to service_role;
