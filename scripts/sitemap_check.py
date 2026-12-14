"""Sample-check sitemap URLs: status code, canonical tag, robots noindex.
Prints problems only, plus a per-section summary. Light load: a sample per section, 3 at a time."""
import re, random, sys, urllib.request, concurrent.futures as cf
BASE = 'https://econglance.com'
PER = int(sys.argv[1]) if len(sys.argv) > 1 else 40
UA = {'User-Agent': 'EconGlance-sitemap-check/1.0'}

def get(url):
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.geturl(), r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, url, ''
    except Exception as e:
        return 0, url, str(e)

_, _, idx = get(BASE + '/sitemap.xml')
parts = re.findall(r'<loc>([^<]+)</loc>', idx)
print('sitemap parts:', len(parts))
random.seed(7)
def check(u):
    st, final, html = get(u)
    probs = []
    if st != 200: probs.append(f'status {st}')
    if final.rstrip('/') != u.rstrip('/'): probs.append(f'redirect -> {final}')
    if st == 200:
        m = re.search(r'<link rel="canonical" href="([^"]+)"', html)
        if not m: probs.append('NO canonical')
        elif m.group(1).rstrip('/') != u.rstrip('/'): probs.append(f'canonical -> {m.group(1)}')
        if re.search(r'<meta name="robots"[^>]*noindex', html): probs.append('noindex (but in sitemap)')
        if 'temporarily unavailable' in html: probs.append('placeholder content')
    return u, probs
if len(sys.argv) > 2:  # explicit paths: check only these
    for u, probs in map(check, [BASE + x for x in sys.argv[2].split(',')]):
        print('  ', 'BAD' if probs else 'OK ', u.replace(BASE, ''), '|', '; '.join(probs))
    sys.exit(0)
for p in parts:
    p = p.replace('&amp;', '&')
    _, _, xml = get(p)
    urls = re.findall(r'<loc>([^<]+)</loc>', xml)
    sample = urls if len(urls) <= PER else random.sample(urls, PER)
    bad = 0
    with cf.ThreadPoolExecutor(3) as ex:
        for u, probs in ex.map(check, sample):
            if probs:
                bad += 1
                print('  BAD', u.replace(BASE, ''), '|', '; '.join(probs))
    print(f'{p.split("?")[-1]}: {len(urls)} urls, checked {len(sample)}, problems {bad}')
