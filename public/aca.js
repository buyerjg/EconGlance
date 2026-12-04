// Marketplace premium and tax credit estimate (2027 rules). Reads county premiums and rules from #aca-data.
(function () {
  const el = document.getElementById('aca-data');
  if (!el) return;
  const D = JSON.parse(el.textContent);
  const $ = (id) => document.getElementById(id);
  const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const AGES = [['0-14', 7], ['21', 21], ['27', 27], ['30', 30], ['40', 40], ['50', 50], ['60', 60]];
  // Monthly premium at any age, interpolated between the ages CMS lists; 61-64 scaled on the federal default age curve (60: 2.714, 64: 3.000).
  function at(p, age) {
    if (!p) return null;
    if (age <= 14) return p['0-14'];
    if (age < 21) return p['0-14'] + (p['21'] - p['0-14']) * (age - 14) / 7;
    if (age >= 60) return p['60'] * (1 + (Math.min(age, 64) - 60) / 4 * (3.0 / 2.714 - 1));
    for (let i = 1; i < AGES.length - 1; i++) {
      const [k0, a0] = AGES[i], [k1, a1] = AGES[i + 1];
      if (age >= a0 && age <= a1) return p[k0] + (p[k1] - p[k0]) * (age - a0) / (a1 - a0);
    }
    return p['40'];
  }
  function pctOf(fplPct) {
    for (const [lo, hi, a, b] of D.rules.bands) if (fplPct < hi || hi === 400 && fplPct <= 400) return fplPct < lo ? a : a + (b - a) * (fplPct - lo) / (hi - lo);
    return null;
  }
  function run() {
    const c = D.counties.find((x) => x.fips === $('aca-county').value);
    const ages = $('aca-ages').value.split(/[ ,]+/).map(Number).filter((n) => n >= 0 && n < 120);
    const size = Math.max(ages.length, +$('aca-size').value || 1);
    const income = +$('aca-inc').value || 0;
    const [f1, fx] = D.rules.fpl[D.state] || D.rules.fpl.base;
    const fpl = f1 + fx * (size - 1);
    const fp = (100 * income) / fpl;
    const sum = (tier) => ages.reduce((s, a) => s + (at(c[tier], a) || 0), 0);
    const bench = sum('benchmark'), bronze = sum('bronze'), silver = sum('silver_low'), gold = sum('gold');
    let credit = 0, note = '';
    if (fp < 100) note = 'Below 100% of the poverty line there is generally no premium tax credit; you may qualify for Medicaid if your state expanded it.';
    else if (fp > 400) note = 'Above 400% of the poverty line there is no premium tax credit in 2027, because the temporary enhanced credits expired.';
    else {
      const ap = pctOf(fp);
      credit = Math.max(0, bench - (income * ap) / 100 / 12);
      note = `Your expected contribution is ${ap.toFixed(2)}% of income, ${usd((income * ap) / 100 / 12)} a month, toward the benchmark silver plan.`;
    }
    $('aca-result').textContent = credit > 0 ? `About ${usd(credit)} a month in tax credits` : 'No tax credit at this income';
    $('aca-detail').textContent = `${fp.toFixed(0)}% of the poverty line for a household of ${size}. ${note}`;
    $('aca-rows').innerHTML = [['Cheapest bronze', bronze], ['Cheapest silver', silver], ['Benchmark silver', bench], ['Cheapest gold', gold]]
      .map(([l, v]) => `<tr><td>${l}</td><td class="num">${usd(v)}</td><td class="num"><strong>${usd(Math.max(0, v - credit))}</strong></td></tr>`).join('');
  }
  ['aca-county', 'aca-ages', 'aca-size', 'aca-inc'].forEach((id) => $(id).addEventListener('input', run));
  run();
})();
