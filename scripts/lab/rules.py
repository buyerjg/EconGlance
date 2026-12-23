import json,sys,statistics as st

d=json.load(open('lab.json')); K=d['cols']
SPL=(1.5,2,3,4,5,6,7,8,10,15,20,25,30,40,50)
def sf(ratio,rr):
    if not ratio or ratio<=0: return 1.0
    big=ratio if ratio>1 else 1/ratio
    if big<1.4 or (rr and rr>1.35): return 1.0
    b=min(SPL,key=lambda x:abs(big/x-1))
    if abs(big/b-1)>.08: return 1.0
    return b if ratio>1 else 1/b
CPI={2009:214.79,2010:217.2,2011:224.8,2012:228.5,2013:232.4,2014:237.2,2015:237.7,2016:240.2,2017:244.2,2018:251.0,2019:255.2,2020:257.0,2021:270.7,2022:295.0,2023:304.0,2024:313.0,2025:321.4,2026:332.6}
Y10={2010:5.19,2011:4.74,2012:3.74,2013:3.97,2014:3.79,2015:3.90,2016:3.21,2017:3.42,2018:4.11,2019:3.35,2020:2.36,2021:2.55,2022:4.78,2023:5.22,2024:5.19,2025:5.28,2026:5.27}
C={}
for cik,(n,r) in d['co'].items():
    y={int(k):dict(zip(K,v)) for k,v in r.items()}
    ys=sorted(y); f=1.0; p=None
    for q in reversed(ys):   # split factor to newest basis
        a=y[q]
        if a['sh'] and a['sh']<0: a['sh']=None
        if p is not None and a['sh'] and y[p]['sh']:
            f*=sf(y[p]['sh']/a['sh'], (y[p]['rev']/a['rev']) if a['rev'] and y[p]['rev'] and a['rev']>0 else None)
        a['s']=a['sh']*f if a['sh'] else None
        a['e']=a['ni']/a['s'] if a['ni'] is not None and a['s'] else None
        if a['sh']: p=q
    C[cik]=(n,y)
mean=lambda x:sum(x)/len(x)
def row(n,y,Y,H=10,MIN=7):
    """tests as they stood after fiscal year Y"""
    ys=[q for q in range(Y-H+1,Y+1) if q in y and y[q]['ni'] is not None and y[q]['rev']]
    if len(ys)<MIN or ys[-1]!=Y or ys[0]>Y-MIN+1: return None
    if any(b-a>1 for a,b in zip(ys,ys[1:])): return None
    a=y[Y]; g=lambda k:a.get(k)
    if g('ca') is None or not g('cl') or not g('assets'): return None   # banks, insurers
    if a['rev']<1e2*CPI[Y+1 if Y+1 in CPI else Y]/41.2: return None
    t={}
    ltd=g('ltd'); wc=g('ca')-g('cl'); liab=g('liab') if g('liab') is not None else (g('assets')-g('eq') if g('eq') is not None else None)
    beyond=liab-g('cl') if liab is not None else None
    debt=ltd if ltd is not None else beyond
    t['fin_o']=False if g('ca')/g('cl')<2 or wc<=0 else (debt<=wc if ltd is not None or (debt is not None and debt<=wc) else None)
    # cover: (after-tax profit + interest + rent/3)/(interest + rent/3), up to 7 years
    l7=[q for q in ys[-7:] if y[q]['int']]; it=sum(abs(y[q]['int'])+(y[q]['rent'] or 0)/3 for q in l7); cov=(sum(y[q]['ni'] for q in l7)+it)/it if it>0 else None
    fc=[(y[q]['cfo']-abs(y[q]['capex'] or 0)) if y[q]['cfo'] is not None else None for q in ys[-3:]]
    fc3=mean(fc) if all(v is not None for v in fc) else None
    l2=ltd if ltd is None or not a['int'] or abs(a['int'])<=20 or abs(a['int'])<=.25*ltd else None
    known=l2 is not None and g('cash') is not None
    nd=(l2 if l2 is not None else beyond) ; nd=None if nd is None else nd-(g('cash') or 0)-(g('secs') or 0)
    if nd is None: t['fin_m']=None
    elif cov is not None and cov<4.3: t['fin_m']=False
    elif nd<=0: t['fin_m']=True
    elif cov is None or fc3 is None: t['fin_m']=None
    else: t['fin_m']=True if fc3>0 and nd/fc3<=4 else False if known or fc3<=0 else None
    t['st_o']=all(y[q]['ni']>0 for q in ys)
    op=[y[q]['op'] for q in ys if y[q]['op'] is not None]; cf=[y[q]['cfo'] for q in ys if y[q]['cfo'] is not None]
    t['st_m']=(sum(y[q]['ni']<=0 for q in ys)<=1 and all(v>0 for v in op) and all(v>0 for v in cf)) if op else t['st_o'] and all(v>0 for v in cf)
    dv=all((y[q]['div'] or 0)>0 for q in ys); t['dv_o']=dv
    bbn=sum((y[q]['bb'] or 0)>0 for q in ys); sh0,sh1=y[ys[0]]['s'],a['s']
    t['dv_m']=dv or (bbn>=.8*len(ys) and bool(sh0 and sh1) and sh1<sh0)
    e=[y[q]['e'] for q in ys]
    if all(v is not None for v in e):
        e0,e1=mean(e[:3]),mean(e[-3:]); t['gr']=e0>0 and e1/e0>=1+(len(ys)-3)/7/3 ; t['e3']=e1
    else: t['gr']=None; t['e3']=None
    t['ql_o']=all(t[k] is True for k in ('fin_o','st_o','dv_o','gr')); t['ql_m']=all(t[k] is True for k in ('fin_m','st_m','dv_m','gr'))
    # price half a year later: outsiders' value per share, a little too low where insiders hold much
    b=y.get(Y+1)
    if b and b['float'] and b['s'] and t['e3']:
        P=b['float']/b['s']; t['P']=P; t['pe']=P/t['e3'] if t['e3']>0 else None
        bv=(g('eq') or 0)/a['s'] if a['s'] else 0
        t['pr_o']=bool(t['pe'] and bv>0 and t['pe']<=15 and (P/bv<=1.5 or t['pe']*P/bv<=22.5))
        lim=min(20,100/Y10[Y+1]); sb=mean([(y[q]['sbc'] or 0) for q in ys[-3:]])
        fy=(fc3-sb)/a['s']/P*100 if fc3 is not None and a['s'] else None
        rd=sum((y[q]['rnd'] or 0)*(1-(Y-q)/5) for q in ys if q>Y-5); bvr=((g('eq') or 0)+rd)/a['s'] if a['s'] else 0
        t['pr_m']=bool(t['pe'] and t['pe']<=lim and ((fy is not None and fy>=max(5,Y10[Y+1])) or (bvr>0 and (P/bvr<=1.5 or t['pe']*P/bvr<=22.5))))
    # after
    nx=[y[q] for q in range(Y+1,Y+4) if q in y]
    t['gone']=Y+3 not in y
    if nx:
        t['loss']=any(v['ni'] is not None and v['ni']<=0 for v in nx); t['oploss']=any((v['op'] is not None and v['op']<=0) for v in nx); t['cash']=any(v['cfo'] is not None and v['cfo']<=0 for v in nx)
        es=[v['e'] for v in nx if v['e'] is not None]; t['drop']=bool(es and t['e3'] and t['e3']>0 and mean(es)<t['e3']*2/3)
        t['dil']=bool(nx[-1]['s'] and a['s'] and nx[-1]['s']>1.2*a['s'])
        t['lossn']=sum(1 for v in nx if v['ni'] is not None and v['ni']<=0)
    # total return per share from the price date, one and three years, with dividends
    if 'P' in t and t['P']>0:
        for k in (1,3):
            z=y.get(Y+1+k)
            if z and z['float'] and z['s']:
                dvs=sum((y[q]['div'] or 0)/y[q]['s'] for q in range(Y+2,Y+2+k) if q in y and y[q]['s'])
                t[f'r{k}']=(z['float']/z['s']+dvs)/t['P']-1
            else: t[f'x{k}']=1
    return t
if __name__=='__main__':
    R=[]
    for Y in range(2015,2023):
        for c,(n,y) in C.items():
            t=row(n,y,Y)
            if t: t.update(c=c,n=n,Y=Y); R.append(t)
    print('company-years',len(R),{Y:sum(r['Y']==Y for r in R) for Y in range(2015,2023)},'companies',len({r['c'] for r in R}),'gone within 3y',sum(r['gone'] for r in R))
    F=[r for r in R if 'loss' in r]
    def show(nm,s):
        if not s: print(nm,0); return
        p=lambda k:round(100*mean([bool(r[k]) for r in s]),1)
        print(f"{nm:34s} n={len(s):5d} co={len({r['c'] for r in s}):4d} loss={p('loss')} oploss={p('oploss')} cash<0={p('cash')} EPS-1/3={p('drop')} dilute>20%={p('dil')} gone={p('gone')}")
    for a,b,l in (('fin_o','fin_m','FINANCE'),('st_o','st_m','STEADY'),('dv_o','dv_m','PAYOUT'),('ql_o','ql_m','QUALITY')):
        print(l); show('all',[r for r in F if r[a] is not None and r[b] is not None]); show(' original pass',[r for r in F if r[a] is True and r[b] is not None]); show(' modern pass',[r for r in F if r[b] is True and r[a] is not None])
        show(' both',[r for r in F if r[a] is True and r[b] is True]); show(' only original',[r for r in F if r[a] is True and r[b] is False]); show(' only modern',[r for r in F if r[b] is True and r[a] is False]); show(' neither',[r for r in F if r[a] is False and r[b] is False])
    json.dump(R,open('lab_rows.json','w'))
    print('per cohort finance loss only-orig / only-modern')
    for Y in range(2015,2023):
        s=[r for r in F if r['Y']==Y]; f=lambda q:(len(q),round(100*mean([r['loss'] for r in q])) if q else None); print(Y,f([r for r in s if r['fin_o'] is True]),f([r for r in s if r['fin_m'] is True]),f([r for r in s if r['fin_o'] is True and r['fin_m'] is False]),f([r for r in s if r['fin_m'] is True and r['fin_o'] is False]),'all',f(s))
    print('RETURNS')
    for k in ('r1','r3'):
        for nm,s in (('all',R),('orig quality',[r for r in R if r['ql_o']]),('modern quality',[r for r in R if r['ql_m']]),('orig all 7',[r for r in R if r['ql_o'] and r.get('pr_o')]),('modern all 7',[r for r in R if r['ql_m'] and r.get('pr_m')]),('modern minus orig',[r for r in R if r['ql_m'] and r.get('pr_m') and not (r['ql_o'] and r.get('pr_o'))])):
            ex=[]
            v=[r[k] for r in s if k in r and -1<=r[k]<=10]
            med={Y:st.median([r[k] for r in R if r['Y']==Y and k in r and -1<=r[k]<=10] or [0]) for Y in range(2015,2023)}
            ex=[r[k]-med[r['Y']] for r in s if k in r and -1<=r[k]<=10]
            print(k,f'{nm:18s}',len(v),'median',round(100*st.median(v),1),'mean',round(100*mean([min(x,3) for x in v]),1),'vs same-year median: med',round(100*st.median(ex),1),'beat',round(100*mean([e>0 for e in ex])),'missing',sum(1 for r in s if ('x'+k[1]) in r))
