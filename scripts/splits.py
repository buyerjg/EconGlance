"""Stock splits: put every per-share figure of a company on today's share basis, once, at the source.

A figure stays in the SEC data as it was in the last filing that printed it. A 10-K prints three years, so a split leaves
every older year on the old basis for good (NVIDIA, 10 for 1 in June 2024: fiscal 2022 kept 2.54 billion shares and $3.85).

How a split is proved: the same period is printed again in a later filing with the new share count. NVIDIA's fiscal 2023 was
$1.74 a share in the 10-K of February 2024 and $0.17 in the one of February 2025: 10 for 1, between those two dates. Every
figure last printed before that window is then divided (or, for share counts, multiplied) by 10.

The result per company is kept in R2 (fin/splits.json); the SEC is asked again only when the share count jumps in a new place.
"""
import datetime as dt

PER_SHARE = ('eps_diluted', 'dps')
SHARES = ('diluted_shares',)
JUMP = 1.3            # a change in the share count from one year to the next that is worth asking the SEC about
RETRY_DAYS = 45       # ask again about a jump that no filing explained
ODD = (1.25, 4 / 3, 1.5, 1.6, 5 / 3, 1.75, 2.5, 3.5, 7.5, 12.5)


def ratio_of(x, tol=0.006):
    """The split ratio behind a restated share count, as new shares per old share, or None."""
    if not x or x <= 0:
        return None
    big = x if x > 1 else 1 / x
    if big < 1.2 or big > 500:
        return None
    k = min([*ODD, round(big)], key=lambda v: abs(big / v - 1))
    if k < 1.2 or abs(big / k - 1) > tol:
        return None
    return k if x > 1 else 1 / k


def same_eps(old, new, k):
    """True if 'new' is 'old' after a k-for-1 split, allowing for both being rounded to a cent."""
    return abs(old / k - new) <= 0.0051 + 0.0051 / k + 0.004 * abs(new)


def restatements(shares, eps):
    """[(k, last filed on the old basis, first filed on the new one)] from facts of the form (start, end, value, filed)."""
    def by_period(facts):
        out = {}
        for s, e, v, filed in facts:
            if v:
                out.setdefault((s, e), {})[filed] = v     # one value per filing day; amendments of the same day do not matter
        return out
    sh, ep, found = by_period(shares), by_period(eps), []
    for p, seen in sh.items():
        days = sorted(seen)
        for a, b in zip(days, days[1:]):
            k = ratio_of(seen[b] / seen[a])
            if not k:
                continue
            e = ep.get(p, {})
            if a in e and b in e and not same_eps(e[a], e[b], k):
                continue                                  # the count changed but earnings per share did not: a units slip, not a split
            found.append((k, a, b))
    whole = [n for n in range(2, 101)]
    for p, seen in ep.items():                            # some companies tag earnings per share only
        days = sorted(seen)
        for a, b in zip(days, days[1:]):
            x, y = seen[a], seen[b]
            if x * y <= 0 or max(abs(x), abs(y)) < 0.4 or 0.77 < x / y < 1.3 or (a in sh.get(p, {}) and b in sh.get(p, {})):
                continue
            fits = [k for k in [*ODD, *whole, *(1 / w for w in whole), *(1 / o for o in ODD)] if same_eps(x, y, k)]
            if fits:
                found.append((tuple(fits), a, b))
    return found


def merge(found):
    """One event per split: windows of the same ratio that overlap describe the same day."""
    sure = [f for f in found if not isinstance(f[0], tuple)]
    maybe = [f for f in found if isinstance(f[0], tuple)]
    events = []

    def add(k, a, b):
        for ev in events:
            if abs(ev[0] / k - 1) < 0.01 and max(ev[1], a) < min(ev[2], b):
                ev[1], ev[2], ev[3] = max(ev[1], a), min(ev[2], b), ev[3] + 1
                return
        inside = 1.0
        for ev in events:                                 # 4 for 1 and then 10 for 1 can show up as one step of 40
            if ev[1] >= a and ev[2] <= b:
                inside *= ev[0]
        if abs(inside / k - 1) > 0.01:
            events.append([k, a, b, 1])
    width = lambda f: (dt.date.fromisoformat(f[2]) - dt.date.fromisoformat(f[1])).days  # noqa: E731
    for k, a, b in sorted(sure, key=width):
        add(k, a, b)
    # Earnings per share alone: a ratio counts when at least two periods agree on it
    left = [f for f in maybe if not any(any(abs(ev[0] / k - 1) < 0.01 for k in f[0]) and max(ev[1], f[1]) < min(ev[2], f[2]) for ev in events)]
    while left:
        votes = {}
        for ks, a, b in left:
            for k in ks:
                votes.setdefault(round(k, 5), []).append((ks, a, b))
        k, fs = max(votes.items(), key=lambda kv: (len(kv[1]), -abs(kv[0] - round(kv[0])), -kv[0]))
        fs.sort(key=width)
        lo, hi, n = fs[0][1], fs[0][2], 0
        used = []
        for f in fs:
            if max(lo, f[1]) < min(hi, f[2]):
                lo, hi, n = max(lo, f[1]), min(hi, f[2]), n + 1
                used.append(f)
        if n < 2:
            break
        add(k, lo, hi)
        left = [f for f in left if f not in used]
    return sorted(([k, a, b, n] for k, a, b, n in events), key=lambda ev: ev[1])


def factor(events, filed):
    """Today's shares for one share in a filing of that day. None if the day falls inside a window (cannot tell)."""
    f = 1.0
    for k, a, b, *_ in events:
        if filed <= a:
            f *= k
        elif filed < b:
            return None
    return f


def jumps(rows):
    """Places where the share count steps: [(period before, period after, ratio)]. rows: {period: {metric: value}} of one company."""
    out = []
    count = {}
    for p, q in rows.items():
        n, e, s = q.get('net_income'), q.get('eps_diluted'), q.get('diluted_shares')
        own = n / e if n and e and abs(e) >= 0.05 and n * e > 0 else None
        count[p] = [s, own]
    years = sorted(p for p in count if len(p) == 6)
    quarters = sorted(p for p in count if len(p) == 8)
    pairs = list(zip(years, years[1:])) + list(zip(quarters, quarters[1:]))
    if years and quarters and quarters[-1][:6] >= years[-1]:
        pairs.append((years[-1], quarters[-1]))
    for a, b in pairs:
        for x, y in zip(count[a], count[b]):
            if x and y and not 1 / JUMP < y / x < JUMP:
                out.append((a, b, round(y / x, 2) or round(y / x, 6)))
                break
    return out


def apply(conn, sec, cache, moved, log, today=None, save=lambda: None):
    """Adjust fv in place. sec(url) -> response. cache: what was found before ({cik: {...}}), updated in place. Returns a report."""
    today = today or dt.date.today()
    data, tags = {}, {}
    with conn.cursor() as cur:
        cur.execute("""select f.cik, f.period, f.metric, f.val, f.accn, f.tag from fv f join companies c on c.cik = f.cik and c.in_universe and c.kind = 'company'
                       where f.period ~ '^CY[0-9]{4}(Q[0-9])?$' and f.metric in ('net_income','eps_diluted','diluted_shares','dps','revenue')""")
        accn = {}
        for cik, p, m, v, acc, tag in cur:
            data.setdefault(cik, {}).setdefault(p, {})[m] = float(v)
            if m in PER_SHARE + SHARES:
                accn.setdefault(cik, {})[(p, m)] = acc
                tags.setdefault(cik, set()).add((m, tag))
        cur.execute('select cik, ticker, revenue from company_latest')
        who = {c: (t, float(r or 0)) for c, t, r in cur}
    olds = {}
    for old, new in moved.items():
        olds.setdefault(new, []).append(old)
    asked = 0
    for cik, rows in data.items():
        j = jumps(rows)
        key, sig = str(cik), [[a, b, r] for a, b, r in j]
        have = cache.get(key)
        if not j:
            continue
        if have and have['sig'] == sig and (have['events'] or (today - dt.date.fromisoformat(have['asked'])).days < RETRY_DAYS):
            continue
        facts = {'eps_diluted': [], 'diluted_shares': []}
        filed, told = {}, []
        want = sorted({(m, t) for m, t in tags.get(cik, ()) if m in facts} | {('eps_diluted', 'EarningsPerShareDiluted'), ('diluted_shares', 'WeightedAverageNumberOfDilutedSharesOutstanding')})
        ok = True
        for c in [cik, *olds.get(cik, ())]:
            for m, tag in want:
                r = sec(f'https://data.sec.gov/api/xbrl/companyconcept/CIK{c:010d}/us-gaap/{tag}.json')
                if r.status_code == 404:
                    continue
                if r.status_code != 200:
                    ok = False
                    continue
                for unit in r.json().get('units', {}).values():
                    for x in unit:
                        if x.get('start') and x.get('filed'):
                            facts[m].append((x['start'], x['end'], float(x['val']), x['filed']))
                            filed[x['accn']] = x['filed']
            r = sec(f'https://data.sec.gov/api/xbrl/companyconcept/CIK{c:010d}/us-gaap/StockholdersEquityNoteStockSplitConversionRatio1.json')
            if r.status_code == 200:
                for unit in r.json().get('units', {}).values():
                    told += [(float(x['val']), x['end'], x['filed']) for x in unit if x.get('val')]
            elif r.status_code != 404:
                ok = False
        asked += 1
        if not ok:
            continue                                      # the SEC did not answer: leave the old result and ask again tomorrow
        events = merge(restatements(facts['diluted_shares'], facts['eps_diluted']))
        # What each filing in our table has to be multiplied by
        f = {}
        for (p, m), acc in accn.get(cik, {}).items():
            day = filed.get(acc)
            if day:
                k = factor(events, day)
                if k != 1.0:
                    f[acc] = k                            # None: a filing inside the window, settled by its neighbours below
            elif acc and events:
                year = 2000 + int(acc.split('-')[1])
                k = factor(events, f'{year}-12-31') if factor(events, f'{year}-01-01') == factor(events, f'{year}-12-31') else None
                if k != 1.0:
                    f[acc] = k
        for ev in events:                                 # the day, where the company told it in its data
            days = sorted(e for k, e, _ in told if ratio_of(k) and (abs(k / ev[0] - 1) < 0.01 or abs(k * ev[0] - 1) < 0.01) and ev[1] <= e <= ev[2])
            ev.append(days[-1] if days else None)
        cache[key] = {'sig': sig, 'asked': today.isoformat(), 'events': events, 'f': f, 'told': sorted({(round(k, 4), e) for k, e, _ in told})[-6:]}
        if asked % 200 == 0:
            log('splits: asked the SEC about', asked, 'companies')
            save()
    save()

    # Apply
    changed, notes, left, years = [], {}, [], {}
    for cik, rows in data.items():
        got = cache.get(str(cik))
        if got and got['events']:
            f, k_of = got['f'], {}
            order = sorted(rows, reverse=True)
            for (p, m), acc in accn[cik].items():
                k_of[(p, m)] = f.get(acc, 1.0)            # None: inside a window, settled below by the next year's count
            size = {}
            for p in order:
                for m in SHARES + PER_SHARE:
                    if (p, m) not in k_of:
                        continue
                    k = k_of[(p, m)]
                    if k is None:
                        near = next((size[q] for q in order if q > p and q in size and len(q) == len(p)), None)
                        own = rows[p].get('diluted_shares')
                        opts = {1.0}
                        for ev in got['events']:
                            opts |= {o * ev[0] for o in opts}
                        k = min(opts, key=lambda o: max(own * o / near, near / (own * o))) if own and near else 1.0
                    k_of[(p, m)] = k
                    if m == 'diluted_shares':
                        size[p] = rows[p][m] * k
            hit = False
            for (p, m), k in k_of.items():
                if k == 1.0:
                    continue
                v, n, s = rows[p][m], rows[p].get('net_income'), rows[p].get('diluted_shares')
                if m in SHARES:
                    new = v * k
                elif m == 'eps_diluted' and n and s and abs(n / s - v) <= 0.0055 and k_of.get((p, 'diluted_shares')) == k:
                    new = round(n / (s * k), 4)           # more exact than dividing a figure rounded to the cent
                else:
                    new = round(v / k, 6)
                changed.append((new, cik, p, m))
                hit = True
                if m in SHARES and len(p) == 6:
                    years.setdefault(cik, {})[int(p[2:])] = k
            for (p, m), k in k_of.items():
                if k != 1.0 and m != 'dps':
                    rows[p][m] = next(c[0] for c in reversed(changed) if c[1:] == (cik, p, m))
            if hit:
                notes[cik] = [[ev[0], ev[1], ev[2], ev[4] if len(ev) > 4 else None] for ev in got['events']]
        for a, b, r in jumps(rows):                       # still a step that looks like a split: nobody restated it
            big = r if r > 1 else 1 / max(r, 1e-6)
            r0, r1 = rows[a].get('revenue'), rows[b].get('revenue')
            grew = r1 / r0 if r0 and r1 and r0 > 0 and len(a) == len(b) else None
            if len(a) == len(b) == 6 and ratio_of(big, 0.08) and not (grew and grew > 1.35):
                left.append((who.get(cik, ('?', 0))[1], who.get(cik, ('?', 0))[0], a, b, r))
    with conn.cursor() as cur:
        cur.execute('create temp table _s (val numeric, cik int, period text, metric text) on commit drop')
        with cur.copy('copy _s from stdin') as cp:
            for row in changed:
                cp.write_row(row)
        cur.execute('update fv set val = _s.val from _s where fv.cik = _s.cik and fv.period = _s.period and fv.metric = _s.metric')
        cur.execute("""update company_latest l set eps_diluted = f.val from fv f
                       where f.cik = l.cik and f.period = l.fy_period and f.metric = 'eps_diluted' and l.eps_diluted is distinct from f.val""")
        latest = cur.rowcount
        cur.execute("""update dividend_years d set adj_dps = round(f.val, 5) from fv f
                       where f.cik = d.cik and f.metric = 'dps' and f.period = 'CY' || d.year and (f.cik, f.period) in (select cik, period from _s where metric = 'dps')""")
    conn.commit()
    left.sort(reverse=True)
    return {'asked': asked, 'companies': len(notes), 'figures': len(changed), 'latest_eps': latest, 'notes': notes, 'left': left, 'years': years}
