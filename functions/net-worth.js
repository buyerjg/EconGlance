import { escapeHtml as e } from './_lib.js';
import { page, html, SITE_NAME } from './_layout.js';
import { curveChart } from './_svg.js';
import { SCF } from './_data_scf.js';

const usd = (v) => (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
const big = (v) => (Math.abs(v) >= 1e6 ? `${v < 0 ? '−' : ''}$${(Math.abs(v) / 1e6).toFixed(2)}M` : usd(v));
const G = SCF.groups, P = SCF.p, Y = SCF.year;
const AGES = [['under35', 'Under 35'], ['35-44', '35–44'], ['45-54', '45–54'], ['55-64', '55–64'], ['65-74', '65–74'], ['75+', '75 and older'], ['all', 'All families']];
const at = (arr, p) => arr[P.indexOf(p)];
const SOURCE = `Source: Federal Reserve Board, ${Y} Survey of Consumer Finances (summary extract public data), released October ${Y + 1}. Weighted estimates by age of the family head, in ${Y} dollars. Net worth is everything a family owns (homes, vehicles, businesses, bank and retirement accounts, investments) minus all debts. Retirement accounts include 401(k)s, IRAs, Keoghs and other account-type plans; pensions that pay a fixed benefit and Social Security are not counted.`;

const PAGES = {
  'net-worth-by-age': { key: 'NETWORTH', what: 'net worth' },
  'retirement-savings-by-age': { key: 'RETQLIQ', what: 'retirement savings' },
};

function calculator(kind) {
  const key = PAGES[kind].key;
  const data = { p: P, g: Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v[key].pct])), h: key === 'RETQLIQ' ? Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v.RET_HOLDERS.pct[P.indexOf(50)]])) : null };
  return `<section class="chart-box" id="calculator">
<div class="controls">
<label>Your age<input id="nw-age" type="number" min="18" max="100" value="35"></label>
<label>${kind === 'net-worth-by-age' ? 'Your household net worth ($)' : 'Retirement account balances ($)'}<input id="nw-val" type="number" step="1000" value="${kind === 'net-worth-by-age' ? 150000 : 60000}"></label>
</div>
<div class="calc-result" id="nw-result">—</div>
<p class="note" id="nw-detail"></p>
</section>
<script>
(function () {
  var D = ${JSON.stringify(data)};
  var $ = function (id) { return document.getElementById(id); };
  function grp(a) { return a < 35 ? 'under35' : a < 45 ? '35-44' : a < 55 ? '45-54' : a < 65 ? '55-64' : a < 75 ? '65-74' : '75+'; }
  var label = { under35: 'under 35', '35-44': '35 to 44', '45-54': '45 to 54', '55-64': '55 to 64', '65-74': '65 to 74', '75+': '75 and older' };
  function pct(arr, v) {
    var p = D.p;
    if (v < arr[0]) return 0.5;
    for (var i = 1; i < arr.length; i++) if (v < arr[i]) return p[i - 1] + (p[i] - p[i - 1]) * (v - arr[i - 1]) / Math.max(1, arr[i] - arr[i - 1]);
    return 99.5;
  }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function fmt(x) { return x < 1 ? 'the bottom 1%' : x >= 99 ? 'the top 1%' : 'the ' + ord(Math.round(x)) + ' percentile'; }
  function run() {
    var a = +$('nw-age').value || 35, v = +$('nw-val').value || 0, g = grp(a);
    var pa = pct(D.g[g], v), pall = pct(D.g.all, v);
    $('nw-result').textContent = 'Higher than ' + Math.round(Math.min(99, Math.max(1, pa))) + '% of families aged ' + label[g];
    $('nw-detail').textContent = 'That puts you in ' + fmt(pa) + ' for your age group and ' + fmt(pall) + ' of all US families. ' + (D.h ? 'Among families your age that have a retirement account, the median balance is $' + Math.round(D.h[g]).toLocaleString('en-US') + '.' : 'The median for your age group is $' + Math.round(D.g[g][D.p.indexOf(50)]).toLocaleString('en-US') + '.');
  }
  document.querySelectorAll('#calculator input').forEach(function (el) { el.addEventListener('input', run); });
  run();
})();
</script>`;
}

// The book's claims checked against the Fed's 2025 survey (SCF.rule, built by scripts/datasets.py), and its habits with the survey counts behind them.
function rows1996() {
  const F = SCF.rule.fit, R = SCF.rule.rich.rich, pc = (x) => `${Math.round(x)}%`;
  const fit = [['all', 'All of them'], ['25-34', 'Age 25–34'], ['35-44', 'Age 35–44'], ['45-54', 'Age 45–54'], ['55-65', 'Age 55–65'], ['self', 'Self-employed'], ['employee', 'Working for someone else'], ['college', 'College degree'], ['nocollege', 'No college degree'], ['saved', 'Spent less than they earned last year'], ['notsaved', 'Spent all of it or more']]
    .map(([k, l]) => `<tr${k === 'all' ? ' class="changed"' : ''}><th scope="row">${l}</th><td class="num" data-l="Middle family">${pc(F[k].med * 100)}</td><td class="num" data-l="Twice the rule">${pc(F[k].top)}</td><td class="num" data-l="Half or less">${pc(F[k].low)}</td></tr>`).join('');
  const then = [
    ['Age of the typical one', '57', String(R.age)],
    ['Own a business or practice, among those still working', 'over two in three', pc(R.self)],
    ['Finished college', 'about 80%', pc(R.college)],
    ['Yearly income as a share of net worth', '6.7%', `${R.incshare.toFixed(1)}%`],
    ['Own stocks or stock funds', '95%', pc(R.stocks)],
    ['Cars', 'the dearest they ever bought cost under 1% of net worth', `all the family’s vehicles together are ${R.carshare.toFixed(1)}% of net worth`],
  ].map(([l, a, b]) => `<tr><th scope="row">${l}</th><td data-l="1996, the book">${a}</td><td data-l="${Y}, the Fed">${b}</td></tr>`).join('');
  return `<h2 id="rule-today">Does the book still hold? We checked</h2>
<p>We ran the rule on the ${F.all.n.toLocaleString('en-US')} families in the Fed’s ${Y} survey whose head is 25 to 65 and who earn $102,500 or more, which is what $50,000 bought in 1996. The typical one has ${pc(F.all.med * 100)} of what the rule expects. About one in ${Math.round(100 / F.all.top)} has twice the rule, and ${pc(F.all.low)} have half of it or less. So if you fall short, you have plenty of company.</p>
<div class="table-wrap"><table class="playbook tw-4 tw-3"><thead><tr><th>Families earning $102,500 or more</th><th class="num">Middle family has, of the rule</th><th class="num">Have twice the rule</th><th class="num">Have half or less</th></tr></thead><tbody>${fit}</tbody></table></div>
<p>Two of the book’s claims show up clearly. People who work for themselves are ${(F.self.top / F.employee.top).toFixed(1)} times as likely to have twice the rule. And families who spent less than they earned last year are well ahead of those who did not. One claim does not. The authors found that among high earners, more schooling went with less wealth for the pay. Today the families with a college degree are ahead.</p>
<h3>The millionaire next door, then and now</h3>
<p>A million dollars of 1996 is about $2 million today. ${R.share.toFixed(0)}% of American families had that much in ${Y}.</p>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Families with $1 million then, $2.05 million now</th><th>1996, the book</th><th>${Y}, the Fed</th></tr></thead><tbody>${then}</tbody></table></div>
<p>The book’s figures come from surveys of wealthy neighborhoods, so small gaps mean little. The main picture has held for thirty years: these families live on a small part of what they own, and little of it sits in the driveway. What has changed is work. Fewer than half of today’s run a business of their own, so a paycheck and a retirement plan can now get a family there too.</p>
<h2 id="habits">What the savers did differently</h2>
<p>The authors compared two groups with middle incomes, nearly the same age and the same pay. One had six times the wealth of the other.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Averages in the 1996 book</th><th class="num">Good savers</th><th class="num">Poor savers</th></tr></thead><tbody>
<tr><th scope="row">Household income</th><td class="num" data-l="Good savers">$51,500</td><td class="num" data-l="Poor savers">$48,900</td></tr>
<tr><th scope="row">Net worth</th><td class="num" data-l="Good savers">$629,400</td><td class="num" data-l="Poor savers">$105,700</td></tr>
<tr><th scope="row">Hours a month planning their investments</th><td class="num" data-l="Good savers">8.4</td><td class="num" data-l="Poor savers">4.6</td></tr>
<tr><th scope="row">Work for themselves</th><td class="num" data-l="Good savers">59%</td><td class="num" data-l="Poor savers">25%</td></tr>
</tbody></table></div>
<p>Here is what to take from it, as a list you can check yourself against:</p>
<ol>
<li><strong>Can you say what your family spent last year on food, clothes and housing?</strong> 62% of their millionaires could. Among people with high pay and little wealth it was about 35%.</li>
<li><strong>Do you run on a budget, or take savings out first?</strong> Most of their millionaires kept a yearly budget. Most of the others moved at least 15% of pay into investments before spending any of it.</li>
<li><strong>Is your mortgage under twice your yearly income?</strong> That was their limit for anyone not yet wealthy. ${pc(F.mort2.share / (F.mort2.share + F.mortok.share) * 100)} of the families in our table who have a mortgage owe more than that.</li>
<li><strong>Do you spend more hours choosing a car than planning your savings?</strong> One doctor in the book put sixty hours into buying a Porsche and about $5,700 into his pension that year, on pay of over $700,000. Another with the same pay drove a used car for years. He was worth $7.5 million, the first $400,000.</li>
<li><strong>Do you leave your investments alone?</strong> 42% of their millionaires had not made a single stock trade in the past year, and only 9% held for less than a year on average.</li>
</ol>
<h3>Helping grown children</h3>
<p>Nearly half of the wealthy parents gave their adult children or grandchildren $15,000 or more a year. In eight of ten occupations the children who got cash had less wealth than people of the same age and job who got none, 81% as much overall. Teachers and professors were the exception. They banked the gifts. The authors’ advice was to pay for schooling and to be careful with money for a bigger house or a nicer life, because the spending outlasts the gift. The numbers cannot prove that gifts cause the gap. Parents also give more to the child who is struggling.</p>`;
}

// The rule of thumb in The Millionaire Next Door (Stanley and Danko, 1996): age times yearly income, divided by ten, less inheritances.
const RULE = () => `<h2 id="rule">Does your net worth fit your income?</h2>
<p>Age explains only part of it. In <em>The Millionaire Next Door</em> (1996), Thomas Stanley and William Danko, who had surveyed wealthy households for twenty years, compared people with others who earn as much. Their rule: multiply your age by your yearly household income before tax, divide by ten, and take off anything you inherited. Twice that number puts you among the best savers for your pay. Half of it or less, and most of what you earn is being spent.</p>
<form class="controls" id="mnd"><label>Your age<input name="age" type="number" min="18" max="100" value="45"></label><label>Household income before tax ($)<input name="inc" type="number" min="0" step="1000" value="110000"></label><label>Net worth ($)<input name="nw" type="number" step="1000" value="350000"></label><label>Of that, inherited ($)<input name="inh" type="number" min="0" step="1000" value="0"></label><label>What you spend in a year ($)<input name="spend" type="number" min="0" step="1000" value="75000"></label></form>
<div class="panel" id="mnd-out" aria-live="polite"></div>
<script>
(function () {
  var f = document.getElementById('mnd'), o = document.getElementById('mnd-out'), v = function (k) { return +f.elements[k].value || 0; }, usd = function (x) { return (x < 0 ? '−$' : '$') + Math.abs(Math.round(x)).toLocaleString('en-US'); };
  function run() {
    var want = v('age') * v('inc') / 10, own = v('nw') - v('inh'), r = want > 0 ? own / want : 0, y = v('spend') > 0 ? v('nw') / v('spend') : 0, young = v('age') < 40;
    o.textContent = '';
    if (!(want > 0)) return;
    var a = document.createElement('p'), b = document.createElement('strong'), c = document.createElement('p');
    b.textContent = r >= 2 ? 'You are one of the best savers for your pay.' : r >= 1 ? 'You are ahead of the rule.' : r > 0.5 ? 'You are below the rule, but in the wide middle.' : 'You are well below the rule.';
    a.append(b, ' The rule expects ' + usd(want) + '. Without inheritances you have ' + usd(own) + (own > 0 ? ', or ' + Math.round(r * 100) + '% of that.' : '.') + (r <= 0.5 && young ? ' It is a harsh test before 40, when student debt and a new mortgage weigh the most.' : ''));
    c.textContent = v('nw') > 0 && y > 0 ? 'Your net worth would pay for ' + (y < 10 ? y.toFixed(1) : Math.round(y)) + ' years of your spending. The typical millionaire in their study could go ten years or more without working.' : '';
    if (v('nw') > 0 && v('inc') > 0) c.textContent += ' Your income is ' + Math.round(v('inc') / v('nw') * 100) + '% of your net worth. For the typical American family worth $2 million or more it is ${Math.round(SCF.rule.rich.rich.incshare)}%, because most of what they own grows without being cashed in.';
    o.append(a, c);
  }
  f.addEventListener('input', run); f.addEventListener('submit', function (ev) { ev.preventDefault(); }); run();
})();
</script>
<p>The people they found behind large fortunes were rarely the ones who looked rich. The typical millionaire of 1996 earned about $131,000 a year, put 15% or more of it into investments, and had never paid more than $399 for a suit. Half had lived in the same house for over twenty years. Four in five had built the money themselves.</p>
<p class="muted">Treat the rule as a nudge. It was made for working people from 25 to 65 with incomes above $50,000 in 1996, and it asks more of the young than of the old. The book also looked only at people who made it. Many who lived just as carefully did not, because of illness, divorce or a failed business.</p>
${rows1996()}
`;

// GET /net-worth-by-age and /retirement-savings-by-age
function build(kind) {
  return async function ({ request }) {
    const url = new URL(request.url);
    const { key, what } = PAGES[kind];
    const nw = kind === 'net-worth-by-age';
    const rows = AGES.map(([k, l]) => {
      const d = G[k][key];
      const extra = nw ? '' : `<td class="num">${G[k].RET_HOLDERS.share.toFixed(0)}%</td><td class="num">${usd(at(G[k].RET_HOLDERS.pct, 50))}</td>`;
      return `<tr${k === 'all' ? ' class="changed"' : ''}><td>${l}</td>${extra}<td class="num">${usd(at(d.pct, 25))}</td><td class="num"><strong>${usd(at(d.pct, 50))}</strong></td><td class="num">${big(at(d.pct, 75))}</td><td class="num">${big(at(d.pct, 90))}</td><td class="num">${big(d.mean)}</td></tr>`;
    }).join('');
    const ages = Object.keys(SCF.byAge).map(Number).filter((a) => a % 4 === 2);
    const series = nw ? 'nw' : 'ret';
    const chart = curveChart(ages.map(String), [
      { name: nw ? 'Median' : 'Median, all families', values: ages.map((a) => SCF.byAge[a][series][1] / 1000) },
      { name: nw ? '75th percentile' : '75th percentile, all families', values: ages.map((a) => SCF.byAge[a][series][2] / 1000) },
    ]).replace(/(\d+(\.\d)?)%<\/text>/g, '$$$1K</text>').replace('Treasury yield curve', `${what} by age, thousands of dollars`);
    const top1 = at(G.all.NETWORTH.pct, 99), top10 = at(G.all.NETWORTH.pct, 90);
    const lede = nw
      ? `The typical (median) American family had a net worth of ${usd(at(G.all.NETWORTH.pct, 50))} in ${Y}, according to the Federal Reserve. It climbs with age, from ${usd(at(G.under35.NETWORTH.pct, 50))} for families headed by someone under 35 to ${usd(at(G['75+'].NETWORTH.pct, 50))} for those 75 and older. Averages are far higher (${big(G.all.NETWORTH.mean)} overall) because a small number of very wealthy families pull them up: it took ${big(top10)} to reach the top 10% and ${big(top1)} to reach the top 1%.`
      : `${G.all.RET_HOLDERS.share.toFixed(0)}% of American families had a retirement account such as a 401(k) or IRA in ${Y}, according to the Federal Reserve, and the median balance among them was ${usd(at(G.all.RET_HOLDERS.pct, 50))}. Among families aged 55 to 64, the last decade before typical retirement, ${G['55-64'].RET_HOLDERS.share.toFixed(0)}% had an account, with a median balance of ${usd(at(G['55-64'].RET_HOLDERS.pct, 50))}.`;
    const faq = nw ? [
      ['What is the average net worth by age?', AGES.slice(0, 6).map(([k, l]) => `${l}: median ${usd(at(G[k].NETWORTH.pct, 50))}, mean ${big(G[k].NETWORTH.mean)}`).join('; ') + '.'],
      ['What net worth puts you in the top 10%?', `About ${big(top10)} for all US families in ${Y}. The top 1% started at about ${big(top1)}.`],
      ['Why is the average so much higher than the median?', 'Wealth is very unevenly spread, so the richest families raise the average far above what a typical family has. The median, the family in the middle, is the better benchmark.'],
    ] : [
      ['How much does the average person have in retirement savings?', `Among families with a retirement account, the median balance was ${usd(at(G.all.RET_HOLDERS.pct, 50))} and the average was ${big(G.all.RET_HOLDERS.mean)} in ${Y}. ${(100 - G.all.RET_HOLDERS.share).toFixed(0)}% of families had no retirement account at all.`],
      ['How much should I have saved for retirement at 40?', `The median for families aged 35 to 44 with an account was ${usd(at(G['35-44'].RET_HOLDERS.pct, 50))}, and the top quarter had ${big(at(G['35-44'].RET_HOLDERS.pct, 75))} or more. Common planning rules of thumb suggest about three times your salary by 40.`],
    ];
    const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
    const head = nw
      ? '<th>Age of family head</th><th class="num">25th pct.</th><th class="num">Median</th><th class="num">75th pct.</th><th class="num">90th pct.</th><th class="num">Average</th>'
      : '<th>Age of family head</th><th class="num">Have an account</th><th class="num">Median if they have one</th><th class="num">25th pct.</th><th class="num">Median (all)</th><th class="num">75th pct.</th><th class="num">90th pct.</th><th class="num">Average (all)</th>';
    const title = nw ? `Net worth by age: how do you compare? (${Y} Fed data)` : `Retirement savings by age: how do you compare? (${Y} Fed data)`;
    const body = `<h1>${e(title)}</h1>
<p class="lede">${e(lede)}</p>
${calculator(kind)}
<h2 id="table">${nw ? 'Net worth' : 'Retirement account balances'} by age</h2>
<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
<h2 id="curve">Median and 75th percentile by age</h2>
${chart}
${nw ? RULE() : ''}<h2 id="faq">Questions</h2>
<div class="faq">${faq.map(([q, a]) => `<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}</div>
<p>Related: ${nw ? '<a href="/retirement-savings-by-age">retirement savings by age</a>' : '<a href="/net-worth-by-age">net worth by age</a>'} · <a href="/playbooks/bengen-4-percent-rule">4% rule calculator</a> · <a href="/calculators">calculators</a> · <a href="/paycheck-calculator">paycheck calculator</a></p>
<p class="note">${e(SOURCE)}${nw ? ' The income rule is from The Millionaire Next Door by Thomas J. Stanley and William D. Danko (1996), in our own words. We are not affiliated with the authors or the publisher.' : ''}</p>`;
    return html(page({
      title: nw ? `Net Worth by Age (${Y} Fed Data): Median, Average and Percentile Calculator | ${SITE_NAME}` : `Retirement Savings by Age (${Y} Fed Data): Median 401(k) and IRA Balances | ${SITE_NAME}`,
      description: nw ? `Median and average US net worth by age from the Federal Reserve’s ${Y} Survey of Consumer Finances, plus a calculator to see your percentile.` : `How much Americans have in 401(k)s and IRAs by age, from the Fed’s ${Y} Survey of Consumer Finances, with a percentile calculator.`,
      canonical: `${url.origin}/${kind}`, path: `/${kind}`, body, jsonld: ld,
    }), { maxAge: 86400 });
  };
}

export const onRequestGet = build('net-worth-by-age');
export const retirement = build('retirement-savings-by-age');
