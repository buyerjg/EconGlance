-- Applied in Supabase on 2026-12-24 for /playbooks/ellis-spending-cycle: two monthly FRED series with their full history (hidden in lists).
insert into briefing.series(series_id,name,category,unit,frequency,display,agency,sort,scale,start_date,hidden) values
('FEDFUNDS','Federal funds rate, monthly average','PCE detail','%','monthly','level','Federal Reserve via FRED',87,1,'1954-07-01',true),
('TOTALSL','Consumer credit outstanding','PCE detail','$ millions','monthly','level','Federal Reserve via FRED',88,1,'1959-01-01',true)
on conflict do nothing;
select briefing.fetch_fred('FEDFUNDS','1954-07-01'), briefing.fetch_fred('TOTALSL','1959-01-01');
