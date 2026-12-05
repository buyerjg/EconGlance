// Party leadership of the House and Senate, both parties. Matched to trade filers by last name, state
// and chamber. Terms: the 119th Congress runs to Jan. 3, 2027; 120th Congress posts are the parties'
// November 2026 elections (formally taking effect when the new Congress convenes).
// Sources: party leadership elections reported Nov. 10 (House and Senate Republicans) and Nov. 18, 2026 (House Democrats).
// Senate Democrats had not yet held their 120th-Congress leadership vote when this list was written.
export const NEW_CONGRESS = '2027-01-03';

export const LEADERS = [
  // House Republicans
  { name: 'Mike Johnson', last: 'Johnson', first: 'Mike', st: 'LA', ch: 'H', party: 'R', now: 'Speaker of the House', next: null },
  { name: 'Steve Scalise', last: 'Scalise', st: 'LA', ch: 'H', party: 'R', now: 'House Majority Leader', next: null },
  { name: 'Tom Emmer', last: 'Emmer', st: 'MN', ch: 'H', party: 'R', now: 'House Majority Whip', next: 'House Minority Whip' },
  { name: 'Lisa McClain', last: 'McClain', st: 'MI', ch: 'H', party: 'R', now: 'House Republican Conference Chair', next: null },
  { name: 'Jim Jordan', last: 'Jordan', st: 'OH', ch: 'H', party: 'R', now: 'House Judiciary Committee Chair', next: 'House Minority Leader' },
  // House Democrats
  { name: 'Hakeem Jeffries', last: 'Jeffries', st: 'NY', ch: 'H', party: 'D', now: 'House Minority Leader', next: 'Speaker nominee' },
  { name: 'Katherine Clark', last: 'Clark', first: 'Katherine', st: 'MA', ch: 'H', party: 'D', now: 'House Minority Whip', next: 'House Majority Leader' },
  { name: 'Pete Aguilar', last: 'Aguilar', st: 'CA', ch: 'H', party: 'D', now: 'House Democratic Caucus Chair', next: 'House Majority Whip' },
  { name: 'Nancy Pelosi', last: 'Pelosi', st: 'CA', ch: 'H', party: 'D', now: 'Speaker Emerita (Speaker 2007–2011, 2019–2023)', next: null },
  // Senate Republicans
  { name: 'John Thune', last: 'Thune', st: 'SD', ch: 'S', party: 'R', now: 'Senate Majority Leader', next: 'Senate Minority Leader' },
  { name: 'John Barrasso', last: 'Barrasso', st: 'WY', ch: 'S', party: 'R', now: 'Senate Majority Whip', next: 'Senate Minority Whip' },
  { name: 'Tom Cotton', last: 'Cotton', st: 'AR', ch: 'S', party: 'R', now: 'Senate Republican Conference Chair', next: 'Senate Republican Conference Chair' },
  { name: 'Chuck Grassley', last: 'Grassley', st: 'IA', ch: 'S', party: 'R', now: 'Senate President pro tempore', next: null },
  // Senate Democrats
  { name: 'Chuck Schumer', last: 'Schumer', st: 'NY', ch: 'S', party: 'D', now: 'Senate Minority Leader', next: null },
  { name: 'Dick Durbin', last: 'Durbin', st: 'IL', ch: 'S', party: 'D', now: 'Senate Minority Whip (retiring)', next: null },
];

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
// Find the leader record for a filer row ({ member, state, chamber }).
export function leaderFor(r) {
  if (!r) return null;
  const n = ` ${norm(r.member)} `;
  return LEADERS.find((l) => l.st === r.state && l.ch === r.chamber && n.includes(` ${norm(l.last)} `) && (!l.first || n.includes(` ${norm(l.first)}`))) || null;
}
export const roleNow = (l, today = new Date().toISOString().slice(0, 10)) => (today < NEW_CONGRESS ? l.now : l.next || (l.last === 'Pelosi' ? l.now : `${l.now} (119th Congress)`));
