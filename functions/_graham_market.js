// Benjamin Graham's market-level tests (The Intelligent Investor, 1973 text; Jason Zweig's 2024 commentary), measured with
// Federal Reserve Z.1 and BEA data for US nonfinancial corporations as a group.
const f1 = (v) => (+v).toFixed(1), f2 = (v) => (+v).toFixed(2);
const sg = (v, d = 1) => (v > 0 ? '+' : '') + (+v).toFixed(d);
const q = (d) => { const [y, m] = d.split('-').map(Number); return `Q${Math.floor((m - 1) / 3) + 1} ${y}`; };
const back = (date, m) => { const x = new Date(String(date).slice(0, 10) + 'T00:00:00Z'); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() - m); return x.toISOString().slice(0, 10); };

// Equity value in $B at the latest quarter known on `date`; profits are matched to that same quarter.
const eq = (D, date) => { const p = D.at('NCBEILQ027S', date); return p ? { v: p.v / 1000, d: p.d, asOf: new Date(p.t).toISOString().slice(0, 10) } : null; };
const avg = (D, id, date, quarters) => {
  const xs = []; const seen = new Set();
  for (let i = 0; i < quarters; i++) { const p = D.at(id, i ? back(date, i * 3) : date); if (p && !seen.has(p.d)) { seen.add(p.d); xs.push(p.v); } }
  return xs.length >= quarters - 1 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};
export const earningsYield = (D, date) => { const m = eq(D, date), p = m && D.at('NFCPATAX', m.asOf); return m && p ? { v: (p.v / m.v) * 100, d: m.d } : null; };
const bond = (D, date) => D.at('HQMCB10YR', date);

export const GRAHAM_MARKET = {
  investor: 'Benjamin Graham',
  title: 'The Graham market check',
  seoTitle: 'Benjamin Graham market check: are stocks cheap or expensive today?',
  blurb: 'The market-level tests from Benjamin Graham’s The Intelligent Investor — earnings yield against bond yields, price to three-year earnings, dividends, debt and speculation — recalculated from Federal Reserve and BEA data.',
  defaultVs: '2009-06-30',
  article: 'how-benjamin-graham-invests',
  lookback: 66,
  book: true,
  related: ['/playbooks/graham-stock-screen', 'The Graham stock screen: which companies pass his tests'],
  series: ['NCBEILQ027S', 'NFCPATAX', 'A464RC1Q027SBEA', 'B471RC1Q027SBEA', 'TNWHCBSNNCB', 'TNWMVBSNNCB', 'NCBCEBQ027S', 'BCNSDODNS', 'BOGZ1FA106121075Q', 'BOGZ1FL663067003Q', 'HQMCB10YR', 'GDP', 'CPIAUCSL', 'GZSPREAD', 'T10YIE'],
  intro: [
    'Graham did not try to forecast the market. He asked a narrower question: at today’s prices, is a buyer of ordinary large-company stocks being paid enough compared with the owner of a good bond? If not, he wanted investors to hold back, never below a quarter of their money in stocks and never above three quarters.',
    'The table applies his yardsticks to all US nonfinancial corporations together, using national accounts data instead of a stock index. The page opens with a comparison to June 2009, just after the financial-crisis low, to show what the same measures look like when stocks are out of favor. Two of his measures have aged, so a version for today stands right below each of them, with the reason.',
  ],
  notTracked: ['The quality and number of new stock offerings, which he treated as one of the surest late-bull-market signs — no free official series', 'Price to seven-year average earnings of the Dow Jones Industrial Average — licensed index data; whole-economy profits are used instead'],
  // His verdicts are in chapter 3. Returns a year for the ten years that followed: S&P 500 with dividends and consumer prices (HIST in _bengen.js).
  after: `<h2 id="record">How good were his own readings?</h2>
<p>Graham judged the market in every edition of the book. Here is what he wrote, and what the next ten years brought.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>When</th><th>His verdict</th><th class="num">Stocks, a year</th><th class="num">Inflation, a year</th></tr></thead><tbody>${[
    ['End of 1948', 'Dow at 180', 'Not too high', '20.1%', '1.8%'], ['1953', 'Dow at 275', 'Fair, but be careful', '16.1%', '1.4%'], ['Start of 1959', 'Dow at 584', 'Dangerous', '9.9%', '2.1%'],
    ['End of 1964', 'Dow at 892', 'Too high', '1.3%', '5.2%'], ['Start of 1972', 'Dow at 900', 'Unattractive', '6.5%', '8.6%'],
  ].map(([a, b, c, d, f]) => `<tr><th scope="row">${a}<div class="muted small">${b}</div></th><td data-l="His verdict">${c}</td><td class="num" data-l="Stocks, a year"><strong>${d}</strong></td><td class="num" data-l="Inflation, a year">${f}</td></tr>`).join('')}</tbody></table></div>
<p>After his last two warnings, stocks fell behind prices for ten years. But his caution in 1953 would have cost a lot, and so would his warning in 1959. He knew this. He called his own forecasts less useful than his plain advice: own both stocks and bonds, and never go below 25% or above 75% in either. That way a wrong reading cannot ruin you.</p>
<h2 id="long">Expensive can last a long time</h2>
<p>Another well-known yardstick divides stock prices by ten years of profits after inflation. It is called the CAPE ratio. It works, but only roughly:</p>
<ul class="list"><li>After its peaks in 1999 and 2000, stocks lost 4.6% and 3.5% a year over the next ten years, after inflation.</li>
<li>In 2011 it was also above its long-run average. Stocks then gained 11.4% a year.</li>
<li>It has been above that average in almost every month since late 1988. Someone who waited for “normal” prices would have missed more than a third of a century.</li></ul>
<p>So use this page to decide how much to expect and how much to hold. Do not use it to guess what happens next month.</p>
<p class="note">Graham’s verdicts are from chapter 3 of the book, and the CAPE figures from Jason Zweig’s commentary on it (third edition, 2024). Returns of the S&amp;P 500 with dividends: Aswath Damodaran, NYU Stern. Inflation: Bureau of Labor Statistics.</p>`,
  items: [
    { key: 'ey', label: 'Earnings yield vs. high-grade bond yield', series: ['NCBEILQ027S', 'NFCPATAX', 'HQMCB10YR'], why: 'His basic price rule: a stock portfolio should earn at least as much on its price as good bonds pay.',
      calc: (D, date) => { const y = earningsYield(D, date), b = bond(D, date); if (!y || !b) return null; const gap = y.v - b.v;
        return { value: `${f2(y.v)}%`, text: `vs. ${f2(b.v)}% on bonds · ${q(y.d)}`, label: gap >= 0 ? 'Passes' : y.v >= b.v * 0.8 ? 'Just short' : 'Fails', tone: gap >= 0 ? 'on' : y.v >= b.v * 0.8 ? 'neutral' : 'off', d: y.d }; } },
    { key: 'mos', label: 'Margin of safety: extra stock earnings over bonds in 10 years', series: ['NCBEILQ027S', 'NFCPATAX', 'HQMCB10YR'], why: 'In a typical good market he saw this add up to about half the purchase price. That surplus is what absorbs mistakes and bad luck.',
      calc: (D, date) => { const y = earningsYield(D, date), b = bond(D, date); if (!y || !b) return null; const m = (y.v - b.v) * 10;
        return { value: `${sg(m, 0)}%`, text: 'of the price paid, at today’s yields', label: m >= 50 ? 'Ample' : m > 0 ? 'Thin' : 'None', tone: m >= 50 ? 'on' : m > 0 ? 'neutral' : 'off', d: y.d }; } },
    { key: 'pe3', label: 'Price to 3-year average earnings', series: ['NCBEILQ027S', 'NFCPATAX'], why: 'He averaged profits over several years so that one boom year could not make stocks look cheap. His ceiling was 15.',
      calc: (D, date) => { const m = eq(D, date); const p = m && avg(D, 'NFCPATAX', m.asOf, 12); if (!p) return null; const v = m.v / p;
        return { value: f1(v), text: q(m.d), label: v <= 15 ? 'Within his limit' : v <= 20 ? 'Above his limit' : 'Far above', tone: v <= 15 ? 'on' : v <= 20 ? 'neutral' : 'off', d: m.d }; } },
    { key: 'pb', label: 'Price to book value (historical-cost net worth)', series: ['NCBEILQ027S', 'TNWHCBSNNCB'], why: 'The more you pay above book value, the more you depend on the market’s mood. His ceiling was 1.5.',
      calc: (D, date) => { const m = eq(D, date), n = m && D.at('TNWHCBSNNCB', m.asOf); if (!n) return null; const v = (m.v * 1000) / n.v;
        return { value: `${f2(v)}x`, text: q(m.d), label: v <= 1.5 ? 'Within his limit' : v <= 2 ? 'Above his limit' : 'Far above', tone: v <= 1.5 ? 'on' : v <= 2 ? 'neutral' : 'off', d: m.d }; } },
    { key: 'pbnow', alt: true, label: 'Today’s version: price to net worth at current prices', series: ['NCBEILQ027S', 'TNWMVBSNNCB'], why: 'Book value keeps a building at what it cost decades ago. The Federal Reserve also works out what the same companies’ property, equipment, software and research would cost now. That shows how much of the figure above is only old bookkeeping. His ceiling of 1.5 stays.',
      src: ['https://www.federalreserve.gov/Releases/Z1/current/html/S11_1_b.htm', 'Federal Reserve balance sheet of nonfinancial companies'],
      calc: (D, date) => { const m = eq(D, date), n = m && D.at('TNWMVBSNNCB', m.asOf); if (!n) return null; const v = (m.v * 1000) / n.v;
        return { value: `${f2(v)}x`, text: q(m.d), label: v <= 1.5 ? 'Within his limit' : v <= 2 ? 'Above his limit' : 'Far above', tone: v <= 1.5 ? 'on' : v <= 2 ? 'neutral' : 'off', d: m.d }; } },
    { key: 'dy', label: 'Dividend yield as a share of the bond yield', series: ['BOGZ1FA106121075Q', 'NCBEILQ027S', 'HQMCB10YR'], why: 'He suggested a cautious investor could sit at 25% in stocks and wait for this to reach about two thirds before going back to half.',
      calc: (D, date) => { const m = eq(D, date), b = bond(D, date), dv = m && avg(D, 'BOGZ1FA106121075Q', m.asOf, 4); if (!dv || !b) return null; const y = dv / 1000 / m.v * 100, r = y / b.v * 100;
        return { value: `${Math.round(r)}%`, text: `${f2(y)}% dividends vs. ${f2(b.v)}% bonds`, label: r >= 66.7 ? 'Reached' : 'Not reached', tone: r >= 66.7 ? 'on' : 'off', d: m.d }; } },
    { key: 'pynow', alt: true, label: 'Today’s version: dividends plus net buybacks, as a share of the bond yield', series: ['BOGZ1FA106121075Q', 'NCBCEBQ027S', 'NCBEILQ027S', 'HQMCB10YR'], why: 'Since the SEC set out safe rules for buybacks in 1982, large companies have come to return more money that way than through dividends. We add what companies spent on buybacks and takeovers of listed rivals, minus all the new shares they sold. In June 2009, soon after the crisis low, this version had passed his mark of two thirds. Dividends alone had not.',
      src: ['https://www.sec.gov/divisions/marketreg/r10b18faq0504.htm', 'SEC on Rule 10b-18'],
      calc: (D, date) => { const m = eq(D, date), b = bond(D, date), dv = m && avg(D, 'BOGZ1FA106121075Q', m.asOf, 4), ni = m && avg(D, 'NCBCEBQ027S', m.asOf, 4); if (!dv || !b || ni === null || ni === undefined) return null; const net = -ni / 1000 / m.v * 100, y = dv / 1000 / m.v * 100 + net, r = y / b.v * 100;
        return { value: `${Math.round(r)}%`, text: `${f2(y)}% paid out (${net < 0 ? 'new shares took back' : 'net buybacks'} ${f2(Math.abs(net))}%) vs. ${f2(b.v)}% bonds`, label: r >= 66.7 ? 'Reached' : 'Not reached', tone: r >= 66.7 ? 'on' : 'off', d: m.d }; } },
    { key: 'ret', label: 'Rough long-run stock return, if valuations stay put', series: ['BOGZ1FA106121075Q', 'NCBEILQ027S', 'T10YIE', 'HQMCB10YR'], why: 'From Jason Zweig’s commentary in the 2024 edition: the dividend yield, plus 2.2% a year, which is how fast dividends have outgrown prices over half a century, plus expected inflation. Buybacks are not counted, so it may run low.',
      calc: (D, date) => { const m = eq(D, date), b = bond(D, date), i = D.at('T10YIE', date), dv = m && avg(D, 'BOGZ1FA106121075Q', m.asOf, 4); if (!dv || !b || !i) return null; const y = dv / 1000 / m.v * 100, mid = 2.2 + i.v + y;
        return { value: `${f1(mid)}%`, text: `${f1(i.v)}% inflation, ${f1(y)}% dividends; bonds pay ${f1(b.v)}%`, label: mid >= b.v + 1 ? 'Beats bonds' : mid >= b.v ? 'About even' : 'Below bonds', tone: mid >= b.v + 1 ? 'on' : mid >= b.v ? 'neutral' : 'off', d: m.d }; } },
    { key: 'boot', label: 'Where 5 years of gains came from', series: ['NCBEILQ027S', 'NFCPATAX'], why: 'When prices outrun profits, he said the market is lifting itself by its own bootstraps: opinion changed, not the businesses.',
      calc: (D, date) => { const m = eq(D, date), m0 = eq(D, back(date, 60)); const p = m && D.at('NFCPATAX', m.asOf), p0 = m0 && D.at('NFCPATAX', m0.asOf); if (!p || !p0) return null; const a = (m.v / m0.v - 1) * 100, b = (p.v / p0.v - 1) * 100;
        return { value: `${sg(a, 0)}% price`, text: `vs. ${sg(b, 0)}% profits`, label: a > b + 15 ? 'Opinion' : a < b - 15 ? 'Profits lead' : 'In step', tone: a > b + 15 ? 'off' : a < b - 15 ? 'on' : 'neutral', d: m.d }; } },
    { key: 'debt', label: 'Pretax profits as % of corporate debt', series: ['A464RC1Q027SBEA', 'BCNSDODNS'], why: 'He was alarmed when this fell from about 30% in 1950 to 13% in 1969 (his figures cover all corporations).',
      calc: (D, date) => { const p = D.at('A464RC1Q027SBEA', date), d = D.at('BCNSDODNS', date); if (!p || !d) return null; const v = p.v * 1000 / d.v * 100;
        return { value: `${f1(v)}%`, text: q(p.d), label: v >= 22 ? 'Comfortable' : v > 14 ? 'Middling' : 'Weak', tone: v >= 22 ? 'on' : v > 14 ? 'neutral' : 'off', d: p.d }; } },
    { key: 'int', label: 'Share of profits taken by interest', series: ['B471RC1Q027SBEA', 'A464RC1Q027SBEA'], why: 'It climbed from 16% to 29% in the years before the 1970 credit squeeze, which he read as a warning to tighten bond standards.',
      calc: (D, date) => { const i = D.at('B471RC1Q027SBEA', date), p = D.at('A464RC1Q027SBEA', date); if (!i || !p) return null; const v = i.v / (i.v + p.v) * 100;
        return { value: `${f1(v)}%`, text: q(i.d), label: v <= 16 ? 'Low' : v < 29 ? 'Moderate' : 'Heavy', tone: v <= 16 ? 'on' : v < 29 ? 'neutral' : 'off', d: i.d }; } },
    { key: 'margin', label: 'Stock bought on credit (margin loans, % of GDP)', series: ['BOGZ1FL663067003Q', 'GDP'], why: 'Heavy borrowing to buy stocks was on his list of traits shared by nearly every bull market. The cut-offs are ours.',
      calc: (D, date) => { const l = D.at('BOGZ1FL663067003Q', date), g = D.at('GDP', date); if (!l || !g) return null; const v = l.v / 1000 / g.v * 100;
        return { value: `${f2(v)}%`, text: q(l.d), label: v >= 2 ? 'Speculative' : v >= 1.2 ? 'Elevated' : 'Subdued', tone: v >= 2 ? 'off' : v >= 1.2 ? 'neutral' : 'on', d: l.d }; } },
    { key: 'real', label: 'High-grade bond yield after inflation', series: ['HQMCB10YR', 'CPIAUCSL'], why: 'Bonds are the alternative he measured stocks against, so what they pay after inflation matters. He planned on 3% inflation.',
      calc: (D, date) => { const b = bond(D, date), c = D.yoy('CPIAUCSL', date); if (!b || !c) return null; const v = b.v - c.v;
        return { value: `${f2(v)}%`, text: `${f2(b.v)}% yield, ${f1(c.v)}% inflation`, label: v >= 2 ? 'Pays well' : v > 0 ? 'Modest' : 'Loses value', tone: 'neutral', d: b.d }; } },
    { key: 'junk', label: 'Extra yield for weaker corporate credit (Fed GZ spread)', series: ['GZSPREAD'], why: 'He called it bad business to risk principal for a mere 1–2 points of extra income. Second-grade bonds belong in a portfolio only at a deep discount.',
      calc: (D, date) => { const p = D.at('GZSPREAD', date); if (!p) return null;
        return { value: `${f2(p.v)} pts`, text: 'Average over Treasuries', label: p.v < 2 ? 'Poor reward' : p.v < 4 ? 'Some reward' : 'Bargains likely', tone: p.v < 2 ? 'off' : p.v < 4 ? 'neutral' : 'on', d: p.d }; } },
  ],
};
