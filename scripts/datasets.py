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
    names = county_names(year)
    out = []
    for g, t in tax.items():
        v = val.get(g)
        lvl = 'state' if g.startswith('0400000US') else 'county'
        fips = g.split('US')[1]
        out.append({'fips': fips, 'level': lvl, 'name': names.get(fips, '') if lvl == 'county' else '', 'tax': t, 'value': v})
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


if __name__ == '__main__':
    which = sys.argv[1]
    import os
    os.makedirs('data', exist_ok=True)
    if which == 'property':
        d = property_tax(int(sys.argv[2]) if len(sys.argv) > 2 else 2024)
        json.dump(d, open('data/property_tax.json', 'w'), separators=(',', ':'))
    elif which == 'rpp':
        json.dump(rpp(), open('data/rpp.json', 'w'), separators=(',', ':'))
