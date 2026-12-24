"""Recounts RECORD and TURNS in functions/markets.js (/recession-indicators).
Usage: python3 scripts/recession_record.py obs.json
obs.json = select public.tt_obs(array['USREC','GS10','TB3MS','PERMIT1','AWHMAN','UEMP15OV','TEMPHELPS','DDURRA3M086SBEA','CFNAIMA3','IC4WSA','UNRATE','PAYEMS','SAHMREALTIME'],'1953-01-01',true)
Run it again when the NBER dates a new recession."""
import json, statistics, sys

num = lambda d: int(d[:4]) * 12 + int(d[5:7]) - 1
lab = lambda k: f'{k // 12}-{k % 12 + 1:02d}'
S = {k: {num(d): float(v) for d, v in p} for k, p in json.load(open(sys.argv[1])).items()}
rec = S['USREC']
starts = [k for k in sorted(rec) if rec[k] == 1 and rec.get(k - 1, 0) == 0]
ends = [k for k in sorted(rec) if rec[k] == 0 and rec.get(k - 1, 0) == 1]
avg3 = lambda s: {k: (s[k] + s[k - 1] + s[k - 2]) / 3 for k in s if k - 1 in s and k - 2 in s}


def verdict(k):
    """Months to the next recession, or minus the months since the running one began; None = false alarm."""
    if rec.get(k) == 1:
        return -(k - max(a for a in starts if a <= k))
    nxt = min((a - k for a in starts if a > k), default=99)
    return nxt if nxt <= 24 else None


def below(s, level, quiet, strict=True):
    """First month of each spell below `level`; spells less than `quiet` months apart count as one."""
    out, last = [], None
    for k in sorted(s):
        if (s[k] < level) if strict else (s[k] <= level):
            if last is None or k - last > quiet:
                out.append(k)
            last = k
    return out


def away(s, pct, high):
    """First month the series is `pct` percent worse than its best level since the last recession ended."""
    out, best, on = [], None, False
    for k in sorted(s):
        if k in ends:
            best, on = None, False
        if best is None or (s[k] > best if high else s[k] < best):
            best, on = s[k], False
        if not on and (1 - s[k] / best if high else s[k] / best - 1) * 100 >= pct:
            on = True
            out.append(k)
    return out


curve = {k: S['GS10'][k] - S['TB3MS'][k] for k in S['GS10'] if k in S['TB3MS']}
signals = {
    'curve below 0': below(curve, 0, 6),
    'permits -20%': away(avg3(S['PERMIT1']), 20, True),
    'claims +20%': away(S['IC4WSA'], 20, False),
    'Sahm 0.50': below({k: -v for k, v in S['SAHMREALTIME'].items()}, -0.5, 6, False),
    'CFNAI -0.70': below(S['CFNAIMA3'], -0.7, 9),
}
for name, ks in signals.items():
    got = [(lab(k), verdict(k)) for k in ks if lab(k) >= '1967']
    print(name, f'{sum(v is not None for _, v in got)} of {len(got)}', got)

print()
seven = [a for a in starts if '1970' <= lab(a) < '2009']
for sid, high, smooth in [('PERMIT1', 1, 1), ('AWHMAN', 1, 1), ('TEMPHELPS', 1, 1), ('IC4WSA', 0, 0), ('UEMP15OV', 0, 1), ('UNRATE', 0, 1), ('DDURRA3M086SBEA', 1, 1), ('PAYEMS', 1, 0)]:
    s = avg3(S[sid]) if smooth else S[sid]
    row = []
    for a in seven:
        frm = max(e for e in ends if e < a)
        w = [k for k in range(frm, a + 1) if k in s]
        row.append(a - (max if high else min)(w, key=lambda k: s[k]) if len(w) >= min(12, a - frm) else None)
    ok = [x for x in row if x is not None]
    print(sid, row, 'middle', statistics.median(ok), 'range', min(ok), max(ok))
