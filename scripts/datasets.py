"""Build small JSON datasets from official bulk files that block direct database fetches.

  property  Census ACS 5-year: median real estate taxes paid (B25103) and median home value (B25077)
            for every state and county -> data/property_tax.json
  rpp       BEA Regional Price Parities by state and metro area (SARPP, MARPP) -> data/rpp.json

Each file is written to data/ and committed by the workflow; the database loads it from the repository.
"""
import csv, io, json, re, sys, zipfile
import requests

UA = {'User-Agent': 'Mozilla/5.0 (compatible; EconGlance research; econglance@outlook.com)'}


def get(url, **kw):
    r = requests.get(url, headers=UA, timeout=300, **kw)
    print('GET', url, r.status_code, len(r.content))
    r.raise_for_status()
    return r


def acs_table(year, table):
    url = f'https://www2.census.gov/programs-surveys/acs/summary_file/{year}/table-based-SF/data/5YRData/acsdt5y{year}-{table}.dat'
    text = get(url).text
    rows = csv.reader(io.StringIO(text), delimiter='|')
    hdr = next(rows)
    est = hdr.index(f'{table.upper()}_E001')
    out = {}
    for r in rows:
        g = r[0]
        if g.startswith('0400000US') or g.startswith('0500000US'):
            try:
                out[g] = float(r[est])
            except ValueError:
                pass
    return out


def county_names(year):
    for y in (year, year - 1, 2023, 2022):
        try:
            t = get(f'https://www2.census.gov/geo/docs/reference/codes2020/national_county{y}.txt' if y >= 2023 else 'https://www2.census.gov/geo/docs/reference/codes2020/national_county2020.txt').text
            break
        except Exception as ex:
            print('names', y, ex)
    names = {}
    rd = csv.DictReader(io.StringIO(t), delimiter='|')
    for r in rd:
        fips = (r.get('STATEFP') or '') + (r.get('COUNTYFP') or '')
        names[fips] = (r.get('COUNTYNAME') or r.get('COUNTY_NAME') or '').strip()
    print('county names', len(names))
    return names


def property_tax(year):
    tax, val = acs_table(year, 'b25103'), acs_table(year, 'b25077')
    inc, rent, pop = acs_table(year, 'b19013'), acs_table(year, 'b25064'), acs_table(year, 'b01003')
    names = county_names(year)
    out = []
    for g, t in tax.items():
        v = val.get(g)
        lvl = 'state' if g.startswith('0400000US') else 'county'
        fips = g.split('US')[1]
        out.append({'fips': fips, 'level': lvl, 'name': names.get(fips, '') if lvl == 'county' else '', 'tax': t, 'value': v, 'inc': inc.get(g), 'rent': rent.get(g), 'pop': pop.get(g)})
    print(len(out), 'geographies')
    return {'year': year, 'source': f'ACS 5-year {year - 4}-{year}', 'rows': out}


def rpp():
    res = {}
    for kind, url in (('state', 'https://apps.bea.gov/regional/zip/SARPP.zip'), ('metro', 'https://apps.bea.gov/regional/zip/MARPP.zip')):
        z = zipfile.ZipFile(io.BytesIO(get(url).content))
        print(kind, z.namelist())
        csvs = [n for n in z.namelist() if n.lower().endswith('.csv')]
        prefix = 'SARPP_' if kind == 'state' else 'MARPP_'
        name = next((n for n in csvs if n.upper().startswith(prefix)), csvs[0])
        rd = csv.DictReader(io.StringIO(z.read(name).decode('latin-1')))
        years = [c for c in rd.fieldnames if re.fullmatch(r'\d{4}', c.strip())]
        rows = []
        for r in rd:
            desc = (r.get('Description') or '').strip()
            line = (r.get('LineCode') or '').strip()
            if line not in ('1', '2', '3', '4', '5'):
                continue
            vals = {y.strip(): r[y].strip() for y in years if r.get(y) and r[y].strip() not in ('(NA)', '(D)', '')}
            rows.append({'fips': r['GeoFIPS'].strip().strip('"').strip(), 'name': r['GeoName'].strip(), 'line': int(line), 'desc': desc, 'vals': vals})
        print(kind, len(rows), 'rows; years', years[-3:], 'lines', sorted({(x['line'], x['desc']) for x in rows})[:6])
        res[kind] = rows
    return res


def scf(year):
    z = zipfile.ZipFile(io.BytesIO(get(f'https://www.federalreserve.gov/econres/files/scfp{year}excel.zip').content))
    print('scf', z.namelist())
    rd = csv.DictReader(io.StringIO(z.read(z.namelist()[0]).decode('latin-1')))
    cols = {c.upper(): c for c in rd.fieldnames}
    want = ['AGE', 'WGT', 'NETWORTH', 'RETQLIQ', 'INCOME', 'ASSET', 'DEBT', 'HOMEEQ', 'FIN', 'LIQ', 'OCCAT1', 'EDCL', 'SAVED', 'VEHIC', 'HOUSES', 'MRTHEL', 'EQUITY']
    print('missing', [w for w in want if w not in cols])
    recs = [{w: float(r[cols[w]]) for w in want if w in cols} for r in rd]
    print(len(recs), 'records')
    groups = [('all', 0, 200), ('under35', 0, 34), ('35-44', 35, 44), ('45-54', 45, 54), ('55-64', 55, 64), ('65-74', 65, 74), ('75+', 75, 200)]
    single = list(range(18, 81, 1))
    P = [1, 5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95, 99]

    def wpct(pairs, ps):
        pairs.sort()
        tot = sum(w for _, w in pairs)
        out, acc, i = [], 0, 0
        for p in ps:
            target = tot * p / 100
            while i < len(pairs) and acc + pairs[i][1] < target:
                acc += pairs[i][1]; i += 1
            out.append(round(pairs[min(i, len(pairs) - 1)][0]))
        return out

    res = {'year': year, 'p': P, 'groups': {}}
    for name, lo, hi in groups:
        g = [r for r in recs if lo <= r['AGE'] <= hi]
        tw = sum(r['WGT'] for r in g)
        d = {}
        for v in ('NETWORTH', 'RETQLIQ', 'INCOME', 'HOMEEQ', 'FIN', 'LIQ', 'DEBT'):
            d[v] = {'pct': wpct([(r[v], r['WGT']) for r in g], P), 'mean': round(sum(r[v] * r['WGT'] for r in g) / tw)}
        holders = [r for r in g if r['RETQLIQ'] > 0]
        d['RET_HOLDERS'] = {'share': round(sum(r['WGT'] for r in holders) / tw * 100, 1), 'pct': wpct([(r['RETQLIQ'], r['WGT']) for r in holders], P), 'mean': round(sum(r['RETQLIQ'] * r['WGT'] for r in holders) / sum(r['WGT'] for r in holders))}
        res['groups'][name] = d
        print(name, 'NW median', d['NETWORTH']['pct'][7], 'mean', d['NETWORTH']['mean'], 'ret holders', d['RET_HOLDERS']['share'], d['RET_HOLDERS']['pct'][7])
    # rolling 5-year age windows for a smoother by-age curve
    res['byAge'] = {}
    for a in range(22, 81, 1):
        g = [r for r in recs if a - 2 <= r['AGE'] <= a + 2]
        res['byAge'][a] = {'nw': wpct([(r['NETWORTH'], r['WGT']) for r in g], [25, 50, 75, 90]), 'ret': wpct([(r['RETQLIQ'], r['WGT']) for r in g], [25, 50, 75, 90])}
    res['rule'] = scf_rule(recs, wpct)
    return res


def scf_rule(recs, wpct):
    """The Millionaire Next Door (1996) checked against today's families: age x income / 10, and what
    millionaires look like. $50,000 and $1 million of 1996 are about $102,500 and $2.05 million of 2025 (CPI)."""
    def share(g, f):
        tw = sum(r['WGT'] for r in g)
        return round(sum(r['WGT'] for r in g if f(r)) / tw * 100, 1) if tw else None

    def med(g, f):
        x = sorted((f(r), r['WGT']) for r in g)
        half, acc = sum(w for _, w in x) / 2, 0
        for v, w in x:
            acc += w
            if acc >= half: return round(v, 3)

    ratio = lambda r: r['NETWORTH'] / (r['AGE'] * r['INCOME'] / 10)
    out = {'fit': {}, 'rich': {}}
    base = [r for r in recs if 25 <= r['AGE'] <= 65 and r['INCOME'] >= 102500]
    mid = [r for r in recs if 25 <= r['AGE'] <= 65 and 50000 <= r['INCOME'] < 102500]
    cuts = {'all': base, 'mid': mid, '25-34': [r for r in base if r['AGE'] < 35], '35-44': [r for r in base if 35 <= r['AGE'] < 45], '45-54': [r for r in base if 45 <= r['AGE'] < 55], '55-65': [r for r in base if r['AGE'] >= 55],
            'employee': [r for r in base if r['OCCAT1'] == 1], 'self': [r for r in base if r['OCCAT1'] == 2],
            'college': [r for r in base if r['EDCL'] == 4], 'nocollege': [r for r in base if r['EDCL'] < 4],
            'saved': [r for r in base if r['SAVED'] == 1], 'notsaved': [r for r in base if r['SAVED'] == 0],
            'mort2': [r for r in base if r['MRTHEL'] > 2 * r['INCOME']], 'mortok': [r for r in base if 0 < r['MRTHEL'] <= 2 * r['INCOME']]}
    for k, g in cuts.items():
        out['fit'][k] = {'n': len(g) // 5, 'share': share(recs, lambda r: False) if not g else round(sum(r['WGT'] for r in g) / sum(r['WGT'] for r in recs) * 100, 1), 'med': med(g, ratio), 'top': share(g, lambda r: ratio(r) >= 2), 'ok': share(g, lambda r: ratio(r) >= 1), 'low': share(g, lambda r: ratio(r) <= 0.5)}
        print('rule', k, out['fit'][k])
    for k, lo, hi in (('rich', 2.05e6, 1e18), ('mil', 1e6, 1e18), ('mid', 1e5, 1e6)):
        g = [r for r in recs if lo <= r['NETWORTH'] < hi]; w = [r for r in g if r['OCCAT1'] in (1, 2)]
        out['rich'][k] = {'n': len(g) // 5, 'share': round(sum(r['WGT'] for r in g) / sum(r['WGT'] for r in recs) * 100, 1), 'age': med(g, lambda r: r['AGE']), 'self': share(w, lambda r: r['OCCAT1'] == 2), 'notworking': share(g, lambda r: r['OCCAT1'] not in (1, 2)), 'college': share(g, lambda r: r['EDCL'] == 4), 'income': med(g, lambda r: r['INCOME']), 'incshare': med(g, lambda r: r['INCOME'] / r['NETWORTH'] * 100), 'cars': med(g, lambda r: r['VEHIC']), 'carshare': med(g, lambda r: r['VEHIC'] / r['NETWORTH'] * 100), 'home': med(g, lambda r: r['HOUSES']), 'homeshare': med(g, lambda r: r['HOMEEQ'] / r['NETWORTH'] * 100), 'mort': share(g, lambda r: r['MRTHEL'] > 0), 'saved': share(g, lambda r: r['SAVED'] == 1), 'stocks': share(g, lambda r: r['EQUITY'] > 0)}
        print('rich', k, out['rich'][k])
    return out


def fmr(fy):
    """HUD Fair Market Rents by county from HUD's public ArcGIS open-data service (the huduser.gov file
    download is not reliably reachable from automated jobs)."""
    base = 'https://services.arcgis.com/VTyQ9soqVukalItT/arcgis/rest/services/Fair_Market_Rents/FeatureServer/0/query'
    out, off = [], 0
    while True:
        r = requests.get(base, headers=UA, timeout=120, params={'where': '1=1', 'outFields': '*', 'returnGeometry': 'false', 'f': 'json', 'resultOffset': off, 'resultRecordCount': 2000})
        js = r.json()
        feats = js.get('features', [])
        if off == 0:
            print('arcgis', r.status_code, 'fields', [f['name'] for f in js.get('fields', [])], js.get('error'))
        out += [f['attributes'] for f in feats]
        if not feats or not js.get('exceededTransferLimit'):
            break
        off += len(feats)
    print('arcgis rows', len(out), out[:2])
    return {'fy': fy, 'arcgis': out}


def electricity():
    """EIA Electric Power Monthly table 5.6.A: average retail price of electricity by state and sector (cents/kWh)."""
    import openpyxl
    r = get('https://www.eia.gov/electricity/monthly/xls/table_5_06_a.xlsx')
    wb = openpyxl.load_workbook(io.BytesIO(r.content), read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = [list(x) for x in ws.iter_rows(values_only=True)]
    for x in rows[:6]:
        print('hdr', x)
    out = {'title': ' '.join(str(c) for c in rows[0] if c), 'head': [str(c) if c is not None else '' for c in rows[1]] + [str(c) if c is not None else '' for c in rows[2]], 'rows': []}
    for x in rows[2:]:
        if x and isinstance(x[0], str) and any(isinstance(c, (int, float)) for c in x[1:]):
            out['rows'].append([x[0].strip()] + [c if isinstance(c, (int, float)) else None for c in x[1:]])
    print(len(out['rows']), 'rows', out['rows'][:3])
    return out


def naic():
    """NAIC Auto Insurance Database Average Premium Supplement: average expenditure and premiums by state."""
    import pdfplumber
    r = get('https://content.naic.org/sites/default/files/2024-adb-average-premium-supplement.pdf')
    out = {'tables': []}
    with pdfplumber.open(io.BytesIO(r.content)) as pdf:
        print('pages', len(pdf.pages))
        for i, pg in enumerate(pdf.pages):
            text = pg.extract_text() or ''
            first = text.split('\n')[:3]
            tabs = pg.extract_tables()
            out.setdefault('text', []).append(text)
            if tabs:
                print('page', i + 1, first, 'tables', [len(t) for t in tabs])
                for t in tabs:
                    out['tables'].append({'page': i + 1, 'head': first, 'rows': t})
    for t in out['tables'][:40]:
        if len(t['rows']) > 40:
            print('== page', t['page'], t['head'])
            for row in t['rows'][:6]:
                print('  ', row)
    return out


def childcare():
    """DOL Women's Bureau National Database of Childcare Prices: latest year per county, plus state estimates."""
    import openpyxl
    out = {}
    r = get('https://www.dol.gov/sites/dolgov/files/WB/NDCP2022.xlsx')
    wb = openpyxl.load_workbook(io.BytesIO(r.content), read_only=True, data_only=True)
    print('county sheets', wb.sheetnames)
    ws = wb[wb.sheetnames[0]]
    it = ws.iter_rows(values_only=True)
    hdr = [str(h).strip() if h is not None else '' for h in next(it)]
    print('county header', hdr)
    want = ['State_Name', 'State_Abbreviation', 'County_Name', 'County_FIPS_Code', 'StudyYear', 'MHI_2018', 'MHI', 'MFI_2018', 'MFI', 'TotalPop',
            'MCInfant', 'MCToddler', 'MCPreschool', 'MCSA', 'MFCCInfant', 'MFCCToddler', 'MFCCPreschool', 'MFCCSA']
    lower = {h.lower(): i for i, h in enumerate(hdr)}
    idx = {w: lower[w.lower()] for w in want if w.lower() in lower}
    print('using', list(idx))
    best = {}
    for row in it:
        d = {w: row[i] for w, i in idx.items()}
        f = d.get('County_FIPS_Code')
        y = d.get('StudyYear')
        if f is None or y is None:
            continue
        if f not in best or y > best[f]['StudyYear']:
            best[f] = d
    out['county'] = list(best.values())
    print(len(out['county']), 'counties; sample', out['county'][:2])
    r2 = get('https://www.dol.gov/sites/dolgov/files/WB/NDCP2022-state-level-estimates-and-rankings.xlsx')
    wb2 = openpyxl.load_workbook(io.BytesIO(r2.content), read_only=True, data_only=True)
    out['state_sheets'] = {}
    for name in wb2.sheetnames:
        rows = [[c for c in x] for x in wb2[name].iter_rows(values_only=True)]
        out['state_sheets'][name] = rows[:80]
        print('state sheet', name, rows[:4])
    return out


def homeowners():
    import pdfplumber
    r = get('https://content.naic.org/sites/default/files/publication-hmr-zu-homeowners-report.pdf')
    out = {'text': []}
    with pdfplumber.open(io.BytesIO(r.content)) as pdf:
        print('pages', len(pdf.pages))
        n = len(pdf.pages)
        for i, pg in enumerate(pdf.pages):
            t = pg.extract_text() or ''
            out['text'].append(t)
            print('page', i + 1, ' / '.join(t.split('\n')[:4])[:200])
    return out


def scorecard():
    # The download page blocks automated requests; the data.gov catalog lists the same official files.
    links = ['https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_05192025.zip']
    for d in ('06102026', '06092026', '06112026', '11172025'):
        links.insert(0, f'https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_{d}.zip')
    print('links', links)
    content = None
    for u in links:
        try:
            content = get(u).content
            links = [u]
            break
        except Exception as ex:
            print('miss', u, ex)
    z = zipfile.ZipFile(io.BytesIO(content))
    name = next(n for n in z.namelist() if n.lower().endswith('.csv'))
    rd = csv.DictReader(io.StringIO(z.read(name).decode('utf-8', 'replace')))
    keep = ['UNITID', 'INSTNM', 'CITY', 'STABBR', 'CONTROL', 'PREDDEG', 'HIGHDEG', 'UGDS', 'ADM_RATE', 'TUITIONFEE_IN', 'TUITIONFEE_OUT', 'COSTT4_A', 'NPT4_PUB', 'NPT4_PRIV',
            'NPT41_PUB', 'NPT41_PRIV', 'NPT45_PUB', 'NPT45_PRIV', 'MD_EARN_WNE_P10', 'MD_EARN_WNE_1YR', 'GRAD_DEBT_MDN', 'C150_4', 'C150_L4', 'RET_FT4', 'PCTPELL', 'CURROPER', 'INSTURL']
    rows = []
    for r in rd:
        if r.get('CURROPER') == '0' or r.get('PREDDEG') not in ('2', '3'):
            continue
        rows.append({k: r.get(k) for k in keep})
    print(len(rows), 'institutions', rows[:1])
    return {'source': links[0], 'rows': rows}


def oews(yy):
    out = {}
    for kind in ('nat', 'st'):
        z = zipfile.ZipFile(io.BytesIO(get(f'https://www.bls.gov/oes/special-requests/oesm{yy}{kind}.zip').content))
        name = next(n for n in z.namelist() if n.lower().endswith('.xlsx'))
        import openpyxl
        wb = openpyxl.load_workbook(io.BytesIO(z.read(name)), read_only=True, data_only=True)
        ws = wb[wb.sheetnames[0]]
        it = ws.iter_rows(values_only=True)
        hdr = [str(h).strip().upper() if h else '' for h in next(it)]
        print(kind, name, hdr)
        ix = {h: i for i, h in enumerate(hdr)}
        rows = []
        for r in it:
            if (r[ix['O_GROUP']] or '').lower() not in ('detailed', 'major', 'total') and 'O_GROUP' in ix:
                continue
            if 'I_GROUP' in ix and str(r[ix['I_GROUP']]).lower() != 'cross-industry':
                continue
            rows.append([r[ix['PRIM_STATE']] if 'PRIM_STATE' in ix else r[ix.get('AREA_TITLE', 0)], r[ix['OCC_CODE']], r[ix['OCC_TITLE']], r[ix['O_GROUP']],
                         r[ix['TOT_EMP']], r[ix['A_MEAN']], r[ix['A_PCT10']], r[ix['A_PCT25']], r[ix['A_MEDIAN']], r[ix['A_PCT75']], r[ix['A_PCT90']], r[ix['H_MEDIAN']]])
        print(kind, len(rows), rows[:2])
        out[kind] = rows
    return out


def fhfa_metro():
    """FHFA All-Transactions HPI for ~410 metro areas and divisions (quarterly, NSA)."""
    text = None
    for url in ['https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_at_metro.csv',
                'https://www.fhfa.gov/DataTools/Downloads/Documents/HPI/HPI_AT_metro.csv']:
        try:
            text = get(url).text
            break
        except Exception as err:
            print('failed', url, err)
    if text is None:
        raise SystemExit('FHFA metro file not reachable')
    out = {}
    for r in csv.reader(io.StringIO(text)):
        if len(r) < 5 or not r[1].strip().isdigit():
            continue
        try:
            yr, q, v = int(r[2]), int(r[3]), float(r[4])
        except ValueError:
            continue
        if yr < 1999:
            continue
        m = out.setdefault(r[1].strip(), {'n': r[0].strip(), 'q': []})
        m['q'].append([f'{yr}Q{q}', v])
    print('fhfa metros', len(out))
    return out


if __name__ == '__main__':
    which = sys.argv[1]
    import os
    os.makedirs('data', exist_ok=True)
    if which == 'property':
        d = property_tax(int(sys.argv[2]) if len(sys.argv) > 2 else 2024)
        json.dump(d, open('data/property_tax.json', 'w'), separators=(',', ':'))
    elif which == 'scf':
        json.dump(scf(int(sys.argv[2]) if len(sys.argv) > 2 else 2025), open('data/scf.json', 'w'), separators=(',', ':'))
    elif which == 'eia':
        json.dump(electricity(), open('data/electricity.json', 'w'), separators=(',', ':'))
    elif which == 'naic':
        json.dump(naic(), open('data/naic_raw.json', 'w'), separators=(',', ':'))
    elif which == 'childcare':
        json.dump(childcare(), open('data/childcare_raw.json', 'w'), separators=(',', ':'), default=str)
    elif which == 'homeowners':
        json.dump(homeowners(), open('data/homeowners_raw.json', 'w'), separators=(',', ':'))
    elif which == 'scorecard':
        json.dump(scorecard(), open('data/scorecard.json', 'w'), separators=(',', ':'))
    elif which == 'oews':
        json.dump(oews(sys.argv[2] if len(sys.argv) > 2 else '25'), open('data/oews.json', 'w'), separators=(',', ':'), default=str)
    elif which == 'fmr':
        json.dump(fmr(int(sys.argv[2]) if len(sys.argv) > 2 else 2027), open('data/fmr.json', 'w'), separators=(',', ':'))
    elif which == 'fhfa':
        json.dump(fhfa_metro(), open('data/fhfa_metro.json', 'w'), separators=(',', ':'))
    elif which == 'rpp':
        json.dump(rpp(), open('data/rpp.json', 'w'), separators=(',', ':'))
