// Industries by SEC industry code (SIC), and how many companies in each one lost money every year.
// Used by the turnaround test (functions/_turn.js, functions/_turnaround.js, scripts/quality_lists.mjs).
export const FROM = 2010;
// [name, name in a sentence, 1 = moves with the economy or a commodity price, SIC ranges, % of companies with a net loss in fiscal 2010, 2011, ...]
// Loss shares: all SEC filers with sales of $100 million or more, gone or not (scripts/lab/cyclical.py, December 2026). null = fewer than eight companies.
export const GROUPS = [
  ['Farming', 'farm companies', 0, [[100, 999]], [11, 0, 30, 40, 10, 0, 25, null, 44, 33, 40, 50, 53, 60, 40, 29]],
  ['Coal', 'coal companies', 1, [[1200, 1299]], [27, 28, 50, 44, 50, 64, 53, 27, 31, 38, 90, 0, 0, 10, 11, 62]],
  ['Oil and gas producers', 'oil and gas producers', 1, [[1300, 1379]], [23, 19, 44, 41, 29, 94, 96, 39, 24, 50, 89, 26, 5, 11, 27, 19]],
  ['Oilfield services', 'oilfield service companies', 1, [[1380, 1389]], [38, 17, 22, 25, 31, 61, 80, 68, 66, 79, 92, 70, 42, 33, 25, 26]],
  ['Sand, stone and other minerals', 'sand, stone and cement companies', 1, [[1400, 1499], [3200, 3299]], [42, 48, 35, 27, 15, 31, 24, 17, 32, 42, 16, 15, 21, 20, 22, 22]],
  ['Homebuilders and construction', 'builders', 1, [[1500, 1799]], [35, 42, 24, 20, 19, 27, 15, 18, 20, 22, 22, 16, 13, 17, 17, 14]],
  ['Food, drinks and tobacco', 'food and drink makers', 0, [[2000, 2199]], [8, 15, 6, 8, 11, 13, 11, 10, 18, 25, 18, 20, 31, 24, 23, 25]],
  ['Clothing, shoes and textiles', 'clothing and textile makers', 0, [[2200, 2399], [3100, 3199]], [15, 22, 24, 18, 19, 19, 21, 21, 13, 18, 42, 13, 19, 25, 25, 28]],
  ['Wood and lumber', 'wood and lumber companies', 1, [[2400, 2499]], [36, 69, 38, 33, 46, 23, 0, 0, 8, 17, 8, 17, 8, 8, 10, 11]],
  ['Furniture and household goods', 'furniture and household goods makers', 0, [[2500, 2599], [3630, 3652], [3900, 3999]], [17, 13, 25, 25, 13, 21, 15, 24, 31, 35, 25, 20, 35, 33, 46, 38]],
  ['Paper and packaging', 'paper and packaging companies', 1, [[2600, 2679], [3410, 3412]], [14, 19, 12, 13, 17, 8, 15, 11, 15, 20, 31, 28, 21, 30, 36, 40]],
  ['Publishing, TV and film', 'publishers, TV and film companies', 0, [[2700, 2799], [4830, 4841], [7800, 7841]], [23, 28, 31, 22, 22, 26, 19, 29, 31, 42, 52, 32, 43, 56, 55, 44]],
  ['Drug makers', 'drug makers', 0, [[2830, 2836]], [30, 23, 23, 29, 34, 33, 41, 46, 41, 48, 48, 46, 56, 60, 58, 51]],
  ['Chemicals', 'chemical companies', 1, [[2800, 2829], [2837, 2899]], [8, 12, 21, 17, 12, 24, 23, 18, 22, 32, 31, 13, 16, 20, 22, 42]],
  ['Oil refining', 'oil refiners', 1, [[2900, 2999]], [14, 12, 0, 0, 17, 18, 50, 20, 26, 22, 79, 21, 28, 16, 35, 44]],
  ['Rubber and plastics', 'rubber and plastics makers', 1, [[3000, 3099]], [31, 36, 10, 15, 26, 15, 14, 19, 18, 26, 27, 11, 11, 18, 12, 20]],
  ['Steel, metals and mining', 'steel, metal and mining companies', 1, [[1000, 1099], [3300, 3399]], [15, 13, 22, 42, 38, 54, 41, 38, 20, 41, 42, 28, 28, 15, 16, 31]],
  ['Metal parts and tools', 'makers of metal parts and tools', 1, [[3400, 3409], [3413, 3499]], [24, 25, 13, 13, 15, 18, 15, 12, 21, 30, 32, 19, 29, 19, 16, 19]],
  ['Machinery', 'machinery makers', 1, [[3500, 3569], [3580, 3599]], [11, 7, 11, 9, 11, 27, 34, 22, 21, 19, 35, 20, 16, 9, 12, 18]],
  ['Computers and network gear', 'computer and network gear makers', 0, [[3570, 3579], [3660, 3669]], [30, 33, 41, 44, 38, 43, 41, 39, 45, 44, 39, 33, 40, 41, 32, 32]],
  ['Chip makers', 'chip makers', 1, [[3674, 3674]], [15, 34, 48, 43, 33, 34, 34, 33, 32, 23, 31, 22, 23, 35, 41, 36]],
  ['Electronics and instruments', 'electronics and instrument makers', 0, [[3600, 3629], [3653, 3659], [3670, 3673], [3675, 3699], [3820, 3839], [3860, 3899]], [18, 17, 19, 23, 22, 20, 14, 18, 18, 16, 27, 20, 25, 28, 28, 30]],
  ['Cars and car parts', 'car and car-parts makers', 1, [[3710, 3716], [3751, 3751], [3790, 3799], [5010, 5013]], [19, 17, 20, 19, 22, 15, 10, 19, 18, 27, 42, 19, 29, 24, 28, 27]],
  ['Aircraft and defense', 'aircraft and defense companies', 0, [[3720, 3729], [3760, 3769], [3810, 3812]], [6, 6, 7, 13, 17, 23, 13, 14, 12, 12, 29, 26, 35, 31, 24, 26]],
  ['Ships and rail cars', 'ship and rail-car builders', 1, [[3730, 3743]], [25, 12, 22, 33, 10, 0, 0, 10, 11, 11, 33, 11, 11, 11, 22, 0]],
  ['Medical devices', 'medical device makers', 0, [[3840, 3859]], [19, 26, 29, 33, 32, 37, 28, 30, 33, 38, 44, 33, 45, 46, 49, 42]],
  ['Railroads, trucking and freight', 'railroads, truckers and freight companies', 1, [[4000, 4299], [4700, 4799]], [24, 18, 17, 18, 13, 13, 13, 15, 13, 20, 18, 11, 21, 20, 24, 26]],
  ['Shipping', 'shipping companies', 1, [[4400, 4499]], [29, 46, 40, 32, 42, 35, 52, 50, 50, 40, 48, 35, 14, 16, 8, 14]],
  ['Airlines and airports', 'airlines and airport companies', 1, [[4500, 4599]], [11, 36, 24, 20, 15, 21, 30, 11, 10, 20, 74, 40, 38, 45, 38, 33]],
  ['Pipelines', 'pipeline companies', 0, [[4600, 4699], [4922, 4923]], [16, 5, 14, 14, 9, 27, 26, 20, 18, 21, 45, 10, 12, 12, 12, 8]],
  ['Telecom', 'telecom companies', 0, [[4800, 4829], [4842, 4899]], [31, 36, 41, 40, 37, 42, 37, 49, 58, 52, 53, 37, 31, 50, 60, 57]],
  ['Power, gas and water utilities', 'utilities', 0, [[4900, 4921], [4924, 4949]], [10, 12, 16, 14, 14, 21, 14, 19, 12, 18, 19, 17, 12, 12, 11, 8]],
  ['Waste and environmental services', 'waste and environmental companies', 0, [[4950, 4999]], [8, 25, 17, 25, 36, 33, 54, 20, 27, 25, 36, 27, 30, 25, null, null]],
  ['Wholesalers', 'wholesalers', 0, [[5000, 5009], [5014, 5199]], [16, 18, 18, 22, 24, 24, 22, 15, 18, 25, 36, 15, 11, 12, 15, 25]],
  ['Restaurants', 'restaurant companies', 0, [[5800, 5899]], [11, 8, 12, 11, 20, 20, 16, 25, 22, 26, 64, 29, 27, 20, 28, 30]],
  ['Stores', 'retailers', 0, [[5200, 5799], [5900, 5999]], [18, 21, 25, 20, 19, 21, 23, 23, 31, 33, 40, 27, 33, 36, 34, 28]],
  ['Hotels, casinos and leisure', 'hotel, casino and leisure companies', 0, [[7000, 7099], [7900, 7999]], [40, 40, 41, 47, 39, 24, 19, 21, 12, 33, 85, 47, 30, 21, 30, 33]],
  ['Software and internet', 'software and internet companies', 0, [[7370, 7379]], [22, 22, 29, 35, 42, 46, 52, 53, 49, 58, 60, 60, 63, 58, 49, 41]],
  ['Business and staffing services', 'business and staffing service companies', 0, [[7300, 7369], [7380, 7399], [8700, 8799]], [27, 21, 24, 25, 28, 28, 29, 28, 28, 39, 47, 34, 42, 33, 29, 28]],
  ['Rental, repair and personal services', 'rental, repair and personal service companies', 0, [[7200, 7299], [7500, 7699]], [15, 20, 16, 12, 33, 25, 29, 19, 22, 37, 53, 38, 29, 30, 47, 25]],
  ['Health care services', 'health care service companies', 0, [[8000, 8099]], [36, 45, 37, 47, 50, 36, 44, 45, 41, 54, 50, 46, 52, 59, 41, 41]],
  ['Schools and training', 'education companies', 0, [[8200, 8299]], [6, 12, 33, 39, 29, 29, 39, 26, 33, 40, 52, 56, 36, 38, 33, 19]]];
export const groupOf = (sic) => {
  if (!sic) return null;
  const s = sic === 3559 ? 3674 : sic; // machines for chip makers go with the chip makers
  const i = GROUPS.findIndex((g) => g[3].some(([a, b]) => s >= a && s <= b));
  return i < 0 ? null : i;
};
export const lossShare = (i, year) => (i === null || i === undefined ? null : GROUPS[i][4][year - FROM] ?? null);
const sorted = (i) => GROUPS[i][4].filter((v) => v !== null).sort((a, b) => a - b);
export const usual = (i) => { const v = sorted(i); return v[v.length >> 1]; };
export const worst = (i) => { const h = GROUPS[i][4], m = Math.max(...h.map((v) => v ?? -1)); return [m, FROM + h.indexOf(m)]; };
