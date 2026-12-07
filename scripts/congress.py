"""Collect stock trades disclosed by members of Congress (STOCK Act periodic transaction reports).

House: the Clerk's yearly ZIP index lists every filing; electronic PTRs are text PDFs we parse.
Senate: eFD search returns PTRs; electronic ones are HTML tables.
Hand-written (scanned) reports are recorded with a note and no trades.

Env: SUPABASE_URL, SUPABASE_SECRET_KEY. Run with --dry-run to print instead of writing.
"""
import argparse, datetime as dt, html, io, json, os, re, sys, time, unicodedata, zipfile
import xml.etree.ElementTree as ET

import requests

UA = {'User-Agent': 'EconGlance research econglance@outlook.com'}
HOUSE_ZIP = 'https://disclosures-clerk.house.gov/public_disc/financial-pdfs/{y}FD.zip'
HOUSE_PDF = 'https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/{y}/{doc}.pdf'
SENATE = 'https://efdsearch.senate.gov'
LEGIS = 'https://unitedstates.github.io/congress-legislators/legislators-current.json'
# Members who left recently (resigned, retired, lost) still file reports for trades made in office.
LEGIS_PAST = 'https://unitedstates.github.io/congress-legislators/legislators-historical.json'

AMT = re.compile(r'\$([\d,]+)\s*-\s*\$([\d,]+)|Over\s+\$([\d,]+)|\$([\d,]+)\s*\+', re.I)


def num(s):
    return float(s.replace(',', '')) if s else None


def amount(text):
    m = AMT.search(text or '')
    if not m:
        return None, None
    if m.group(1):
        return num(m.group(1)), num(m.group(2))
    v = num(m.group(3) or m.group(4))
    return v, None


def iso(mdy):
    try:
        return dt.datetime.strptime(mdy.strip(), '%m/%d/%Y').date().isoformat()
    except Exception:
        return None


def slugify(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


# ---------- members (party, state) ----------
def fold(s):
    # lower case without accents, so 'Sánchez' matches 'Sanchez'
    return unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()


# Members the legislators file fails to match (checked by hand against clerk.house.gov).
KNOWN = [
    {'last': 'hern', 'first': 'kevin', 'nick': '', 'current': True, 'official': 'Kevin Hern', 'chamber': 'H', 'state': 'OK',
     'district': '1', 'party': 'R', 'bioguide': 'H001082'},
]


class Members:
    def __init__(self):
        self.rows = []
        try:
            people = requests.get(LEGIS, headers=UA, timeout=60).json()
            for p in people:
                p['_current'] = True
            try:
                past = requests.get(LEGIS_PAST, headers=UA, timeout=120).json()
                people += [p for p in past if p['terms'][-1].get('end', '') >= '2023-01-01']
            except Exception as e:
                print('past legislators not loaded:', e, file=sys.stderr)
            for p in people:
                t = p['terms'][-1]
                self.rows.append({
                    'last': fold(p['name']['last']), 'first': fold(p['name'].get('first', '')),
                    'nick': fold(p['name'].get('nickname', '')), 'current': p.get('_current', False), 'official': p['name'].get('official_full') or f"{p['name']['first']} {p['name']['last']}",
                    'chamber': 'H' if t['type'] == 'rep' else 'S', 'state': t['state'], 'district': str(t.get('district', '')),
                    'party': (t.get('party') or '')[:1], 'bioguide': p['id']['bioguide'],
                })
        except Exception as e:
            print('legislators file not loaded:', e, file=sys.stderr)

    def find(self, chamber, first, last, state=None):
        # Senate names come as 'King, Jr.', 'Moran,', 'Hagerty, Iv': drop the suffix
        last_l = re.sub(r'[,\s]+(jr|sr|ii|iii|iv|v)?\.?$', '', fold(last).strip()).strip(' ,')
        for r in KNOWN:
            if r['chamber'] == chamber and r['last'] == last_l and fold(first).startswith(r['first']):
                return r
        c = [r for r in self.rows if r['chamber'] == chamber and (r['last'] == last_l or r['last'].replace(' ', '') == last_l.replace(' ', '') or r['last'].split()[-1:] == last_l.split()[-1:])]
        if state:
            c = [r for r in c if r['state'] == state] or c
        if len(c) > 1 and first:
            f = fold(first).split()[0].strip('.')
            c = [r for r in c if r['first'].startswith(f) or r['nick'].startswith(f) or f.startswith(r['first'][:3])] or c
        if len(c) > 1:
            c = [r for r in c if r['current']] or c
        return c[0] if len(c) == 1 else None


def member_fields(m, chamber, first, last, state=None, district=None):
    name = m['official'] if m else f'{first} {last}'.strip()
    return {
        'member': name, 'slug': slugify(name), 'party': m['party'] if m else None,
        'state': (m['state'] if m else state), 'district': (m['district'] if m and chamber == 'H' else district),
        'bioguide': m['bioguide'] if m else None, 'chamber': chamber,
    }


# ---------- House ----------
TYPES = {'P': 'Purchase', 'S': 'Sale', 'S (partial)': 'Sale (partial)', 'E': 'Exchange'}
OWNERS = {'SP': 'Spouse', 'JT': 'Joint', 'DC': 'Child'}


def clean(s):
    return re.sub(r'\s+', ' ', (s or '').replace('\x00', '')).strip()


ONE_TD = re.compile(r'(?:^|\s)(P|S \(partial\)|S|E)\s+(\d{2}/\d{2}/\d{4})\s+(\d{2}/\d{2}/\d{4})(?=\s|$)')


def one_cell(t):
    """A row the PDF table flattened into one cell: the asset name wraps around the type, dates and amount."""
    t = re.split(r'\s+(?:F\s?S|S\s?O|D|C)\s?:\s', ' ' + t + ' ')[0].strip()
    m = ONE_TD.search(t)
    if not m or '[' not in t:
        return None
    before, rest = t[:m.start()].strip(), t[m.end():].strip()
    owner = ''
    om = re.match(r'^(SP|JT|DC)\s+(.*)$', before)
    if om:
        owner, before = om.group(1), om.group(2)
    amt = ''
    am = re.search(r'\$([\d,]+)\s*-\s*(.*?)\$([\d,]+)', rest)
    if am:
        amt = f'${am.group(1)} - ${am.group(3)}'
        rest = (rest[:am.start()] + ' ' + am.group(2) + ' ' + rest[am.end():]).strip()
    else:
        am = re.search(r'Over \$[\d,]+|\$[\d,]+\s*\+', rest)
        if am:
            amt = am.group(0)
            rest = (rest[:am.start()] + ' ' + rest[am.end():]).strip()
    return [owner, clean(before + ' ' + rest), m.group(1), m.group(2), m.group(3), amt]


def parse_house_pdf(data):
    """House PTRs are a table: ID | Owner | Asset | Type | Date | Notification date | Amount | Cap. gains.
    Each trade row may be followed by detail rows (filing status, subholding, description) we skip."""
    import pdfplumber
    rows, text = [], ''
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for p in pdf.pages:
            text += p.extract_text() or ''
            for t in p.extract_tables():
                rows += [[clean(c) for c in r] for r in t]
    if len(clean(text)) < 40:
        return None, 'scanned paper filing'
    if os.environ.get('CONGRESS_DEBUG') and not getattr(parse_house_pdf, 'shown', 0):
        parse_house_pdf.shown = 1
        print('----- TABLE ROWS -----')
        for r in rows[:25]:
            print('   ', r)
    trades = []
    for r in rows:
        if not any(c in TYPES for c in r):
            one = one_cell(clean(' '.join(c for c in r if c)))
            if one:
                r = one
        # find the transaction-type cell followed by two dates
        for i in range(len(r) - 2):
            ty = r[i]
            if ty in TYPES and re.fullmatch(r'\d{2}/\d{2}/\d{4}', r[i + 1] or '') and re.fullmatch(r'\d{2}/\d{2}/\d{4}', r[i + 2] or ''):
                asset_cell = r[i - 1] if i >= 1 else ''
                owner = r[i - 2] if i >= 2 and r[i - 2] in OWNERS else ''
                m = re.match(r'^(SP|JT|DC)\s+(.*)$', asset_cell)
                if not owner and m:
                    owner, asset_cell = m.group(1), m.group(2)
                asset_cell = re.split(r'\s+(?:F\s*S|S\s*O|D|C)\s*:', asset_cell)[0]
                tk = re.search(r'\(([A-Z][A-Z0-9.\-/]{0,7})\)', asset_cell)
                kind = re.search(r'\[([A-Z]{2})\]', asset_cell)
                name = re.sub(r'\s*\([A-Z][A-Z0-9.\-/]{0,7}\)|\s*\[[A-Z]{2}\]', '', asset_cell).strip(' -')
                amt_cell = ' '.join(x for x in r[i + 3:i + 5] if x)
                lo, hi = amount(amt_cell)
                trades.append({
                    'owner': OWNERS.get(owner, 'Self'), 'asset': name[:160], 'ticker': tk.group(1).replace('/', '.') if tk else None,
                    'asset_type': kind.group(1) if kind else None, 'type': TYPES[ty],
                    'tdate': iso(r[i + 1]), 'notified': iso(r[i + 2]), 'amt_lo': lo, 'amt_hi': hi,
                })
                break
    if not trades and os.environ.get('CONGRESS_DEBUG'):
        print('----- UNPARSED -----')
        for r in rows[:6]:
            print('   ', r)
        print('    text:', clean(text)[:600])
    return trades, (None if trades else 'no transactions parsed')


def house(year, known, members, limit, sess):
    r = sess.get(HOUSE_ZIP.format(y=year), timeout=120)
    if r.status_code != 200:
        print('house index', year, r.status_code, file=sys.stderr)
        return []
    z = zipfile.ZipFile(io.BytesIO(r.content))
    xmlname = next(n for n in z.namelist() if n.endswith('.xml'))
    root = ET.fromstring(z.read(xmlname))
    out = []
    rows = [m for m in root.iter('Member') if (m.findtext('FilingType') or '') == 'P']
    rows.sort(key=lambda m: iso(m.findtext('FilingDate') or '') or '', reverse=True)
    for m in rows:
        doc = m.findtext('DocID')
        fid = f'H:{doc}'
        if fid in known:
            continue
        if len(out) >= limit:
            break
        first, last = (m.findtext('First') or '').strip(), (m.findtext('Last') or '').strip()
        sd = (m.findtext('StateDst') or '').strip()
        mem = members.find('H', first, last, sd[:2] or None)
        url = HOUSE_PDF.format(y=year, doc=doc)
        rec = {'id': fid, 'filed': iso(m.findtext('FilingDate') or ''), 'url': url, **member_fields(mem, 'H', first, last, sd[:2], sd[2:])}
        if not doc.startswith('2'):  # 8xxxxxxx DocIDs are scanned paper filings
            rec.update(trades=[], note='scanned paper filing')
        else:
            p = sess.get(url, timeout=60)
            if p.status_code != 200:
                print('pdf', doc, p.status_code, file=sys.stderr)
                continue
            try:
                trades, note = parse_house_pdf(p.content)
            except Exception as e:
                trades, note = [], f'parse error: {e}'[:200]
            rec.update(trades=trades or [], note=note)
            time.sleep(0.3)
        out.append(rec)
    return out


# ---------- Senate ----------
def senate(known, members, limit, sess, days):
    home = sess.get(f'{SENATE}/search/home/', timeout=60)
    tok = re.search(r'name="csrfmiddlewaretoken" value="([^"]+)"', home.text)
    if not tok:
        print('senate: no csrf token', home.status_code, file=sys.stderr)
        return []
    sess.post(f'{SENATE}/search/home/', data={'prohibition_agreement': '1', 'csrfmiddlewaretoken': tok.group(1)}, headers={'Referer': f'{SENATE}/search/home/'}, timeout=60)
    csrf = sess.cookies.get('csrftoken')
    start = (dt.date.today() - dt.timedelta(days=days)).strftime('%m/%d/%Y 00:00:00')
    out, offset = [], 0
    while len(out) < limit:
        r = sess.post(f'{SENATE}/search/report/data/', data={
            'start': offset, 'length': 100, 'report_types': '[11]', 'filer_types': '[1]', 'submitted_start_date': start,
            'submitted_end_date': '', 'candidate_state': '', 'senator_state': '', 'office_id': '', 'first_name': '', 'last_name': '',
            'csrfmiddlewaretoken': csrf}, headers={'Referer': f'{SENATE}/search/', 'X-CSRFToken': csrf}, timeout=60)
        if r.status_code != 200:
            print('senate search', r.status_code, file=sys.stderr)
            break
        data = r.json().get('data', [])
        if not data:
            break
        for first, last, _full, link, filed in data:
            href = re.search(r'href="([^"]+)"', link).group(1)
            fid = 'S:' + href.rstrip('/').split('/')[-1]
            if fid in known or len(out) >= limit:
                continue
            mem = members.find('S', first, last)
            rec = {'id': fid, 'filed': iso(filed), 'url': SENATE + href, **member_fields(mem, 'S', first.title(), last.title())}
            if '/paper/' in href:
                rec.update(trades=[], note='scanned paper filing')
            else:
                p = sess.get(SENATE + href, timeout=60)
                rec.update(trades=parse_senate(p.text), note=None)
                if not rec['trades']:
                    rec['note'] = 'no transactions parsed'
                time.sleep(0.3)
            out.append(rec)
        offset += 100
    return out


def strip(h):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', h)).replace('\xa0', ' ')).strip()


def tidy_asset(a):
    # Senate private holdings read 'X Company: Y (City, ST) Description: Z'; keep 'X: Y (City, ST), Z'
    a = re.sub(r'\s*Company:\s*', ': ', a, count=1)
    return re.sub(r'\s*Description:\s*', ', ', a, count=1).strip(' ,:')


def parse_senate(page):
    body = re.search(r'<tbody>(.*?)</tbody>', page, re.S)
    if not body:
        return []
    trades = []
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', body.group(1), re.S):
        c = [strip(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if len(c) < 8:
            continue
        # #, date, owner, ticker, asset, asset type, type, amount, comment
        lo, hi = amount(c[7])
        tk = c[3] if re.fullmatch(r'[A-Z][A-Z0-9.\-]{0,7}', c[3] or '') else None
        trades.append({'tdate': iso(c[1]), 'notified': None, 'owner': c[2], 'ticker': tk, 'asset': tidy_asset(c[4])[:160], 'asset_type': c[5],
                       'type': c[6], 'amt_lo': lo, 'amt_hi': hi})
    return trades


# ---------- Supabase ----------
def rpc(fn, payload):
    url = os.environ['SUPABASE_URL'].rstrip('/') + f'/rest/v1/rpc/{fn}'
    key = os.environ['SUPABASE_SECRET_KEY']
    r = requests.post(url, json=payload, headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'}, timeout=120)
    r.raise_for_status()
    return r.json()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--limit', type=int, default=300, help='new filings per chamber per run')
    ap.add_argument('--days', type=int, default=30, help='Senate look-back')
    ap.add_argument('--rematch', action='store_true', help='Fetch again filings whose member was not matched')
    ap.add_argument('--years', default='', help='Years to scan, e.g. 2025,2026 (House by year; Senate from Jan 1 of the first)')
    a = ap.parse_args()
    known = set() if a.dry_run else set(rpc('tt_congress_known', {}))
    if a.rematch and not a.dry_run:
        known -= set(rpc('tt_congress_unmatched', {}))
    members = Members()
    sess = requests.Session()
    sess.headers.update(UA)
    today = dt.date.today()
    years = [int(y) for y in a.years.split(',') if y] or ([today.year - 1, today.year] if today.month == 1 else [today.year])
    if a.years:  # a backfill covers the Senate for the same years
        a.days = max(a.days, (today - dt.date(min(years), 1, 1)).days)
    recs = []
    for y in years:
        recs += house(y, known, members, a.limit, sess)
    try:
        recs += senate(known, members, a.limit, sess, a.days)
    except Exception as e:
        print('senate failed:', e, file=sys.stderr)
    n_tx = sum(len(r['trades']) for r in recs)
    print(f'{len(recs)} new filings, {n_tx} transactions; unmatched members: {sorted({r["member"] for r in recs if not r["bioguide"]})[:20]}')
    if a.dry_run:
        for r in sorted(recs, key=lambda r: r['note'] or '')[:16]:
            print(json.dumps({k: v for k, v in r.items() if k != 'trades'}), 'trades:', len(r['trades']))
            for t in r['trades'][:6]:
                print('   ', json.dumps(t))
        notes = {}
        for r in recs:
            notes[r['note']] = notes.get(r['note'], 0) + 1
        print('notes:', notes)
        return
    for i in range(0, len(recs), 50):
        rpc('tt_congress_load', {'p_filings': recs[i:i + 50]})
    print('loaded')


if __name__ == '__main__':
    main()
