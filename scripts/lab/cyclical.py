"""How the turnaround test was checked (functions/_turnaround.js, /playbooks/ta-chan-turnaround-test). Run December 24, 2026.

Needs lab.json (fetch.py) and sic.json ({cik: [SIC code, name]} from data.sec.gov/submissions, one request a company) in the working folder.
Prints the table on the page and the loss shares by industry in functions/_industry.js. Not part of the site.
"""
import collections, json, math, statistics as st
from rules import C, mean
SP=(1.5,2,3,4,5,6,7,8,10,12,15,20,25,30,40,50,100)
def near(v,ref):  # same figure in another unit (thousands, millions)
    return min((v*10.0**k for k in (-6,-3,0,3,6)),key=lambda x:abs(math.log(x/ref)))
def sf2(k,rr):
    big=max(k,1/k)
    if big<1.4 or (rr and rr>1.35 and big<3): return 1.0
    b=min(SP,key=lambda x:abs(big/x-1))
    if abs(big/b-1)>(.08 if big<4 else .16): return 1.0
    return b if k>1 else 1/b
nf=0
for c,(n,y) in C.items():
    ys=[q for q in sorted(y) if y[q]['sh']]
    if ys:
        # base year: the share count that agrees best with profit and earnings a share and looks like millions
        def fit(q):
            a=y[q]; e=abs(a['ni']/a['eps']) if a['eps'] and a['ni'] and abs(a['eps'])>=.05 else None
            return abs(math.log(a['sh']/e)) if e else 9
        g0=[q for q in ys if fit(q)<.3 and .5<y[q]['sh']<20000] or [q for q in ys if .5<y[q]['sh']<20000] or ys
        bq=g0[-1]; i=ys.index(bq)
        for seq in (ys[i+1:],ys[:i][::-1]):
            ref=y[bq]['sh']
            for q in seq:
                v=near(y[q]['sh'],ref); nf+=v!=y[q]['sh']; y[q]['sh']=v; ref=v
    fl=[q for q in sorted(y) if y[q]['float']]
    if len(fl)>2:
        m=st.median([y[q]['float'] for q in fl])
        for q in fl:
            v=y[q]['float']
            if v/m>150 or v/m<1/150: y[q]['float']=near(v,m); nf+=1
    f=1.0;p=None
    for q in sorted(y,reverse=True):
        a=y[q]
        if p is not None and a['sh'] and y[p]['sh']:
            f*=sf2(y[p]['sh']/a['sh'],(y[p]['rev']/a['rev']) if a['rev'] and y[p]['rev'] and a['rev']>0 else None)
        a['s']=a['sh']*f if a['sh'] else None
        if a['sh']: p=q
# Old shares cancelled (or nearly) in bankruptcy while the company kept its SEC number: (cik, years after which the loss was total)
WIPE={'949039':(19,),'895126':(17,18,19),'1064728':(14,15),'351817':(13,14),'20520':(17,18,19),'1458891':(17,18,19),'1255474':(16,17,18,19),'98222':(14,15,16),'1065059':(10,11,12),'1326428':(13,14,15),'28823':(19,20,21,22)}
UNSURE={('895126',20)}
SIC=json.load(open('sic.json'))
R=[]
for c,(n,y) in C.items():
    s=SIC.get(c,[None])[0]
    for Y in range(2012,2023):
        a,b=y.get(Y),y.get(Y-1)
        if not a or not b or a['ni'] is None or b['ni'] is None or not a['rev'] or not b['rev'] or a['rev']<100 or b['rev']<50: continue
        if a['ca'] is None or not a['cl'] or not a['assets']: continue
        if s and 6000<=s<6800: continue
        pr=[q for q in range(Y-9,Y-1) if q in y and y[q]['ni'] is not None and y[q]['rev']]
        if len(pr)<3: continue
        r=dict(c=c,n=n,Y=Y,s=s)
        L=lambda q: q in y and y[q]['ni'] is not None and y[q]['ni']<=0
        k=0
        while L(Y-k): k+=1
        r['run']=k; r['pp']=mean([y[q]['ni']>0 for q in pr]); r['npr']=len(pr); r['prl']=sum(L(q) for q in pr)
        r['shrink']=a['ni']>b['ni'] if k>=2 else None
        r['salesup']=a['rev']>b['rev']
        r['rg']=a['rev']/b['rev']-1
        r['capup']=(abs(a['capex'])>abs(b['capex'])) if a['capex'] and b['capex'] else None
        r['cfo']=a['cfo']>0 if a['cfo'] is not None else None
        r['eqr']=a['eq']/a['assets'] if a['eq'] is not None else None
        r['cr']=a['ca']/a['cl']
        r['dil']=a['s']/b['s']-1 if a['s'] and b['s'] else None
        r['nd']=(a['ltd']-(a['cash'] or 0)-(a['secs'] or 0)) if a['ltd'] is not None else None
        best=max(y[q]['ni'] for q in pr); r['best']=best; r['bestrev']=max(y[q]['rev'] for q in pr)
        z=y.get(Y+1)
        if z and z['float'] and z['s']:
            P=z['float']/z['s']; r['P']=P; mc=P*a['s'] if a['s'] else None
            r['ps']=mc/a['rev'] if mc else None; r['pbest']=mc/best if mc and best>0 else None
            r['pb']=mc/a['eq'] if mc and a['eq'] and a['eq']>0 else None
            v=y.get(Y+4)
            if v and v['float'] and v['s'] and P>0:
                dv=sum((y[q]['div'] or 0)/y[q]['s'] for q in range(Y+2,Y+5) if q in y and y[q]['s'])
                r['r3']=-1.0 if Y%100 in WIPE.get(c,()) else (v['float']/v['s']+dv)/P-1
                if (c,Y%100) in UNSURE: del r['r3']
        nx=[y[q] for q in range(Y+1,Y+4) if q in y and y[q]['ni'] is not None]
        r['gone']=not (Y+3 in y); r['back']=any(v['ni']>0 for v in nx) ; r['nx']=len(nx)
        l=y.get(Y+3); r['p3']=(l['ni']>0) if l and l['ni'] is not None else None
        r['half']=any(v['ni']>=best/2 for v in nx) if best>0 else None
        r['dil3']=bool(l and l['s'] and a['s'] and l['s']>1.2*a['s'])
        R.append(r)
med={Y:st.median([r['r3'] for r in R if r['Y']==Y and 'r3' in r and -1<=r['r3']<=20] or [0]) for Y in range(2012,2023)}
def show(nm,s,ret=True):
    if len(s)<15: print(f'{nm:46s} n={len(s)}'); return
    p=lambda k,t=None:100*mean([bool(r[k]) for r in s if r[k] is not None])
    v=[r for r in s if 'r3' in r and -1<=r['r3']<=20]; e=[r['r3']-med[r['Y']] for r in v]
    q=st.quantiles([r['r3'] for r in v],n=4) if len(v)>10 else [0,0,0]
    print(f"{nm:46s} n={len(s):5d} co={len({r['c'] for r in s}):4d} back={p('back'):5.1f} prof@3={p('p3'):5.1f} half={p('half'):5.1f} gone={p('gone'):5.1f} dil20={p('dil3'):5.1f} | ret n={len(v):4d} med={100*q[1]:6.1f} q1={100*q[0]:6.1f} q3={100*q[2]:6.1f} mean={100*mean([min(r['r3'],5) for r in v]) if v else 0:6.1f} exmed={100*st.median(e) if e else 0:6.1f} lost={100*mean([r['r3']<0 for r in v]) if v else 0:4.0f}% 2x={100*mean([r['r3']>=1 for r in v]) if v else 0:4.0f}%")

# (name, cyclical by nature, SIC ranges)
G=[('Farming',0,[(100,999)]),('Coal',1,[(1200,1299)]),('Oil and gas producers',1,[(1300,1379)]),('Oilfield services',1,[(1380,1389)]),('Sand, stone and other minerals',1,[(1400,1499),(3200,3299)]),
('Homebuilders and construction',1,[(1500,1799)]),('Food, drinks and tobacco',0,[(2000,2199)]),('Clothing, shoes and textiles',0,[(2200,2399),(3100,3199)]),('Wood and lumber',1,[(2400,2499)]),('Furniture and household goods',0,[(2500,2599),(3630,3652),(3900,3999)]),('Paper and packaging',1,[(2600,2679),(3410,3412)]),
('Publishing, TV and film',0,[(2700,2799),(4830,4841),(7800,7841)]),('Drug makers',0,[(2830,2836)]),('Chemicals',1,[(2800,2829),(2837,2899)]),('Oil refining',1,[(2900,2999)]),('Rubber and plastics',1,[(3000,3099)]),('Steel, metals and mining',1,[(1000,1099),(3300,3399)]),('Metal parts and tools',1,[(3400,3409),(3413,3499)]),
('Machinery',1,[(3500,3569),(3580,3599)]),('Computers and network gear',0,[(3570,3579),(3660,3669)]),('Chip makers',1,[(3674,3674)]),('Electronics and instruments',0,[(3600,3629),(3653,3659),(3670,3673),(3675,3699),(3820,3839),(3860,3899)]),('Cars and car parts',1,[(3710,3716),(3751,3751),(3790,3799),(5010,5013)]),
('Aircraft and defense',0,[(3720,3729),(3760,3769),(3810,3812)]),('Ships and rail cars',1,[(3730,3743)]),('Medical devices',0,[(3840,3859)]),('Railroads, trucking and freight',1,[(4000,4299),(4700,4799)]),('Shipping',1,[(4400,4499)]),('Airlines and airports',1,[(4500,4599)]),
('Pipelines',0,[(4600,4699),(4922,4923)]),('Telecom',0,[(4800,4829),(4842,4899)]),('Power, gas and water utilities',0,[(4900,4921),(4924,4949)]),('Waste and environmental services',0,[(4950,4999)]),('Wholesalers',0,[(5000,5009),(5014,5199)]),('Restaurants',0,[(5800,5899)]),('Stores',0,[(5200,5799),(5900,5999)]),
('Hotels, casinos and leisure',0,[(7000,7099),(7900,7999)]),('Software and internet',0,[(7370,7379)]),('Business and staffing services',0,[(7300,7369),(7380,7399),(8700,8799)]),('Rental, repair and personal services',0,[(7200,7299),(7500,7699)]),('Health care services',0,[(8000,8099)]),('Schools and training',0,[(8200,8299)])]
def ind(s):
    if not s: return None
    if s==3559: s=3674   # machines for chip makers
    for i,(n,c,rs) in enumerate(G):
        for a,b in rs:
            if a<=s<=b: return i
    return None
g=collections.defaultdict(dict)
for c,(n,y) in C.items():
    i=ind(SIC.get(c,[None])[0])
    if i is None: continue
    for Y in range(2009,2026):
        if Y in y and y[Y]['ni'] is not None and y[Y]['rev'] and y[Y]['rev']>=100: g[(i,Y)][c]=y[Y]['ni']<=0
for r in R:
    i=r['i']=ind(r['s']); r['cyc']=bool(i is not None and G[i][1]); r['peer']=None
    if i is not None:
        d=[v for x,v in g[(i,r['Y'])].items() if x!=r['c']]
        if len(d)>=8: r['peer']=100*mean(d)
    r['pe']=None
    a=C[r['c']][1][r['Y']]
    if r.get('P') and a['ni']>0 and a['s']: r['pe']=r['P']*a['s']/a['ni']
    r['rec']=r['run']==0 and a['ni']>r['best']

F=[r for r in R if r['run']>=2 and r['pp']>=.5]  # two or more years of losses after mostly good years
low=lambda r: r.get('ps') is not None and r['ps']<=.5
if __name__=='__main__':
    rows=[('all',R),('two losing years',F),('price <= half of sales',[r for r in F if low(r)]),('... cash in, shares <= +5%',[r for r in F if low(r) and r['cfo'] and r['dil'] is not None and r['dil']<=.05]),
          ('price > half of sales',[r for r in F if r.get('ps') is not None and not low(r)]),('cash in',[r for r in F if r['cfo']]),('cash out',[r for r in F if r['cfo'] is False]),
          ('shares > +5%',[r for r in F if (r['dil'] or 0)>.05]),('shares <= +5%',[r for r in F if r['dil'] is not None and r['dil']<=.05]),
          ('40%+ of industry losing',[r for r in F if (r['peer'] or 0)>=40]),('less',[r for r in F if r['peer'] is not None and r['peer']<40]),
          ('sales up',[r for r in F if r['salesup']]),('sales down',[r for r in F if not r['salesup']]),('capex up',[r for r in F if r['capup'] is True]),('capex down',[r for r in F if r['capup'] is False]),
          ('rarely profitable before',[r for r in R if r['run']>=2 and r['pp']<.5]),('one losing year',[r for r in R if r['run']==1 and r['pp']>=.5])]
    for n,s in rows: show(n,s)
    for i,(n,c,rs) in enumerate(G):
        print(n,[round(100*mean(list(g[(i,Y)].values()))) if len(g[(i,Y)])>=8 else None for Y in range(2010,2026)])
