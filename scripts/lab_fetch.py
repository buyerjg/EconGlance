"""One-off: all SEC filers (including companies that no longer exist) by fiscal year, for testing the playbook rules. Not part of the site."""
import base64, gzip, json, time, threading, datetime as dt
from concurrent.futures import ThreadPoolExecutor
import requests
UA = {'User-Agent': 'EconGlance research econglance@outlook.com'}
Y0, Y1 = 2007, 2025
G = 'us-gaap'
DUR = {'rev': ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'SalesRevenueGoodsNet'],
       'ni': ['NetIncomeLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic', 'ProfitLoss'], 'op': ['OperatingIncomeLoss'],
       'cfo': ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
       'capex': ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets', 'PaymentsToAcquireOtherPropertyPlantAndEquipment'],
       'int': ['InterestExpense', 'InterestExpenseNonoperating', 'InterestAndDebtExpense', 'InterestExpenseDebt', 'InterestPaidNet', 'InterestPaid'],
       'rent': ['OperatingLeaseCost', 'OperatingLeasesRentExpenseNet', 'LeaseAndRentalExpense'],
       'div': ['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends', 'PaymentsOfOrdinaryDividends'],
       'bb': ['PaymentsForRepurchaseOfCommonStock', 'PaymentsForRepurchaseOfEquity'],
       'sbc': ['ShareBasedCompensation', 'AllocatedShareBasedCompensationExpense'], 'rnd': ['ResearchAndDevelopmentExpense', 'ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost'],
       'eps': ['EarningsPerShareDiluted', 'EarningsPerShareBasicAndDiluted'], 'sh': ['WeightedAverageNumberOfDilutedSharesOutstanding', 'WeightedAverageNumberOfShareOutstandingBasicAndDiluted']}
UNIT = {'eps': 'USD-per-shares', 'sh': 'shares'}
INST = {'ca': ['AssetsCurrent'], 'cl': ['LiabilitiesCurrent'], 'eq': ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
        'ltd': ['LongTermDebtNoncurrent', 'LongTermDebtAndCapitalLeaseObligations', 'LongTermDebt'], 'liab': ['Liabilities'], 'assets': ['Assets'],
        'cash': ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents'],
        'secs': ['MarketableSecuritiesCurrent', 'ShortTermInvestments', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent']}
lock, last = threading.Lock(), [0.0]


def get(url):
    for k in range(5):
        with lock:
            w = 0.125 - (time.time() - last[0])
            if w > 0: time.sleep(w)
            last[0] = time.time()
        try:
            r = requests.get(url, headers=UA, timeout=120)
        except requests.RequestException:
            time.sleep(3); continue
        if r.status_code in (429, 503): time.sleep(10 * (k + 1)); continue
        return r.json().get('data', []) if r.status_code == 200 else []
    return []


jobs = []
for m, names in DUR.items():
    for i, t in enumerate(names):
        for y in range(Y0, Y1 + 1): jobs.append(('d', m, i, y, f'https://data.sec.gov/api/xbrl/frames/{G}/{t}/{UNIT.get(m, "USD")}/CY{y}.json'))
qs = [(y, q) for y in range(2009, 2027) for q in (1, 2, 3, 4) if (y, q) <= (2026, 3)]
for m, names in INST.items():
    for i, t in enumerate(names):
        for y, q in qs: jobs.append(('i', m, i, (y, q), f'https://data.sec.gov/api/xbrl/frames/{G}/{t}/USD/CY{y}Q{q}I.json'))
for y, q in qs: jobs.append(('i', 'float', 0, (y, q), f'https://data.sec.gov/api/xbrl/frames/dei/EntityPublicFloat/USD/CY{y}Q{q}I.json'))
print(len(jobs), 'requests', flush=True)
D, I, name, end = {}, {}, {}, {}


def run(j):
    kind, m, i, p, url = j
    rows = get(url)
    with lock:
        for d in rows:
            c = d['cik']; name[c] = d['entityName']
            if kind == 'd':
                q = D.setdefault(c, {}).setdefault(p, {})
                if m not in q or i < q[m][0]: q[m] = (i, float(d['val']))
                if m in ('ni', 'cfo'): end.setdefault(c, {}).setdefault(p, d['end'])
            else:
                q = I.setdefault(c, {}).setdefault(m, {})
                if d['end'] not in q or i < q[d['end']][0]: q[d['end']] = (i, float(d['val']))


with ThreadPoolExecutor(8) as ex: list(ex.map(run, jobs))
day = lambda s: dt.date.fromisoformat(s)
g4 = lambda v: 0 if not v else float(f'{v:.5g}')
KD, KI = list(DUR), list(INST)
out = {}
for c, ys in D.items():
    if not any(q.get('rev', (0, 0))[1] >= 1.5e8 for q in ys.values()): continue
    rec = {}
    for y, q in ys.items():
        if y not in end.get(c, {}): continue
        e = day(end[c][y])
        row = [None if m not in q else (round(q[m][1], 3) if m == 'eps' else g4(q[m][1] / 1e6)) for m in KD]
        for m in KI:
            w = [(abs((day(d) - e).days), v[1]) for d, v in I.get(c, {}).get(m, {}).items()]
            b = min(w) if w else None
            row.append(g4(b[1] / 1e6) if b and b[0] <= 45 else None)
        # outsiders' share value: dated at the end of the second fiscal quarter
        w = [(abs((day(d) - e).days + 183), v[1]) for d, v in I.get(c, {}).get('float', {}).items() if -260 <= (day(d) - e).days <= 100 and v[1] > 0]
        row.append(g4(min(w)[1] / 1e6) if w else None)
        rec[y] = [end[c][y]] + row
    if rec: out[c] = [name[c], rec]
blob = gzip.compress(json.dumps({'cols': ['end'] + KD + KI + ['float'], 'co': out}, separators=(',', ':')).encode(), 9)
print('companies', len(out), 'bytes', len(blob), flush=True)
z = base64.b64encode(blob).decode()
for i in range(0, len(z), 30000): print('LAB', z[i:i + 30000], flush=True)
