"""Daily free-tier check for Supabase and Cloudflare. Exits 1 (GitHub then emails the repo owner) when any
usage passes its warning level, so we act before a free limit is hit.

Needs: SUPABASE_URL, SUPABASE_SECRET_KEY (database size); R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
R2_BUCKET (R2 storage); optional CF_API_TOKEN with "Account Analytics: Read" (Worker requests, R2 operations).
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.request

WARN = 0.7  # warn at 70% of a free limit
LIMITS = {
    'supabase_db_mb': 500,          # Supabase Free: 500 MB database
    'r2_storage_gb': 10,            # R2 Free: 10 GB-month
    'r2_class_a_month': 1_000_000,  # R2 Free: 1M Class A operations / month
    'r2_class_b_month': 10_000_000, # R2 Free: 10M Class B operations / month
    'worker_requests_day': 100_000, # Workers Free: 100,000 requests / day
}
rows, problems = [], []


def check(name, used, limit, unit):
    share = used / limit if limit else 0
    rows.append(f'{name:<34} {used:>14,.1f} / {limit:,} {unit}  ({share:.0%})')
    if share >= WARN:
        problems.append(f'{name} is at {share:.0%} of the free limit')


def post(url, headers, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={**headers, 'Content-Type': 'application/json'})
    for attempt in range(3):  # a busy moment (e.g. a data import) shouldn't fail the check
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.load(r)
        except (TimeoutError, OSError):
            if attempt == 2:
                raise
            time.sleep(60)


# Supabase database size
key = os.environ.get('SUPABASE_SECRET_KEY')
if key:
    d = post(os.environ['SUPABASE_URL'] + '/rest/v1/rpc/tt_db_size', {'apikey': key, 'Authorization': f'Bearer {key}'}, {})
    check('Supabase database', d['bytes'] / 1e6, LIMITS['supabase_db_mb'], 'MB')
    for t in d.get('top', [])[:5]:
        rows.append(f"    {t['tbl']}: {t['bytes'] / 1e6:.1f} MB")

# R2 storage (a list of the bucket: one or two Class A operations a day)
acct = os.environ.get('R2_ACCOUNT_ID')
if acct and os.environ.get('R2_ACCESS_KEY_ID'):
    import boto3
    s3 = boto3.client('s3', endpoint_url=f'https://{acct}.r2.cloudflarestorage.com', aws_access_key_id=os.environ['R2_ACCESS_KEY_ID'],
                      aws_secret_access_key=os.environ['R2_SECRET_ACCESS_KEY'], region_name='auto')
    total = n = 0
    for page in s3.get_paginator('list_objects_v2').paginate(Bucket=os.environ.get('R2_BUCKET', 'econglance-data')):
        for o in page.get('Contents', []):
            total += o['Size']; n += 1
    check(f'R2 storage ({n:,} objects)', total / 1e9, LIMITS['r2_storage_gb'], 'GB')

# Cloudflare analytics (Worker requests per day, R2 operations this month)
tok = os.environ.get('CF_API_TOKEN')
if tok and acct:
    today = dt.date.today()
    first = today.replace(day=1)
    q = """query($a: String!, $d0: Date!, $d1: Date!, $t0: Time!, $t1: Time!) { viewer { accounts(filter: {accountTag: $a}) {
      workersInvocationsAdaptive(limit: 10000, filter: {date_geq: $d0, date_leq: $d1}) { sum { requests } dimensions { date } }
      r2OperationsAdaptiveGroups(limit: 10000, filter: {datetime_geq: $t0, datetime_leq: $t1}) { sum { requests } dimensions { actionType } }
    } } }"""
    v = {'a': acct, 'd0': str(today - dt.timedelta(days=7)), 'd1': str(today), 't0': f'{first}T00:00:00Z', 't1': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')}
    r = post('https://api.cloudflare.com/client/v4/graphql', {'Authorization': f'Bearer {tok}'}, {'query': q, 'variables': v})
    if r.get('errors'):
        rows.append(f"Cloudflare analytics error: {r['errors'][0].get('message')}")
    else:
        a = r['data']['viewer']['accounts'][0]
        per_day = {}
        for g in a['workersInvocationsAdaptive']:
            per_day[g['dimensions']['date']] = per_day.get(g['dimensions']['date'], 0) + g['sum']['requests']
        busiest = max(per_day.items(), key=lambda kv: kv[1], default=('-', 0))
        check(f'Worker requests, busiest day {busiest[0]}', busiest[1], LIMITS['worker_requests_day'], 'req')
        A = ('Put', 'List', 'Copy', 'Create', 'Complete', 'Upload')
        ca = sum(g['sum']['requests'] for g in a['r2OperationsAdaptiveGroups'] if g['dimensions']['actionType'].startswith(A))
        cb = sum(g['sum']['requests'] for g in a['r2OperationsAdaptiveGroups'] if g['dimensions']['actionType'].startswith(('Get', 'Head')))
        check('R2 Class A operations this month', ca, LIMITS['r2_class_a_month'], 'ops')
        check('R2 Class B operations this month', cb, LIMITS['r2_class_b_month'], 'ops')
else:
    rows.append('Cloudflare analytics: skipped (add the CF_API_TOKEN secret to check Worker requests and R2 operations)')

print('\n'.join(rows))
if problems:
    for p in problems:
        print(f'::error::{p}')
    sys.exit(1)
print('All within free limits.')
