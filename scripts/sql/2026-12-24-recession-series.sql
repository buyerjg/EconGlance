-- Applied in Supabase on 2026-12-24 for /recession-indicators: series behind the track record and "what turns first" (hidden in lists).
insert into briefing.series(series_id,name,category,unit,frequency,display,agency,sort,scale,start_date,hidden) values
('USREC','US recession months (NBER)','PCE detail','0/1','monthly','level','NBER via FRED',89,1,'1953-04-01',true),
('GS10','10-year Treasury yield, monthly average','PCE detail','%','monthly','level','Federal Reserve via FRED',90,1,'1953-04-01',true),
('TB3MS','3-month Treasury bill rate, monthly average','PCE detail','%','monthly','level','Federal Reserve via FRED',91,1,'1953-04-01',true),
('PERMIT1','Building permits, single-family homes','PCE detail','thousands, SAAR','monthly','level','Census via FRED',92,1,'1960-01-01',true),
('AWHMAN','Average weekly hours, factory workers','PCE detail','hours','monthly','level','BLS via FRED',93,1,'1953-01-01',true),
('UEMP15OV','People unemployed 15 weeks or longer','PCE detail','thousands','monthly','level','BLS via FRED',94,1,'1953-01-01',true),
('TEMPHELPS','Temporary help jobs','PCE detail','thousands','monthly','level','BLS via FRED',95,1,'1990-01-01',true),
('NEWORDER','New orders, nondefense capital goods without aircraft','PCE detail','$ millions','monthly','level','Census via FRED',96,1,'1992-02-01',true),
('DDURRA3M086SBEA','Real consumer spending on durable goods (index)','PCE detail','index 2017=100','monthly','level','BEA via FRED',97,1,'1959-01-01',true),
('CFNAIMA3','Chicago Fed National Activity Index, 3-month average','PCE detail','index','monthly','level','Chicago Fed via FRED',98,1,'1967-05-01',true),
('IC4WSA','Initial jobless claims, 4-week average','PCE detail','claims','weekly','level','U.S. Dept. of Labor via FRED',99,1,'1967-01-28',true)
on conflict do nothing;
select briefing.fetch_fred(series_id, start_date) from briefing.series where series_id in ('USREC','GS10','TB3MS','PERMIT1','AWHMAN','UEMP15OV','TEMPHELPS','NEWORDER','DDURRA3M086SBEA','CFNAIMA3','IC4WSA');
