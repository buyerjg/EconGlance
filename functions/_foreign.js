// Well-known foreign companies (20-F and 40-F filers): annual figures in the company's own currency, kept in R2 by
// scripts/foreign.py. They are not in the dollar rankings.
import { rpc } from './_lib.js';
import { FOREIGN } from './_data_foreign.js';
import { CCY } from './fx.js';
import { moneyWords } from './_fin.js';

const CURRENCY = {
  EUR: ['€', 'euros'], GBP: ['£', 'British pounds'], JPY: ['¥', 'Japanese yen'], TWD: ['NT$', 'Taiwan dollars'], DKK: ['DKK ', 'Danish kroner'], SEK: ['SEK ', 'Swedish kronor'],
  CAD: ['C$', 'Canadian dollars'], KRW: ['₩', 'South Korean won'], MXN: ['MX$', 'Mexican pesos'], INR: ['₹', 'Indian rupees'], USD: ['$', 'US dollars'],
};

// Same shape as companyData(), plus currency fields. null when we do not have the company.
export async function foreignData(env, ticker) {
  if (!FOREIGN.some(([t]) => t === ticker) || !(env.FIN && env.FIN.get)) return null;
  const obj = await env.FIN.get(`fin/foreign/${ticker}.json`);
  if (!obj) return null;
  const f = await obj.json();
  const [a, b] = f.annual, v = a.vals, p = (b && b.vals) || {};
  const [symbol, words] = CURRENCY[f.currency] || [`${f.currency} `, f.currency];
  let perUsd = null, rateDate = null;
  if (f.currency !== 'USD') {
    const fx = await rpc(env, 'tt_fx').catch(() => null);
    const r = ((fx && fx.rates) || []).find((x) => CCY[x.id] && CCY[x.id][0] === f.currency);
    if (r && +r.value > 0) { perUsd = CCY[r.id][2] ? 1 / +r.value : +r.value; rateDate = r.date; }
  }
  const at = FOREIGN.findIndex(([t]) => t === ticker);
  return {
    ticker, tickers: [ticker], name: f.name, cik: f.cik, kind: 'company', exchange: '',
    foreign: { symbol, words, perUsd, rateDate, basis: f.basis },
    summary: {
      fy_end: a.end_date, revenue: v.revenue, net_income: v.net_income, eps_diluted: v.eps_diluted,
      revenue_growth: v.revenue > 0 && p.revenue > 0 ? (v.revenue / p.revenue - 1) * 100 : null,
      net_margin: v.revenue > 0 && Math.abs(v.net_income) <= v.revenue ? (v.net_income / v.revenue) * 100 : null,
      fcf: v.op_cash_flow != null && v.capex != null ? v.op_cash_flow - Math.abs(v.capex) : null,
    },
    annual: f.annual.slice(0, 6), balance: f.balance.slice(0, 6), quarterly: [], years_available: 0,
    peers: [...FOREIGN.slice(at + 1), ...FOREIGN.slice(0, at)].slice(0, 8).map(([t, n]) => [t, n]),
  };
}
export function usdSentence(d, dateText) {
  const { perUsd, rateDate } = d.foreign, s = d.summary;
  if (!perUsd) return '';
  const parts = [s.revenue != null ? `${moneyWords(s.revenue / perUsd)} in revenue` : '', s.net_income != null ? `${s.net_income < 0 ? 'a net loss of ' : ''}${moneyWords(Math.abs(s.net_income) / perUsd)}${s.net_income < 0 ? '' : ' in net income'}` : ''].filter(Boolean);
  return ` In US dollars that is about ${parts.join(' and ')}, at the ${dateText(rateDate)} exchange rate.`;
}
