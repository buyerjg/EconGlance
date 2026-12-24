"""How the capital cycle check was tested (functions/_cycle.js, /playbooks/capital-cycle-check). Run December 24, 2026.

Needs lab.json (fetch.py) and sic.json in the working folder, like cyclical.py. Prints the table of groups, the oil returns, the industry test and SPEND. Not part of the site.
"""
import collections, json, statistics as st
from cyclical import C, G, SIC, WIPE, ind, mean

IND = {c: ind(SIC.get(c, [None])[0]) for c in C}
SKIP = {'Oil and gas producers', 'Pipelines', 'Coal'}  # drilling is often reported under tags that fetch.py does not read


def after(c, y, Y, h=3):
    """three-year return with dividends from about half a year after fiscal year Y"""
    z, v = y.get(Y + 1), y.get(Y + 1 + h)
    if not z or not z['float'] or not z['s']: return None
    if Y % 100 in WIPE.get(c, ()): return -1.0
    if not v or not v['float'] or not v['s']: return None
    p = z['float'] / z['s']
    r = (v['float'] / v['s'] + sum((y[q]['div'] or 0) / y[q]['s'] for q in range(Y + 2, Y + 2 + h) if q in y and y[q]['s'])) / p - 1
    return r if -1 <= r <= 20 else None


rows = []
for c, (n, y) in C.items():
    s = SIC.get(c, [None])[0]
    if not s or 6000 <= s < 6800: continue
    for Y in range(2012, 2022):
        a, b, p = y.get(Y), y.get(Y - 3), y.get(Y - 1)
        if not a or not b or not a['assets'] or not b['assets'] or not a['rev'] or not b['rev'] or a['rev'] < 100 or b['rev'] < 50 or a['ni'] is None: continue
        over = (a['assets'] / b['assets']) / (a['rev'] / b['rev']); more = a['s'] / p['s'] - 1 if a['s'] and p and p['s'] else None
        t = None if more is None else ('in' if more > .03 else 'build') if over >= 1.25 else 'out' if over <= 1.1 and more <= -.01 else 'mid'
        rows.append(dict(c=c, Y=Y, t=t, rev=a['rev'], r3=after(c, y, Y), gone=Y + 3 not in y))
med = {Y: st.median([r['r3'] for r in rows if r['Y'] == Y and r['r3'] is not None]) for Y in range(2012, 2022)}
p = lambda x: round(100 * x, 1)
print('all', len(rows), len({r['c'] for r in rows}))
for name, F in (('all', lambda r: True), ('to 2016', lambda r: r['Y'] <= 2016), ('from 2017', lambda r: r['Y'] >= 2017), ('$1 billion+', lambda r: r['rev'] >= 1000)):
    for t in ('in', 'build', 'mid', 'out'):
        s = [r for r in rows if r['t'] == t and F(r)]; v = [r for r in s if r['r3'] is not None]
        print(name, t, len(s), len({r['c'] for r in s}), 'typical', p(st.median([r['r3'] for r in v])), 'against', p(st.median([r['r3'] - med[r['Y']] for r in v])), 'lost', p(mean([r['r3'] < 0 for r in v])), 'doubled', p(mean([r['r3'] >= 1 for r in v])), 'gone', p(mean([r['gone'] for r in s])))
oil = [g[0] for g in G].index('Oil and gas producers')
for Y in range(2012, 2022):
    v = [x for x in (after(c, y, Y) for c, (n, y) in C.items() if IND[c] == oil and Y in y and (y[Y]['rev'] or 0) >= 100) if x is not None]
    print('oil from mid', Y + 1, len(v), p(st.median(v)), 'all', p(med[Y]))

# Industries: spending on buildings and equipment as a share of sales, against the industry's own past
A = collections.defaultdict(lambda: [0, 0, 0])
for c, (n, y) in C.items():
    for Y, a in y.items():
        if IND[c] is not None and a['rev'] and a['rev'] >= 100 and a['capex'] is not None and a['assets'] and a['ni'] is not None:
            g = A[(IND[c], Y)]; g[0] += abs(a['capex']); g[1] += a['rev']; g[2] += 1
share = {k: v[0] / v[1] for k, v in A.items() if v[2] >= 8}
by, al = collections.defaultdict(list), collections.defaultdict(list)
for c, (n, y) in C.items():
    for Y in range(2012, 2022):
        if IND[c] is not None and Y in y and (y[Y]['rev'] or 0) >= 100 and (r := after(c, y, Y)) is not None: by[(IND[c], Y)].append(r); al[Y].append(r)
T = [[], [], []]
for Y in range(2012, 2022):
    l = []
    for i, g in enumerate(G):
        h = [share[(i, q)] for q in range(max(2009, Y - 9), Y) if (i, q) in share]
        if g[0] not in SKIP and (i, Y) in share and len(h) >= 3 and len(by[(i, Y)]) >= 8: l.append((share[(i, Y)] / mean(h), st.median(by[(i, Y)]) - st.median(al[Y])))
    for j, x in enumerate(sorted(l)): T[j * 3 // len(l)].append(x)
for t in T: print('industry-years', len(t), 'spending against past', round(st.median([a for a, _ in t]), 2), 'against typical company', p(st.median([b for _, b in t])), 'ahead', p(mean([b > 0 for _, b in t])))
spend = []
for i, g in enumerate(G):
    if g[0] in SKIP or (i, 2025) not in share: spend.append(None); continue
    k = [(y[2025], y[2022]) for c, (n, y) in C.items() if IND[c] == i and 2025 in y and 2022 in y and all(y[q]['assets'] and y[q]['rev'] for q in (2022, 2025)) and y[2025]['rev'] >= 100]
    f = lambda m: round(100 * (sum(a[m] for a, _ in k) / sum(b[m] for _, b in k) - 1))
    spend.append([round(100 * share[(i, 2025)], 1), p(mean([share[(i, q)] for q in range(2010, 2025) if (i, q) in share])), f('assets'), f('rev'), A[(i, 2025)][2]])
print(json.dumps(spend))
