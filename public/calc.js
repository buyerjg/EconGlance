// Calculator logic for /calculators/*.
(function () {
  const box = document.querySelector('[data-calc]');
  if (!box) return;
  const $ = (id) => document.getElementById(id);
  const usd = (v, d = 2) => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const kind = box.dataset.calc;

  if (kind === 'inflation') {
    let cpi = null;
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const label = (ym) => { const [y, m] = ym.split('-'); return `${MON[+m - 1]} ${y}`; };
    const find = (ym) => {
      if (!cpi) return null;
      let best = null;
      for (const [k, v] of cpi) { if (k <= ym) best = [k, v]; else break; }
      return best;
    };
    const run = () => {
      if (!cpi) return;
      const amt = parseFloat($('inf-amount').value) || 0;
      const a = find($('inf-from').value || cpi[0][0]);
      const b = find($('inf-to').value || cpi[cpi.length - 1][0]);
      if (!a || !b) { $('inf-result').textContent = '—'; $('inf-detail').textContent = 'Pick months from January 1947 onward.'; return; }
      const out = amt * (b[1] / a[1]);
      const pct = (b[1] / a[1] - 1) * 100;
      $('inf-result').textContent = `${usd(amt)} in ${label(a[0])} ≈ ${usd(out)} in ${label(b[0])}`;
      $('inf-detail').textContent = `Prices ${pct >= 0 ? 'rose' : 'fell'} ${Math.abs(pct).toFixed(1)}% between these months (CPI ${a[1].toFixed(1)} → ${b[1].toFixed(1)}).`;
    };
    fetch('/api/cpi', { headers: { 'X-TT-Client': 'web' }, credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((rows) => {
        cpi = rows.map(([k, v]) => [k, +v]);
        const last = cpi[cpi.length - 1][0];
        $('inf-to').value = last; $('inf-to').max = last; $('inf-from').max = last;
        run();
      })
      .catch(() => { $('inf-result').textContent = 'CPI data could not be loaded. Please try again later.'; });
    ['inf-amount', 'inf-from', 'inf-to'].forEach((id) => $(id).addEventListener('input', run));
  }

  if (kind === 'mortgage') {
    const q = new URLSearchParams(location.search);
    if (+q.get('amount') > 0) { $('mtg-price').value = +q.get('amount'); $('mtg-down').value = 0; }
    if (+q.get('rate') > 0 && +q.get('rate') < 30) $('mtg-rate').value = +q.get('rate');
    const run = () => {
      const price = +$('mtg-price').value || 0, down = +$('mtg-down').value || 0;
      const P = Math.max(price - down, 0), years = +$('mtg-term').value, n = years * 12;
      const r = (+$('mtg-rate').value || 0) / 100 / 12;
      const pay = r ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n;
      const total = pay * n;
      $('mtg-result').textContent = `${usd(pay)} per month`;
      $('mtg-detail').textContent = `Loan ${usd(P, 0)} over ${years} years · total paid ${usd(total, 0)} · total interest ${usd(total - P, 0)}`;
    };
    ['mtg-price', 'mtg-down', 'mtg-rate', 'mtg-term'].forEach((id) => $(id).addEventListener('input', run));
    run();
  }

  if (kind === 'compound-interest') {
    const run = () => {
      const start = +$('ci-start').value || 0, monthly = +$('ci-monthly').value || 0;
      const r = (+$('ci-rate').value || 0) / 100 / 12, years = Math.min(Math.max(+$('ci-years').value || 0, 0), 80), n = years * 12;
      let bal = start;
      for (let i = 0; i < n; i++) bal = bal * (1 + r) + monthly;
      const contributed = start + monthly * n;
      $('ci-result').textContent = `${usd(bal, 0)} after ${years} years`;
      $('ci-detail').textContent = `You put in ${usd(contributed, 0)}; growth adds ${usd(bal - contributed, 0)}.`;
    };
    ['ci-start', 'ci-monthly', 'ci-rate', 'ci-years'].forEach((id) => $(id).addEventListener('input', run));
    run();
  }

  const pmt = (P, ratePct, n) => { const r = ratePct / 100 / 12; return r ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n; };
  const num = (id) => +$(id).value || 0;
  const bind = (ids, run) => { ids.forEach((id) => $(id).addEventListener('input', run)); run(); };

  if (kind === 'home-affordability') {
    bind(['ha-income', 'ha-debts', 'ha-down', 'ha-rate', 'ha-term', 'ha-tax'], () => {
      const m = num('ha-income') / 12, down = num('ha-down'), n = num('ha-term') * 12, tax = num('ha-tax') / 100 / 12;
      const housing = Math.max(0, Math.min(m * 0.28, m * 0.36 - num('ha-debts')));
      const perDollarLoan = pmt(1, num('ha-rate'), n);
      // price = loan + down; housing = loan*perDollarLoan + price*tax
      const loan = Math.max(0, (housing - down * tax) / (perDollarLoan + tax));
      const price = loan + down;
      $('ha-result').textContent = housing > 0 ? `About ${usd(price, 0)}` : 'Debts already exceed 36% of income';
      $('ha-detail').textContent = `Loan ${usd(loan, 0)} · monthly housing cost ${usd(housing, 0)} (principal and interest ${usd(loan * perDollarLoan, 0)}, tax and insurance ${usd(price * tax, 0)}) · the ${m * 0.28 <= m * 0.36 - num('ha-debts') ? '28% housing' : '36% total-debt'} limit is the one that binds.`;
    });
  }

  if (kind === 'refinance') {
    bind(['rf-bal', 'rf-old', 'rf-left', 'rf-new', 'rf-term', 'rf-cost'], () => {
      const P = num('rf-bal'), nOld = Math.round(num('rf-left') * 12), nNew = num('rf-term') * 12;
      const a = pmt(P, num('rf-old'), nOld), b = pmt(P, num('rf-new'), nNew), save = a - b;
      const intOld = a * nOld - P, intNew = b * nNew - P, cost = num('rf-cost');
      $('rf-result').textContent = save > 0 ? `Save ${usd(save, 0)} a month` : `Payment rises ${usd(-save, 0)} a month`;
      $('rf-detail').textContent = `Payment ${usd(a, 0)} → ${usd(b, 0)}. ` + (save > 0 ? `Closing costs are recovered in ${Math.ceil(cost / save)} months. ` : '') + `Remaining interest ${usd(intOld, 0)} on the current loan vs ${usd(intNew, 0)} on the new one (${intNew + cost < intOld ? 'saves ' + usd(intOld - intNew - cost, 0) : 'costs ' + usd(intNew + cost - intOld, 0) + ' more'} over the life of the loans, including closing costs).`;
    });
  }

  if (kind === 'auto-loan') {
    bind(['al-price', 'al-down', 'al-trade', 'al-tax', 'al-rate', 'al-term'], () => {
      const price = num('al-price'), trade = num('al-trade'), n = num('al-term');
      const tax = Math.max(0, price - trade) * num('al-tax') / 100;
      const P = Math.max(0, price + tax - trade - num('al-down'));
      const pay = pmt(P, num('al-rate'), n);
      $('al-result').textContent = `${usd(pay)} per month`;
      $('al-detail').textContent = `Amount financed ${usd(P, 0)} (includes ${usd(tax, 0)} sales tax) · total interest ${usd(pay * n - P, 0)} · total paid ${usd(pay * n + num('al-down'), 0)}`;
    });
  }

  if (kind === 'retirement') {
    bind(['rt-age', 'rt-ret', 'rt-bal', 'rt-sal', 'rt-pct', 'rt-match', 'rt-cap', 'rt-ret-rate', 'rt-grow', 'rt-inf'], () => {
      const years = Math.max(0, Math.min(70, num('rt-ret') - num('rt-age')));
      const r = num('rt-ret-rate') / 100 / 12, LIMIT = 24500;
      let bal = num('rt-bal'), sal = num('rt-sal'), you = 0, emp = 0;
      for (let y = 0; y < years; y++) {
        const mine = Math.min(sal * num('rt-pct') / 100, LIMIT);
        const match = Math.min(mine, sal * num('rt-cap') / 100) * num('rt-match') / 100;
        you += mine; emp += match;
        for (let m = 0; m < 12; m++) bal = bal * (1 + r) + (mine + match) / 12;
        sal *= 1 + num('rt-grow') / 100;
      }
      const real = bal / Math.pow(1 + num('rt-inf') / 100, years);
      $('rt-result').textContent = `${usd(bal, 0)} at age ${num('rt-ret')}`;
      $('rt-detail').textContent = `About ${usd(real, 0)} in today’s dollars, enough for roughly ${usd(real * 0.04 / 12, 0)} a month at a 4% withdrawal rate. You contribute ${usd(you, 0)}, your employer ${usd(emp, 0)}; growth adds ${usd(bal - you - emp - num('rt-bal'), 0)}.`;
    });
  }

  if (kind === 'cd') {
    bind(['cd-amt', 'cd-apy', 'cd-term', 'cd-tax'], () => {
      const P = num('cd-amt'), y = num('cd-term') / 12, avg = +$('cd-apy').dataset.avg || 0;
      const int = P * Math.pow(1 + num('cd-apy') / 100, y) - P, intAvg = P * Math.pow(1 + avg / 100, y) - P;
      const net = int * (1 - num('cd-tax') / 100);
      $('cd-result').textContent = `${usd(P + int)} at maturity`;
      $('cd-detail').textContent = `Interest ${usd(int)}${num('cd-tax') ? ` (${usd(net)} after tax)` : ''}. At the national average rate of ${avg.toFixed(2)}% it would be ${usd(intAvg)}.`;
    });
  }

  const taxData = () => JSON.parse(($('tax-data') || {}).textContent || '{}');
  const bracketTax = (t, status, x) => {
    let tax = 0, lo = 0, marginal = t.rates[0];
    t.rates.forEach((rate, i) => { const hi = i < t[status].length ? t[status][i] : Infinity; if (x > lo) { tax += (Math.min(x, hi) - lo) * rate / 100; marginal = rate; } lo = hi; });
    return { tax, marginal };
  };

  if (kind === 'income-tax') {
    const D = taxData();
    bind(['it-year', 'it-status', 'it-inc', 'it-pre', 'it-item', 'it-cred'], () => {
      const t = D.TAX[$('it-year').value], st = $('it-status').value;
      const agi = Math.max(0, num('it-inc') - num('it-pre'));
      const ded = Math.max(t.std[st], num('it-item'));
      const taxable = Math.max(0, agi - ded);
      const r = bracketTax(t, st, taxable), tax = Math.max(0, r.tax - num('it-cred'));
      $('it-result').textContent = `${usd(tax, 0)} federal income tax`;
      $('it-detail').textContent = `Taxable income ${usd(taxable, 0)} after a ${usd(ded, 0)} ${ded > t.std[st] ? 'itemized' : 'standard'} deduction · effective rate ${num('it-inc') ? (100 * tax / num('it-inc')).toFixed(1) : '0.0'}% of gross income · top bracket ${r.marginal}% · about ${usd(tax / 12, 0)} a month.`;
    });
  }

  if (kind === 'capital-gains-tax') {
    const D = taxData();
    bind(['cg-year', 'cg-status', 'cg-ord', 'cg-lt', 'cg-st'], () => {
      const t = D.TAX[$('cg-year').value], st = $('cg-status').value;
      const ord = num('cg-ord') + num('cg-st'), lt = num('cg-lt');
      const base = bracketTax(t, st, num('cg-ord')).tax, withSt = bracketTax(t, st, ord).tax;
      const [z, f] = t.cg[st];
      const at0 = Math.max(0, Math.min(lt, z - ord));
      const at15 = Math.max(0, Math.min(lt - at0, f - Math.max(ord, z)));
      const at20 = Math.max(0, lt - at0 - at15);
      const ltTax = at15 * 0.15 + at20 * 0.2;
      const niit = 0.038 * Math.min(lt + num('cg-st'), Math.max(0, ord + lt - D.NIIT[st]));
      const total = withSt - base + ltTax + niit;
      $('cg-result').textContent = `${usd(total, 0)} tax on your gains`;
      $('cg-detail').textContent = `Long-term: ${usd(at0, 0)} at 0%, ${usd(at15, 0)} at 15%, ${usd(at20, 0)} at 20% = ${usd(ltTax, 0)}. Short-term gains add ${usd(withSt - base, 0)} at your ordinary rates. Net investment income tax ${usd(niit, 0)}. Effective rate on gains ${(lt + num('cg-st')) ? (100 * total / (lt + num('cg-st'))).toFixed(1) : '0.0'}%.`;
    });
  }

  if (kind === 'rmd') {
    const U = JSON.parse(($('ult-data') || {}).textContent || '{}');
    bind(['rmd-born', 'rmd-ret', 'rmd-bal'], () => {
      const born = num('rmd-born'), start = born >= 1960 ? 75 : born >= 1951 ? 73 : 72;
      const year = new Date().getFullYear();
      let bal = num('rmd-bal'), rows = '', first = null;
      for (let y = year; y < year + 11; y++) {
        const age = y - born;
        if (age < start) { bal *= 1 + num('rmd-ret') / 100; continue; }
        const div = U[Math.min(age, 120)];
        if (!div) break;
        const r = bal / div;
        if (first == null) first = [y, age, r];
        rows += `<tr><td>${y}</td><td>${age}</td><td class="num">${div.toFixed(1)}</td><td class="num">${usd(r, 0)}</td></tr>`;
        bal = (bal - r) * (1 + num('rmd-ret') / 100);
      }
      $('rmd-rows').innerHTML = rows;
      $('rmd-result').textContent = first ? `${usd(first[2], 0)} RMD for ${first[0]}` : 'No RMD due in the next ten years';
      $('rmd-detail').textContent = `RMDs begin at age ${start} for someone born in ${born}.` + (first && first[0] === year ? ` Divisor ${U[Math.min(first[1], 120)]} at age ${first[1]}.` : '');
    });
  }

  if (kind === 'social-security') {
    const S = JSON.parse(($('ss-data') || {}).textContent || '{}');
    bind(['ss-born', 'ss-sal', 'ss-yrs', 'ss-stop', 'ss-claim'], () => {
      const born = num('ss-born'), age = new Date().getFullYear() - born;
      const fraMonths = born >= 1960 ? 804 : born >= 1955 ? 792 + (born - 1954) * 2 : 792; // 67y or 66y + 2 months per year
      const years = Math.min(35, num('ss-yrs') + Math.max(0, num('ss-stop') - Math.max(age, 0)));
      const aime = Math.min(num('ss-sal'), S.base) * years / 35 / 12;
      const [b1, b2] = S.bend;
      const pia = Math.floor(0.9 * Math.min(aime, b1) + 0.32 * Math.max(0, Math.min(aime, b2) - b1) + 0.15 * Math.max(0, aime - b2));
      const at = (claimAge) => {
        const d = claimAge * 12 - fraMonths;
        const f = d < 0 ? 1 - (Math.min(-d, 36) * 5 / 9 + Math.max(-d - 36, 0) * 5 / 12) / 100 : 1 + Math.min(d, 840 - fraMonths) * 2 / 3 / 100;
        return pia * f;
      };
      let rows = '';
      [62, 65, 67, 70].forEach((a) => { rows += `<tr><td>${a}</td><td class="num">${usd(at(a), 0)}</td><td class="num">${usd(at(a) * 12, 0)}</td></tr>`; });
      $('ss-rows').innerHTML = rows;
      const fy = Math.floor(fraMonths / 12), fm = fraMonths % 12;
      $('ss-result').textContent = `About ${usd(at(num('ss-claim')), 0)} a month at ${num('ss-claim')}`;
      $('ss-detail').textContent = `In today’s dollars. Full retirement age ${fy}${fm ? ` and ${fm} months` : ''}: ${usd(pia, 0)} a month. Based on ${years} years of earnings (AIME ${usd(aime, 0)}).${years < 35 ? ` Years with no earnings count as zero; working ${35 - years} more year${35 - years === 1 ? '' : 's'} would raise it.` : ''}`;
    });
  }

  if (kind === 'debt-consolidation') {
    bind(['dc-bal', 'dc-apr', 'dc-pay', 'dc-loan', 'dc-term', 'dc-fee'], () => {
      const bal = num('dc-bal'), r = num('dc-apr') / 100 / 12, pay = num('dc-pay');
      let b = bal, m = 0, intNow = 0;
      if (pay > bal * r) { while (b > 0.005 && m < 1200) { const i = b * r; intNow += i; b = b + i - pay; m++; } }
      const n = num('dc-term') * 12, loan = bal / (1 - num('dc-fee') / 100);
      const lp = pmt(loan, num('dc-loan'), n), costLoan = lp * n - bal;
      if (pay <= bal * r) { $('dc-result').textContent = 'Your current payment does not cover the interest'; $('dc-detail').textContent = `A ${num('dc-term')}-year loan would cost ${usd(lp, 0)} a month and ${usd(costLoan, 0)} in interest and fees.`; return; }
      const save = intNow - costLoan;
      $('dc-result').textContent = save > 0 ? `Save about ${usd(save, 0)}` : `Costs ${usd(-save, 0)} more`;
      $('dc-detail').textContent = `Now: ${usd(pay, 0)} a month for ${Math.floor(m / 12)} yr ${m % 12} mo, ${usd(intNow, 0)} in interest. Loan: borrow ${usd(loan, 0)} (fee included), ${usd(lp, 0)} a month for ${n} months, ${usd(costLoan, 0)} in interest and fees.`;
    });
  }

  if (kind === 'personal-loan') {
    bind(['pl-amt', 'pl-rate', 'pl-term', 'pl-fee'], () => {
      const need = num('pl-amt'), n = num('pl-term') * 12, fee = num('pl-fee') / 100;
      const loan = need / (1 - fee), p = pmt(loan, num('pl-rate'), n);
      // APR: the rate at which the payment stream equals the cash actually received
      let lo = 0, hi = 200;
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (pmt(need, mid, n) > p) hi = mid; else lo = mid; }
      $('pl-result').textContent = `${usd(p)} per month`;
      $('pl-detail').textContent = `Borrow ${usd(loan, 0)} to receive ${usd(need, 0)} · total interest ${usd(p * n - loan, 0)}${fee ? ` plus a ${usd(loan - need, 0)} fee · APR ${lo.toFixed(2)}%` : ''} · total repaid ${usd(p * n, 0)}`;
    });
  }

  if (kind === 'home-equity') {
    const H = JSON.parse(($('hpi-data') || {}).textContent || '{}');
    bind(['he-st', 'he-year', 'he-price', 'he-value', 'he-bal', 'he-ltv', 'he-rate', 'he-hel'], () => {
      const st = $('he-st').value, a = (H.annual || {})[st] || {}, now = (H.latest || {})[st];
      const base = a[String(num('he-year'))];
      const est = base && now ? num('he-price') * now / base : null;
      const value = num('he-value') || est || num('he-price');
      const equity = value - num('he-bal');
      const max = Math.max(0, value * num('he-ltv') / 100 - num('he-bal'));
      $('he-result').textContent = `${usd(equity, 0)} in equity · up to ${usd(max, 0)} to borrow`;
      $('he-detail').textContent = (num('he-value') ? `Using your value of ${usd(value, 0)}.` : est ? `Estimated value ${usd(value, 0)}: prices in this state are ${((now / base - 1) * 100).toFixed(0)}% higher than the ${num('he-year')} average (FHFA index).` : 'No index data for that year; using the purchase price.') + ` Equity is ${(100 * equity / value).toFixed(0)}% of the value; a combined limit of ${num('he-ltv')}% leaves ${usd(max, 0)}.`;
      const hel = (y) => pmt(max, num('he-hel'), y * 12);
      $('he-rows').innerHTML = max > 0 ? [
        ['HELOC, interest-only draw period', max * num('he-rate') / 100 / 12],
        ['HELOC, 20-year repayment', pmt(max, num('he-rate'), 240)],
        ['Home equity loan, 10 years', hel(10)], ['Home equity loan, 15 years', hel(15)], ['Home equity loan, 20 years', hel(20)],
      ].map(([l, v]) => `<tr><td>${l}</td><td class="num">${usd(v, 0)}</td></tr>`).join('') : '<tr><td colspan="2">Not enough equity under this limit.</td></tr>';
    });
  }

  if (kind === 'savings-goal') {
    bind(['sg-goal', 'sg-have', 'sg-years', 'sg-rate'], () => {
      const n = Math.max(1, Math.round(num('sg-years') * 12)), r = num('sg-rate') / 100 / 12;
      const fvHave = num('sg-have') * Math.pow(1 + r, n);
      const need = Math.max(0, num('sg-goal') - fvHave);
      const monthly = r ? need * r / (Math.pow(1 + r, n) - 1) : need / n;
      $('sg-result').textContent = need > 0 ? `${usd(monthly)} per month` : 'You will reach the goal with what you have';
      $('sg-detail').textContent = `Over ${n} months you deposit ${usd(monthly * n, 0)}; interest adds ${usd(Math.max(0, num('sg-goal') - num('sg-have') - monthly * n), 0)}.`;
    });
  }

  if (kind === 'credit-card-payoff') {
    bind(['cc-bal', 'cc-apr', 'cc-pay'], () => {
      let bal = num('cc-bal'); const r = num('cc-apr') / 100 / 12, pay = num('cc-pay');
      if (pay <= bal * r) { $('cc-result').textContent = 'The payment does not cover the interest'; $('cc-detail').textContent = `Pay more than ${usd(bal * r)} a month to start reducing the balance.`; return; }
      let months = 0, interest = 0;
      while (bal > 0.005 && months < 1200) { const i = bal * r; interest += i; bal = bal + i - pay; months++; }
      let b2 = num('cc-bal'), m2 = 0, i2 = 0; const p2 = Math.ceil(pay * 1.5 / 10) * 10;
      while (b2 > 0.005 && m2 < 1200) { const i = b2 * r; i2 += i; b2 = b2 + i - p2; m2++; }
      const y = Math.floor(months / 12), mo = months % 12;
      $('cc-result').textContent = `Paid off in ${y ? `${y} yr ` : ''}${mo ? `${mo} mo` : ''}`.trim();
      $('cc-detail').textContent = `Total interest ${usd(interest, 0)} · total paid ${usd(num('cc-bal') + interest, 0)}. Paying ${usd(p2, 0)} a month instead: ${m2} months and ${usd(i2, 0)} in interest.`;
    });
  }
})();
