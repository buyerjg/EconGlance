import sys; 
from rules import *
def more(n,y,Y,t):
    ys=[q for q in range(Y-9,Y+1) if q in y and y[q]['ni'] is not None and y[q]['rev']]; a=y[Y]
    cf=[y[q]['cfo'] for q in ys if y[q]['cfo'] is not None]
    t['st_c']=t['st_o'] and all(v>0 for v in cf)               # Graham's rule plus cash from the business every year
    t['st_1']=sum(y[q]['ni']<=0 for q in ys)<=1 and all(v>0 for v in cf)
    eq,ltd=a['eq'],a['ltd']; lev=a['assets']/eq if eq and eq>0 else None
    t['neg']=eq is not None and eq<=0
    t['do_o']=None if eq is None else False if eq<=0 else lev<=4 and (ltd is None or ltd/eq<=1)
    t['ly_o']=None if eq is None or ltd is None else False if eq<=0 else ltd/(ltd+eq)<=1/3
    t['ql_m']=all(t[k] is True for k in ('fin_m','st_c','dv_m','gr'))
    if 'P' in t and a['s']:
        el=a['e']; P=t['P']; lim=min(10,max(7,100/(2*Y10[Y+1]))); t['g76']=bool(el and el>0 and P/el<=lim and eq and eq/a['assets']>=.5)
R=[]
for Y in range(2015,2023):
    for c,(n,y) in C.items():
        t=row(n,y,Y)
        if t: more(n,y,Y,t); t.update(c=c,n=n,Y=Y); R.append(t)
F=[r for r in R if 'loss' in r]
def show(nm,s):
    if not s: print(nm,0); return
    p=lambda k:round(100*mean([bool(r[k]) for r in s]),1)
    print(f"{nm:34s} n={len(s):5d} co={len({r['c'] for r in s}):4d} loss={p('loss')} oploss={p('oploss')} cash<0={p('cash')} EPS-1/3={p('drop')} dilute>20%={p('dil')} gone={p('gone')}")
def cmp(a,b,l):
    print(l); S=[r for r in F if r.get(a) is not None and r.get(b) is not None]; show('all',S)
    for nm,f in ((' original pass',lambda r:r[a]),(' modern pass',lambda r:r[b]),(' both',lambda r:r[a] and r[b]),(' only original',lambda r:r[a] and not r[b]),(' only modern',lambda r:r[b] and not r[a]),(' neither',lambda r:not r[a] and not r[b])): show(nm,[r for r in S if f(r)])
cmp('st_o','st_c','STEADY: strict vs strict+cash'); cmp('st_c','st_1','one loss allowed'); cmp('do_o','fin_m','DORSEY sheet vs cover'); cmp('ly_o','fin_m','LYNCH light vs cover'); cmp('ql_o','ql_m','QUALITY final')
show('negative equity',[r for r in F if r['neg']]); show('negative equity, cover ok',[r for r in F if r['neg'] and r['fin_m']]); show('negative equity, not',[r for r in F if r['neg'] and r['fin_m'] is False])
med={(k,Y):st.median([r[k] for r in R if r['Y']==Y and k in r and -1<=r[k]<=10] or [0]) for k in ('r1','r3') for Y in range(2015,2023)}
for nm,f in (('all',lambda r:1),('orig quality',lambda r:r['ql_o']),('modern quality',lambda r:r['ql_m']),('orig all7',lambda r:r['ql_o'] and r.get('pr_o')),('modern all7',lambda r:r['ql_m'] and r.get('pr_m')),('modern q, too dear',lambda r:r['ql_m'] and r.get('pr_m') is False),('orig price only',lambda r:r.get('pr_o')),('modern price only',lambda r:r.get('pr_m')),('graham 1976',lambda r:r.get('g76')),('fails modern quality',lambda r:not r['ql_m'])):
    for k in ('r1','r3'):
        s=[r for r in R if f(r)]; v=[r[k] for r in s if k in r and -1<=r[k]<=10]; ex=[r[k]-med[k,r['Y']] for r in s if k in r and -1<=r[k]<=10]
        print(f'{nm:20s}',k,'n',len(v),'co',len({r["c"] for r in s if k in r}),'median',round(100*st.median(v),1),'excess med',round(100*st.median(ex),1),'beat',round(100*mean([e>0 for e in ex])),'lost money',round(100*mean([x<0 for x in v])),'loss>50%',round(100*mean([x<-.5 for x in v]),1))
print({Y:(sum(1 for r in R if r['Y']==Y and r['ql_o']),sum(1 for r in R if r['Y']==Y and r['ql_o'] and r.get('pr_o')),sum(1 for r in R if r['Y']==Y and r['ql_m']),sum(1 for r in R if r['Y']==Y and r['ql_m'] and r.get('pr_m')),sum(1 for r in R if r['Y']==Y)) for Y in range(2015,2023)})
for a,b in (('fin_o','fin_m'),('do_o','fin_m')):
    print(a,[(Y,)+tuple(round(100*mean([r['loss'] for r in F if r['Y']==Y and r[a] is x and r[b] is z])) for x,z in ((True,False),(False,True))) for Y in range(2015,2023)])
print('---- among companies with no losing year')
S=[r for r in F if r['st_o'] and r['fin_o'] is not None and r['fin_m'] is not None]
for nm,f in ((' original pass',lambda r:r['fin_o']),(' modern pass',lambda r:r['fin_m']),(' only original',lambda r:r['fin_o'] and not r['fin_m']),(' only modern',lambda r:r['fin_m'] and not r['fin_o']),(' neither',lambda r:not r['fin_o'] and not r['fin_m'])): show(nm,[r for r in S if f(r)])
S=[r for r in F if r['st_o'] and r['do_o'] is not None and r['fin_m'] is not None]
for nm,f in ((' D only original',lambda r:r['do_o'] and not r['fin_m']),(' D only modern',lambda r:r['fin_m'] and not r['do_o'])): show(nm,[r for r in S if f(r)])

# one row per company (first year seen)
seen=set(); O=[]
for r in sorted(F,key=lambda r:r['Y']):
    if r['c'] in seen: continue
    seen.add(r['c']); O.append(r)
print('one row per company'); 
for nm,f in ((' only original',lambda r:r['fin_o'] is True and r['fin_m'] is False),(' only modern',lambda r:r['fin_m'] is True and r['fin_o'] is False)): show(nm,[r for r in O if f(r)])
