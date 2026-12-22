// Automatic checks for the game rules in js/logic.js, using the sample day.
// Run with:  node --test
const test = require('node:test');
const assert = require('node:assert');
const DH = require('../js/logic.js');
const day = require('../data/sample-day.json');
const [geo, hist, , sport, film] = day;

test('exact answers find their tier', () => {
  assert.deepStrictEqual(DH.matchAns(geo, 'France'), { tier: 'rookie', ans: 'France' });
  assert.strictEqual(DH.matchAns(geo, 'liechtenstein').tier, 'kingpin');
  assert.strictEqual(DH.matchAns(geo, 'Canada'), null);
});

test('everyday names (aliases) count', () => {
  assert.strictEqual(DH.matchAns(geo, 'UK').ans, 'United Kingdom');
  assert.strictEqual(DH.matchAns(geo, 'Holland').ans, 'Netherlands');
  assert.strictEqual(DH.matchAns(sport, 'Spurs').ans, 'Tottenham Hotspur');
  assert.strictEqual(DH.matchAns(sport, 'Man Utd').ans, 'Manchester United');
  assert.strictEqual(DH.matchAns(sport, 'AFC Bournemouth').ans, 'Bournemouth');
});

test('roman numerals match as numbers', () => {
  ['Henry VIII', 'Henry 8', 'henry 8th', 'Henry the 8th'].forEach(t => assert.strictEqual(DH.matchAns(hist, t).ans, 'Henry VIII', t));
});

// Monarchs from 22/12/2026, when "Henry the 1st" was turned down and corrected to Henry VIII
const kings = {
  pool: {
    rookie: ['Henry VIII', 'Elizabeth II'], specialist: ['Charles I of England', 'James VI and I', 'William III of England'],
    elite: ['Henry I of England', 'Louis XIV'], kingpin: ['William II of England']
  },
  aliases: { 'henry i of england': ['henry i', 'beauclerk'], 'william iii of england': ['william ii of scotland'] }
};
const isKing = (typed, ans) => assert.strictEqual((DH.matchAns(kings, typed) || {}).ans, ans, typed);

test('numbered names count however the number is written', () => {
  ['Henry I', 'Henry 1', 'Henry 1st', 'Henry the 1st', 'Henry the first', 'Henry first', 'King Henry the 1st', 'Henry the 1st of England']
    .forEach(t => isKing(t, 'Henry I of England'));
  ['Henry the 8th', 'Henry the eighth', 'King Henry VIII'].forEach(t => isKing(t, 'Henry VIII'));
  ['Louis 14', 'Louis the 14th', 'Louis the fourteenth'].forEach(t => isKing(t, 'Louis XIV'));
  isKing('Queen Elizabeth the 2nd', 'Elizabeth II');
});

test('the country can be left off a numbered name', () => {
  ['Charles I', 'Charles the 1st', 'Charles the first'].forEach(t => isKing(t, 'Charles I of England'));
  ['James I', 'James the 1st', 'James VI', 'James the sixth'].forEach(t => isKing(t, 'James VI and I'));
  isKing('William the 2nd', 'William II of England');            // not William III, who was William II of Scotland
  isKing('William the 2nd of Scotland', 'William III of England');
});

test('spelling help never changes the number', () => {
  ['Henry the 9th', 'Henry IX', 'Henry the ninth', 'Elizabeth the 3rd'].forEach(t => {
    isKing(t, undefined);
    assert.strictEqual(DH.nearAns(kings, t), null, t);
  });
  assert.strictEqual(DH.nearAns(kings, 'Henrey the 1st').ans, 'Henry I of England');
  assert.strictEqual(DH.nearAns(kings, 'Henry the frist').ans, 'Henry I of England');
});

test('other ways of writing the same answer count, in any category', () => {
  const q = { pool: { rookie: ['Toy Story 3', 'Dune: Part Two', 'Lilo & Stitch', 'Seven'], specialist: ['Mount Etna', 'St. Louis'],
    elite: ['The Lord of the Rings', 'Rocky IV'], kingpin: ['I Want You', 'Men in Black II', 'Vitamin A'] }, aliases: { 'dune part two': ['dune'] } };
  const pairs = { 'Toy Story three': 'Toy Story 3', 'Dune part 2': 'Dune: Part Two', 'Dune 2': 'Dune: Part Two', 'Vitamin A': 'Vitamin A', 'Dune': 'Dune: Part Two', 'Lilo and Stitch': 'Lilo & Stitch',
    '7': 'Seven', 'Mt Etna': 'Mount Etna', 'Saint Louis': 'St. Louis', 'Lord of Rings': 'The Lord of the Rings', 'Rocky 4': 'Rocky IV',
    'Rocky four': 'Rocky IV', 'Men in Black 2': 'Men in Black II', 'I Want You': 'I Want You' };
  Object.keys(pairs).forEach(t => assert.strictEqual((DH.matchAns(q, t) || {}).ans, pairs[t], t));
  ['Toy Story', 'Toy Story 4', 'Rocky', 'Vitamin'].forEach(t => assert.strictEqual(DH.matchAns(q, t), null, t));
});

test('accents, punctuation and a leading "the" are ignored', () => {
  assert.strictEqual(DH.matchAns(film, 'polar express').ans, 'The Polar Express');
  assert.strictEqual(DH.matchAns(film, 'Its a Wonderful Life').ans, "It's a Wonderful Life");
  assert.strictEqual(DH.matchAns(film, 'Joyeux Noël').ans, 'Joyeux Noel');
});

test('close spellings are suggested, within the allowed slips', () => {
  assert.strictEqual(DH.nearAns(geo, 'Slovnia').ans, 'Slovenia');
  assert.strictEqual(DH.nearAns(geo, 'Liechtenstien').ans, 'Liechtenstein');
  assert.strictEqual(DH.nearAns(geo, 'Xyzzy'), null);
  assert.deepStrictEqual([3, 4, 6, 7, 10, 11].map(DH.allowed), [0, 1, 1, 2, 2, 3]);
});

test('money text', () => {
  assert.strictEqual(DH.money(7500), '£7,500');
  assert.strictEqual(DH.short(7500), '£7.5K');
  assert.strictEqual(DH.short(52500), '£52.5K');
  assert.strictEqual(DH.short(1250000), '£1.25M');
});

test('the clock runs from when the question appeared', () => {
  assert.strictEqual(DH.secondsLeft(0, 0), 25);
  assert.strictEqual(DH.secondsLeft(0, 4200), 21);
  assert.strictEqual(DH.secondsLeft(0, 60000), 0);
});

test('UK date is DD/MM/YYYY', () => {
  assert.strictEqual(DH.ukDate(new Date('2026-12-16T23:30:00Z')), '16/12/2026');
  assert.strictEqual(DH.ukDate(new Date('2026-07-01T23:30:00Z')), '02/07/2026'); // summer time
});

test('the full-payout answer is the first Kingpin answer', () => {
  assert.strictEqual(DH.topAnswer(geo), 'Liechtenstein');
});

// The heist from the design screenshot: Kingpin, Specialist, locked, Elite, Rookie
const sample = [
  { tier: 'kingpin', ans: 'Liechtenstein', pay: 75000, secs: 6.1 },
  { tier: 'specialist', ans: 'Richard III', pay: 43750, secs: 4.2 },
  { tier: null, ans: 'Clock expired', pay: 0 },
  { tier: 'elite', ans: 'Dragonite', pay: 175000, secs: 9.8 },
  { tier: 'rookie', ans: 'Home Alone', pay: 37500, secs: 3.04 }
];

test('report sums', () => {
  const pot = DH.potOf(day);
  assert.strictEqual(pot, 1000000);
  assert.strictEqual(DH.haulOf(sample), 331250);
  assert.strictEqual(DH.pctOf(331250, pot), '33%');
  assert.strictEqual(DH.pctOf(75000, pot), '7.5%');
  assert.strictEqual(DH.pctOf(0, pot), '0%');
  assert.strictEqual(DH.pctOf(999000, pot), '99%');
  assert.strictEqual(DH.pctOf(pot, pot), '100%');
  assert.strictEqual(DH.openedOf(sample), 4);
  assert.strictEqual(DH.bestOf(sample), 'kingpin');
  assert.strictEqual(DH.bestOf([{ tier: null, pay: 0 }]), null);
  assert.strictEqual(DH.fastestOf(sample), '3.0s');
  assert.strictEqual(DH.fastestOf([{ tier: null, pay: 0 }]), '—');
});

test('share text', () => {
  assert.strictEqual(DH.shareText(sample, 1000000, '16/12/2026', true, 3),
    'Daily Heist · 16/12/2026\n👑💰🚨💎💵\n💰 £331,250 (33% of the pot)\n🔥 Streak: 3 days\nThe vault’s open. Get in 👇\nhttps://milkshakebez.github.io/dailyheist/');
  assert.ok(DH.shareText(sample, 1000000, '16/12/2026', true, 1).includes('🔥 Streak: 1 day\n'));
  // link switched off in Settings: no invitation line and no link
  assert.strictEqual(DH.shareText(sample, 1000000, '16/12/2026', false, 3).split('\n').length, 4);
  assert.ok(!/crack/i.test(DH.shareText(sample, 1000000, '16/12/2026', true, 3)));
  // never gives away the answers
  sample.forEach(function (r) { if (r.ans) assert.ok(!DH.shareText(sample, 1000000, '16/12/2026', true, 3).includes(r.ans)); });
});

test('countdown to UK midnight', () => {
  assert.strictEqual(DH.untilMidnight(new Date('2026-12-16T01:26:16Z')), '22:33:44');
  assert.strictEqual(DH.untilMidnight(new Date('2026-07-01T22:00:00Z')), '01:00:00'); // 23:00 in summer time
});

test('streaks count heists on consecutive days', () => {
  const h = d => d.map(date => ({ date }));
  // 9 days in a row earlier, then a gap, then 4 days up to yesterday
  const long = ['01/12/2026','02/12/2026','03/12/2026','04/12/2026','05/12/2026','06/12/2026','07/12/2026','08/12/2026','09/12/2026'];
  const recent = ['13/12/2026','14/12/2026','15/12/2026','16/12/2026'];
  assert.deepStrictEqual(DH.streaks(h(long.concat(recent)), '17/12/2026'), { current: 4, best: 9 }); // today not played yet: still alive
  assert.deepStrictEqual(DH.streaks(h(long.concat(recent, ['17/12/2026'])), '17/12/2026'), { current: 5, best: 9 });
  assert.deepStrictEqual(DH.streaks(h(recent), '19/12/2026'), { current: 0, best: 4 }); // missed a day: broken
  assert.deepStrictEqual(DH.streaks([], '17/12/2026'), { current: 0, best: 0 });
  // across a month and a year end
  assert.deepStrictEqual(DH.streaks(h(['30/12/2026', '31/12/2026', '01/01/2027']), '01/01/2027'), { current: 3, best: 3 });
});
