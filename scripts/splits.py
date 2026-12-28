"""Stock splits: put every per-share figure of a company on today's share basis, once, at the source.

A figure stays in the SEC data as it was in the last filing that printed it. A 10-K prints three years, so a split leaves
every older year on the old basis for good (NVIDIA, 10 for 1 in June 2024: fiscal 2022 kept 2.54 billion shares and $3.85).

How a split is proved: the same period is printed again in a later filing with the new share count. NVIDIA's fiscal 2023 was
$1.74 a share in the 10-K of February 2024 and $0.17 in the one of February 2025: 10 for 1, between those two dates. Every
figure last printed before that window is then divided (or, for share counts, multiplied) by 10.

The result per company is kept in R2 (fin/splits.json); the SEC is asked again only when the share count jumps in a new place.
"""
import datetime as dt
import math

PER_SHARE = ('eps_diluted', 'dps')
SHARES = ('diluted_shares',)
JUMP = 1.3            # a change in the share count from one year to the next that is worth asking the SEC about
VERSION = 7           # raise it when the rules below change, so that every company is looked up again
RETRY_DAYS = 45       # ask again about a jump that no filing explained
ODD = (1.25, 4 / 3, 1.5, 1.6, 5 / 3, 1.75, 2.5, 3.5, 7.5, 12.5)


# Looked at and right as filed: AMC's diluted profit of 2018 leaves out a gain that its net income includes.
FINE = {('AMC', 'CY2018')}
# Companies whose share counts the SEC does not serve filing by filing: (new shares per old one, day), checked against the news of the day.
BY_HAND = {1144967: [(2, '2019-09-19'), (2, '2025-08-26')]}   # HDFC Bank: 2-for-1 split (Business Standard, 25 July 2019), 1:1 bonus (Business Standard, 26 August 2025)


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
            both = a in e and b in e
            if both and not same_eps(e[a], e[b], k):
                continue                                  # the count changed but earnings per share did not: a units slip, not a split
            found += [(k, a, b)] * (2 if both and max(abs(e[a]), abs(e[b])) >= 0.1 else 1)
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
    """Today's shares for one share in a filing of that day. None if the day falls inside a window without a known date."""
    f = 1.0
    for k, a, b, _, day in events:
        if filed <= a or (day and filed < b and filed < day):
            f *= k
        elif filed < b and not day:
            return None
    return f


def printed(shares):
    """{filing day: share count of the newest and shortest period it prints}"""
    own = {}
    for s, e, v, filed in shares:
        if v > 0 and (filed not in own or (e, s) > own[filed][0]):
            own[filed] = ((e, s), v)
    return {d: v for d, (_, v) in own.items()}


def tighten(events, shares):
    """Place the filings inside each window by the share count they print themselves: near the old count, or near k times it."""
    own = printed(shares)
    for ev in events:
        k, a, b = ev[:3]
        if a not in own:
            continue
        old, last = own[a], a
        for d in sorted(f for f in own if a < f < b):
            c = own[d]
            if abs(math.log(c / old)) <= abs(math.log(c / (old * k))):
                last = d
            else:
                b = d
                break
        ev[1], ev[2] = last, b
    return events


def simple(events):
    """Drop a step that is two others in one: Copart split 2 for 1 in 2022 and again in 2023, and some periods show only the 4."""
    def double(e):
        near = [x for x in events if x is not e and max(x[1], e[1]) < min(x[2], e[2])]
        return any(abs(x[0] * y[0] / e[0] - 1) < 0.01 for i, x in enumerate(near) for y in near[i + 1:])
    return [e for e in events if not double(e)]


USUAL = (1.5, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 50)


def dated(events, told, stepped=()):
    """Add the day of each split where the company gives it, and drop what is too thin.

    Seen for one period only (n of 1 or 2), a split needs the company's word, or a usual ratio together with either a matching
    change in earnings per share (n of 2) or the same step between two years of our table (stepped)."""
    out = []
    for k, a, b, n in events:
        same = lambda v: ratio_of(v, 0.02) and (abs(v / k - 1) < 0.02 or abs(v * k - 1) < 0.02)  # noqa: E731
        days = sorted(d for v, d, _ in told if same(v) and a <= d <= b)
        usual = any(abs(max(k, 1 / k) / u - 1) < 0.01 for u in USUAL)
        if n > 2 or days or (usual and (n == 2 or any(abs(r / k - 1) < 0.08 for r in stepped))) or any(same(v) and abs(int(d[:4]) - int(b[:4])) <= 1 for v, d, _ in told):
            out.append([k, a, b, n, days[-1] if days else None])
    return out


def told_only(events, told, shares):
    """Splits the company names that hide behind another one: two 3-for-2 splits within a year are printed as one step of 2.25.

    Each is added if the restated counts across its day then fit. Returns (events, those that could not be placed)."""
    pairs, by = [], {}
    for s, e, v, filed in shares:
        if v:
            by.setdefault((s, e), {})[filed] = v
    for seen in by.values():
        d = sorted(seen)
        pairs += [(seen[b] / seen[a], a, b) for a, b in zip(d, d[1:]) if seen[a] != seen[b]]
    filings = sorted({f for *_, f in shares})
    days = {}
    for v, d, _ in told:                                  # the announcement and the day itself are both tagged: keep the last of a cluster
        k = ratio_of(v, 0.02)
        if k:
            days.setdefault(round(k, 3), set()).add(d)
    left = []
    gap = lambda x, y: abs((dt.date.fromisoformat(x) - dt.date.fromisoformat(y)).days)  # noqa: E731
    for k, ds in days.items():
        group = []
        for d in sorted(ds):
            if group and gap(group[-1], d) <= 75:
                group[-1] = d
            else:
                group.append(d)
        for d in group:
            near = [gap(ev[4] or ev[2], d) for ev in events if abs(ev[0] / k - 1) < 0.02 or abs(ev[0] * k - 1) < 0.02]
            if near and min(near) <= 30:
                continue
            before, after = [f for f in filings if f < d], [f for f in filings if f >= d]
            if not before or not after:
                continue
            for way in (k, 1 / k):
                add = [way, before[-1], after[0], 0, d]
                fits = 0
                for r, a, b in pairs:
                    if a < d <= b:
                        want = way
                        for ev in events:
                            if a < (ev[4] or ev[2]) <= b:
                                want *= ev[0]
                        fits += abs(r / want - 1) < 0.01
                if fits >= 2:
                    events = sorted([*events, [*add[:3], fits, d]], key=lambda ev: ev[1])
                    break
            else:
                if not near or min(near) > 400:           # many companies repeat the ratio at every quarter-end of the next year
                    left.append([k, d])
    return events, left


def steps(rows):
    """{(year, next year): ratio} where both the reported count and the one behind earnings per share step alike."""
    out = {}
    for p, q in rows.items():
        nxt = rows.get(f'CY{int(p[2:]) + 1}') if len(p) == 6 else None
        if not nxt:
            continue
        r = [nxt[m] / q[m] if q.get(m) and nxt.get(m) else None for m in ('diluted_shares',)]
        own = [x['net_income'] / x['eps_diluted'] if x.get('net_income') and abs(x.get('eps_diluted') or 0) >= 0.05 and x['net_income'] * x['eps_diluted'] > 0 else None for x in (q, nxt)]
        o = own[1] / own[0] if own[0] and own[1] else None
        if r[0] and o and abs(r[0] / o - 1) > 0.15:
            continue
        v = r[0] or o
        if v and not 1 / JUMP < v < JUMP:
            out[(p, f'CY{int(p[2:]) + 1}')] = v
    return out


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


def shares_of(q):
    n, e = q.get('net_income'), q.get('eps_diluted')
    return q.get('diluted_shares') or (n / e if n and e and abs(e) >= 0.05 and n * e > 0 else None)


def rough(rows):
    """How much the share count jumps about from year to year."""
    line = [abs(shares_of(rows[p])) for p in sorted(p for p in rows if len(p) == 6 and shares_of(rows[p]))]
    return sum(abs(math.log(b / a)) for a, b in zip(line, line[1:]))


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
        if have and have.get('v') == VERSION and have['sig'] == sig and (have['events'] or (today - dt.date.fromisoformat(have['asked'])).days < RETRY_DAYS):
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
                units = r.json().get('units', {})
                for unit in [units['USD/shares']] if 'USD/shares' in units else units.values():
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
        events = dated(tighten(simple(merge(restatements(facts['diluted_shares'], facts['eps_diluted']))), facts['diluted_shares']), told, steps(rows).values())
        events, unplaced = told_only(events, told, facts['diluted_shares'])
        # A split no filing prints twice, but that the company names: the step between two years, with the ratio it gives
        for (a, b), r in steps(rows).items():
            fa, fb = (max((filed[x] for x in [accn[cik].get((q, m)) for m in ('diluted_shares', 'eps_diluted')] if x in filed), default=None) for q in (a, b))
            for v, d, _ in told:
                k = next((k for k in (ratio_of(v, 0.02), 1 / ratio_of(v, 0.02) if ratio_of(v, 0.02) else None) if k and abs(r / k - 1) < 0.12), None)
                if k and fa and fb and fa < d <= fb and not any(abs(ev[0] / k - 1) < 0.02 and max(ev[1], fa) < min(ev[2], fb) for ev in events):
                    events.append([k, fa, fb, 0, d])
        if cik in BY_HAND:
            events, unplaced = [[k, d, d, 9, d] for k, d in BY_HAND[cik]], []
        events.sort(key=lambda ev: ev[1])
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
        own = printed(facts['diluted_shares'])
        cache[key] = {'sig': sig, 'now': own[max(own)] if own else None, 'asked': today.isoformat(), 'events': events, 'f': f, 'told': sorted({(round(k, 4), e) for k, e, _ in told}, key=lambda x: x[1])[-12:], 'open': unplaced, 'v': VERSION}
        if asked % 200 == 0:
            log('splits: asked the SEC about', asked, 'companies')
            save()
    save()

    # Apply
    changed, notes, left, years, refused, mixed = [], {}, [], {}, [], []
    for cik, rows in data.items():
        got = cache.get(str(cik)) if jumps(rows) else None
        if got and got['events']:
            f, k_of = got['f'], {}
            for (p, m), acc in accn[cik].items():
                k_of[(p, m)] = f.get(acc, 1.0)            # None: inside a window, settled below by the next year's count
            when = lambda p: int(p[2:6]) + (int(p[7]) / 4 if len(p) == 8 else 1)  # noqa: E731
            def said(p, m):                               # the share count that this one figure stands for
                q = rows[p]
                if m == 'eps_diluted':
                    n, e = q.get('net_income'), q[m]
                    return n / e if n and abs(e) >= 0.05 and n * e > 0 else None
                return q[m] if m in SHARES and q[m] > 0 else None
            opts = {1.0}
            for ev in got['events']:
                opts |= {o * ev[0] for o in opts}
            size, open_ = {}, {}
            for (p, m), k in sorted(k_of.items(), key=lambda x: x[0][1] not in SHARES):
                if k is None:
                    open_.setdefault(accn[cik][(p, m)], []).append((p, m))
                elif said(p, m):
                    size.setdefault(p, said(p, m) * k)
            # A filing prints everything on one basis: pick the one that fits the counts of the years it is next to
            for acc, facts_ in sorted(open_.items(), key=lambda x: max(when(p) for p, _ in x[1]), reverse=True):
                off = dict.fromkeys(opts, 0.0)
                for p, m in facts_:
                    near = p if p in size else min((q for q in size if when(q) > when(p)), key=when, default=None) or max(size, key=when, default=None)
                    ref, own = size[near] if near else got.get('now'), said(p, m)
                    if own and ref:
                        for o in off:
                            off[o] += abs(math.log(own * o / ref))
                k = min(sorted(off, key=lambda o: abs(math.log(o))), key=off.get)
                for p, m in facts_:
                    k_of[(p, m)] = k
                    if said(p, m):
                        size.setdefault(p, said(p, m) * k)
            hit, before, mark = False, rough(rows), len(changed)
            raw = {p: dict(q) for p, q in rows.items()}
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
            gain = before - rough(rows)
            last = max((p for p in rows if len(p) == 6 and shares_of(rows[p])), default=None)
            if last and got.get('now'):                   # a split after the last annual report moves every year alike: compare with today's count
                gain += abs(math.log(got['now'] / abs(shares_of(raw[last])))) - abs(math.log(got['now'] / abs(shares_of(rows[last]))))
            thin = any(ev[3] < 6 and not ev[4] for ev in got['events'])
            if hit and thin and gain < 0.05:
                rows.update(raw)                          # no better than before: leave the figures as filed and say so
                del changed[mark:]
                years.pop(cik, None)
                refused.append((who.get(cik, ('?', 0))[1], who.get(cik, ('?', 0))[0], round(gain, 2), [[round(ev[0], 3), ev[1], ev[2]] for ev in got['events']]))
            elif hit:
                notes[cik] = [[ev[0], ev[1], ev[2], ev[4]] for ev in got['events']]
        t, rev = who.get(cik, ('?', 0))
        for p, q in rows.items() if cik in notes else ():  # shares and earnings per share of one year on two bases (years a split came after; preferred dividends also pull the two apart)
            n, e, c = q.get('net_income'), q.get('eps_diluted'), q.get('diluted_shares')
            if (t, p) not in FINE and len(p) == 6 and n and e and c and abs(e) >= 0.1 and n * e > 0 and any(abs(n / e / c / r - 1) < 0.06 for ev in got['events'] if int(p[2:]) <= int(ev[2][:4]) <= int(p[2:]) + 4 for r in (ev[0], 1 / ev[0])):
                mixed.append((rev, t, p, round(n / e / c, 2)))
        for k, d in (cache.get(str(cik)) or {}).get('open', []) if jumps(rows) else []:
            for (a, b), r in steps(rows).items():         # named by the company, not placed, and the years around it still step like it
                if int(a[2:]) <= int(d[:4]) <= int(b[2:]) + 1 and min(abs(r / k - 1), abs(r * k - 1)) < 0.12:
                    left.append((rev, t, d, k, f'{a}-{b}'))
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
        cur.execute('update dividend_stats s set dps = d.adj_dps from dividend_years d where d.cik = s.cik and d.year = s.last_year and d.adj_dps is not null')
    conn.commit()
    left.sort(key=lambda x: -x[0])
    return {'asked': asked, 'companies': len(notes), 'figures': len(changed), 'latest_eps': latest, 'notes': notes, 'left': left, 'years': years, 'refused': sorted(refused, key=lambda x: -x[0]), 'mixed': sorted(mixed, key=lambda x: -x[0])}


# Splits everyone knows. The share count of these companies must not step between the two years; if it does, nothing is published.
KNOWN = [('NVDA', 'CY2021', 'CY2022'), ('NVDA', 'CY2018', 'CY2019'), ('AAPL', 'CY2018', 'CY2019'), ('AMZN', 'CY2019', 'CY2020'), ('TSLA', 'CY2021', 'CY2022'),
         ('WMT', 'CY2020', 'CY2021'), ('AVGO', 'CY2020', 'CY2021'), ('CMG', 'CY2021', 'CY2022'), ('GE', 'CY2018', 'CY2019'), ('NFLX', 'CY2021', 'CY2022')]


def self_check(conn):
    """Known companies whose share count still steps: [] when all is well."""
    bad, seen = [], 0
    with conn.cursor() as cur:
        for t, a, b in KNOWN:
            cur.execute("""select max(val) filter (where period = %s), max(val) filter (where period = %s) from fv join companies c using (cik)
                           where c.ticker = %s and metric = 'diluted_shares'""", (a, b, t))
            x, y = cur.fetchone()
            seen += bool(x and y)
            if x and y and not 0.8 < float(y) / float(x) < 1.25:
                bad.append(f'{t} {a}-{b}: {x} -> {y}')
    return bad if seen >= 6 else [*bad, f'only {seen} of {len(KNOWN)} known companies have figures']
