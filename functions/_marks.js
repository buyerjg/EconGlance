// /playbooks/marks-market-temperature — Howard Marks: gauge where the market stands, think past the obvious, leave room for error.
import { rpc, escapeHtml as e } from './_lib.js';
import { makeData, isoDate, monthLabel, quarterLabel } from './_playbooks.js';
import { bookPage, faqHtml, saveBar, source, field } from './_books.js';
import { HIST } from './_bengen.js';

const BOOK = '<a href="https://cup.columbia.edu/book/the-most-important-thing-illuminated/9780231162845" rel="noopener">The Most Important Thing Illuminated</a>, by Howard Marks (Columbia University Press, 2013)';
const IDS = ['GZSPREAD', 'EBP', 'DRTSCILM', 'NFCI', 'HQMCB10YR', 'VIXCLS', 'NCBEILQ027S', 'NFCPATAX', 'BOGZ1FL663067003Q', 'GDP'];

// Each reading: history of values, and whether a high or a low value means an eager, hot market.
const AVG = HIST.reduce((v, h) => v + h[1], 0) / HIST.length, LAST = HIST[HIST.length - 1][0];
const BUCKETS = [['A loss of more than 10%', (v) => v < -10], ['Between −10% and 8%', (v) => v >= -10 && v < 8], ['Close to usual, 8% to 12%', (v) => v >= 8 && v <= 12], ['Between 12% and 30%', (v) => v > 12 && v <= 30], ['More than 30%', (v) => v > 30]];
export function readings(obs) {
  const D = makeData(obs), raw = (id) => (D.S[id] || []).map(([t, v, d]) => [t, v, d]);
  const join = (id, f) => raw(id).map(([t, v, d]) => [t, f(v, isoDate(t)), d]).filter((x) => x[1] !== null && Number.isFinite(x[1]));
  const eq = raw('NCBEILQ027S');
  const sets = [
    ['Reward for lending to companies', 'Extra yield on corporate bonds over Treasuries. When it is thin, lenders are not asking to be paid for risk.', raw('GZSPREAD'), 'low', (v) => `${v.toFixed(2)} points`, monthLabel],
    ['Fear in the bond market', 'The part of that extra yield not explained by the risk of default.', raw('EBP'), 'low', (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)} points`, monthLabel],
    ['Banks making loans harder to get', 'Share of banks tightening business loans minus the share easing.', raw('DRTSCILM'), 'low', (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`, quarterLabel],
    ['Money conditions overall', 'Chicago Fed index. Below zero means money is easier to get than usual.', raw('NFCI'), 'low', (v) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}`, monthLabel],
    ['Interest rate on good corporate bonds', '10-year, high-quality borrowers. Low rates push people to reach for more risk.', raw('HQMCB10YR'), 'low', (v) => `${v.toFixed(2)}%`, monthLabel],
    ['Price of stocks against profits', 'Value of US nonfinancial companies divided by their after-tax profits.', join('NCBEILQ027S', (v, at) => { const p = D.at('NFCPATAX', at); return p && p.v > 0 ? v / 1000 / p.v : null; }), 'high', (v) => `${v.toFixed(1)} times`, quarterLabel],
    ['Extra return from stocks over bonds', 'Profits as a percentage of price, minus the corporate bond rate. Low means little reward for the risk.', join('NCBEILQ027S', (v, at) => { const p = D.at('NFCPATAX', at), b = D.at('HQMCB10YR', at); return p && b ? (p.v / (v / 1000)) * 100 - b.v : null; }), 'low', (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} points`, quarterLabel],
    ['Stock gains over the past five years', 'Change in the market value of US nonfinancial companies.', eq.map(([t, v, d], i) => [t, i >= 20 ? (v / eq[i - 20][1] - 1) * 100 : NaN, d]).filter((x) => Number.isFinite(x[1])), 'high', (v) => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(0)}%`, quarterLabel],
    ['Stocks bought with borrowed money', 'Margin loans as a share of the economy.', join('BOGZ1FL663067003Q', (v, at) => { const g = D.at('GDP', at); return g ? v / 1000 / g.v * 100 : null; }), 'high', (v) => `${v.toFixed(2)}% of GDP`, quarterLabel],
    ['Expected swings in stocks', 'The VIX. Low means investors see little to worry about.', raw('VIXCLS'), 'low', (v) => v.toFixed(1), monthLabel],
  ];
  return sets.filter((s) => s[2].length > 40).map(([name, what, pts, hot, fmt, when]) => {
    const [, v, d] = pts[pts.length - 1], below = (pts.filter((p) => p[1] < v).length / pts.length) * 100;
    const heat = hot === 'high' ? below : 100 - below;
    return { name, what, value: fmt(v), when: when(d), since: String(pts[0][2]).slice(0, 4), heat, label: heat >= 80 ? 'Hot' : heat >= 60 ? 'Warm' : heat > 40 ? 'Middling' : heat > 20 ? 'Cool' : 'Cold' };
  });
}
const TONE = { Hot: 'down', Warm: 'down', Middling: 'flat', Cool: 'up', Cold: 'up' };

// [id, question, cold end, hot end]
const LINES = [
  ['m1', 'News about the economy', 'Gloomy', 'Booming'],
  ['m2', 'What people around you expect next', 'Trouble', 'More of the same good times'],
  ['m3', 'Getting a loan or selling a bond', 'Very hard', 'Anyone can'],
  ['m4', 'Conditions lenders insist on', 'Strict', 'Hardly any'],
  ['m5', 'Extra yield on risky bonds', 'Generous', 'Thin'],
  ['m6', 'Interest rates', 'High', 'Low'],
  ['m7', 'Investors', 'Scared or bored', 'Confident and in a hurry'],
  ['m8', 'People who already own stocks', 'Rushing to get out', 'Happy to hold at any price'],
  ['m9', 'New funds and share offerings', 'Only the best find buyers', 'Everything sells'],
  ['m10', 'Results of the past few years', 'Poor', 'Excellent'],
  ['m11', 'Prices against their own history', 'Low', 'High'],
  ['m12', 'What gets you praised', 'Caution', 'Daring'],
];
const THINK = [
  ['Range of outcomes', 'What are all the ways this could turn out, good and bad?'],
  ['My best guess', 'Which one do I expect, and how likely am I to be right?'],
  ['What everyone thinks', 'What does the crowd expect, and what does the price already assume?'],
  ['Why I differ', 'Where do I disagree, and what do I know that others do not? “It is a good company” is not an answer. Everyone knows that.'],
  ['If they are right', 'What happens to the price if the crowd turns out to be right?'],
  ['If I am right', 'What happens to the price if I am?'],
];

export async function marksTemperature(env, url) {
  let R = [];
  try { R = readings(await rpc(env, 'tt_obs', { p_ids: IDS, p_start: '1960-01-01', p_monthly: true })); } catch (err) { R = []; }
  const hot = R.filter((x) => x.heat >= 60).length, cold = R.filter((x) => x.heat <= 40).length;
  const avg = R.length ? R.reduce((a, x) => a + x.heat, 0) / R.length : null;
  const word = avg === null ? '' : avg >= 80 ? 'hot' : avg >= 60 ? 'warm' : avg > 40 ? 'middling' : avg > 20 ? 'cool' : 'cold';
  const faq = [
    ['What does Howard Marks mean by taking the market’s temperature?', 'He thinks nobody can reliably say where markets are going, but anyone can look at where they are. If everyone is confident, lenders are generous and risky things sell easily, it is time to be careful. If people are frightened and money is hard to get, it is time to be bold.'],
    ['Is a hot reading a signal to sell everything?', 'No. He stresses that overpriced is not the same as about to fall, and that being far too early looks exactly like being wrong. A hot market is a reason to own safer things, borrow less and hold some cash for later.'],
    ['Did Marks design this scoring?', 'No. His memo of March 2006 offered pairs of descriptions and asked readers to tick the one that fit. In the annotated edition the investor Christopher Davis suggested a 1-to-5 scale, and Paul Johnson suggested repeating it twice a year. We reworded and regrouped the pairs, added the scoring, and put official data next to them.'],
    ['What is second-level thinking?', 'First-level thinking says: it is a good company, so buy the stock. Second-level thinking says: it is a good company, but everyone thinks it is great, and it is not, so the price is too high. To do better than others you have to think differently from them and be right.'],
    ['Should I wait for the bottom before I buy?', 'He thinks waiting is a mistake. A bottom can only be recognized afterward, and most of the selling happens on the way down. His rule is to buy when the price is below what the thing is worth, and to buy more if it gets cheaper still. That takes money you do not need soon and an honest estimate of value.'],
    ['How does he define risk?', 'As the chance of losing money for good, not as how much a price moves around. Risk is highest when everyone believes there is none, because that belief pushes prices up.'],
  ];
  const body = `<h1>Howard Marks’s market temperature: hot, cold or somewhere between?</h1>
<p class="lede">Howard Marks, co-founder of Oaktree Capital, does not try to forecast. He tries to work out where we stand, and leans the other way when the crowd goes too far. We rebuilt his exercise with official data beside it. You add what no statistic can see.</p>
${R.length ? `<section class="panel"><h2>What the data says: ${word}</h2><p>${hot} of ${R.length} official measures are on the warm or hot side of their own history and ${cold} are on the cool side.</p></section>
<h2 id="data">Ten official readings</h2>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Measure</th><th>Latest</th><th>Against its own past</th></tr></thead><tbody>${R.map((x) => `<tr><th scope="row">${e(x.name)}<div class="muted small">${e(x.what)}</div></th><td><strong>${e(x.value)}</strong><div class="muted small">${e(x.when)}</div></td><td><span class="pill ${TONE[x.label]}">${x.label}</span><div class="muted small">Hotter than ${Math.round(x.heat)}% of readings since ${x.since}</div></td></tr>`).join('')}</tbody></table></div>
<p class="note">Hot means investors are eager and little is being paid for risk. Interest rates are the odd one out: high rates cool a market, but they can also be a sign of a strong economy. Sources: Federal Reserve, Chicago Fed, BEA, Treasury and Cboe data.</p>` : '<p class="note">The official readings are temporarily unavailable. The exercise below still works.</p>'}
<h2 id="feel">Now add what you see</h2>
<p>Read the financial news, listen to people around you, and give each line 1 to 5. Skip what you cannot judge. Save the result and do it again in six months. The change tells you more than any single score.</p>
<form data-tool="temp" autocomplete="off">
<div class="table-wrap"><table class="scale"><thead><tr><th></th><th>Cold end</th><th class="num">1 to 5</th><th>Hot end</th></tr></thead><tbody>${LINES.map(([id, q, a, b]) => `<tr><th scope="row">${q}</th><td>${a}</td><td><span class="five" role="group" aria-label="${q}">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="${id}" value="${n}"><span>${n}</span></label>`).join('')}</span></td><td>${b}</td></tr>`).join('')}</tbody></table></div>
<section class="panel" aria-live="polite"><h2>Your reading</h2><p data-out>Score at least six lines and the result appears here.</p></section>
<p class="mq-actions"><button type="button" class="btn" data-log>Save today’s reading</button> <button type="button" class="link-btn" data-reset>Clear the scores</button> <span data-status role="status" class="muted"></span></p>
<div data-history></div>
</form>
<p class="note">Your scores stay in this browser.</p>
<h2 id="act">What to do with it</h2>
<div class="table-wrap"><table class="playbook"><tbody>
<tr><th scope="row">Hot</th><td>Protect yourself. Lower your risk while others raise theirs. Refuse to accept a poor deal just because everything else is worse. Keep some cash.</td></tr>
<tr><th scope="row">In between</th><td>Most of the time is like this. There is nothing clever to do about the market, so work on individual decisions.</td></tr>
<tr><th scope="row">Cold</th><td>Become bolder in steps. You cannot know the bottom, so buy on the way down. By the time things feel safe again, the bargains are gone.</td></tr>
</tbody></table></div>
<p>Whatever the reading, arrange your life so that you never have to sell at the bottom. That means no borrowed money you could be forced to repay and no money you will need soon. He considers selling at the low the worst mistake in investing, because it turns a temporary loss into a permanent one.</p>
<form data-tool="panic" class="controls"><label>Savings in stocks, $ <input type="number" name="v" min="0" step="1000" value="100000"></label><label>Prices fall, % <input type="number" name="d" min="1" max="95" value="37"></label><label>You sell at the low, % <input type="number" name="s" min="0" max="100" step="5" value="100"></label><label>You buy back after a rise of, % <input type="number" name="u" min="0" step="5" value="30"></label></form><p data-out aria-live="polite" class="panel"></p>
<h2 id="dial">Two ways to be wrong</h2>
<p>You can lose money, and you can miss a chance to make it. You cannot avoid both, so Marks asks which one deserves more worry today. When the market is hot, worry about losing. When it is cold, worry about missing out. If you cannot decide, he suggests a trip into the future: five years from now, which are you more likely to say, “I wish I had been bolder” or “I wish I had been more careful”?</p>
<p>Three times when he thought the answer was clear:</p>
<ul>
<li><strong>Early 2000.</strong> The S&amp;P 500 sold for 33 times earnings, twice its usual level since the war, and shares in companies without sales rose several hundred percent on their first day. Nobody needed a forecast to see that people had stopped caring about price. The index went on to lose 49%.</li>
<li><strong>2005 to 2007.</strong> Stocks were not expensive. The sign was in lending: loans and bonds that should never have found a buyer were selling easily, and new products promised high returns without risk. Oaktree cut its risk. In 2008 the S&amp;P 500 lost 37%.</li>
<li><strong>Autumn 2008.</strong> After Lehman Brothers failed, every story ended in collapse and nobody argued. That was the point at which he became an optimist. Oaktree bought more than $500 million of debt a week for fifteen weeks, while prices were still falling. By the time others felt ready, in early 2009, the sellers were gone.</li>
</ul>
<p>He has made a big call on the whole market only four or five times in 48 years: bold in 1990 to 1993, 2002 and 2008, careful in 1994 to 1995 and 2005 to 2006. He tried to act only at the extremes. In the years before 2020 he was careful again, and by his own account too early. Stocks rose for years before they fell 34% in 33 days, and five months later they stood at a new high. The caution cost some gains. It also left his firm calm enough to buy that March.</p>
<h2 id="swing">Why the pendulum swings so far</h2>
<h3>An average year hardly ever happens</h3>
<p>Stocks have returned about ${Math.round(AVG)}% in an average year. Marks counted how often a single year came close to the usual 10%. We extended his count with the S&amp;P 500 and dividends, 1928 to ${LAST}.</p>
<div class="table-wrap"><table class="playbook"><thead><tr><th>Return in one year</th><th class="num">Years out of ${HIST.length}</th></tr></thead><tbody>${BUCKETS.map(([l, f], i) => `<tr${i === 2 ? ' class="changed"' : ''}><th scope="row">${l}</th><td class="num">${HIST.filter((h) => f(h[1])).length}</td></tr>`).join('')}</tbody></table></div>
<p>So do not judge a plan by one year, and do not call a 25% year normal. The economy never moves that much. People do.</p>
<h3>How a small slump becomes a big loss</h3>
<p>The economy shrinks by a few percent in a bad recession. Profits fall much more, because rent, salaries and interest stay the same. Then investors pay less for each dollar of profit. Marks calls the first two steps leverage and the last one psychology. See what they do together.</p>
<form data-tool="ladder"><div class="controls">${field('Sales fall, %', 'd', 5, 1, 'min="0" max="60"')}${field('Operating profit in a normal year, % of sales', 'm', 12, 1, 'min="1" max="60"')}${field('Costs that do not fall with sales, %', 'fx', 40, 5, 'min="0" max="100"')}${field('Interest, % of operating profit', 'i', 30, 5, 'min="0" max="99"')}${field('P/E before', 'p', 22, 1, 'min="1"')}${field('P/E after', 'q', 14, 1, 'min="1"')}</div><div class="panel" data-out aria-live="polite"></div></form>
<h3>Three stages, up and down</h3>
<div class="table-wrap"><table class="playbook tw-4"><thead><tr><th>Stage</th><th>On the way up</th><th>On the way down</th></tr></thead><tbody>
<tr><th scope="row">First</th><td data-l="On the way up">A few people think things could get better. Prices hold no hope at all.</td><td data-l="On the way down">A few people see that good times will end.</td></tr>
<tr><th scope="row">Second</th><td data-l="On the way up">Most people notice that things are better.</td><td data-l="On the way down">Most people notice that things are worse.</td></tr>
<tr><th scope="row">Third</th><td data-l="On the way up">Everybody is sure it will go on forever. The last doubter buys.</td><td data-l="On the way down">Everybody is sure it can only get worse. The last holder sells.</td></tr></tbody></table></div>
<p>An older investor gave him this in the early 1970s. The clearest sign of the third stage is a sentence you will hear in every boom: the price does not matter, because the thing is so good. No company is that good. In 1720, as Marks tells it, even Isaac Newton sold a hot stock in time, could not bear to watch others get rich, bought back near the top and lost a fortune.</p>
<h3>Lending sets the pace</h3>
<p>He thinks the willingness to lend swings more than anything else, and moves everything else. Each step causes the next:</p>
<ol><li>Times are good, few borrowers fail, and lending looks safe.</li><li>Lenders compete. They ask for less interest and fewer promises.</li><li>Weak borrowers get money too, and most booms are built with it.</li><li>The economy slows. The weak ones fail, and lenders lose a lot.</li><li>Lenders stop. Now sound companies cannot renew their loans either.</li><li>Prices fall until buyers with cash can name their terms. Few dare to. Lending starts again, slowly and strictly, and times get better.</li></ol>
<p>Buildings add a delay. A tower planned in a boom often opens in a slump, when nobody needs it. That is why people in the trade say that only the third owner makes money.</p>
<h3>Does this yield pay you for the risk?</h3>
<p>In the panic of 2008 Marks asked a pension fund for more money to hold loans that yielded over 20%. How many borrowers would fail? they asked. About 1% a year in his own funds, he said. What if it is worse? They kept asking until he was past the worst year on record. Even then the loans came out ahead. They still said no. Try his answers on any risky bond or fund.</p>
<form data-tool="junk"><div class="controls">${field('Yield, %', 'y', 7, 0.25, 'min="0"')}${field('Yield on a Treasury of the same length, %', 't', 4.25, 0.25, 'min="0"')}${field('Left over when a borrower fails, cents on the dollar', 'r', 40, 5, 'min="0" max="100"')}</div>
<p class="quick-links"><button type="button" class="link-btn" data-junk="7|4.25|40">A thin reward</button> <button type="button" class="link-btn" data-junk="20|3|40">Autumn 2008</button></p>
<div class="panel" data-out aria-live="polite"></div></form>
<h2 id="second">Think past the obvious about one stock</h2>
<form data-save="eg-marks" data-title="Second-level thinking" autocomplete="off"><div class="mq-notes"><label>Stock <input type="text" name="Stock" maxlength="40" placeholder="Name or ticker"></label>${THINK.map(([n, q]) => `<label>${q} <textarea name="${n}" rows="2" maxlength="500"></textarea></label>`).join('')}</div>${saveBar}</form>
<h2 id="error">How wrong can you afford to be?</h2>
<p>If something is worth $100 and you pay $90, a small mistake costs you money. Pay $70 and you can be quite wrong and still be fine.</p>
<form data-tool="err" class="controls"><label>I think it is worth $ <input type="number" name="v" min="0" step="0.01" value="100"></label><label>Price $ <input type="number" name="p" min="0" step="0.01" value="70"></label></form><p data-out aria-live="polite" class="panel"></p>
<h2 id="where">Where bargains tend to hide</h2>
<ul><li>Little known, or hard to understand at first glance</li><li>Controversial, or embarrassing to own</li><li>Has done badly for years, and people are selling</li><li>Being sold by someone who has no choice</li></ul>
<p>Then ask why it is cheap when thousands of clever people are looking. If you cannot find a reason, you may be missing a risk.</p>
<h2 id="expect">What to expect</h2>
<ul>
<li><strong>Be modest.</strong> He calls returns in single digits or the low teens a reasonable aim, and anything in the high teens very special. If someone offers more, ask why they are offering it to you.</li>
<li><strong>Prices can go too far for years.</strong> The favorite growth stocks of the early 1970s sold for 80 to 90 times earnings and later for 8 or 9. Before that they looked right for a long time.</li>
<li><strong>Success wears out.</strong> A fund that does well gets more money than it can use. A strategy that works gets crowded. In August 1979, after ten bad years, the cover of Business Week announced the death of equities. Over the next 21 years stocks returned more than 17% a year.</li>
<li><strong>A good result is not proof of a good decision.</strong> Luck fools everyone in the short run. Judge the reasoning, over many decisions.</li>
</ul>
<p>Related: <a href="/playbooks/graham-market-check">Graham’s market check</a>, <a href="/playbooks/ackman-hedge-triggers">Ackman’s hedge triggers</a>.</p>
${faqHtml(faq)}
${source(BOOK, 'The sections on two ways to be wrong and on the pendulum draw on his Mastering the Market Cycle (2018; paperback with an afterword, 2021). The failure rates of risky bonds are his figures up to 2008. The two calculators there are ours, and so are the 40 cents left after a failure. He warns in the first book that he offers no formula and few numbers. The scoring, the cut-offs (top and bottom fifths of history) and the choice of data are ours. Past readings use revised data. ')}`;
  return bookPage(url, { slug: 'marks-market-temperature', who: 'Howard Marks', name: 'Marks market temperature',
    title: 'Howard Marks Market Temperature: Is the Market Hot or Cold Now?',
    description: `Take the market’s temperature the way Howard Marks suggests: ten official readings compared with their own history${R.length ? ` (${word} now)` : ''}, a 12-line scorecard to repeat twice a year, and questions for thinking past the obvious.`,
    body, faq });
}
