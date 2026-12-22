import { escapeHtml as e } from './_lib.js';

// TradingView partner links (joined 2026-12-22, tradingview.com/partner-rules). Rules that matter here: say it is a
// paid link, no misleading claims, and never add the partner id to their widget code (the home page price strip).
const AFF_ID = '1178197';
// Exchange prefix TradingView uses for the 50 largest ETFs (checked 2026-12-22; SGOV has no page).
const ETF_EX = {};
for (const [ex, list] of [
  ['AMEX', 'VTI VOO IVV SPY VUG VEA VTV VO VB VGT VWO IEMG AGG VIG IWF XLK IJH SCHD IJR VYM VT RSP ITOT VXF IWD IVW IWM EFA VV SCHX VNQ SCHF BSV VBR SCHG IWR XLF'],
  ['NASDAQ', 'VXUS QQQ BND BNDX QQQM SMH VTIP VCIT IXUS VONG VCSH'], ['CBOE', 'IEFA'],
]) for (const t of list.split(' ')) ETF_EX[t] = ex;
const COMPANY_EX = { Nasdaq: 'NASDAQ', NYSE: 'NYSE' };

// where: page type, reported back in the partner dashboard as aff_sub.
export function chartLink(symbol, label, where) {
  const url = `https://www.tradingview.com/symbols/${symbol}/?aff_id=${AFF_ID}&aff_sub=${where}&source=econglance`;
  // One quiet line. The words "paid link" must stay next to it (FTC rules and TradingView's partner rules).
  return `<p class="note"><a href="${e(url)}" target="_blank" rel="sponsored nofollow noopener">${e(label)}</a> (TradingView, <a href="/privacy#ads">paid link</a>)</p>`;
}
export const companyChart = (ticker, exchange) => (COMPANY_EX[exchange] ? chartLink(`${COMPANY_EX[exchange]}-${ticker.replace('-', '.')}`, `${ticker} price chart`, 'company') : '');
export const etfChart = (ticker) => (ETF_EX[ticker] ? chartLink(`${ETF_EX[ticker]}-${ticker}`, `${ticker} price chart`, 'etf') : '');
