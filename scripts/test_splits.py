"""Checks for scripts/splits.py with real SEC figures. Run: python scripts/test_splits.py"""
import splits as S

# NVIDIA, as filed: (start, end, value, filed)
sh = [('2019-01-28', '2020-01-26', 618e6, '2020-02-20'), ('2019-01-28', '2020-01-26', 618e6, '2021-02-26'), ('2019-01-28', '2020-01-26', 2472e6, '2022-03-18'),
      ('2020-01-27', '2021-01-31', 628e6, '2021-02-26'), ('2020-01-27', '2021-01-31', 2510e6, '2022-03-18'), ('2020-01-27', '2021-01-31', 2510e6, '2023-02-24'),
      ('2021-02-01', '2022-01-30', 2535e6, '2022-03-18'), ('2021-02-01', '2022-01-30', 2535e6, '2024-02-21'),
      ('2022-01-31', '2023-01-29', 2507e6, '2023-02-24'), ('2022-01-31', '2023-01-29', 2507e6, '2024-02-21'), ('2022-01-31', '2023-01-29', 25070e6, '2025-02-26'),
      ('2023-01-30', '2024-01-28', 2494e6, '2024-02-21'), ('2023-01-30', '2024-01-28', 24940e6, '2025-02-26')]
ep = [('2019-01-28', '2020-01-26', 4.52, '2021-02-26'), ('2019-01-28', '2020-01-26', 1.13, '2022-03-18'), ('2020-01-27', '2021-01-31', 6.9, '2021-02-26'),
      ('2020-01-27', '2021-01-31', 1.73, '2022-03-18'), ('2022-01-31', '2023-01-29', 1.74, '2024-02-21'), ('2022-01-31', '2023-01-29', 0.17, '2025-02-26'),
      ('2023-01-30', '2024-01-28', 11.93, '2024-02-21'), ('2023-01-30', '2024-01-28', 1.19, '2025-02-26')]
ev = S.dated(S.merge(S.restatements(sh, ep)), [])
assert [(k, a, b) for k, a, b, *_ in ev] == [(4, '2021-02-26', '2022-03-18'), (10, '2024-02-21', '2025-02-26')], ev
assert S.factor(ev, '2024-02-21') == 10 and S.factor(ev, '2020-02-20') == 40 and S.factor(ev, '2025-02-26') == 1 and S.factor(ev, '2024-08-01') is None
# With the day known, a filing inside the window can be placed
day = S.dated(S.merge(S.restatements(sh, ep)), [(10.0, '2024-06-30', '2024-08-28')])
assert S.factor(day, '2024-05-29') == 10 and S.factor(day, '2024-08-28') == 1
# One sighting without earnings per share or a word from the company is not enough
one = [('a', 'b', 1e6, '2020-01-01'), ('a', 'b', 2e6, '2021-01-01')]
assert S.dated(S.merge(S.restatements(one, [])), []) == [] and len(S.dated(S.merge(S.restatements(one, [])), [(2.0, '2020-06-01', '2020-08-01')])) == 1
# Earnings per share alone find both splits too
assert [round(e[0]) for e in S.merge(S.restatements([], ep))] == [4, 10]
# A units slip (thousands) and a restated count without a change in earnings per share are not splits
assert S.restatements([('a', 'b', 5e6, '2020-01-01'), ('a', 'b', 5e9, '2021-01-01')], []) == []
assert S.restatements([('a', 'b', 5e6, '2020-01-01'), ('a', 'b', 1e7, '2021-01-01')], [('a', 'b', 2.0, '2020-01-01'), ('a', 'b', 2.0, '2021-01-01')]) == []
# Reverse split 1 for 8 (GE, 2021) and 3 for 2
assert S.ratio_of(1097 / 8776) == 1 / 8 and S.ratio_of(1.5003) == 1.5 and S.ratio_of(1.1) is None and S.ratio_of(2.3) is None
assert S.jumps({'CY2021': {'diluted_shares': 2535e6}, 'CY2022': {'diluted_shares': 25070e6}}) == [('CY2021', 'CY2022', 9.89)]
# Two 3-for-2 splits between two printings of the same periods (StoneX, 2026) come out as two
two = [(p, p, v, f) for p, base in (('1', 30e6), ('2', 32e6), ('3', 33e6)) for v, f in ((base, '2025-11-25'), (base * 2.25, '2026-11-24'))]
ev, left = S.told_only([[1.5, '2025-05-07', '2026-05-06', 4, '2026-03-20']], [(1.5, '2026-02-03', ''), (1.5, '2026-03-20', ''), (1.5, '2026-05-26', ''), (1.5, '2026-07-17', '')], two)
assert [e[0] for e in ev] == [1.5, 1.5] and ev[1][4] == '2026-07-17' and not left
# Copart: 2 for 1 in 2022 and in 2023, and one year that shows only the 4
assert [e[0] for e in S.simple([[2, '2022-05-25', '2022-11-18', 10], [4, '2022-09-27', '2023-09-28', 4], [2, '2023-05-25', '2023-11-21', 10]])] == [2, 2]
assert S.rough({'CY2020': {'diluted_shares': 1.0}, 'CY2021': {'diluted_shares': 4.0}}) > 1.3 and S.rough({'CY2020': {'diluted_shares': 4.0}, 'CY2021': {'diluted_shares': 4.0}}) == 0
# CrowdStrike, 4 for 1 in the summer of 2026: the filings of March and June still print the old count
crwd = [('2025-08-01', '2025-10-31', 251e6, '2025-12-03'), ('2025-02-01', '2026-01-31', 251e6, '2026-03-05'), ('2026-02-01', '2026-04-30', 258e6, '2026-06-04'),
        ('2026-05-01', '2026-07-31', 1044e6, '2026-08-27'), ('2025-08-01', '2025-10-31', 1005e6, '2026-11-23'), ('2026-08-01', '2026-10-31', 1052e6, '2026-11-23')]
assert S.tighten(S.merge(S.restatements(crwd, [])), crwd)[0][:3] == [4, '2026-06-04', '2026-08-27']


# The whole step for HDFC Bank, whose shares and earnings per share of one year come from filings on two bases
class Fake:
    def __init__(self, facts):
        self.facts, self.out, self.rowcount = facts, {}, 0
    cursor = copy = lambda self, *_: self
    __enter__ = lambda self: self
    __exit__ = lambda self, *_: None
    commit = lambda self: None
    def execute(self, q, *_):
        self.rows = self.facts if 'from fv f join companies' in q else [(1144967, 'HDB', 3e10)] if 'from company_latest' in q else []
    def __iter__(self):
        return iter(self.rows)
    def write_row(self, r):
        self.out[(r[2], r[3])] = r[0]


class NotFound:
    status_code = 404


facts = []
for y, sh_, e, ni, a, b in ((2016, 2575e6, .84, 2167e6, '19-1', '19-1'), (2017, 5228e6, 1.05, 2742e6, '20-1', '20-1'), (2018, 5414e6, 1.18, 3182e6, '21-1', '21-1'), (2021, 5563e6, .91, 5088e6, '24-1', '24-1'),
                            (2022, 5587e6, 1.07, 6028e6, '25-1', '25-1'), (2023, 14215e6, 1.05, 7471e6, '26-1', '25-1'), (2024, 15319e6, 1.04, 7884e6, '26-1', '25-1'), (2025, 15406e6, .48, 7511e6, '26-1', '26-1')):
    facts += [(1144967, f'CY{y}', m, v, f'0001193125-{x}', m) for m, v, x in (('diluted_shares', sh_, a), ('eps_diluted', e, b), ('net_income', ni, a))]
fake = Fake(facts)
got = S.apply(fake, lambda u: NotFound, {}, {}, print)
assert round(fake.out[('CY2016', 'diluted_shares')] / 1e6) == 10300 and round(fake.out[('CY2022', 'diluted_shares')] / 1e6) == 11174 and ('CY2023', 'diluted_shares') not in fake.out
assert all(abs(fake.out[(y, 'eps_diluted')] - .5225) < .004 for y in ('CY2023', 'CY2024')) and not got['mixed'] and not got['refused']
print('splits: ok')
