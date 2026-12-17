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
