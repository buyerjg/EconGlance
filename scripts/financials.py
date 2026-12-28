"""Company financials pipeline: SEC XBRL frames -> local Postgres -> Supabase (small tables) + Cloudflare R2 (history).

Replaces the in-database jobs briefing.refresh_financials() and briefing.rebuild_dividends() so the large raw
fact table (fin_raw) no longer has to live in Supabase's 500 MB database.

Each run:
  1. creates the schema in a throwaway Postgres (GitHub Actions service container) from scripts/fin_schema.sql
  2. loads companies / tags / flagged facts from Supabase, and the raw facts from R2 (or Supabase on the first run)
  3. fetches the latest SEC frames, checks suspect annual figures against the 10-K, rebuilds the derived tables
  4. --publish: writes company_latest, dividend_years, dividend_stats and fin_bad to Supabase, and to R2:
       fin/raw.csv.gz (the full raw table), fin/company/<cik>.json (history per company), fin/manifest.json
     without --publish: writes everything to ./out and compares with what Supabase has now.

Env: SUPABASE_URL, SUPABASE_SECRET_KEY, PGURL; for R2: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.
"""
import argparse, csv, datetime as dt, gzip, hashlib, io, json, os, subprocess, sys, time
import psycopg
import requests

import splits

UA = {'User-Agent': 'EconGlance research econglance@outlook.com'}
OUT = 'out'


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


# ---------- Supabase ----------
def _clean(v):
    # JSON has no NaN/Infinity; PostgREST rejects them with 400.
    if isinstance(v, float) and (v != v or v in (float('inf'), float('-inf'))):
        return None
    if isinstance(v, dict):
        return {k: _clean(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [_clean(x) for x in v]
    if hasattr(v, 'item') and not isinstance(v, (str, bytes)):
        try:
            return _clean(v.item())
        except Exception:  # noqa: BLE001
            return v
    return v


def rpc(fn, payload, timeout=300):
    url = os.environ['SUPABASE_URL'].rstrip('/') + f'/rest/v1/rpc/{fn}'
    key = os.environ['SUPABASE_SECRET_KEY']
    for attempt in range(4):
        body = json.dumps(_clean(payload), default=str, allow_nan=False)
        r = requests.post(url, data=body, headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'}, timeout=timeout)
        if r.status_code < 500:
            if r.status_code >= 400:
                log('Supabase error', r.status_code, r.text[:500])
            r.raise_for_status()
            try:
                return r.json()
            except ValueError:  # a cut-off response body; ask again
                log('Supabase', fn, 'incomplete response, retrying')
        time.sleep(5 * (attempt + 1))
    r.raise_for_status()


# ---------- R2 (S3-compatible) ----------
def r2():
    if not all(os.environ.get(k) for k in ('R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET')):
        return None
    import boto3
    s3 = boto3.client('s3', endpoint_url=f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
                      aws_access_key_id=os.environ['R2_ACCESS_KEY_ID'], aws_secret_access_key=os.environ['R2_SECRET_ACCESS_KEY'], region_name='auto')
    return s3, os.environ['R2_BUCKET']


def r2_get(r, key):
    s3, b = r
    try:
        return s3.get_object(Bucket=b, Key=key)['Body'].read()
    except s3.exceptions.NoSuchKey:
        return None
    except Exception as err:  # noqa: BLE001
        if 'NoSuchKey' in str(err) or '404' in str(err):
            return None
        raise


def r2_put(r, key, body, ctype):
    s3, b = r
    s3.put_object(Bucket=b, Key=key, Body=body, ContentType=ctype, CacheControl='public, max-age=3600')


# ---------- SEC ----------
_last = [0.0]


def sec(url):
    wait = 0.12 - (time.time() - _last[0])
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.time()
    for attempt in range(4):
        resp = requests.get(url, headers=UA, timeout=120)
        if resp.status_code in (429, 503):
            time.sleep(10 * (attempt + 1))
            continue
        return resp
    return resp


def periods(t, today):
    """Same periods as briefing.refresh_financials()."""
    y = today.year
    if t['kind'] == 'duration':
        out = [f'CY{y - 1}', f'CY{y}']
        if t['quarterly']:
            q0 = dt.date(today.year, 3 * ((today.month - 1) // 3) + 1, 1)
            for k in (9, 6, 3):
                m = q0.month - k
                yy = q0.year + (m - 1) // 12
                mm = (m - 1) % 12 + 1
                out.append(f'CY{yy}Q{(mm - 1) // 3 + 1}')
        return out
    q0 = dt.date(today.year, 3 * ((today.month - 1) // 3) + 1, 1)
    ends = [dt.date(y - 1, 12, 31), q0 - dt.timedelta(days=1)]
    m = q0.month - 3
    yy, mm = (q0.year, m) if m >= 1 else (q0.year - 1, m + 12)
    ends.append(dt.date(yy, mm, 1) - dt.timedelta(days=1))
    return sorted({f'CY{d.year}Q{(d.month - 1) // 3 + 1}I' for d in ends})


# Companies that moved to a new SEC registrant (holding-company reorganization): old CIK -> new CIK.
# The old registrant's facts are stored under the new CIK, so the history stays in one place.
MOVED = {34088: 2115436}  # Exxon Mobil Corp -> ExxonMobil Holdings Corp


def carry_over(conn, tags):
    """Copy the old registrant's history to the new CIK, once (facts carry the same period names as frames)."""
    out = {}
    by_tag = {(t['taxonomy'], t['tag']): t for t in tags}
    for old, new in MOVED.items():
        with conn.cursor() as cur:
            cur.execute("select count(distinct period) from fin_raw where cik = %s and period ~ '^CY[0-9]{4}$'", (new,))
            if cur.fetchone()[0] >= 5:
                continue
        resp = sec(f'https://data.sec.gov/api/xbrl/companyfacts/CIK{old:010d}.json')
        if resp.status_code != 200:
            out[new] = f'http {resp.status_code}'
            continue
        n = 0
        facts = resp.json()['facts']
        with conn.cursor() as cur:
            for (tax, tag), t in by_tag.items():
                for f in facts.get(tax, {}).get(tag, {}).get('units', {}).get(t['uom'].replace('-per-', '/'), []):
                    if f.get('frame'):
                        cur.execute("""insert into fin_raw (cik, tag, period, start_date, end_date, val, accn, fetched_at)
                                       values (%s,%s,%s,%s,%s,%s,%s,now()) on conflict do nothing""",
                                    (new, tag, f['frame'], f.get('start'), f['end'], f['val'], f.get('accn')))
                        n += cur.rowcount
        conn.commit()
        out[new] = n
    return out


def fetch_frames(conn, tags, today):
    n = 0
    with conn.cursor() as cur:
        cur.execute('select cik from companies where in_universe')
        universe = {r[0] for r in cur.fetchall()}
    for t in tags:
        for p in periods(t, today):
            url = f"https://data.sec.gov/api/xbrl/frames/{t['taxonomy']}/{t['tag']}/{t['uom']}/{p}.json"
            resp = sec(url)
            if resp.status_code == 404:
                continue
            if resp.status_code != 200:
                log('SEC', t['tag'], p, resp.status_code)
                continue
            data = {}
            for d in resp.json().get('data', []):
                cik = MOVED.get(d.get('cik'), d.get('cik'))
                if cik in universe and (cik not in data or d['cik'] == cik):  # the new registrant's own figure wins
                    data[cik] = (cik, t['tag'], p, d.get('start'), d.get('end'), d.get('val'), d.get('accn'))
            rows = list(data.values())
            if not rows:
                continue
            with conn.cursor() as cur:
                cur.execute('create temp table if not exists _f (cik int, tag text, period text, start_date date, end_date date, val numeric, accn text) on commit drop')
                cur.execute('truncate _f')
                with cur.copy('copy _f from stdin') as cp:
                    for r in rows:
                        cp.write_row(r)
                cur.execute('''insert into fin_raw (cik, tag, period, start_date, end_date, val, accn, fetched_at)
                    select cik, tag, period, start_date, end_date, val, accn, now() from _f
                    on conflict (cik, tag, period) do update set start_date = excluded.start_date, end_date = excluded.end_date,
                      val = excluded.val, accn = excluded.accn, fetched_at = now(), repaired = null
                    where fin_raw.accn is distinct from excluded.accn''')
                n += cur.rowcount
            conn.commit()
    return n


# Filings that print another company's accounts under the filer's name, so that the SEC's latest figure is not its own.
# Found by the share count: Amcor's 8-K of April 2025 carries the accounts of Berry Global, which it bought.
NOT_OWN = ['0001104659-25-041417']


def repair(conn, tags, limit=200):
    """Python version of briefing.repair_annual() for each suspect from suspects()."""
    by_tag = {t['tag']: t for t in tags}
    out = {}
    with conn.cursor() as cur:
        cur.execute('select s.cik, s.tag, s.period, r.val, r.end_date from suspects(%s) s join fin_raw r using (cik, tag, period)', (limit,))
        todo = cur.fetchall()
        # The filer's own year-end that year, counted from its last year of its own
        cur.execute("""select r.cik, r.tag, r.period, r.val, (o.end_date + make_interval(years => substr(r.period, 3)::int - substr(o.period, 3)::int))::date
                       from fin_raw r cross join lateral (select period, end_date from fin_raw x where x.cik = r.cik and x.period ~ '^CY[0-9]{4}$' and x.start_date is not null
                         and x.accn <> all(%s) and x.period < r.period order by x.period desc limit 1) o
                       where r.accn = any(%s) and r.period ~ '^CY[0-9]{4}$'""", (NOT_OWN, NOT_OWN))
        own = cur.fetchall()
        todo = [t for t in todo if t[:3] not in {x[:3] for x in own}] + own
    for cik, tag, period, val, end in todo:
        t = by_tag[tag]
        resp = sec(f"https://data.sec.gov/api/xbrl/companyconcept/CIK{cik:010d}/{t['taxonomy']}/{tag}.json")
        if resp.status_code != 200:
            res = f'http {resp.status_code}'
        else:
            facts = [x for x in resp.json().get('units', {}).get(t['uom'], [])
                     if x.get('form') in ('10-K', '10-K/A', '20-F', '20-F/A', '40-F', '10-KT') and x.get('fp') == 'FY'
                     and x.get('start') and abs((dt.date.fromisoformat(x['end']) - end).days) <= 10
                     and 340 <= (dt.date.fromisoformat(x['end']) - dt.date.fromisoformat(x['start'])).days <= 380]
            facts.sort(key=lambda x: x.get('filed', ''), reverse=True)
            with conn.cursor() as cur:
                if not facts:
                    cur.execute("insert into fin_bad values (%s,%s,%s,'auto:suspect, no 10-K fact') on conflict do nothing", (cik, tag, period))
                    cur.execute("update fin_raw set repaired = 'flagged: no 10-K fact' where cik=%s and tag=%s and period=%s", (cik, tag, period))
                    res = 'flagged'
                elif float(facts[0]['val']) == float(val):
                    cur.execute("update fin_raw set repaired = 'verified against 10-K' where cik=%s and tag=%s and period=%s", (cik, tag, period))
                    res = 'ok'
                else:
                    f = facts[0]
                    cur.execute('''update fin_raw set val=%s, start_date=%s, end_date=%s, accn=%s, repaired=%s
                                   where cik=%s and tag=%s and period=%s''',
                                (f['val'], f['start'], f['end'], f.get('accn'), f'frame {val} replaced by 10-K value', cik, tag, period))
                    res = 'repaired'
            conn.commit()
        out[res] = out.get(res, 0) + 1
    return out


def fix_units(conn):
    """Net income and share counts that a filing tags in thousands or millions without saying so (FedEx: a profit of $4,433).

    A figure is scaled up only when earnings per share and the company's usual share count both confirm it."""
    with conn.cursor() as cur:
        cur.execute("""create temp table _u on commit drop as
            select cik, period, max(val) filter (where metric = 'net_income') ni, max(tag) filter (where metric = 'net_income') ni_tag,
              max(val) filter (where metric = 'diluted_shares') sh, max(tag) filter (where metric = 'diluted_shares') sh_tag,
              max(val) filter (where metric = 'eps_diluted') eps, max(val) filter (where metric = 'revenue') rev
            from fin_metrics where metric in ('net_income', 'diluted_shares', 'eps_diluted', 'revenue') and period ~ '^CY[0-9]{4}(Q[0-9])?$' group by cik, period""")
        cur.execute("""create temp table _fix on commit drop as
            with ref as (select cik, percentile_cont(0.5) within group (order by sh) med from _u where sh > 0 group by cik having count(*) >= 3),
            x as (select u.*, r.med::numeric med, k.k, ni / eps own, (rev is null or abs(ni) < 0.002 * abs(rev)) tiny
                  from _u u join ref r using (cik) cross join (values (1000::numeric), (1000000)) k(k)
                  where abs(eps) >= 0.05 and ni * eps > 0)
            select cik, period, k, ni_tag, sh_tag,
              tiny and own * k / med between 0.2 and 5 and (sh is null or own / sh < 1.6) fix_ni,
              sh > 0 and (sh * k / med between 0.2 and 5 and (own / (sh * k) between 0.6 and 1.6 or (tiny and own / sh between 0.6 and 1.6))
                or not tiny and own / (sh * k) between 0.9 and 1.1) fix_sh   -- Dillard's: most years are in thousands, so the usual count is no guide
            from x""")
        n = []
        for tag, flag in (('ni_tag', 'fix_ni'), ('sh_tag', 'fix_sh')):
            cur.execute(f"""update fin_raw r set val = r.val * f.k, repaired = 'unit x' || f.k from _fix f
                where f.{flag} and r.cik = f.cik and r.period = f.period and r.tag = f.{tag}""")
            n.append(cur.rowcount)
        # No earnings per share to compare with: a year a thousand times smaller than its neighbours (ConocoPhillips, 2018)
        cur.execute("""update fin_raw r set val = r.val * x.k, repaired = 'unit x' || x.k from (
              select m.cik, m.period, m.tag, k.k, m.val * k.k / p.val lo, m.val * k.k / n.val hi
              from fin_metrics m cross join (values (1000::numeric), (1000000)) k(k)
              left join fin_metrics p on p.cik = m.cik and p.metric = m.metric and p.period = 'CY' || (substr(m.period, 3)::int - 1)
              join fin_metrics n on n.cik = m.cik and n.metric = m.metric and n.period = 'CY' || (substr(m.period, 3)::int + 1)
              where m.metric = 'diluted_shares' and m.period ~ '^CY[0-9]{4}$' and m.val > 0 and n.val > 0) x
            where coalesce(x.lo, 1) between 0.7 and 1.4 and x.hi between 0.7 and 1.4 and r.cik = x.cik and r.period = x.period and r.tag = x.tag
            returning r.cik, r.period""")
        n[1] += cur.rowcount
        log('units fixed by the years around:', cur.fetchall())
        cur.execute("""select string_agg(c.ticker || ' ' || f.period || case when fix_ni then ' ni' else '' end || case when fix_sh then ' sh' else '' end || ' x' || k, ', ' order by f.period desc, c.ticker)
            from _fix f join companies c using (cik) where fix_ni or fix_sh""")
        log('units fixed:', cur.fetchone()[0])
    conn.commit()
    return {'net_income': n[0], 'shares': n[1]}


# ---------- load / dump ----------
RAW_COLS = ['cik', 'tag', 'period', 'start_date', 'end_date', 'val', 'accn', 'fetched_at', 'repaired']


def load_raw_rows(conn, rows):
    with conn.cursor() as cur, cur.copy(f"copy fin_raw ({','.join(RAW_COLS)}) from stdin") as cp:
        for r in rows:
            cp.write_row(r)
    conn.commit()


def load_raw_from_supabase(conn):
    after, total = 0, 0
    while True:
        x = rpc('tt_fin_export', {'p_what': 'raw', 'p_after': after, 'p_ciks': 150})
        rows = x.get('rows') or []
        if not rows:
            break
        load_raw_rows(conn, rows)
        total += len(rows)
        after = x['last']
        log('raw from Supabase', total)
    return total


def load_raw_from_csv(conn, data):
    text = gzip.decompress(data).decode()
    with conn.cursor() as cur, cur.copy(f"copy fin_raw ({','.join(RAW_COLS)}) from stdin with (format csv, header true)") as cp:
        cp.write(text)
    conn.commit()
    with conn.cursor() as cur:
        cur.execute('select count(*) from fin_raw')
        return cur.fetchone()[0]


def dump_raw_csv(conn):
    buf = io.BytesIO()
    with conn.cursor() as cur, cur.copy(f"copy (select {','.join(RAW_COLS)} from fin_raw order by cik, tag, period) to stdout with (format csv, header true)") as cp:
        with gzip.GzipFile(fileobj=buf, mode='wb', mtime=0) as gz:
            for chunk in cp:
                gz.write(chunk)
    return buf.getvalue()


def table_json(conn, name):
    with conn.cursor() as cur:
        cur.execute(f'select coalesce(json_agg(t), \'[]\') from {name} t')
        return cur.fetchone()[0]


def load_ref(conn):
    comps, tags, bad = rpc('tt_fin_export', {'p_what': 'companies'}), rpc('tt_fin_export', {'p_what': 'tags'}), rpc('tt_fin_export', {'p_what': 'bad'})
    with conn.cursor() as cur:
        with cur.copy('copy companies (cik, ticker, tickers, name, exchange, list_order, in_universe, updated_at, kind) from stdin') as cp:
            for c in comps:
                cp.write_row((c['cik'], c['ticker'], c.get('tickers'), c['name'], c.get('exchange'), c.get('list_order'), c.get('in_universe'), c.get('updated_at'), c.get('kind')))
        for t in tags:
            cur.execute('insert into fin_tags values (%s,%s,%s,%s,%s,%s,%s)', (t['taxonomy'], t['tag'], t['uom'], t['metric'], t['priority'], t['kind'], t['quarterly']))
        for b in bad:
            cur.execute('insert into fin_bad values (%s,%s,%s,%s) on conflict do nothing', (b['cik'], b['tag'], b['period'], b['reason']))
    conn.commit()
    log('reference', len(comps), 'companies', len(tags), 'tags', len(bad), 'flagged facts')
    return tags


# ---------- Graham screen ----------
SPLITS = (1.5, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 40, 50)


def split_factor(ratio, rev_ratio):
    """Forward (or reverse) split implied by a jump in the diluted share count, else 1.

    Splits that a later filing proves are already taken out of fv (scripts/splits.py). This guess is for the few that none
    does. A jump close to a usual split ratio counts only if revenue did not jump too (which would point to a merger)."""
    if ratio is None or ratio <= 0:
        return 1.0
    big = ratio if ratio > 1 else 1 / ratio
    if big < 1.4 or (rev_ratio and rev_ratio > 1.35):
        return 1.0
    best = min(SPLITS, key=lambda x: abs(big / x - 1))
    if abs(big / best - 1) > 0.08:
        return 1.0
    return best if ratio > 1 else 1 / best


# Ordinary shares behind one US-traded ADS, where it is not one. Filings count ordinary shares; the prices we use are per ADS.
ADS = {'ATHM': 4, 'BABA': 8, 'BZ': 2, 'BZUN': 3, 'DQ': 5, 'EDU': 10, 'FINV': 5, 'FUTU': 8, 'HCM': 5, 'HDB': 3, 'HTHT': 10, 'JD': 2, 'JFIN': 4, 'LI': 2, 'LX': 2,
       'MOMO': 2, 'NTES': 5, 'ONC': 13, 'PDD': 4, 'QFIN': 2, 'TAL': 1 / 3, 'VIPS': 0.2, 'XNET': 5, 'YI': 20, 'YMM': 20, 'YRD': 2}


def per_ads(ann, newest, base):
    """Per-share figures of companies that trade as ADSs, per ADS, in place. newest: cik -> (date, share count)."""
    for cik, ticker, *_ in base:
        k = ADS.get(ticker)
        for q in ann.get(cik, {}).values() if k else ():
            for m, f in (('eps_diluted', k), ('dps', k), ('diluted_shares', 1 / k)):
                if m in q:
                    q[m] *= f
        if k and cik in newest:
            newest[cik] = (newest[cik][0], newest[cik][1] / k)


def implied(q):
    """Share count that net income and earnings per share point to."""
    n, e = q.get('net_income'), q.get('eps_diluted')
    return n / e if n and e and abs(e) >= 0.1 and n * e > 0 else None


def share_count(a, y):
    """Diluted shares of year y as reported, or as implied by profit per share where the report is missing or plainly on another basis.

    Profit owed to preferred holders or partners also pulls the two apart, by up to several times, without the report being wrong.
    So between 2 and 20 times, the implied count counts only if it is closer to the count reported for the next year or the last."""
    q = a.get(y, {})
    s, i = q.get('diluted_shares'), implied(q)
    if not s or not i or 0.5 < i / s < 2:
        return s or i
    if not 0.05 < i / s < 20:
        return i
    near = next((v for v in (a.get(y + 1, {}).get('diluted_shares'), a.get(y - 1, {}).get('diluted_shares')) if v), None)
    return min((s, i), key=lambda v: max(v / near, near / v)) if near else s


def since_split(a, y, shares, newest):
    """Split since the annual report, from the share count the newest quarter's profit points to.

    It has to show up against both the count reported for the year and the one the year's own profit points to."""
    k = split_factor(newest / shares, None)
    return k if k == split_factor(newest / (implied(a.get(y, {})) or shares), None) else 1.0


def graham_rows(conn):
    """Inputs for the Benjamin Graham stock tests (functions/_graham.js applies the thresholds)."""
    ann, inst = {}, {}
    with conn.cursor() as cur:
        cur.execute("""select cik, metric, period, val from fv where period ~ '^CY[0-9]{4}$'
                       and metric in ('eps_diluted','diluted_shares','net_income','revenue')""")
        for cik, m, p, v in cur:
            ann.setdefault(cik, {}).setdefault(int(p[2:]), {})[m] = float(v)
        cur.execute("""select distinct on (cik, metric) cik, metric, end_date, val from fv where period ~ 'I$'
                       and metric in ('current_assets','current_liabilities','liabilities','equity','long_term_debt','ltd_lease','assets')
                       and end_date > current_date - 400 order by cik, metric, end_date desc""")
        for cik, m, d, v in cur:
            inst.setdefault(cik, {})[m] = (d, float(v))
        # Share count implied by the newest quarter (net income / diluted EPS): shows splits made since the annual report.
        cur.execute("""select distinct on (n.cik) n.cik, n.end_date, n.val, q.val from fv n join fv q on q.cik = n.cik and q.period = n.period
                       and q.metric = 'eps_diluted' where n.metric = 'net_income' and n.period ~ '^CY[0-9]{4}Q[0-9]$'
                       and abs(q.val) >= 0.1 and n.val * q.val > 0 order by n.cik, n.end_date desc""")
        newest = {cik: (d, float(ni) / float(e)) for cik, d, ni, e in cur}
        cur.execute("""select l.cik, l.ticker, l.name, l.fy_period, l.fy_end, l.revenue, s.streak, s.last_year
                       from company_latest l left join dividend_stats s using (cik) where l.kind = 'company' and l.revenue is not null""")
        base = cur.fetchall()
    per_ads(ann, newest, base)
    def share_ratio(q0, q1):
        """Share count of year q1 over year q0: as reported, or implied by net income and EPS in both years
        where either report is missing (Alphabet, 2016-2021)."""
        s0, s1 = q0.get('diluted_shares'), q1.get('diluted_shares')
        if not (s0 and s1):
            s0, s1 = (q['net_income'] / q['eps_diluted'] if abs(q['eps_diluted']) >= 0.1 and q.get('net_income', 0) * q['eps_diluted'] > 0 else None
                      for q in (q0, q1))
        return s1 / s0 if s0 and s1 else None
    out = []
    for cik, ticker, name, fy, fy_end, revenue, streak, div_last in base:
        a, b = ann.get(cik, {}), inst.get(cik, {})
        y1 = int(fy[2:])
        # eps by year, oldest first, restated to today's share basis
        years = [y for y in range(y1 - 9, y1 + 1) if a.get(y, {}).get('eps_diluted') is not None]
        eps, f, prev = {}, 1.0, None
        for y in sorted(years, reverse=True):
            if prev is not None and prev == y + 1:
                r0, r1 = a[y].get('revenue'), a[prev].get('revenue')
                f *= split_factor(share_ratio(a[y], a[prev]), (r1 / r0) if r0 and r1 and r0 > 0 else None)
            eps[y] = a[y]['eps_diluted'] / f
            prev = y
        val = lambda k: b[k][1] if k in b else None  # noqa: E731
        shares = share_count(a, y1)
        since = 1.0
        if shares and cik in newest and fy_end and newest[cik][0] > fy_end:
            since = since_split(a, y1, shares, newest[cik][1])
            if since != 1.0:
                shares *= since
                eps = {y: v / since for y, v in eps.items()}
        num = lambda v, n=0: None if v is None else round(v, n) if n else int(round(v))  # noqa: E731
        out.append([cik, ticker, name, fy, str(fy_end) if fy_end else None, num(float(revenue)),
                    num(val('current_assets')), num(val('current_liabilities')), num(val('liabilities')), num(val('long_term_debt') if 'long_term_debt' in b else val('ltd_lease')),
                    num(val('equity')), num(val('assets')), str(max((v[0] for v in b.values()), default='')) or None,
                    num(shares), [None if y not in eps else round(eps[y], 3) for y in range(y1 - 9, y1 + 1)],
                    streak, div_last, since])
    return {'cols': ['cik', 'ticker', 'name', 'fy', 'fy_end', 'revenue', 'ca', 'cl', 'liab', 'ltd', 'equity', 'assets', 'bs_date',
                     'shares', 'eps', 'div_streak', 'div_last', 'split'], 'built': dt.date.today().isoformat(), 'rows': out}


def munger_rows(conn):
    """Ten-year business-quality figures for the Munger screen (functions/_munger.js applies the cut-offs).

    Return on capital = net income / (shareholders' equity + long-term debt) at year-end. Where long-term debt is not
    reported, everything owed beyond a year stands in for it, which can only make the return look lower."""
    ann, ends, bal, last = {}, {}, {}, {}
    with conn.cursor() as cur:
        cur.execute("""select cik, metric, period, val, end_date from fv where period ~ '^CY[0-9]{4}$'
                       and metric in ('net_income','revenue','operating_income','op_cash_flow','capex','diluted_shares','eps_diluted')""")
        for cik, m, p, v, d in cur:
            ann.setdefault(cik, {}).setdefault(int(p[2:]), {})[m] = float(v)
            if m in ('net_income', 'revenue') and d:
                ends.setdefault(cik, {})[int(p[2:])] = d
        cur.execute("""select cik, metric, end_date, val from fv where period ~ 'I$' and end_date is not null
                       and metric in ('assets','equity','long_term_debt','ltd_lease','liabilities','current_liabilities','current_assets')""")
        for cik, m, d, v in cur:
            bal.setdefault(cik, {}).setdefault(m, []).append((d, float(v)))
        cur.execute("""select distinct on (n.cik) n.cik, n.end_date, n.val, q.val from fv n join fv q on q.cik = n.cik and q.period = n.period
                       and q.metric = 'eps_diluted' where n.metric = 'net_income' and n.period ~ '^CY[0-9]{4}Q[0-9]$'
                       and abs(q.val) >= 0.1 and n.val * q.val > 0 order by n.cik, n.end_date desc""")
        for cik, d, ni, e in cur:
            last[cik] = (d, float(ni) / float(e))
        cur.execute("select cik, ticker, name, fy_period, fy_end, revenue from company_latest where kind = 'company' and revenue is not null")
        base = cur.fetchall()
    per_ads(ann, last, base)
    r1 = lambda v, n=1: None if v is None else round(v, n)  # noqa: E731
    mean = lambda xs: sum(xs) / len(xs)  # noqa: E731
    out = []
    for cik, ticker, name, fy, fy_end, revenue in base:
        a, y1 = ann.get(cik, {}), int(fy[2:])
        ys = list(range(y1 - 9, y1 + 1))
        b = {}  # balance-sheet figure closest to each fiscal year-end (older data has one balance sheet per calendar year)
        for y in ys:
            end = ends.get(cik, {}).get(y)
            for m, pts in bal.get(cik, {}).items() if end else ():
                d, v = min(pts, key=lambda x: abs((x[0] - end).days))
                if abs((d - end).days) <= 190:
                    b.setdefault(y, {})[m] = v

        def debt(y):  # (long-term debt, reported?)
            q = b.get(y, {})
            v = q.get('long_term_debt', q.get('ltd_lease'))
            if v is not None:
                return v, True
            if 'liabilities' in q and 'current_liabilities' in q:
                return max(0.0, q['liabilities'] - q['current_liabilities']), False
            return None, False
        roc = []
        for y in ys:
            q = b.get(y, {})
            ni, eq, d = a.get(y, {}).get('net_income'), q.get('equity'), debt(y)[0]
            if eq is None and 'assets' in q and 'liabilities' in q:
                eq = q['assets'] - q['liabilities']
            cap = eq + d if eq is not None and d is not None else None
            roc.append(r1(100 * ni / cap) if ni is not None and cap and cap > 0 else None)
        nis = [a.get(y, {}).get('net_income') for y in ys]
        fcf = {y: a[y]['op_cash_flow'] - abs(a[y]['capex']) for y in ys if 'op_cash_flow' in a.get(y, {}) and 'capex' in a.get(y, {})}
        both = [y for y in fcf if a[y].get('net_income') is not None]
        ni_sum = sum(a[y]['net_income'] for y in both)
        conv = 100 * sum(fcf[y] for y in both) / ni_sum if len(both) >= 8 and ni_sum > 0 else None
        # Operating margin, or net margin where operating income is not reported in enough years
        def margins(k):
            return {y: 100 * a[y][k] / a[y]['revenue'] for y in ys if a.get(y, {}).get(k) is not None and a[y].get('revenue', 0) > 0}
        mg, kind = margins('operating_income'), 'op'
        if not all(y in mg for y in ys[:3] + ys[-3:]):
            mg, kind = margins('net_income'), 'net'
        full = all(y in mg for y in ys[:3] + ys[-3:])
        m0, m1 = (mean([mg[y] for y in ys[:3]]), mean([mg[y] for y in ys[-3:]])) if full else (None, None)
        # Diluted shares on today's split basis
        sh, f, prev = {}, 1.0, None
        raw_sh = {y: share_count(a, y) for y in ys if share_count(a, y)}
        for y in sorted(raw_sh, reverse=True):
            if prev == y + 1:
                r0, rr = a[y].get('revenue'), a[prev].get('revenue')
                f *= split_factor(raw_sh[prev] / raw_sh[y], (rr / r0) if r0 and rr and r0 > 0 else None)
            sh[y] = raw_sh[y] * f
            prev = y
        now = sh.get(y1)
        chg = 100 * (now / sh[ys[0]] - 1) if now and sh.get(ys[0]) else None
        if chg is not None and not -80 < chg < 300:
            chg = None
        if now and cik in last and fy_end and last[cik][0] > fy_end:
            now *= since_split(a, y1, now, last[cik][1])
        f3 = mean([fcf[y] for y in ys[-3:]]) if all(y in fcf for y in ys[-3:]) else None
        f0 = mean([fcf[y] for y in ys[:3]]) if all(y in fcf for y in ys[:3]) else None
        g = None
        if f0 and f3 and f0 > 0 and f3 > 0 and chg is not None:
            g = 100 * ((f3 / f0 / (1 + chg / 100)) ** (1 / 7) - 1)
        d, known = debt(y1)
        out.append([cik, ticker, name, fy, str(fy_end) if fy_end else None, int(revenue), roc, r1(conv, 0), r1(m0), r1(m1), kind,
                    sum(1 for v in nis if v is not None and v <= 0) if all(v is not None for v in nis) else None,
                    None if d is None else int(d), known, None if f3 is None else int(f3), None if not now else int(now), r1(chg), r1(g),
                    'current_assets' not in b.get(y1, {})])
    return {'cols': ['cik', 'ticker', 'name', 'fy', 'fy_end', 'revenue', 'roc', 'conv', 'm0', 'm1', 'mkind', 'losses', 'ltd', 'ltd_known',
                     'fcf3', 'shares', 'share_chg', 'growth', 'fin'], 'built': dt.date.today().isoformat(), 'rows': out}


# ---------- Lynch, Fisher, Pabrai and Dorsey playbooks ----------
# Year-end amounts that only these pages need, read straight from the SEC frames (not kept in fin_raw).
EXTRA_TAGS = {'inventory': ['InventoryNet', 'InventoryFinishedGoodsNetOfReserves', 'RetailRelatedInventoryMerchandise'], 'receivables': ['AccountsReceivableNetCurrent', 'ReceivablesNetCurrent'],
              'securities': ['MarketableSecuritiesCurrent', 'ShortTermInvestments', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent',
                             'DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent'],
              'goodwill': ['Goodwill'], 'intangibles': ['IntangibleAssetsNetExcludingGoodwill', 'FiniteLivedIntangibleAssetsNet'],
              # For the pages built on business quality (quality_row): suppliers, plant, short-term borrowing and the mark of a regulated utility.
              'payables': ['AccountsPayableCurrent', 'AccountsPayableTradeCurrent', 'AccountsPayableAndAccruedLiabilitiesCurrent'],
              'ppe': ['PropertyPlantAndEquipmentNet', 'PropertyPlantAndEquipmentAndFinanceLeaseRightOfUseAssetAfterAccumulatedDepreciationAndAmortization', 'PublicUtilitiesPropertyPlantAndEquipmentNet'],
              'debt_now': ['DebtCurrent'], 'ltd_now': ['LongTermDebtCurrent', 'LongTermDebtAndCapitalLeaseObligationsCurrent'], 'borrowed': ['ShortTermBorrowings', 'CommercialPaper'],
              'regulated': ['RegulatoryAssetsNoncurrent', 'RegulatoryLiabilityNoncurrent', 'RegulatoryAssets', 'RegulatoryLiabilities']}
# Yearly amounts for the Graham and Dodd page: what a company pays its lenders and landlords. The first tag that has a figure wins.
EXTRA_YEARS = {'interest': ['InterestExpense', 'InterestExpenseNonoperating', 'InterestAndDebtExpense', 'InterestExpenseDebt', 'InterestPaidNet', 'InterestPaid'],
               'rent': ['OperatingLeaseCost', 'OperatingLeaseExpense'],
               # For the Outsiders page: where the cash went and what the company paid for its own shares.
               'deals': ['PaymentsToAcquireBusinessesNetOfCashAcquired', 'PaymentsToAcquireBusinessesGross', 'PaymentsToAcquireBusinessesAndInterestInAffiliates'],
               'issued': ['ProceedsFromIssuanceOfCommonStock', 'ProceedsFromIssuanceOrSaleOfEquity'],
               'sbc': ['ShareBasedCompensation', 'AllocatedShareBasedCompensationExpense'],
               'rnd': ['ResearchAndDevelopmentExpense', 'ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost'],
               'bb': ['PaymentsForRepurchaseOfCommonStock', 'PaymentsForRepurchaseOfEquity', 'TreasuryStockValueAcquiredCostMethod', 'StockRepurchasedDuringPeriodValue'],
               'bb_avg': ['TreasuryStockAcquiredAverageCostPerShare'],
               'bb_v1': ['StockRepurchasedDuringPeriodValue'], 'bb_n1': ['StockRepurchasedDuringPeriodShares'],
               'bb_v2': ['TreasuryStockValueAcquiredCostMethod'], 'bb_n2': ['TreasuryStockSharesAcquired'],
               'bb_v3': ['StockRepurchasedAndRetiredDuringPeriodValue'], 'bb_n3': ['StockRepurchasedAndRetiredDuringPeriodShares'],
               # For quality_row: costs, depreciation, taxes and charges that companies call one-time.
               'cogs': ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold', 'CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization'],
               'sga': ['SellingGeneralAndAdministrativeExpense'], 'selling': ['SellingAndMarketingExpense', 'SellingExpense'], 'admin': ['GeneralAndAdministrativeExpense'],
               'da': ['DepreciationDepletionAndAmortization', 'DepreciationAmortizationAndAccretionNet', 'DepreciationAndAmortization'],
               'dep': ['Depreciation'], 'amort': ['AmortizationOfIntangibleAssets'],
               'pretax': ['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest',
                          'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments'],
               'tax': ['IncomeTaxExpenseBenefit'],
               'restr': ['RestructuringCharges', 'RestructuringSettlementAndImpairmentProvisions', 'RestructuringAndRelatedCostIncurredCost'],
               'impair': ['GoodwillAndIntangibleAssetImpairment', 'GoodwillImpairmentLoss', 'AssetImpairmentCharges', 'ImpairmentOfLongLivedAssetsHeldForUse']}
UNITS = {'bb_avg': 'USD-per-shares', 'bb_n1': 'shares', 'bb_n2': 'shares', 'bb_n3': 'shares'}


LONG_TAGS = {'inventory', 'receivables', 'goodwill', 'intangibles', 'payables', 'ppe'}
ONE_TAG = {'inventory', 'receivables', 'payables', 'ppe'}  # compared from year to year, so a change of tag must not look like a change in the business


def extra_balances(today):
    """{cik: {metric: [(date, value), ...]}} for the last nine quarter-ends (seventeen for LONG_TAGS). The first tag of each list wins."""
    q0 = 4 * today.year + (today.month - 1) // 3
    qs = lambda lo, hi: [f'CY{q // 4}Q{q % 4 + 1}I' for q in range(q0 - lo, q0 - hi)]  # noqa: E731
    out = {}
    # current assets three years before the latest annual report, which fin_raw does not keep
    for metric, names in {**EXTRA_TAGS, 'ca_old': ['AssetsCurrent']}.items():
        got, tags = {}, {}
        for name in names:
            for p in (qs(19, 11) if metric == 'ca_old' else qs(17 if metric in LONG_TAGS else 9, 0)):
                resp = sec(f'https://data.sec.gov/api/xbrl/frames/us-gaap/{name}/USD/{p}.json')
                if resp.status_code != 200:
                    if resp.status_code != 404:
                        log('SEC', name, p, resp.status_code)
                    continue
                for d in resp.json().get('data', []):
                    cik = MOVED.get(d['cik'], d['cik'])
                    if metric in ONE_TAG:
                        tags.setdefault(cik, {}).setdefault(name, {}).setdefault(d['end'], float(d['val']))
                    else:
                        got.setdefault((cik, d['end']), float(d['val']))
        for cik, by in tags.items():  # of the tags still in use, the one with the longest record
            new = max(max(v) for v in by.values())
            live = [v for v in by.values() if (dt.date.fromisoformat(new) - dt.date.fromisoformat(max(v))).days <= 100]
            got.update({(cik, end): v for end, v in max(live, key=len).items()})
        for (cik, end), v in got.items():
            out.setdefault(cik, {}).setdefault(metric, []).append((dt.date.fromisoformat(end), v))
    return out


def extra_years(today):
    """{cik: {metric: {year: value}}} for the last twelve calendar-year frames."""
    out = {}
    for metric, names in EXTRA_YEARS.items():
        for name in names:
            for y in range(today.year - 11, today.year + 1):
                resp = sec(f'https://data.sec.gov/api/xbrl/frames/us-gaap/{name}/{UNITS.get(metric, "USD")}/CY{y}.json')
                if resp.status_code != 200:
                    if resp.status_code != 404:
                        log('SEC', name, y, resp.status_code)
                    continue
                for d in resp.json().get('data', []):
                    out.setdefault(MOVED.get(d['cik'], d['cik']), {}).setdefault(metric, {}).setdefault(y, float(d['val']))
    return out


def public_floats(today):
    """{cik: [(date, value), ...]}: market value of the shares outsiders hold, from the cover of each annual report."""
    q0, out = 4 * today.year + (today.month - 1) // 3, {}
    for q in range(q0 - 47, q0):
        resp = sec(f'https://data.sec.gov/api/xbrl/frames/dei/EntityPublicFloat/USD/CY{q // 4}Q{q % 4 + 1}I.json')
        if resp.status_code != 200:
            log('SEC public float', q // 4, q % 4 + 1, resp.status_code)
            continue
        for d in resp.json().get('data', []):
            out.setdefault(MOVED.get(d['cik'], d['cik']), []).append((dt.date.fromisoformat(d['end']), float(d['val'])))
    return out


CAP_COLS = ['cik', 'ticker', 'name', 'fy', 'fy_end', 'n', 'ys', 'sh', 'ni', 'cfo', 'capex', 'deals', 'deal1', 'deal1y', 'dealp', 'div', 'bb', 'bbp', 'issued', 'sbc', 'ltd0', 'ltd1',
            'eg', 'fcfg', 'mv0', 'mv1', 'vg', 'kept', 'made', 'fin']


def clean_prices(paid, seen):
    """Average price paid for own shares, checked against the value per share on the cover of the annual report.

    paid: {year: [prices worked out from different filing tags, best first]}. seen is too low by a steady factor where insiders
    hold a lot, so each year is compared with the company's usual ratio. That is taken from the low end of the years, because
    errors go up: money spent often includes shares held back for staff taxes, which the share count leaves out (Microsoft).
    The first price within 20% is kept, otherwise the one that fits best. Share counts still on the old basis after a split of
    3 for 1 or more are put right, and anything else is dropped.
    Returns (prices, factor from outsiders' value to the whole company)"""
    paid = {y: v for y, v in paid.items() if v and seen.get(y)}
    if len(paid) < 3:
        return {}, 1.0
    q = sorted(v[0] / seen[y] for y, v in paid.items())
    usual, mid = q[(len(q) - 1) // 4], q[(len(q) - 1) // 2]
    if not 0.7 <= usual <= 2.6:
        return {}, 1.0
    out = {}
    for y, v in paid.items():
        fair = seen[y] * usual
        off = lambda p: max(p / fair, fair / p)  # noqa: E731
        best = v[0] if off(v[0]) <= 1.2 else min(v, key=off)
        if off(best) > 1.2:
            best = next((p / k for p in v for k in (3, 4, 5, 6, 8, 10, 15, 20, 30, 50) if off(p / k) <= 1.12), None)
        if best:
            out[y] = best
    return out, mid if len(q) >= 5 and 1.3 < mid <= 2.6 else 1.0


DODD_COLS = ['cik', 'ticker', 'name', 'fy', 'fy_end', 'n', 'ys', 'sh', 'rev', 'ni', 'eps', 'ca', 'cl', 'liab', 'eq', 'gw', 'cash', 'secs', 'rec', 'inv', 'assets', 'ltd', 'ncav0',
             'int', 'rent', 'cov', 'covw', 'covy', 'covl', 'dps', 'streak', 'payout', 'fin']


# Figures behind the "today's version" of the older rules (Graham, Dodd, Dorsey, Lynch and Munger pages); the pages set the cut-offs.
#   cov   profit after tax before interest and a third of rents, as a multiple of both, over up to seven years
#   nd    long-term debt (everything owed beyond a year where it is not reported) minus cash and securities, $
#   fcf3, sbc3   free cash flow and stock pay, three-year averages, $
#   cfon, cfoy   years with cash coming in from operations, and years on file
#   bbn, yrs     years with share buybacks, and years on file;  shch  change in the share count over the record, %
#   rnda  research spending of the past five years not yet written off, straight line, $
#   fms   free cash flow after stock pay, % of sales in a typical year
#   now   sales of the newest quarter times four, % of the last fiscal year: far below 100 after a spinoff or a sale
#   owe, known   the long-term debt used for nd, and 1 where the company reports it and it fits the interest paid
#   roca  return on capital in a typical year with research treated as an investment, %
MODERN_COLS = ['cov', 'nd', 'fcf3', 'sbc3', 'cfon', 'cfoy', 'bbn', 'yrs', 'shch', 'rnda', 'fms', 'roca', 'now', 'owe', 'known']


def add_modern(data, modern, cols=MODERN_COLS):
    """Append the MODERN_COLS figures to a page's rows (None where a company has none)."""
    i = [MODERN_COLS.index(c) for c in cols]
    names = ['m_' + c for c in cols]
    for row in data['rows']:
        m = modern.get(row[0])
        row += [m[k] if m else None for k in i]
    data['cols'] = data['cols'] + names
    return data


# One row per company for the Buffett stock test, the Greenwald, Greenblatt and Schilit pages (functions/_quality.js). $ millions.
# Lists run from the oldest to the latest fiscal year: up to ten years for flows and equity, four for the balance sheet.
QUAL_COLS = ['t', 'cik', 'name', 'fy', 'fy_end', 'n', 'ys', 'sh', 'fin', 'util', 'rev', 'gp', 'sga', 'rnd', 'op', 'int', 'ni', 'da', 'cfo', 'capex', 'eq', 'taxr',
             'rec', 'inv', 'pay', 'cogs', 'assets', 'ppe', 'gwi', 'dep', 'deals', 'spec', 'ca', 'cl', 'cash', 'secs', 'std', 'ltd', 'liab', 'kept', 'made', 'px',
             'dps', 'div', 'bb', 'iss', 'ltd0', 'streak', 'dl', 'sh0', 'debt0', 'debt1', 'noa0', 'noa1', 'reit', 'sic']


def quality_row(head, ys, a, z, at, eq, ltd, fin, sh, kept, made, sic=None, px=None, pays=None):
    """head: ticker, cik, name, fiscal year, its end, number of years. a: yearly figures by year, z: extra yearly figures, at: balance-sheet lookup.
    pays: dividends a share (today's shares), dividends, buybacks and shares sold by year, last year's long-term debt, years of dividends, last year with one, last year's shares."""
    m = lambda v: None if v is None else round(v / 1e6, 1) if abs(v) < 1e9 else round(v / 1e6)  # noqa: E731
    x = lambda k, y: z.get(k, {}).get(y)  # noqa: E731

    def plus(p, q, y):  # two parts of the same cost, when the total is not reported
        u, v = x(p, y), x(q, y)
        return None if u is None and v is None else abs(u or 0.0) + abs(v or 0.0)

    def cogs(y):
        v = x('cogs', y)
        if v is None and a[y].get('gross_profit') is not None:
            v = a[y]['revenue'] - a[y]['gross_profit']
        return v if v is not None and 0 < v else None

    def gross(y):
        v = a[y].get('gross_profit')
        if v is None and cogs(y) is not None:
            v = a[y]['revenue'] - cogs(y)
        return v if v is not None and abs(v) <= abs(a[y]['revenue']) * 1.001 else None

    def ebit(y):
        if 'operating_income' in a[y]:
            return a[y]['operating_income']
        return x('pretax', y) + abs(x('interest', y) or 0.0) if x('pretax', y) is not None else None
    sga = lambda y: abs(x('sga', y)) if x('sga', y) is not None else plus('selling', 'admin', y)  # noqa: E731
    da = lambda y: abs(x('da', y)) if x('da', y) is not None else plus('dep', 'amort', y)  # noqa: E731
    rnd = lambda y: a[y].get('rnd') if a[y].get('rnd') is not None else x('rnd', y)  # noqa: E731
    neg = lambda v: None if v is None else abs(v)  # noqa: E731
    y4, y1 = ys[-4:], ys[-1]
    b = lambda k: [m(at(y, k, 45)) for y in y4]  # noqa: E731
    both = lambda y: [v for v in (at(y, 'goodwill', 45), at(y, 'intangibles', 45)) if v is not None]  # noqa: E731
    y3 = [y for y in ys[-3:] if x('tax', y) is not None and (x('pretax', y) or 0) > 0]
    taxr = 100 * sum(x('tax', y) for y in y3) / sum(x('pretax', y) for y in y3) if y3 else None
    spec = [m(plus('restr', 'impair', y)) for y in ys]
    def soon(y):  # debt due within a year
        v = at(y, 'debt_now', 45)
        parts = [v] if v is not None else [w for w in (at(y, 'ltd_now', 45), at(y, 'borrowed', 45)) if w is not None]
        return sum(parts) if parts else None

    def owed(y, long):  # interest-bearing debt
        return None if long is None else long + (soon(y) or 0.0)

    def noa(y, long):  # net operating assets: what the business uses, without cash on one side and debt on the other
        t, li = at(y, 'assets'), at(y, 'liabilities')
        if li is None and t is not None and eq.get(y) is not None:
            li = t - eq[y]
        return None if t is None or li is None or long is None else t - (at(y, 'cash') or 0.0) - (at(y, 'securities', 45) or 0.0) - (li - owed(y, long))
    now, yp = soon(y1), ys[-2] if len(ys) > 1 else y1 - 1
    reg, assets = at(y1, 'regulated', 100), at(y1, 'assets')
    util = int(4900 <= sic < 4950) if sic else int(bool(reg and assets and reg > 0.015 * assets))
    fin = fin or bool(sic and 6000 <= sic < 6800)  # banks, insurers, brokers, property companies and funds
    dep = lambda y: abs(x('dep', y)) if x('dep', y) is not None else da(y) - abs(x('amort', y)) if da(y) is not None and x('amort', y) is not None else None  # noqa: E731
    if px and a[y1]['net_income'] > 0 and px * sh / a[y1]['net_income'] < 2.5:  # price and share count on different bases
        px = None
    f = lambda g: [m(g(y)) for y in ys]  # noqa: E731
    return head + [ys if y1 - ys[0] != len(ys) - 1 else None, round(sh / 1e6, 2), int(fin), util, f(lambda y: a[y]['revenue']), f(gross), f(sga), f(rnd), f(ebit), f(lambda y: neg(x('interest', y))),
                   f(lambda y: a[y]['net_income']), f(da), f(lambda y: a[y].get('op_cash_flow')), f(lambda y: neg(a[y].get('capex'))), f(lambda y: eq.get(y)),
                   None if taxr is None else round(taxr, 1), b('receivables'), b('inventory'), b('payables'), [m(cogs(y)) for y in y4], [m(at(y, 'assets')) for y in y4], b('ppe'),
                   [m(sum(both(y))) if both(y) else None for y in y4], [m(dep(y)) for y in y4], [m(neg(x('deals', y))) for y in y4], spec if any(spec) else None,
                   m(at(y1, 'current_assets')), m(at(y1, 'current_liabilities')), m(at(y1, 'cash')), m(at(y1, 'securities', 45)), m(now), m(ltd), m(at(y1, 'liabilities')), m(kept), m(made), px,
                   pays[0] if any(pays[0]) else None, *[[m(v) for v in q] if any(q) else None for q in pays[1:4]], m(pays[4]), pays[5], pays[6],
                   None if not pays[7] else round(pays[7] / 1e6, 2), m(owed(yp, pays[4])), m(owed(y1, ltd)), m(noa(yp, pays[4])), m(noa(y1, ltd)), int(sic == 6798), sic or None]


def industry_codes(old, ciks):
    """{cik: SIC code}. Codes hardly change, so only companies without one are looked up, one request each."""
    out, n = dict(old), 0
    for cik in ciks:
        if str(cik) in out or n >= 2500:
            continue
        resp = sec(f'https://data.sec.gov/submissions/CIK{cik:010d}.json')
        n += 1
        if resp.status_code == 200:
            code = resp.json().get('sic')
            out[str(cik)] = int(code) if str(code or '').isdigit() else 0
        elif resp.status_code == 404:
            out[str(cik)] = 0
    log('industry codes', len(out), 'looked up', n)
    return out


def book_rows(conn, extra, yearly=None, dodd=None, floats=None, cap=None, modern=None, qual=None, sic=None, tape=None, restated=None):
    """Per-company figures for the Lynch, Fisher, Pabrai, Dorsey and Damodaran playbooks (functions/_books.js and the pages set the cut-offs).

    Everything per share is on today's split basis. Growth compares three-year averages at both ends of the record
    (two-year averages with six to eight years of data), so one odd year does not decide it."""
    ann, ends, bal, last = {}, {}, {}, {}
    with conn.cursor() as cur:
        cur.execute("""select cik, metric, period, val, end_date from fv where period ~ '^CY[0-9]{4}$'
                       and metric in ('net_income','revenue','operating_income','op_cash_flow','capex','diluted_shares','eps_diluted','rnd','dps','dividends','buybacks','gross_profit')""")
        for cik, m, p, v, d in cur:
            ann.setdefault(cik, {}).setdefault(int(p[2:]), {})[m] = float(v)
            if m in ('net_income', 'revenue') and d:
                ends.setdefault(cik, {})[int(p[2:])] = d
        cur.execute("""select cik, metric, end_date, val from fv where period ~ 'I$' and end_date is not null
                       and metric in ('assets','equity','long_term_debt','ltd_lease','liabilities','current_liabilities','current_assets','cash')""")
        for cik, m, d, v in cur:
            bal.setdefault(cik, {}).setdefault(m, []).append((d, float(v)))
        cur.execute("""select distinct on (n.cik) n.cik, n.end_date, n.val, q.val from fv n join fv q on q.cik = n.cik and q.period = n.period
                       and q.metric = 'eps_diluted' where n.metric = 'net_income' and n.period ~ '^CY[0-9]{4}Q[0-9]$'
                       and abs(q.val) >= 0.1 and n.val * q.val > 0 order by n.cik, n.end_date desc""")
        for cik, d, ni, e in cur:
            last[cik] = (d, float(ni) / float(e))
        cur.execute("""select distinct on (cik) cik, end_date, val from fv where metric = 'revenue' and period ~ '^CY[0-9]{4}Q[0-9]$'
                       and end_date is not null order by cik, end_date desc""")
        lastq = {cik: (d, float(v)) for cik, d, v in cur}
        cur.execute("""select l.cik, l.ticker, l.name, l.fy_period, l.fy_end, l.revenue, s.streak, s.last_year from company_latest l
                       left join dividend_stats s using (cik) where l.kind = 'company' and l.revenue is not null""")
        base = cur.fetchall()
    per_ads(ann, last, base)
    for cik, x in extra.items():
        for m, pts in x.items():
            bal.setdefault(cik, {})[m] = pts
    r = lambda v, n=1: None if v is None else round(v, n) if n else int(round(v))  # noqa: E731
    mean = lambda xs: sum(xs) / len(xs)  # noqa: E731
    pct = lambda new, old: 100 * (new / old - 1) if new is not None and old and old > 0 else None  # noqa: E731
    out = []
    for cik, ticker, name, fy, fy_end, revenue, streak, div_last in base:
        a, y1 = ann.get(cik, {}), int(fy[2:])
        for q in a.values():  # profit missing from the SEC frames but implied by earnings per share
            if 'net_income' not in q and q.get('eps_diluted') and q.get('diluted_shares'):
                q['net_income'] = q['eps_diluted'] * q['diluted_shares']
        if 'net_income' not in a.get(y1, {}) or y1 not in ends.get(cik, {}):
            continue
        # Run of fiscal years with revenue and profit, up to ten. Followed by end date, because a year that ends in early
        # July one time and late June the next skips a calendar label. One missing year in the run is tolerated.
        ys, e_, gap = [y1], ends[cik], False
        while len(ys) < 10:
            def before(lo, hi):
                return next((y for y in range(ys[0] - 1, ys[0] - 4, -1) if y in e_ and lo <= (e_[ys[0]] - e_[y]).days <= hi and all(k in a.get(y, {}) for k in ('revenue', 'net_income'))), None)
            y0 = before(340, 390)
            if y0 is None and not gap:
                y0, gap = before(700, 760), True
            if y0 is None:
                break
            ys.insert(0, y0)
        n = len(ys)
        yrs = lambda p, q: (e_[q] - e_[p]).days / 365.25  # noqa: E731
        near = lambda p, q: yrs(p, q) < 1.1  # consecutive years  # noqa: E731

        def at(y, m, days=190):  # balance-sheet figure closest to a fiscal year-end
            end, pts = ends.get(cik, {}).get(y), bal.get(cik, {}).get(m)
            if not end or not pts:
                return None
            d, v = min(pts, key=lambda x: abs((x[0] - end).days))
            return v if abs((d - end).days) <= days else None

        # split factors: f[y] = today's shares for one share as reported in year y
        def split(ratio, grew):  # a jump far beyond sales growth is a split even in a year of fast growth
            return split_factor(ratio, None if ratio and grew and max(ratio, 1 / ratio) > 2.5 * max(grew, 1 / grew) else grew)
        raw_sh, f, cum, prev = {y: share_count(a, y) for y in ys if share_count(a, y)}, {}, 1.0, None
        if raw_sh.get(y1) and cik in last and fy_end and last[cik][0] > fy_end:
            cum = since_split(a, y1, raw_sh[y1], last[cik][1])
        for y in sorted(raw_sh, reverse=True):
            if prev is not None:
                r0, rr = a[y]['revenue'], a[prev]['revenue']
                cum *= split(raw_sh[prev] / raw_sh[y], (rr / r0) if r0 > 0 and rr > 0 else None)
            f[y] = cum
            prev = y
        sh = {y: raw_sh[y] * f[y] for y in raw_sh}
        eps = {}
        for y in ys:
            e0 = a[y].get('eps_diluted')
            if e0 is not None and y in f:
                eps[y] = e0 / f[y]
            elif sh.get(y):
                eps[y] = a[y]['net_income'] / sh[y]

        def growth(get):  # yearly growth between averages at each end
            k = 3 if n >= 9 else 2 if n >= 6 else 1 if n >= 4 else 0
            if not k:
                return None
            lo, hi = [get(y) for y in ys[:k]], [get(y) for y in ys[-k:]]
            if any(v is None for v in lo + hi) or mean(lo) <= 0 or mean(hi) <= 0:
                return None
            return 100 * ((mean(hi) / mean(lo)) ** (1 / mean([yrs(p, q) for p, q in zip(ys[:k], ys[-k:])])) - 1)
        rev, ni = (lambda y: a[y]['revenue']), (lambda y: a[y]['net_income'])
        steps = list(zip(ys, ys[1:]))
        eps_down = sum(1 for p, q in steps if p in eps and q in eps and eps[q] < eps[p])
        eps_drop = sum(1 for p, q in steps if p in eps and q in eps and eps[p] > 0 and eps[q] < 0.7 * eps[p])
        rev_down = sum(1 for p, q in steps if rev(q) < 0.98 * rev(p))
        peak, fall, low = rev(ys[0]), 0.0, None  # deepest drop in yearly sales from an earlier high, and the sales level now against that high
        for y in ys:
            peak = max(peak, rev(y))
            if peak > 0 and 1 - rev(y) / peak > fall:
                fall, low = 1 - rev(y) / peak, peak
        back = 100 * rev(y1) / low if low else None
        e3 = [eps.get(y) for y in ys[-6:-3]] if n >= 6 else []
        eg3 = None
        if e3 and all(v is not None for v in e3) and all(y in eps for y in ys[-3:]) and mean(e3) > 0 and mean([eps[y] for y in ys[-3:]]) > 0:
            eg3 = 100 * ((mean([eps[y] for y in ys[-3:]]) / mean(e3)) ** (1 / mean([yrs(p, q) for p, q in zip(ys[-6:-3], ys[-3:])])) - 1)
        rg3 = 100 * ((rev(y1) / rev(ys[-4])) ** (1 / yrs(ys[-4], y1)) - 1) if n >= 4 and rev(ys[-4]) > 0 and rev(y1) > 0 else None
        losses = [y for y in ys if ni(y) <= 0]
        op = {y: a[y]['operating_income'] for y in ys if 'operating_income' in a[y]}
        cfo = {y: a[y]['op_cash_flow'] for y in ys if 'op_cash_flow' in a[y]}
        fcf = {y: cfo[y] - abs(a[y].get('capex', 0.0)) for y in cfo if 'capex' in a[y]}
        eq, asst = {y: at(y, 'equity') for y in ys}, {y: at(y, 'assets') for y in ys}
        for y in ys:
            if eq[y] is None and asst[y] is not None and at(y, 'liabilities') is not None:
                eq[y] = asst[y] - at(y, 'liabilities')
        roe = [100 * ni(y) / eq[y] for y in ys if eq[y] and eq[y] > 0]
        roa = [100 * ni(y) / asst[y] for y in ys if asst[y]]
        nm = [100 * ni(y) / rev(y) for y in ys if rev(y) > 0]
        fm = [100 * fcf[y] / rev(y) for y in ys if y in fcf and rev(y) > 0]
        mid = lambda xs: sorted(xs)[len(xs) // 2] if xs else None  # noqa: E731

        def margin(src):
            m = {y: 100 * src[y] / rev(y) for y in ys if y in src and rev(y) > 0}
            k = 3 if n >= 9 else 2
            return (mean([m[y] for y in ys[:k]]), mean([m[y] for y in ys[-k:]])) if n >= 6 and all(y in m for y in ys[:k] + ys[-k:]) else None
        om = {y: 100 * op[y] / rev(y) for y in op if rev(y) > 0}
        mg, kind = margin(op), 'op'
        if mg is None:
            mg, kind = margin({y: ni(y) for y in ys}), 'net'
        ltd = at(y1, 'long_term_debt')
        ltd = at(y1, 'ltd_lease') if ltd is None else ltd
        beyond, all_ = None, at(y1, 'liabilities')
        if all_ is None and asst[y1] is not None and eq[y1] is not None:
            all_ = asst[y1] - eq[y1]
        if all_ is not None and at(y1, 'current_liabilities') is not None:
            beyond = max(0.0, all_ - at(y1, 'current_liabilities'))
        # Some filers tag only a sliver of their debt (Marriott $23 million, Domino's its leases). Interest gives them away.
        paid_int = abs((yearly or {}).get(cik, {}).get('interest', {}).get(y1, 0.0))
        if ltd is not None and paid_int > 2e7 and paid_int > 0.25 * ltd:
            ltd = None
        fin = at(y1, 'current_assets') is None
        now = sh.get(y1)
        if not now:
            continue
        cash, sec_ = at(y1, 'cash'), at(y1, 'securities', 45)
        y3 = ys[-4] if n >= 4 else y1 - 3
        yp = ys[-2] if n > 1 else y1 - 1
        chg = pct(now, sh.get(ys[0])) if n >= 4 and ys[0] in sh else None
        chg3 = pct(now, sh.get(y3)) if y3 in sh and y3 in ys else None
        if chg is not None and not -80 < chg < 900:
            chg = None
        rnd = [100 * a[y]['rnd'] / rev(y) for y in ys[-3:] if 'rnd' in a[y] and rev(y) > 0]
        k3 = ys[-3:]
        dps = a[y1].get('dps')
        paid = abs(a[y1]['dividends']) if a[y1].get('dividends') else None
        out.append([cik, ticker, name, y1, str(fy_end) if fy_end else None, n, r(rev(y1) / 1e6), r(now / 1e6, 2),
                    r(growth(rev)), r(growth(eps.get)), r(pct(rev(y1), a[ys[-2]]['revenue'] if n > 1 and near(ys[-2], y1) else None)),
                    r(eps.get(y1), 3), r(eps.get(ys[-2]) if n > 1 and near(ys[-2], y1) else None, 3), r(mean([eps[y] for y in k3]), 3) if n >= 3 and all(y in eps for y in k3) else None,
                    len(losses), n - 1 - ys.index(losses[-1]) if losses else None, eps_down, eps_drop, rev_down, r(100 * fall), r(back, 0), r(rg3), r(eg3),
                    sum(1 for v in op.values() if v > 0) if op else None, len(op), sum(1 for v in cfo.values() if v > 0), len(cfo),
                    sum(1 for v in fcf.values() if v > 0), len(fcf),
                    r(mean([fcf[y] for y in k3]) / now, 3) if n >= 3 and all(y in fcf for y in k3) else None,
                    r(growth(lambda y: fcf[y] / sh[y] if y in fcf and y in sh else None)),
                    r(mid(roe)), sum(1 for v in roe if v >= 10), sum(1 for v in roe if v >= 12), sum(1 for v in roe if v >= 15), len(roe),
                    r(mid(roa)), sum(1 for v in roa if v >= 6), len(roa), r(mid(nm)), sum(1 for v in nm if v >= 15), len(nm), r(mid(fm)), sum(1 for v in fm if v >= 5), len(fm),
                    r(asst[y1] / eq[y1], 2) if asst[y1] and eq[y1] and eq[y1] > 0 else None,
                    r(ltd / 1e6) if ltd is not None else None, r(beyond / 1e6) if beyond is not None else None, r(eq[y1] / 1e6) if eq[y1] is not None else None,
                    r((cash or 0) / 1e6) if cash is not None else None, r(sec_ / 1e6) if sec_ is not None else None,
                    r(pct(at(y1, 'inventory', 45), at(yp, 'inventory', 45))), r(pct(at(y1, 'receivables', 45), at(yp, 'receivables', 45))),
                    r(mg[0]) if mg else None, r(mg[1]) if mg else None, kind, r(om.get(y1)), r(mid(list(om.values()))) if len(om) >= 3 else None, r(mean(rnd)) if len(rnd) == 3 else None,
                    r(chg), r(chg3), r(dps / f[y1], 3) if dps and dps > 0 and y1 in f else None, streak, div_last, r(100 * paid / ni(y1), 0) if paid and ni(y1) > 0 else None,
                    r(pct(cfo.get(y1), cfo.get(y3)), 0) if y3 in ys else None, r(pct(ni(y1), a.get(y3, {}).get('net_income')), 0) if y3 in ys else None, int(fin)])
        if dodd is None:
            continue
        # Graham and Dodd page (functions/_dodd.js): yearly earnings, liquidation inputs and how well profit covers interest.
        # Coverage follows the book: (profit after tax + charges) / charges, over up to seven years; covl also counts a third of rents.
        m = lambda v: None if v is None else round(v / 1e6, 1)  # noqa: E731
        z = (yearly or {}).get(cik, {})
        i_, l_ = {y: abs(v) for y, v in z.get('interest', {}).items()}, z.get('rent', {})
        ys7 = ys[-7:]
        both = [y for y in ys7 if i_.get(y)]
        ratio = lambda q, c: (sum(ni(y) for y in q) + c) / c if c > 0 else None  # noqa: E731
        ly = [y for y in ys7 if l_.get(y)]
        owed = lambda y: at(y, 'liabilities') if at(y, 'liabilities') is not None else (asst[y] - eq[y] if asst.get(y) is not None and eq.get(y) is not None else None)  # noqa: E731
        then = None
        if n >= 4 and at(y3, 'ca_old', 45) is not None and owed(y3) is not None and sh.get(y3):
            then = (at(y3, 'ca_old', 45) - owed(y3)) / sh[y3]
        gw = [at(y1, k, 45) for k in ('goodwill', 'intangibles')]
        dodd.append([cik, ticker, name, y1, str(fy_end) if fy_end else None, n, ys if y1 - ys[0] != n - 1 else None, r(now / 1e6, 2), m(rev(y1)), m(ni(y1)),
                     [r(eps.get(y), 3) for y in ys], m(at(y1, 'current_assets')), m(at(y1, 'current_liabilities')), m(owed(y1)), m(eq[y1]),
                     m(sum(v for v in gw if v)) if any(v is not None for v in gw) else None, m(cash), m(sec_), m(at(y1, 'receivables', 45)), m(at(y1, 'inventory', 45)),
                     m(asst[y1]), m(ltd), r(then, 2), m(i_.get(y1)), m(l_.get(y1)),
                     r(ratio(both, sum(i_[y] for y in both))) if both else None, r(min(ratio([y], i_[y]) for y in both)) if both else None, len(both),
                     r(ratio(ly, sum(i_.get(y, 0.0) + l_[y] / 3 for y in ly))) if ly else None,
                     r(dps / f[y1], 3) if dps and dps > 0 and y1 in f else None, streak, r(100 * paid / ni(y1), 0) if paid and ni(y1) > 0 else None, int(fin)])
        if modern is not None:
            sbc_ = {y: abs(z['sbc'][y]) for y in ys if y in z.get('sbc', {})}
            bb_ = [y for y in ys if a[y].get('buybacks') or z.get('bb', {}).get(y)]
            owe = ltd if ltd is not None else beyond
            rd = lambda y: a.get(y, {}).get('rnd') or z.get('rnd', {}).get(y)  # noqa: E731
            stock = lambda y: sum((rd(y - k) or 0.0) * (1 - k / 5) for k in range(5)) if sum(1 for k in range(5) if rd(y - k)) >= 4 else 0.0  # noqa: E731
            roca = []
            for y in ys:
                l_y = at(y, 'long_term_debt') if at(y, 'long_term_debt') is not None else at(y, 'ltd_lease')
                if eq[y] is None or l_y is None or any(rd(y - k) is None for k in range(6)):
                    continue
                c_ = eq[y] + l_y + stock(y)
                if c_ > 0:
                    roca.append(100 * (ni(y) + rd(y) - sum(rd(y - k) for k in range(1, 6)) / 5) / c_)
            n0 = lambda v: None if v is None else int(round(v))  # noqa: E731
            modern[cik] = [dodd[-1][DODD_COLS.index('covl')] if dodd[-1][DODD_COLS.index('covl')] is not None else dodd[-1][DODD_COLS.index('cov')],
                           n0(owe - (cash or 0) - (sec_ or 0)) if owe is not None and not fin else None,
                           n0(mean([fcf[y] for y in k3])) if n >= 3 and all(y in fcf for y in k3) else None, n0(mean([sbc_.get(y, 0.0) for y in k3])),
                           sum(1 for v in cfo.values() if v > 0), len(cfo), len(bb_), n, r(chg), n0(stock(y1)) or None,
                           r(mid([100 * (fcf[y] - sbc_.get(y, 0.0)) / rev(y) for y in ys if y in fcf and rev(y) > 0])), r(mid(roca)) if len(roca) >= 5 else None,
                           r(400 * lastq[cik][1] / rev(y1), 0) if cik in lastq and fy_end and lastq[cik][0] > fy_end and rev(y1) > 0 else None,
                           n0(owe), int(ltd is not None and cash is not None)]
        if cap is None:
            continue
        # Outsiders page (functions/_outsiders.js): ten years of cash, where it went, and what was paid for the company's own shares.
        z_ = lambda k: {y: abs(z[k][y]) for y in ys if y in z.get(k, {})}  # noqa: E731
        bb = {y: abs(a[y]['buybacks']) if 'buybacks' in a[y] else z_('bb').get(y) for y in ys}
        deal, iss, sbc = z_('deals'), z_('issued'), z_('sbc')
        divs = {y: abs(a[y]['dividends']) for y in ys if 'dividends' in a[y]}
        for y in ys:  # some filers (Bank of America) tag only the dividend per share
            if y not in divs and (a[y].get('dps') or 0) > 0 and raw_sh.get(y):
                divs[y] = a[y]['dps'] * raw_sh[y]
        cpx = {y: abs(a[y]['capex']) for y in ys if 'capex' in a[y]}
        tot = lambda q: m(sum(q.values())) if q else None  # noqa: E731
        top = max(deal, key=deal.get) if deal else None

        def fl(y):  # reported for the last day of the second fiscal quarter; some filers date it with the year-end or the cover page
            w = [(abs((d - e_[y]).days + 183), v) for d, v in (floats or {}).get(cik, []) if -260 <= (d - e_[y]).days <= 100 and v > 0]
            return min(w)[1] if w else None
        seen = {y: fl(y) / sh[y] for y in ys if y in sh and fl(y)}
        t = {k: z_(k) for k in ('bb_avg', 'bb_v1', 'bb_n1', 'bb_v2', 'bb_n2', 'bb_v3', 'bb_n3')}

        def prices(y):
            q = [t['bb_avg'].get(y)] + [t[v][y] / t[k][y] for v, k in (('bb_v1', 'bb_n1'), ('bb_v2', 'bb_n2'), ('bb_v3', 'bb_n3')) if t[v].get(y) and t[k].get(y)]
            q += [bb[y] / t[k][y] for k in ('bb_n1', 'bb_n2', 'bb_n3') if t[k].get(y)]
            return [p / f[y] / (restated or {}).get(cik, {}).get(y, 1.0) for p in q if p]  # what filings say about buybacks is still on the old basis
        paid_, up = clean_prices({y: prices(y) for y in ys if bb[y] and y in f}, seen)
        value = lambda y: seen[y] * sh[y] * up if y in seen else None  # whole company, mid-year  # noqa: E731
        y0, v0, v1 = ys[0], value(ys[0]), value(y1)
        half = lambda q: sum(q.get(y) or 0.0 for y in ys) - ((q.get(y0) or 0.0) + (q.get(y1) or 0.0)) / 2  # from mid-year to mid-year  # noqa: E731
        kept = made = vg = None
        if n >= 6 and v0 and v1:
            kept, made = half({y: ni(y) for y in ys}) - half(divs), v1 - v0 + half(bb) - half(iss)
            vg = 100 * ((seen[y1] / seen[y0]) ** (1 / yrs(y0, y1)) - 1)
        cap.append([cik, ticker, name, y1, str(fy_end) if fy_end else None, n, ys if y1 - ys[0] != n - 1 else None, [r(sh[y] / 1e6, 2) if y in sh else None for y in ys],
                    m(sum(ni(y) for y in ys)), tot(cfo) if len(cfo) == n else None, tot(cpx) if len(cpx) >= n - 1 else None, tot(deal), m(deal[top]) if top else None, top,
                    r(100 * deal[top] / value(top)) if top and value(top) else None, tot(divs) if divs else None if div_last else 0, [m(bb[y]) for y in ys], [r(paid_[y], 2) if y in paid_ else None for y in ys], tot(iss), tot(sbc),
                    m(at(y0, 'long_term_debt') if at(y0, 'long_term_debt') is not None else at(y0, 'ltd_lease')), m(ltd), r(growth(eps.get)),
                    r(growth(lambda y: fcf[y] / sh[y] if y in fcf and y in sh else None)), m(v0), m(v1), r(vg), m(kept), m(made), int(fin)])
        if qual is not None:
            qual.append(quality_row([ticker, cik, name, y1, str(fy_end) if fy_end else None, n], ys, a, z, at, eq, ltd, fin, now, kept, made, (sic or {}).get(str(cik)), (tape or {}).get(str(cik)),
                                    ([r(a[y]['dps'] / f[y], 3) if (a[y].get('dps') or 0) > 0 and y in f else None for y in ys], [divs.get(y) for y in ys], [bb[y] for y in ys], [iss.get(y) for y in ys],
                                     at(yp, 'long_term_debt') if at(yp, 'long_term_debt') is not None else at(yp, 'ltd_lease'), streak, div_last, sh.get(yp) if yp in ys and near(yp, y1) else None)))
    return {'cols': ['cik', 'ticker', 'name', 'fy', 'fy_end', 'n', 'rev', 'sh', 'rg', 'eg', 'rg1', 'eps', 'eps0', 'eps3', 'loss', 'loss_ago', 'edown', 'edrop', 'rdown', 'rfall', 'rback', 'rg3', 'eg3',
                     'op_n', 'op_y', 'cfo_n', 'cfo_y', 'fcf_n', 'fcf_y', 'fcfs', 'fcfg', 'roe', 'roe10', 'roe12', 'roe15', 'roe_y', 'roa', 'roa6', 'roa_y', 'nm', 'nm15', 'nm_y',
                     'fm', 'fm5', 'fm_y', 'lev', 'ltd', 'beyond', 'eq', 'cash', 'secs', 'inv', 'rec', 'm0', 'm1', 'mkind', 'om1', 'om', 'rnd', 'shc', 'shc3', 'dps', 'streak', 'div_last', 'payout',
                     'cfo3', 'ni3', 'fin'], 'built': dt.date.today().isoformat(), 'rows': out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--publish', action='store_true', help='write results to Supabase and R2')
    ap.add_argument('--bootstrap', action='store_true', help='read raw facts from Supabase even if R2 has a snapshot')
    ap.add_argument('--no-fetch', action='store_true', help='skip SEC downloads (rebuild only)')
    a = ap.parse_args()
    R = r2()
    if a.publish and not R:
        sys.exit('--publish needs the R2_* settings')
    os.makedirs(OUT + '/company', exist_ok=True)
    conn = psycopg.connect(os.environ['PGURL'], autocommit=False)
    with conn.cursor() as cur:
        cur.execute(open(os.path.join(os.path.dirname(__file__), 'fin_schema.sql')).read())
        cur.execute('set search_path to briefing, public')
    conn.commit()
    with conn.cursor() as cur:
        cur.execute("alter database %s set search_path to briefing, public" % conn.info.dbname)
    conn.commit()
    conn.close()
    conn = psycopg.connect(os.environ['PGURL'], autocommit=False)

    tags = load_ref(conn)
    snap = None if (a.bootstrap or not R) else r2_get(R, 'fin/raw.csv.gz')
    n_raw = load_raw_from_csv(conn, snap) if snap else load_raw_from_supabase(conn)
    log('raw facts loaded', n_raw, '(R2 snapshot)' if snap else '(Supabase)')

    report = {'raw_before': n_raw}
    if not a.no_fetch:
        report['carried_over'] = carry_over(conn, tags)
        log('carried over to new CIKs', report['carried_over'])
        report['frames_changed'] = fetch_frames(conn, tags, dt.date.today())
        log('SEC frames changed rows', report['frames_changed'])
        report['repair'] = repair(conn, tags)
        log('repair', report['repair'])
    report['units'] = fix_units(conn)
    with conn.cursor() as cur:
        cur.execute('select flag_bad_facts(), rebuild_company_latest()')
        report['fin_bad'], report['company_latest'] = cur.fetchone()
        cur.execute('select rebuild_dividends()')
        report['dividend_stats'] = cur.fetchone()[0]
        cur.execute('select count(*) from fin_raw')
        report['raw_after'] = cur.fetchone()[0]
        cur.execute('insert into fv select * from fin_values')
        cur.execute('analyze fv')
    conn.commit()
    log('rebuilt', report)
    # Per-share figures on today's share basis, for every page at once
    known = r2_get(R, 'fin/splits.json') if R else None
    known = json.loads(known) if known else {}
    # What was looked up is saved on dry runs too, and also when a run stops half way
    sp = splits.apply(conn, sec, known, MOVED, log, save=lambda: R and r2_put(R, 'fin/splits.json', json.dumps(known, separators=(',', ':')).encode(), 'application/json'))
    report['splits'] = {k: sp[k] for k in ('asked', 'companies', 'figures', 'latest_eps')} | {'unexplained': len(sp['left'])}
    log('splits', report['splits'], 'not placed:', [f'{t} {k} on {d} {st}' for _, t, d, k, st in sp['left'][:60]], 'refused:', [x[1:] for x in sp['refused'][:60]])
    wrong = splits.self_check(conn)
    if wrong:
        sys.exit('Stock splits are not applied to companies we know, nothing published: ' + '; '.join(wrong))
    # LAB
    with conn.cursor() as cur:
        cur.execute("select r.tag, r.period, r.val, r.accn, r.repaired from fin_raw r join companies c using (cik) where c.ticker = 'AMCR' and (r.accn = '0001104659-25-041417' or r.repaired like '%replaced%') order by 1, 2")
        for x in cur:
            log('AMCR', *x)
        cur.execute("select c.ticker, count(*), min(f.period), max(f.period) from fv f join company_latest c using (cik) where f.metric = 'diluted_shares' and f.period ~ '^CY[0-9]{4}$' and f.val < 1e6 and c.revenue > 1e8 and c.kind = 'company' group by 1 order by 1")
        for x in cur:
            log('TINY', *x)
    with conn.cursor() as cur:
        cur.execute("select cik, ticker, revenue from company_latest where revenue is not null and kind = 'company' order by revenue desc")
        rank = [(c, t, float(r)) for c, t, r in cur]
    for c, t, r in rank:
        if c in sp['notes']:
            log('EV', t, round(r / 1e6), json.dumps(known[str(c)]['events']), 'told', known[str(c)].get('told'))
    with conn.cursor() as cur:
        cur.execute("select l.ticker, l.fy_period, l.eps_diluted, r.val, r.accn from company_latest l join fin_metrics r on r.cik = l.cik and r.period = l.fy_period and r.metric = 'eps_diluted' where l.eps_diluted is distinct from r.val")
        for x in cur:
            log('NEWEPS', *x)
    with conn.cursor() as cur:
        cur.execute("select c.ticker, m.period, m.tag, m.val, m.accn, f.val, r.repaired from fin_metrics m join company_latest c using (cik) join fv f on f.cik = m.cik and f.period = m.period and f.metric = m.metric join fin_raw r on r.cik = m.cik and r.tag = m.tag and r.period = m.period where m.metric = 'diluted_shares' and m.period ~ '^CY[0-9]{4}$' and c.ticker in ('COP','DDS','HUBG','CPRT','AMCR','HDB','WRB') order by 1, 2")
        for x in cur:
            log('RAW', *x)
    prev = {}
    with conn.cursor() as cur:
        cur.execute("select c.ticker, f.period, f.val from fv f join company_latest c using (cik) where f.metric = 'diluted_shares' and f.period ~ '^CY[0-9]{4}$' and c.revenue > 1e9 and c.kind = 'company' order by 1, 2")
        for t, p, v in cur:
            if prev.get('t') == t and prev['v'] and v and not 0.6 < float(v) / float(prev['v']) < 1.7:
                log('STEP', t, prev['p'], p, round(float(v) / float(prev['v']), 3))
            prev = {'t': t, 'p': p, 'v': v}
    for t in ('NVDA', 'AAPL', 'TSLA', 'GOOGL', 'AMZN', 'WMT', 'GE', 'CMG', 'SNEX', 'APH', 'KLAC', 'HON', 'DD', 'MNST', 'RUSHA', 'SF', 'KDP', 'SIRI', 'HDB', 'CRWD', 'SVC', 'NOG', 'LFST', 'COP', 'DDS', 'HUBG', 'CPRT', 'AMCR', 'AVGO', 'NFLX', 'LRCX', 'ORLY', 'SMCI', 'MSTR', 'NKE', 'V', 'C', 'AIG', 'BKNG', 'SHW', 'KO'):
        c = next((c for c, k, _ in rank if k == t), None)
        if c:
            with conn.cursor() as cur:
                cur.execute("select period, max(val) filter (where metric = 'diluted_shares'), max(val) filter (where metric = 'eps_diluted'), max(val) filter (where metric = 'dps'), max(val) filter (where metric = 'net_income') from fv where cik = %s and period ~ '^CY[0-9]{4}(Q[0-9])?$' group by 1 order by 1", (c,))
                log('SHOW', t, ' | '.join(f"{p} {'-' if s is None else round(float(s) / 1e6, 1)} {'-' if e is None else float(e)} {'-' if d is None else float(d)} {'-' if n is None else round(float(n) / 1e6)}" for p, s, e, d, n in cur))
    if not a.publish:
        return
    with conn.cursor() as cur:  # years in which a larger total replaced a partial revenue tag
        cur.execute("""select count(*), count(distinct cik), string_agg(x, ', ') filter (where rn <= 150) from (
            select m.cik, c.ticker || ' ' || m.period || ' ' || round(p.val / 1e6) || '>' || round(m.val / 1e6) x, row_number() over (order by m.val desc) rn
            from fin_metrics m join companies c on c.cik = m.cik and c.in_universe
            join lateral (select r.val from fin_raw r join fin_tags t using (tag) where r.cik = m.cik and r.period = m.period and t.metric = 'revenue' order by t.priority limit 1) p on true
            where m.metric = 'revenue' and m.period ~ '^CY[0-9]{4}$' and m.val > p.val) q""")
        log('partial revenue tags replaced', *cur.fetchone())

    small = {k: table_json(conn, k) for k in ('company_latest', 'dividend_years', 'dividend_stats', 'fin_bad')}
    hist, manifest = {}, {}
    with conn.cursor() as cur:
        cur.execute('select cik, company_history(cik, kind) from company_latest')
        for cik, h in cur:
            if cik in sp['notes']:
                h['splits'] = sp['notes'][cik]
            body = json.dumps(h, separators=(',', ':'), default=str).encode()
            hist[cik] = body
            manifest[str(cik)] = hashlib.md5(body).hexdigest()
    log('histories', len(hist))
    pack = lambda x: json.dumps(_clean(x), separators=(',', ':'), default=str).encode()  # noqa: E731
    dodd_list, cap_list, modern, now, qual = [], [], {}, dt.date.today(), []
    with conn.cursor() as cur:
        cur.execute("select cik from company_latest where kind = 'company' and revenue is not null order by cik")
        ciks = [c for (c,) in cur]
    old_sic = r2_get(R, 'fin/sic.json') if R else None
    sic = industry_codes(json.loads(old_sic) if old_sic else {}, ciks)
    if R:  # a lookup cache, saved on dry runs too
        r2_put(R, 'fin/sic.json', json.dumps(sic).encode(), 'application/json')
    paid = rpc('tt_13f_prices', {}) or {}
    prices = {k: float(v) for k, v in (paid.get('px') or {}).items() if v}
    book_data = book_rows(conn, extra_balances(now), extra_years(now), dodd_list, public_floats(now), cap_list, modern, qual, sic, prices, sp['years'])
    books = pack(add_modern(book_data, modern, ['cov', 'nd', 'fcf3', 'sbc3', 'fms', 'now', 'known']))
    log('book rows', len(book_data['rows']), len(books), 'bytes')
    ltd_of = {row[0]: row[DODD_COLS.index('ltd')] for row in dodd_list}
    g_data, m_data = graham_rows(conn), munger_rows(conn)
    for row in g_data['rows']:  # long-term debt that does not fit the interest paid: treat it as not reported, as book_rows does
        if row[0] in ltd_of and ltd_of[row[0]] is None:
            row[g_data['cols'].index('ltd')] = None
    for row in m_data['rows']:
        m = modern.get(row[0])
        if m and ltd_of.get(row[0], 0) is None and row[m_data['cols'].index('ltd_known')]:
            row[m_data['cols'].index('ltd')], row[m_data['cols'].index('ltd_known')] = m[MODERN_COLS.index('owe')], False
    graham = pack(add_modern(g_data, modern, ['cov', 'nd', 'fcf3', 'sbc3', 'cfon', 'cfoy', 'bbn', 'yrs', 'shch', 'rnda', 'now', 'known']))
    log('graham rows', len(json.loads(graham)['rows']), len(graham), 'bytes')
    munger = pack(add_modern(m_data, modern, ['nd', 'sbc3', 'rnda', 'roca', 'now', 'known']))
    log('munger rows', len(json.loads(munger)['rows']), len(munger), 'bytes')
    dodd = pack(add_modern({'cols': DODD_COLS, 'built': dt.date.today().isoformat(), 'rows': dodd_list}, modern, ['nd', 'fcf3', 'now', 'known']))
    log('dodd rows', len(dodd_list), len(dodd), 'bytes')
    cap = json.dumps(_clean({'cols': CAP_COLS, 'built': dt.date.today().isoformat(), 'rows': cap_list}), separators=(',', ':'), default=str).encode()
    log('capital rows', len(cap_list), len(cap), 'bytes')
    rf = None
    if paid.get('period'):  # ten-year Treasury yield on the day of the prices, for the expectations page
        day = dt.date.fromisoformat(str(paid['period'])[:10])
        pts = (rpc('tt_obs', {'p_ids': ['DGS10'], 'p_start': (day - dt.timedelta(days=12)).isoformat(), 'p_monthly': False}) or {}).get('DGS10') or []
        rf = next((float(v) for d, v in reversed(pts) if str(d)[:10] <= day.isoformat()), None)
    q_head = {'cols': QUAL_COLS, 'built': dt.date.today().isoformat(), 'period': paid.get('period'), 'rf': rf}
    q_pack = lambda rows: json.dumps(_clean({**q_head, 'rows': rows}), separators=(',', ':'), default=str).encode()  # noqa: E731
    quality = q_pack(qual)
    log('quality rows', len(qual), len(quality), 'bytes')
    open(f'{OUT}/quality.json', 'wb').write(quality)
    # Rankings and counts are worked out by the same JavaScript that the pages use.
    subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'quality_lists.mjs'), f'{OUT}/quality.json', f'{OUT}/qlists.json'], check=True)
    q_lists = open(f'{OUT}/qlists.json', 'rb').read()
    log('quality lists', len(q_lists), 'bytes')
    q_shards = {}
    for row in qual:
        q_shards.setdefault(row[0][0] if 'A' <= row[0][:1] <= 'Z' else '0', []).append(row)
    raw_gz = dump_raw_csv(conn)
    report['raw_csv_gz_bytes'] = len(raw_gz)
    report['history_files'] = len(hist)
    report['history_bytes'] = sum(len(b) for b in hist.values())

    if not a.publish:
        # Dry run: save outputs and compare with Supabase's current company_latest.
        for k, v in small.items():
            json.dump(v, open(f'{OUT}/{k}.json', 'w'), default=str)
        open(f'{OUT}/raw.csv.gz', 'wb').write(raw_gz)
        open(f'{OUT}/graham.json', 'wb').write(graham)
        open(f'{OUT}/munger.json', 'wb').write(munger)
        open(f'{OUT}/books.json', 'wb').write(books)
        import base64
        for label, blob in (('BOOKS', books), ('DODD', dodd), ('CAP', cap), ('GRAHAM', graham), ('MUNGER', munger), ('QUAL', quality), ('QLISTS', q_lists)):
            z = base64.b64encode(gzip.compress(blob, 9)).decode()
            for i in range(0, len(z), 8000):
                print(label, z[i:i + 8000], flush=True)
        for cik in list(hist)[:25]:
            open(f'{OUT}/company/{cik}.json', 'wb').write(hist[cik])
        try:
            live = {r['cik']: r for r in rpc('tt_fin_export', {'p_what': 'company_latest'})}
            mine = {r['cik']: r for r in small['company_latest']}
            diff = [c for c in mine if c in live and str(mine[c].get('revenue')) != str(live[c].get('revenue'))]
            report['compare'] = {'supabase_rows': len(live), 'pipeline_rows': len(mine), 'only_pipeline': len(set(mine) - set(live)),
                                 'only_supabase': len(set(live) - set(mine)), 'revenue_differs': len(diff), 'examples': diff[:10]}
        except Exception as err:  # noqa: BLE001
            report['compare'] = f'skipped: {err}'
        json.dump(report, open(f'{OUT}/report.json', 'w'), indent=2, default=str)
        log('moved companies', json.dumps([r for r in small['company_latest'] if r['cik'] in MOVED.values()], default=str))
        log('dry run report', json.dumps(report, default=str))
        return

    # Publish: R2 first (history, raw snapshot), then the small tables in Supabase.
    old = r2_get(R, 'fin/manifest.json')
    old = json.loads(old) if old else {}
    changed = [c for c in hist if old.get(str(c)) != manifest[str(c)]]
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(16) as pool:  # uploads are network-bound; one at a time took ~25 minutes
        for i, _ in enumerate(pool.map(lambda c: r2_put(R, f'fin/company/{c}.json', hist[c], 'application/json'), changed)):
            if i % 500 == 0:
                log('R2 company files', i, '/', len(changed))
    r2_put(R, 'fin/raw.csv.gz', raw_gz, 'application/gzip')
    r2_put(R, 'fin/graham.json', graham, 'application/json')
    r2_put(R, 'fin/munger.json', munger, 'application/json')
    r2_put(R, 'fin/books.json', books, 'application/json')
    r2_put(R, 'fin/dodd.json', dodd, 'application/json')
    r2_put(R, 'fin/capital.json', cap, 'application/json')
    for k, rows in q_shards.items():
        r2_put(R, f'fin/q/{k}.json', q_pack(rows), 'application/json')
    r2_put(R, 'fin/qlists.json', q_lists, 'application/json')
    r2_put(R, 'fin/manifest.json', json.dumps(manifest).encode(), 'application/json')
    report['r2_company_files_written'] = len(changed)
    for k, rows in small.items():
        for i in range(0, max(len(rows), 1), 500):
            rpc('tt_fin_import', {'p_what': k, 'p_rows': rows[i:i + 500], 'p_replace': i == 0})
        log('Supabase', k, len(rows))
    log('published', json.dumps(report, default=str))


if __name__ == '__main__':
    main()
