"""Post a weekly summary of Congress stock trades to Bluesky.

Env: SUPABASE_URL, SUPABASE_SECRET_KEY, BSKY_HANDLE, BSKY_APP_PASSWORD (an app password,
made under Bluesky Settings -> Privacy and security -> App passwords). Without the Bluesky
secrets, or with --dry-run, the post is printed instead of sent.
"""
import argparse, json, os, sys

import requests

SITE = 'https://econglance.com'
PDS = 'https://bsky.social/xrpc'
LIMIT = 300  # Bluesky's limit, in characters


def rpc(fn, payload):
    url = os.environ['SUPABASE_URL'].rstrip('/') + f'/rest/v1/rpc/{fn}'
    key = os.environ['SUPABASE_SECRET_KEY']
    r = requests.post(url, json=payload, headers={'apikey': key, 'Authorization': f'Bearer {key}'}, timeout=120)
    r.raise_for_status()
    return r.json()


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


def post(text, link):
    s = requests.post(f'{PDS}/com.atproto.server.createSession', json={'identifier': os.environ['BSKY_HANDLE'], 'password': os.environ['BSKY_APP_PASSWORD']}, timeout=30)
    s.raise_for_status()
    s = s.json()
    auth = {'Authorization': f"Bearer {s['accessJwt']}"}
    card = {'uri': link, 'title': 'Congress stock trades | EconGlance', 'description': 'What members of Congress are buying and selling, from their STOCK Act reports.'}
    try:
        img = requests.get(f'{SITE}/og.png', timeout=30)
        if img.ok:
            up = requests.post(f'{PDS}/com.atproto.repo.uploadBlob', data=img.content, headers={**auth, 'Content-Type': 'image/png'}, timeout=60)
            if up.ok:
                card['thumb'] = up.json()['blob']
    except Exception as e:  # a card without a picture is fine
        print('no thumbnail:', e, file=sys.stderr)
    import datetime as dt
    record = {'$type': 'app.bsky.feed.post', 'text': text, 'facets': facets(text, link), 'langs': ['en'],
              'createdAt': dt.datetime.now(dt.timezone.utc).isoformat().replace('+00:00', 'Z'),
              'embed': {'$type': 'app.bsky.embed.external', 'external': card}}
    r = requests.post(f'{PDS}/com.atproto.repo.createRecord', json={'repo': s['did'], 'collection': 'app.bsky.feed.post', 'record': record}, headers=auth, timeout=30)
    r.raise_for_status()
    print('posted', r.json().get('uri'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    text, link = compose(rpc('tt_congress_feed', {'p_days': 7, 'p_limit': 20}))
    if not text:
        print('no trades disclosed this week; nothing to post')
        return
    print(text, f'\n({len(text)} characters)')
    if a.dry_run or not (os.environ.get('BSKY_HANDLE') and os.environ.get('BSKY_APP_PASSWORD')):
        print('dry run: not posted')
        return
    post(text, link)


if __name__ == '__main__':
    main()
