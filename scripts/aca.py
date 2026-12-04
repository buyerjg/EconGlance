"""Summarize the CMS QHP Landscape file (HealthCare.gov states) by county.

For each county: plan and insurer counts, the lowest bronze, lowest silver, benchmark (second-lowest-cost
silver, SLCSP) and lowest gold monthly premiums at the ages the file lists, plus the median bronze and
silver deductibles. Writes aca_counties.json; with SUPABASE_SECRET_KEY set (and not --dry-run) it also
loads the result through tt_aca_load.
"""
import argparse, csv, io, json, os, re, statistics, sys, zipfile
import requests

URL = 'https://data.healthcare.gov/datafile/py{y}/individual_market_medical.zip'
UA = {'User-Agent': 'EconGlance research econglance@outlook.com'}
AGES = ['0-14', '21', '27', '30', '40', '50', '60']


def money(s):
    s = (s or '').replace('$', '').replace(',', '').strip()
    try:
        return float(s)
    except ValueError:
        return None


def find(cols, *pats):
    for p in pats:
        for c in cols:
            if re.search(p, c, re.I):
                return c
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--year', type=int, required=True)
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    r = requests.get(URL.format(y=a.year), headers=UA, timeout=300)
    print('download', r.status_code, len(r.content))
    r.raise_for_status()
    z = zipfile.ZipFile(io.BytesIO(r.content))
    print('zip contents:', z.namelist())
    name = next((n for n in z.namelist() if n.lower().endswith(('.csv', '.txt'))), None)
    if name:
        rd = csv.DictReader(io.StringIO(z.read(name).decode('utf-8-sig', errors='replace')))
        cols = rd.fieldnames
    else:
        import openpyxl
        name = next(n for n in z.namelist() if n.lower().endswith(('.xlsx', '.xlsm')))
        wb = openpyxl.load_workbook(io.BytesIO(z.read(name)), read_only=True, data_only=True)
        ws = wb.worksheets[0]
        it = ws.iter_rows(values_only=True)
        hdr = None
        for row in it:  # the header row is the first row whose cells include 'State Code'
            if row and any(str(v or '').strip() == 'State Code' for v in row):
                hdr = [str(v or '').strip() for v in row]
                break
        cols = hdr
        rd = ({h: ('' if v is None else str(v)) for h, v in zip(hdr, row)} for row in it)
    print('columns:', cols)
    c_state = find(cols, r'^State Code$', r'State')
    c_fips = find(cols, r'FIPS County Code', r'FIPS')
    c_county = find(cols, r'^County Name$', r'County')
    c_metal = find(cols, r'^Metal Level$', r'Metal')
    c_issuer = find(cols, r'^Issuer Name$', r'Issuer Name')
    c_plan = find(cols, r'Plan ID \(Standard Component\)', r'Plan ID')
    c_ded_b = find(cols, r'Medical Deductible\s*-\s*Individual\s*-\s*Standard', r'Medical Deductible.*Individual')
    c_prem = {age: find(cols, rf'Premium Child Age {re.escape(age)}$' if age == '0-14' else rf'Premium Adult Individual Age {age}$') for age in AGES}
    print('mapped:', dict(state=c_state, fips=c_fips, county=c_county, metal=c_metal, issuer=c_issuer, plan=c_plan, ded=c_ded_b, prem=c_prem))
    if not all([c_state, c_fips, c_metal, c_prem['40']]):
        sys.exit('required columns not found')
    counties = {}
    for row in rd:
        fips = (row.get(c_fips) or '').strip().zfill(5)
        if not fips.strip('0'):
            continue
        c = counties.setdefault(fips, {'fips': fips, 'state': row.get(c_state, '').strip(), 'county': (row.get(c_county) or '').strip().title(), 'plans': {}, 'issuers': set()})
        c['issuers'].add((row.get(c_issuer) or '').strip())
        metal = (row.get(c_metal) or '').strip().lower()
        pid = (row.get(c_plan) or '').strip()
        prem = {age: money(row.get(col)) for age, col in c_prem.items() if col}
        if prem.get('40') is None:
            continue
        c['plans'][pid or str(len(c['plans']))] = {'metal': metal, 'prem': prem, 'ded': money(row.get(c_ded_b)) if c_ded_b else None}
    out = []
    for c in counties.values():
        plans = list(c['plans'].values())
        def tier(metal):
            return sorted([p for p in plans if p['metal'].startswith(metal)], key=lambda p: p['prem']['40'])
        bronze, silver, gold = tier('bronze') + tier('expanded bronze'), tier('silver'), tier('gold')
        bronze.sort(key=lambda p: p['prem']['40'])
        def at(p):
            return {age: p['prem'].get(age) for age in AGES} if p else None
        def med(lst):
            v = [p['ded'] for p in lst if p['ded'] is not None]
            return round(statistics.median(v)) if v else None
        out.append({
            'fips': c['fips'], 'state': c['state'], 'county': c['county'],
            'n_plans': len(plans), 'n_issuers': len([i for i in c['issuers'] if i]),
            'bronze': at(bronze[0] if bronze else None), 'silver_low': at(silver[0] if silver else None),
            'benchmark': at(silver[1] if len(silver) > 1 else (silver[0] if silver else None)),
            'gold': at(gold[0] if gold else None),
            'ded_bronze': med(bronze), 'ded_silver': med(silver),
        })
    out.sort(key=lambda x: x['fips'])
    print(len(out), 'counties in', len({x['state'] for x in out}), 'states')
    for x in out[:3]:
        print(json.dumps(x))
    json.dump({'year': a.year, 'counties': out}, open('aca_counties.json', 'w'))
    key = os.environ.get('SUPABASE_SECRET_KEY')
    if a.dry_run or not key:
        if os.environ.get('ACA_EMIT'):  # one compact line per county, for loading by hand from the job log
            for x in out:
                print('ACA|' + json.dumps(x, separators=(',', ':')))
        print('dry run: not loading')
        return
    url = os.environ['SUPABASE_URL'].rstrip('/') + '/rest/v1/rpc/tt_aca_load'
    for i in range(0, len(out), 500):
        resp = requests.post(url, json={'p_year': a.year, 'p_rows': out[i:i + 500]}, headers={'apikey': key, 'Authorization': f'Bearer {key}'}, timeout=120)
        resp.raise_for_status()
    print('loaded')


if __name__ == '__main__':
    main()
