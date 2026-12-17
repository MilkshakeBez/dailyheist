// Daily Heist: the game rules.
// Ported from the Claude Design prototype (design/prototype/Play.dc.html) so it behaves the same way.
// Nothing in here touches the page: it only works things out (tiers, payouts, answer matching, money text).
// That keeps it easy to test on its own (see tests/logic.test.js).

var DH = (function () {
  var TIERS = ['rookie', 'specialist', 'elite', 'kingpin'];
  // Share of the vault's stake paid for each tier
  var PCT = { rookie: 0.10, specialist: 0.35, elite: 0.70, kingpin: 1 };
  var PCT_TXT = { rookie: '10%', specialist: '35%', elite: '70%', kingpin: '100%' };
  // How long each part of the reveal takes, in milliseconds (rarer answers get a longer show)
  var CLIMB_MS = { rookie: 800, specialist: 1300, elite: 1800, kingpin: 2400 };
  var TEASE_MS = { rookie: 600, specialist: 650, elite: 750, kingpin: 900 };
  var CASH_MS = { rookie: 1300, specialist: 1600, elite: 1900, kingpin: 2300 };
  var GLOW_I = { rookie: 0.55, specialist: 0.75, elite: 0.95, kingpin: 1 };
  var VAULT_SECONDS = 25;

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // £75,000
  function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }

  // Short money for tight spaces: £7,500 -> £7.5K, £175,000 -> £175K, £1,250,000 -> £1.25M
  function short(v) {
    function trim(x) { return x.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1'); }
    if (v >= 1e6) return '£' + trim((v / 1e6).toFixed(2)) + 'M';
    if (v >= 1000) return '£' + trim((v / 1000).toFixed(1)) + 'K';
    return '£' + v;
  }

  // Today's date in the UK as DD/MM/YYYY
  function ukDate(now) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric' }).format(now || new Date());
  }

  // Tidy an answer before comparing: lower case, no accents or punctuation, single spaces, no leading "the"
  function norm(x) {
    return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');
  }

  // Every way of writing one answer: itself, its everyday names (aliases from the day file),
  // and roman numerals as numbers: "Henry VIII" = "Henry 8" = "Henry 8th" = "Henry the 8th"
  var ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8 };
  function formsOf(q, answer) {
    var n = norm(answer);
    var aliases = (q.aliases && q.aliases[n]) || [];
    var out = [n].concat(aliases.map(norm));
    var m = n.match(/^(.*) (i|ii|iii|iv|v|vi|vii|viii)$/);
    if (m) {
      var k = ROMAN[m[2]], sfx = k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th';
      out.push(m[1] + ' ' + k, m[1] + ' ' + k + sfx, m[1] + ' the ' + k + sfx);
    }
    return out;
  }

  // An exact match (after tidying) against every tier's answer list
  function matchAns(q, typed) {
    var n = norm(typed);
    for (var i = 0; i < TIERS.length; i++) {
      var list = q.pool[TIERS[i]] || [];
      for (var j = 0; j < list.length; j++) {
        if (formsOf(q, list[j]).indexOf(n) >= 0) return { tier: TIERS[i], ans: list[j] };
      }
    }
    return null;
  }

  // Spelling help: how many letters apart two words are (swapping two neighbours counts as one slip)
  function editDist(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) d[i] = [i];
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }

  // Slips allowed grow with answer length: up to 3 letters none, up to 6 one, up to 10 two, longer three
  function allowed(len) { return len <= 3 ? 0 : len <= 6 ? 1 : len <= 10 ? 2 : 3; }

  // The closest answer within the allowed slips.
  // Nothing if no answer is close enough, or if two different answers are equally close.
  function nearAns(q, typed) {
    var n = norm(typed).replace(/ /g, '');
    if (n.length < 3) return null;
    var best = null, second = 99;
    TIERS.forEach(function (k) {
      (q.pool[k] || []).forEach(function (a) {
        formsOf(q, a).forEach(function (f) {
          f = f.replace(/ /g, '');
          var dist = editDist(n, f);
          if (dist > allowed(f.length)) return;
          if (!best || dist < best.dist) {
            if (best && best.ans !== a) second = Math.min(second, best.dist);
            best = { tier: k, ans: a, dist: dist };
          } else if (best.ans !== a) second = Math.min(second, dist);
        });
      });
    });
    return best && second > best.dist ? best : null;
  }

  // The full-payout answer shown on the reveal card: the first (well-known) Kingpin answer
  function topAnswer(q) { return q.pool.kingpin[0]; }

  function payout(q, tier) { return q.stake * PCT[tier]; }

  // Seconds left on a vault, worked out from when the question appeared,
  // so the clock keeps running while the player is away from the app
  function secondsLeft(qStart, now) {
    return Math.max(0, VAULT_SECONDS - Math.floor((now - qStart) / 1000));
  }

  return {
    TIERS: TIERS, PCT: PCT, PCT_TXT: PCT_TXT, CLIMB_MS: CLIMB_MS, TEASE_MS: TEASE_MS, CASH_MS: CASH_MS,
    GLOW_I: GLOW_I, VAULT_SECONDS: VAULT_SECONDS,
    cap: cap, money: money, short: short, ukDate: ukDate, norm: norm, formsOf: formsOf,
    matchAns: matchAns, nearAns: nearAns, editDist: editDist, allowed: allowed,
    topAnswer: topAnswer, payout: payout, secondsLeft: secondsLeft
  };
})();

// Lets the automatic tests load this file outside a browser
if (typeof module !== 'undefined') module.exports = DH;
