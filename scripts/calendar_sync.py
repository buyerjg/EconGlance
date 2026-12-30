"""Economic calendar: write the release dates used by the report pages and check that nothing is missing or wrong.

The dates live in one table (briefing.cal_events), which Supabase fills twice a day from the agencies' own schedules
(scripts/sql/calendar.sql). This script
  write   copies them into functions/_schedule.js (the site reads that file, so pages need no database call for dates)
  check   prints what the daily check found and exits 1 if there is a problem; GitHub then emails the repo owner

Needs SUPABASE_URL and SUPABASE_SECRET_KEY. `write --file x.json` uses a saved schedule instead.
"""
import datetime as dt
import html
import http.client
import json
import os
import re
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'functions', '_schedule.js')
SITE = 'https://econglance.com'


def rpc(fn):
    key = os.environ['SUPABASE_SECRET_KEY']
    req = urllib.request.Request(f"{os.environ['SUPABASE_URL']}/rest/v1/rpc/{fn}", data=b'{}',
                                 headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def read_current():
    try:
        return json.loads(re.search(r'SCHEDULE = (\{.*\});', open(OUT).read(), re.S).group(1))
    except (OSError, AttributeError):
        return {}


def key(kind, r):
    """One release: its period, plus the estimate for GDP; a Fed meeting is known by its month."""
    return (r[0], r[2]) if kind == 'gdp' else (r[0][:7],)


def write(new):
    """Refuses a schedule that lost dates we already published; prints every change."""
    old, lost = read_current(), []
    for kind, rows in old.items():
        have = {key(kind, r) for r in new.get(kind, [])}
        gone = [r for r in rows if key(kind, r) not in have]
        if gone:
            lost.append(f'{kind}: {gone}')
    if lost:
        sys.exit('Not written, releases disappeared: ' + '; '.join(lost))
    for kind, rows in new.items():
        for r in rows:
            assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', r[1]), r
        was = {key(kind, r): r[1] for r in old.get(kind, [])}
        for r in rows:
            k = key(kind, r)
            if k not in was:
                print('new   ', kind, *r)
            elif was[k] != r[1]:
                print('moved ', kind, r[0], *r[2:3], was[k], '->', r[1])
    body = ',\n'.join(f'  {json.dumps(k)}: {json.dumps(new[k], separators=(", ", ": "))}' for k in sorted(new))
    text = ('// Release dates per report: [period covered, release date (New York), estimate].\n'
            '// Written by scripts/calendar_sync.py from the agencies\' own schedules. Do not edit by hand.\n'
            f'export const SCHEDULE = {{\n{body}\n}};\n')
    if not os.path.exists(OUT) or open(OUT).read() != text:
        with open(OUT, 'w') as f:
            f.write(text)
        print('functions/_schedule.js updated')
    else:
        print('functions/_schedule.js unchanged')


def check():
    h = rpc('tt_calendar_health')
    problems = list(h['problems'])
    for m in h['moved']:
        print(f'::warning::Date moved: {m[0]} from {m[1][:16]} to {m[2][:16]} (UTC)')
    # The live page must show the next releases on their dates.
    sched, today = rpc('tt_calendar_schedule'), dt.datetime.now(dt.timezone(dt.timedelta(hours=-5))).date().isoformat()
    def live(path):
        req = urllib.request.Request(f'{SITE}{path}?check={int(dt.datetime.now().timestamp())}', headers={'User-Agent': 'EconGlance calendar check'})
        with urllib.request.urlopen(req, timeout=60) as r:
            return html.unescape(r.read().decode())
    try:
        page = live('/economic-calendar')
        for kind, rows in sched.items():
            nxt = next((r for r in rows if r[1] > today), None)
            if nxt and f'data-id="{"|".join([kind, nxt[1] if kind == "fomc" else nxt[0], *([nxt[2]] if kind == "gdp" else [])])}" data-d="{nxt[1]}"' not in page:
                problems.append(f'The live calendar page does not show {kind} {nxt}')
        # Everything in the database for the next two weeks is on the calendar page, and every main release of this week is on /this-week.
        soon = dt.datetime.now().timestamp() + 14 * 86400
        for x in rpc('tt_calendar')['events']:
            if dt.datetime.now().timestamp() < x['t'] < soon and f'data-id="{x["k"]}|{x["p"]}' not in page:
                problems.append(f'The live calendar page does not show {x["k"]} {x["p"]}')
        # Links to the agencies' pages. Only "not found" counts: some of these sites turn automatic readers away with other codes.
        for u in sorted(set(re.findall(r'<span class="ec-n"><a href="(https?://[^"]+)"', page))):
            try:
                urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'EconGlance calendar check'}), timeout=30).close()
            except urllib.error.HTTPError as e:
                if e.code in (404, 410):
                    problems.append(f'A link on the calendar is dead ({e.code}): {u}')
            except (OSError, http.client.HTTPException):
                pass
        week = live('/this-week')
        first = re.search(r'<h2 id="this-week">.*?<h2 id="next-week">', page, re.S).group(0)
        for m in re.finditer(r'data-id="([^"]+)" data-d="[^"]+" data-i="([23])"', first):
            if f'data-id="{m.group(1)}"' not in week:
                problems.append(f'/this-week does not show {m.group(1)}, the calendar page does')
    except OSError as e:
        problems.append(f'The live calendar pages could not be read: {e}')
    print('Upcoming dates:', json.dumps(h['upcoming']))
    for p in problems:
        print(f'::error::{p}')
    if problems:
        sys.exit(1)
    print('Calendar check passed.')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'write':
        write(json.load(open(sys.argv[3])) if sys.argv[2:3] == ['--file'] else rpc('tt_calendar_schedule'))
    elif cmd == 'check':
        check()
    else:
        sys.exit(__doc__)
