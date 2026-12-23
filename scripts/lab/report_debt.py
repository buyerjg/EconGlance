import sys; 

from rules import *
R=[]
for Y in range(2015,2023):
    for c,(n,y) in C.items():
        t=row(n,y,Y)
        if not t or 'loss' not in t: continue
        ys=[q for q in range(Y-9,Y+1) if q in y and y[q]['ni'] is not None and y[q]['rev']]; a=y[Y]
        l7=[q for q in ys[-7:] if y[q]['int']]; it=sum(abs(y[q]['int'])+(y[q]['rent'] or 0)/3 for q in l7); t['cov']=(sum(y[q]['ni'] for q in l7)+it)/it if it>0 else None
        fc=[(y[q]['cfo']-abs(y[q]['capex'] or 0)) if y[q]['cfo'] is not None else None for q in ys[-3:]]; t['fc']=mean(fc) if all(v is not None for v in fc) else None
        sb=mean([(y[q]['sbc'] or 0) for q in ys[-3:]]); t['fcs']=t['fc']-sb if t['fc'] is not None else None
        t['ltd']=a['ltd']; t['nd']=None if a['ltd'] is None else a['ltd']-(a['cash'] or 0)-(a['secs'] or 0)
        # deep drops
        e=[y[q]['e'] for q in ys]; t['steady']=all(v is not None and v>0 for v in e) and sum(1 for p,q in zip(e,e[1:]) if q<p*2/3)<=2
        t['Y']=Y; t['c']=c; t['nl']=sum(1 for q in ys if y[q]['ni']<=0); R.append(t)
p=lambda s:(len(s),round(100*mean([r['loss'] for r in s]),1)) if s else (0,)
k=[r for r in R if r['cov'] is not None and r['fin_m'] is not None]
print('dodd cover>=3 all',p([r for r in k if r['cov']>=3]),'modern',p([r for r in k if r['fin_m']]),'passes 3x fails modern',p([r for r in k if r['cov']>=3 and not r['fin_m']]),'modern but <3x',p([r for r in k if r['cov']<3 and r['fin_m']]))
s=[r for r in k if r['steady']]; print('steady only:',p([r for r in s if r['cov']>=3]),p([r for r in s if r['fin_m']]),'3x not modern',p([r for r in s if r['cov']>=3 and not r['fin_m']]))
# munger: LTD<=4y FCF vs net debt <=4y of FCF after stock pay
m=[r for r in R if r['ltd'] is not None and r['fc'] is not None]
o=lambda r:r['fc']>0 and r['ltd']/r['fc']<=4; n=lambda r:r['nd']<=0 and r['fcs']>0 or r['fcs']>0 and r['nd']/r['fcs']<=4
print('munger old',p([r for r in m if o(r)]),'new',p([r for r in m if n(r)]),'only old',p([r for r in m if o(r) and not n(r)]),'only new',p([r for r in m if n(r) and not o(r)]))
for Y in range(2015,2023): print(Y,p([r for r in k if r['Y']==Y and r['cov']>=3 and not r['fin_m']]),p([r for r in k if r['Y']==Y and r['fin_m']]))
F=[r for r in R]
g=lambda f,k='loss':[sum(bool(r[k]) for r in F if f(r)),sum(1 for r in F if f(r)),round(100*mean([bool(r[k]) for r in F if f(r)]),2)]
print('only old',g(lambda r:r['fin_o'] is True and r['fin_m'] is False),'only new',g(lambda r:r['fin_o'] is False and r['fin_m'] is True))
print('net cash, low cover',g(lambda r:r['cov'] is not None and r['cov']<4.3 and r['nd'] is not None and r['nd']<=0), 'cover<4.3 all', g(lambda r:r['cov'] is not None and r['cov']<4.3))
for k in (0,1,2): print('loss years',k,g(lambda r:r['nl']==k))
print('3+',g(lambda r:r['nl']>=3)); print('0 with cash all yrs / 1 with cash', )
