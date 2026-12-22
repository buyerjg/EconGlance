"""Annual figures of well-known foreign companies (20-F and 40-F filers) -> Cloudflare R2.

They report under IFRS or US GAAP in their own currency, so they stay out of company_latest and the dollar rankings.
Reads the list in functions/_data_foreign.js, takes each company's annual facts from SEC companyfacts and writes
fin/foreign/<ticker>.json (page data) and fin/foreign.json (list). Without --publish it only prints the figures.
"""
import argparse, datetime as dt, json, os, re, sys
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from financials import log, r2, r2_put, sec  # noqa: E402

FORMS = ('20-F', '20-F/A', '40-F', '40-F/A', '10-K', '10-K/A', '20-FT', '10-KT', 'F-1', 'F-1/A')
D, I = 'duration', 'instant'
TAGS = {
    'ifrs-full': {
        'revenue': (D, ['Revenue', 'RevenueFromContractsWithCustomers', 'RevenueFromSaleOfGoods', 'RevenueAndOperatingIncome']),
        'net_income': (D, ['ProfitLossAttributableToOwnersOfParent', 'ProfitLossAttributableToOrdinaryEquityHoldersOfParentEntity', 'ProfitLoss']),
        'operating_income': (D, ['ProfitLossFromOperatingActivities']),
        'gross_profit': (D, ['GrossProfit']),
        'eps_diluted': (D, ['DilutedEarningsLossPerShare', 'BasicAndDilutedEarningsLossPerShare']),
        'rnd': (D, ['ResearchAndDevelopmentExpense']),
        'op_cash_flow': (D, ['CashFlowsFromUsedInOperatingActivities']),
        'capex': (D, ['PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities', 'PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets']),
        'dividends': (D, ['DividendsPaidToEquityHoldersOfParentClassifiedAsFinancingActivities', 'DividendsPaidClassifiedAsFinancingActivities']),
        'buybacks': (D, ['PaymentsToAcquireOrRedeemEntitysShares']),
        'assets': (I, ['Assets']), 'liabilities': (I, ['Liabilities']),
        'equity': (I, ['EquityAttributableToOwnersOfParent', 'Equity']),
        'cash': (I, ['CashAndCashEquivalents']),
    },
    'us-gaap': {
        'revenue': (D, ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'SalesRevenueNet', 'RevenuesNetOfInterestExpense']),
        'net_income': (D, ['NetIncomeLoss', 'ProfitLoss']),
        'operating_income': (D, ['OperatingIncomeLoss']), 'gross_profit': (D, ['GrossProfit']),
        'eps_diluted': (D, ['EarningsPerShareDiluted']), 'rnd': (D, ['ResearchAndDevelopmentExpense']),
        'op_cash_flow': (D, ['NetCashProvidedByUsedInOperatingActivities']),
        'capex': (D, ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets']),
        'dividends': (D, ['PaymentsOfDividends', 'PaymentsOfDividendsCommonStock']), 'buybacks': (D, ['PaymentsForRepurchaseOfCommonStock']),
        'assets': (I, ['Assets']), 'liabilities': (I, ['Liabilities']), 'equity': (I, ['StockholdersEquity']),
        'cash': (I, ['CashAndCashEquivalentsAtCarryingValue']),
    },
}
# Banks: cash flow and gross profit say little, and these tag "revenue" in ways that are not comparable, so it is left out.
BANKS = {'RY', 'TD', 'HSBC', 'UBS', 'MUFG', 'SAN', 'HDB', 'KB', 'SHG', 'NU'}
NO_REVENUE = {'MUFG', 'SAN', 'KB', 'SHG'}
day = dt.date.fromisoformat


def filed_xbrl(cik, after):
    """Facts read from the annual filings themselves, in companyfacts shape. SEC's API has not added IFRS filings
    made since about April 2026 (seen 2026-12), so newer 20-F and 40-F reports come from their own XBRL document."""
    resp = sec(f'https://data.sec.gov/submissions/CIK{cik:010d}.json')
    if resp.status_code != 200:
        return []
    rec = resp.json()['filings']['recent']
    out = []
    todo = [i for i, form in enumerate(rec['form']) if form in FORMS and rec['isXBRL'][i] and rec['filingDate'][i] > after][:3]
    for i in reversed(todo):
        accn, base = rec['accessionNumber'][i], f"https://www.sec.gov/Archives/edgar/data/{cik}/{rec['accessionNumber'][i].replace('-', '')}/"
        idx = sec(base + 'index.json')
        if idx.status_code != 200:
            continue
        names = [x['name'] for x in idx.json()['directory']['item']]
        doc = next((n for n in names if n.endswith('_htm.xml')), None) or next((n for n in names if re.fullmatch(r'[a-z0-9\-]+-\d{8}\.xml', n)), None)
        if not doc:
            continue
        root = ET.fromstring(sec(base + doc).content)
        X = '{http://www.xbrl.org/2003/instance}'
        ctx, units = {}, {}
        for c in root.iter(X + 'context'):
            if c.find('.//{http://xbrl.org/2006/xbrldi}explicitMember') is not None or c.find('.//{http://xbrl.org/2006/xbrldi}typedMember') is not None:
                continue  # a segment or other breakdown, not the company total
            g = lambda k: (c.findtext(f'{X}period/{X}{k}') or '').strip()[:10] or None  # noqa: E731, B023
            ctx[c.get('id')] = (g('startDate'), g('endDate') or g('instant'))
        for u in root.iter(X + 'unit'):
            m = [x.text.strip().split(':')[-1] for x in u.iter(X + 'measure')]
            units[u.get('id')] = '/'.join(m)
        for el in root:
            m = re.match(r'\{([^}]*)\}(.+)', el.tag if isinstance(el.tag, str) else '')
            c = ctx.get(el.get('contextRef'))
            if not m or not c or not c[1] or el.get('unitRef') not in units or not (el.text or '').strip():
                continue
            tax = 'ifrs-full' if 'ifrs-full' in m[1] else 'us-gaap' if 'us-gaap' in m[1] else 'own'
            out.append((tax, m[2], units[el.get('unitRef')], {'start': c[0], 'end': c[1], 'val': int(float(el.text)) if float(el.text).is_integer() else float(el.text), 'form': rec['form'][i], 'filed': rec['filingDate'][i], 'accn': accn, 'fp': 'FY'}))
    return out


def add_newer(cik, facts):
    dates = [f['filed'] for tax in ('ifrs-full', 'us-gaap') for tag in ('Assets',) for u in facts.get(tax, {}).get(tag, {}).get('units', {}).values() for f in u if f.get('form') in FORMS]
    new = filed_xbrl(cik, max(dates, default='2023-01-01'))
    for tax, tag, unit, f in new:
        facts.setdefault(tax, {}).setdefault(tag, {}).setdefault('units', {}).setdefault(unit, []).append(f)
    return len({f['accn'] for *_, f in new})


def annual_facts(facts, tax, tag, unit, kind):
    """{end date: (value, filed, accn)}, the most recently filed figure for each fiscal year."""
    out = {}
    for f in facts.get(tax, {}).get(tag, {}).get('units', {}).get(unit, []):
        if f.get('val') is None or not (f.get('form') in FORMS or (f.get('form') == '6-K' and f.get('fp') == 'FY' and kind == D)):
            continue
        if kind == D and not (f.get('start') and 340 <= (day(f['end']) - day(f['start'])).days <= 380):
            continue
        if f['end'] not in out or (f['form'] != '6-K', f['filed']) >= (out[f['end']][3] != '6-K', out[f['end']][1]):
            out[f['end']] = (f['val'], f['filed'], f.get('accn'), f['form'])
    return out


def build(ticker, name, cik, facts):
    # Reporting basis: the taxonomy with the newest annual profit, and the currency used for the most years.
    best = None
    for tax in TAGS:
        for tag in TAGS[tax]['net_income'][1]:
            for unit in facts.get(tax, {}).get(tag, {}).get('units', {}):
                got = annual_facts(facts, tax, tag, unit, D)
                if got and re.fullmatch('[A-Z]{3}', unit):
                    key = (max(got)[:4], len(got))
                    if best is None or key > best[0]:
                        best = (key, tax, unit)
    if not best:
        return None, 'no annual profit figures'
    _, tax, cur = best
    data, used = {}, {}
    for metric, (kind, tags) in TAGS[tax].items():
        unit = cur + '/shares' if metric == 'eps_diluted' else cur
        got = [(tag, annual_facts(facts, tax, tag, unit, kind)) for tag in tags]
        got = [(tag, g) for tag, g in got if g]
        merged = {}
        if got:
            # One tag per metric, the one still in use; other tags only fill years if they agree where both report.
            newest = max(max(g) for _, g in got)
            tag, merged = next((t, dict(g)) for t, g in got if max(g) == newest)
            used[metric] = [tag]
            for t, g in got:
                both = [e for e in g if e in merged]
                if t != tag and both and all(abs(g[e][0] - merged[e][0]) <= 0.02 * abs(merged[e][0]) for e in both):
                    merged.update({e: x for e, x in g.items() if e not in merged})
                    used[metric].append(t)
        data[metric] = merged
    if ticker in NO_REVENUE:
        data['revenue'] = {}
    if ticker in BANKS:
        for k in ('op_cash_flow', 'capex', 'gross_profit'):
            data[k] = {}
    ends = sorted(set(data['net_income']) | set(data['revenue']), reverse=True)
    if not ends or (dt.date.today() - day(ends[0])).days > 700:
        return None, f'latest annual report too old ({ends[0] if ends else None})'
    ends = ends[:10]
    if ends[0] not in data['revenue'] and ticker not in NO_REVENUE:
        data['revenue'] = {}
        big = {}
        for tx in facts:
            for tag in facts[tx]:
                g = annual_facts(facts, tx, tag, cur, D).get(ends[0])
                if g and g[0] > 0:
                    big[f'{tx}:{tag}'] = g[0] / 1e9
        log(ticker, 'no revenue tag; largest figures', sorted(big.items(), key=lambda x: -x[1])[:25])
    row = lambda end, keys: {k: data[k][end][0] for k in keys if end in data[k]}  # noqa: E731
    dur = [m for m, (k, _) in TAGS[tax].items() if k == D]
    ins = [m for m, (k, _) in TAGS[tax].items() if k == I]
    annual = [{'period': 'CY' + e[:4], 'end_date': e, 'vals': row(e, dur)} for e in ends]
    balance = [{'period': f'CY{e[:4]}Q4I', 'end_date': e, 'vals': row(e, ins)} for e in ends if row(e, ins)]
    # Per-share figures before a stock split are on the old share count: leave them out.
    prev, cut = None, False
    for a in annual:
        v = a['vals']
        if cut:
            v.pop('eps_diluted', None)
            continue
        ni, ep = v.get('net_income'), v.get('eps_diluted')
        n = ni / ep if ni and ep else None
        if n and prev and not 0.72 < n / prev < 1.4:
            cut = True
            v.pop('eps_diluted')
        prev = n or prev
    last = max((x[1] for x in data['net_income'].values()), default=None)
    return {'ticker': ticker, 'name': name, 'cik': cik, 'currency': cur, 'basis': 'IFRS' if tax == 'ifrs-full' else 'US GAAP',
            'filed': last, 'annual': annual, 'balance': balance, 'tags': used}, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--publish', action='store_true')
    a = ap.parse_args()
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'functions', '_data_foreign.js')).read()
    comps = [json.loads(m.rstrip(',')) for m in re.findall(r'^\s*(\["[A-Z.]+", .*\]),?$', src, re.M)]
    log(len(comps), 'companies')
    R = r2() if a.publish else None
    if a.publish and not R:
        sys.exit('--publish needs the R2_* settings')
    done = []
    for ticker, name, _, cik in comps:
        resp = sec(f'https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json')
        facts = resp.json()['facts'] if resp.status_code == 200 else {}
        added = add_newer(cik, facts)
        d, why = build(ticker, name, cik, facts)
        if not d:
            log(ticker, 'SKIP', why)
            continue
        v, b = d['annual'][0]['vals'], (d['balance'] or [{'vals': {}}])[0]['vals']
        print('|'.join(str(x) for x in (ticker, d['currency'], d['basis'], d['annual'][0]['end_date'], 'rev', v.get('revenue'), 'ni', v.get('net_income'), 'eps', v.get('eps_diluted'),
              'op', v.get('operating_income'), 'ocf', v.get('op_cash_flow'), 'capex', v.get('capex'), 'div', v.get('dividends'), 'bb', v.get('buybacks'), 'assets', b.get('assets'), 'yrs', len(d['annual']),
              'revs', [round(x['vals']['revenue'] / 1e9, 1) if x['vals'].get('revenue') is not None else None for x in d['annual'][:5]], d['tags'].get('revenue'))), flush=True)
        if R:
            r2_put(R, f'fin/foreign/{ticker}.json', json.dumps(d, separators=(',', ':')).encode(), 'application/json')
        done.append({'ticker': ticker, 'name': name, 'currency': d['currency'], 'fy_end': d['annual'][0]['end_date'], 'revenue': v.get('revenue'), 'net_income': v.get('net_income'),
                     'revenue_prev': d['annual'][1]['vals'].get('revenue') if len(d['annual']) > 1 else None})
    if R and len(done) >= 0.8 * len(comps):
        r2_put(R, 'fin/foreign.json', json.dumps({'built': dt.date.today().isoformat(), 'rows': done}).encode(), 'application/json')
    log('done', len(done), 'of', len(comps), 'published' if R else 'dry run')


if __name__ == '__main__':
    main()
