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
  // The short beat between the bar stopping and the cash pouring (the room lights in the tier colour)
  var TEASE_MS = { rookie: 300, specialist: 300, elite: 350, kingpin: 400 };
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

  // ---------- The heist report ----------
  // `results` has one entry per finished vault: { tier (null if locked), ans, pay, secs }

  // The day's pot: every vault's stake added up (£1M)
  function potOf(day) { return day.reduce(function (a, q) { return a + q.stake; }, 0); }
  function haulOf(results) { return results.reduce(function (a, r) { return a + r.pay; }, 0); }

  // % of the daily pot: one decimal under 10%, whole numbers above; 100% only if every vault was Kingpin
  function pctOf(haul, pot) {
    var p = haul / pot * 100;
    if (p <= 0) return '0%';
    if (p < 10) return (Math.round(p * 10) / 10).toString() + '%';
    if (p < 100) return Math.min(99, Math.round(p)) + '%';
    return '100%';
  }

  // The quickest lock-in, e.g. "4.2s" (a dash if nothing was opened)
  function fastestOf(results) {
    var t = results.filter(function (r) { return r.tier && r.secs; }).map(function (r) { return r.secs; });
    return t.length ? Math.min.apply(null, t).toFixed(1) + 's' : '—';
  }

  // The rarest tier reached, e.g. "elite" (null if nothing was opened)
  function bestOf(results) {
    var top = -1;
    results.forEach(function (r) { if (r.tier) top = Math.max(top, TIERS.indexOf(r.tier)); });
    return top < 0 ? null : TIERS[top];
  }

  function openedOf(results) { return results.filter(function (r) { return r.tier; }).length; }

  // The text copied by "Copy daily result". One icon per vault, readable without a legend:
  // 💵 Rookie, 💰 Specialist, 💎 Elite, 👑 Kingpin, 🚨 locked. No answers, so nothing is spoiled.
  var EMOJI = { rookie: '💵', specialist: '💰', elite: '💎', kingpin: '👑' };
  var SHARE_URL = 'https://milkshakebez.github.io/dailyheist/';
  function shareText(results, pot, date, withLink, streak) {
    var haul = haulOf(results), days = streak || 0;
    return 'Daily Heist · ' + date + '\n' +
      results.map(function (r) { return r.tier ? EMOJI[r.tier] : '🚨'; }).join('') + '\n' +
      '💰 ' + money(haul) + ' (' + pctOf(haul, pot) + ' of the pot)\n' +
      '🔥 Streak: ' + days + (days === 1 ? ' day' : ' days') +
      (withLink ? '\nThe vault’s open. Get in 👇\n' + SHARE_URL : '');
  }

  // Time left until midnight in the UK, as HH:MM:SS
  function untilMidnight(now) {
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(now || new Date()).forEach(function (x) { p[x.type] = +x.value; });
    var left = 86400 - (p.hour * 3600 + p.minute * 60 + p.second);
    function two(v) { return (v < 10 ? '0' : '') + v; }
    return two(Math.floor(left / 3600)) + ':' + two(Math.floor(left % 3600 / 60)) + ':' + two(left % 60);
  }

  // ---------- My Heist History ----------
  // A date written DD/MM/YYYY as a day number, so days can be counted (01/01/1970 = 0)
  function dayNum(ddmmyyyy) {
    var p = String(ddmmyyyy).split('/');
    return Math.round(Date.UTC(+p[2], +p[1] - 1, +p[0]) / 86400000);
  }

  // Streaks count heists on consecutive days.
  // The current streak is still alive if the last heist was today or yesterday (today's may not be played yet).
  function streaks(history, today) {
    var days = history.map(function (h) { return dayNum(h.date); })
      .filter(function (d, i, a) { return a.indexOf(d) === i; })
      .sort(function (a, b) { return a - b; });
    var best = 0, run = 0;
    days.forEach(function (d, i) { run = i && d === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
    var last = days[days.length - 1], current = 0;
    if (days.length && dayNum(today) - last <= 1) current = run;
    return { current: current, best: best };
  }

  // Crew badges, earned by reaching a streak of that many days
  var BADGES = [[1, 'Lookout', 'rookie'], [3, 'Getaway Driver', 'rookie'], [7, 'Safebreaker', 'specialist'], [14, 'Inside Man', 'specialist'],
    [30, 'Mastermind', 'elite'], [60, 'Ghost', 'elite'], [100, 'Kingpin of Kingpins', 'kingpin'], [365, 'Legend', 'kingpin']];

  return {
    dayNum: dayNum, streaks: streaks, BADGES: BADGES,
    TIERS: TIERS, PCT: PCT, PCT_TXT: PCT_TXT, CLIMB_MS: CLIMB_MS, TEASE_MS: TEASE_MS, CASH_MS: CASH_MS,
    GLOW_I: GLOW_I, VAULT_SECONDS: VAULT_SECONDS,
    cap: cap, money: money, short: short, ukDate: ukDate, norm: norm, formsOf: formsOf,
    matchAns: matchAns, nearAns: nearAns, editDist: editDist, allowed: allowed,
    topAnswer: topAnswer, payout: payout, secondsLeft: secondsLeft,
    potOf: potOf, haulOf: haulOf, pctOf: pctOf, fastestOf: fastestOf, bestOf: bestOf, openedOf: openedOf,
    shareText: shareText, untilMidnight: untilMidnight
  };
})();

// Lets the automatic tests load this file outside a browser
if (typeof module !== 'undefined') module.exports = DH;
