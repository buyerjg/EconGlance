-- The fear and greed gauge is hidden (SHOW_FEAR in functions/_home.js) until Cboe gives written consent for its data.
-- The job that downloads the data is paused, and the daily check warns about old data only while the job runs.
select cron.alter_job((select jobid from cron.job where jobname = 'fear-greed'), active := false);
do $do$
declare s text := pg_get_functiondef('watch.daily_db'::regproc); a text := 'select current_date - max(d) into n from briefing.fg_index;';
begin
  if position(a in s) = 0 then raise exception 'line not found'; end if;
  execute replace(s, a, 'select case when exists (select 1 from cron.job where jobname = ''fear-greed'' and active) then current_date - max(d) else 0 end into n from briefing.fg_index;');
end $do$;
