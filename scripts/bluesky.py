"""Post to Bluesky: a weekly summary of Congress stock trades (--mode weekly), and each new
economic report or Fed decision soon after it comes out (--mode releases).

Env: SUPABASE_URL, SUPABASE_SECRET_KEY, BSKY_HANDLE, BSKY_APP_PASSWORD (an app password,
made under Bluesky Settings -> Privacy and security -> App passwords). Without the Bluesky
secrets, or with --dry-run, the post is printed instead of sent.
"""
import argparse, datetime as dt, html, json, os, re, sys

import requests

SITE = 'https://econglance.com'
PDS = 'https://bsky.social/xrpc'
LIMIT = 300  # Bluesky's limit, in characters


def rpc(fn, payload):
    url = os.environ['SUPABASE_URL'].rstrip('/') + f'/rest/v1/rpc/{fn}'
    key = os.environ['SUPABASE_SECRET_KEY']
    r = requests.post(url, json=payload, headers={'apikey': key, 'Authorization': f'Bearer {key}'}, timeout=120)
    r.raise_for_status()
    return r.json() if r.text.strip() else None


def title(m):
    pre = 'Sen.' if m.get('chamber') == 'S' else 'Rep.'
    tag = '-'.join(x for x in (m.get('party'), m.get('state')) if x)
    return f"{pre} {m['member']}" + (f' ({tag})' if tag else '')


def compose(feed):
    link = f'{SITE}/congress-trades'
    n, reports = feed.get('n_trades') or 0, feed.get('n_filings') or 0
    if not n:
        return None, link
    top = [t for t in feed.get('top') or [] if t.get('ticker')][:4]
    active = (feed.get('active') or [None])[0]
    lines = [f'Members of Congress disclosed {n:,} stock trades in {reports} reports this past week.']
    if top:
        lines.append('Most traded: ' + ', '.join(f"${t['ticker']} ({t['n']} {'member' if t['n'] == 1 else 'members'})" for t in top) + '.')
    if active:
        lines.append(f"Most active: {title(active)}, {active['n']} trades.")
    lines.append('Full list:')
    text = '\n'.join(lines)
    while len(text) + 1 + len(link) > LIMIT and len(lines) > 2:
        lines.pop(-2)  # drop the least important line until it fits
        text = '\n'.join(lines)
    return text + ' ' + link, link


def facets(text, link):
    # Bluesky links are byte ranges into the UTF-8 text.
    b = text.encode()
    start = b.find(link.encode())
    out = [{'index': {'byteStart': start, 'byteEnd': start + len(link.encode())},
            'features': [{'$type': 'app.bsky.richtext.facet#link', 'uri': link}]}]
    return out


def post(text, link, card=None):
    s = requests.post(f'{PDS}/com.atproto.server.createSession', json={'identifier': os.environ['BSKY_HANDLE'], 'password': os.environ['BSKY_APP_PASSWORD']}, timeout=30)
    s.raise_for_status()
    s = s.json()
    auth = {'Authorization': f"Bearer {s['accessJwt']}"}
    card = dict(card or {'uri': link, 'title': 'Congress stock trades | EconGlance', 'description': 'What members of Congress are buying and selling, from their STOCK Act reports.'})
    try:
        img = requests.get(f'{SITE}/og.png', timeout=30)
        if img.ok:
            up = requests.post(f'{PDS}/com.atproto.repo.uploadBlob', data=img.content, headers={**auth, 'Content-Type': 'image/png'}, timeout=60)
            if up.ok:
                card['thumb'] = up.json()['blob']
    except Exception as e:  # a card without a picture is fine
        print('no thumbnail:', e, file=sys.stderr)
    record = {'$type': 'app.bsky.feed.post', 'text': text, 'facets': facets(text, link), 'langs': ['en'],
              'createdAt': dt.datetime.now(dt.timezone.utc).isoformat().replace('+00:00', 'Z'),
              'embed': {'$type': 'app.bsky.embed.external', 'external': card}}
    r = requests.post(f'{PDS}/com.atproto.repo.createRecord', json={'repo': s['did'], 'collection': 'app.bsky.feed.post', 'record': record}, headers=auth, timeout=30)
    r.raise_for_status()
    uri = r.json().get('uri')
    print('posted', uri)
    return uri


# ---------- releases ----------
REPORTS = ['/cpi', '/jobs-report', '/ppi', '/pce', '/gdp', '/retail-sales']
NOT_YET = re.compile(r'Release Date|What to Expect', re.I)


def fomc_page():
    """The meeting page of the latest Fed decision day up to today (dates kept in functions/_schedule.js)."""
    src = open(os.path.join(os.path.dirname(__file__), '..', 'functions', '_schedule.js')).read()
    dates = [r[1] for r in json.loads(re.search(r'SCHEDULE = (\{.*\});', src, re.S).group(1))['fomc']]
    today = dt.date.today().isoformat()
    past = [d for d in dates if d <= today]
    return f'/fomc/{past[-1][:7]}' if past else None


def meta(path):
    r = requests.get(SITE + path, headers={'User-Agent': 'EconGlance social poster'}, timeout=30)
    r.raise_for_status()
    t = r.text
    get = lambda pat: html.unescape(m.group(1)).strip() if (m := re.search(pat, t, re.S)) else ''
    title = get(r'<title>(.*?)</title>').replace(' | EconGlance', '')
    desc = get(r'<meta name="description" content="([^"]*)"')
    canon = get(r'<link rel="canonical" href="([^"]*)"') or SITE + path
    return title, desc, canon


def release_posts():
    out = []
    for path in REPORTS + [p for p in [fomc_page()] if p]:
        try:
            title, desc, canon = meta(path)
        except Exception as e:  # noqa: BLE001
            print('skip', path, e, file=sys.stderr)
            continue
        if not title or NOT_YET.search(title):
            continue
        if path.startswith('/fomc/') and not re.match(r'Fed (Holds|Cuts|Raises)', title):
            continue
        key = 'page:' + canon.replace(SITE, '') + ':' + title
        room = LIMIT - len(title) - len(canon) - 4
        text = title + '\n' + (desc if len(desc) <= room else desc[:max(room - 1, 0)].rsplit(' ', 1)[0] + '…') + '\n' + canon
        out.append({'key': key, 'text': text, 'link': canon, 'card': {'uri': canon, 'title': title, 'description': desc[:300]}})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--mode', choices=['weekly', 'releases'], default='weekly')
    ap.add_argument('--seed', action='store_true', help='releases: mark what is live now as already posted')
    a = ap.parse_args()
    can_post = not a.dry_run and os.environ.get('BSKY_HANDLE') and os.environ.get('BSKY_APP_PASSWORD')
    if a.mode == 'releases':
        seen = set(rpc('tt_social_keys', {}))
        new = [p for p in release_posts() if p['key'] not in seen]
        for p in new[:2]:  # at most two per run; the rest wait for the next run
            print(p['text'], f"\n({len(p['text'])} characters)\n")
            if a.seed:
                rpc('tt_social_mark', {'p_key': p['key'], 'p_uri': None})
            elif can_post:
                rpc('tt_social_mark', {'p_key': p['key'], 'p_uri': post(p['text'], p['link'], p['card'])})
        if a.seed:
            for p in new[2:]:
                rpc('tt_social_mark', {'p_key': p['key'], 'p_uri': None})
        print(f'{len(new)} new; ' + ('seeded' if a.seed else 'posted' if can_post else 'dry run'))
        return
    text, link = compose(rpc('tt_congress_feed', {'p_days': 7, 'p_limit': 20}))
    if not text:
        print('no trades disclosed this week; nothing to post')
        return
    print(text, f'\n({len(text)} characters)')
    if not can_post:
        print('dry run: not posted')
        return
    post(text, link)


if __name__ == '__main__':
    main()
