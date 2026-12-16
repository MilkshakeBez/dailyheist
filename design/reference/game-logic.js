// Game logic from the Claude Design prototype (design/prototype/Play.dc.html).
// Reference only: it runs inside Claude Design's template runtime. Port the rules, not the framework.

var Q = [{"cat": "Geography", "stake": 75000, "prompt": "Name a country in Europe.", "pool": {"rookie": ["France", "Germany", "Italy", "Spain", "United Kingdom", "Russia", "Ukraine"], "specialist": ["Portugal", "Netherlands", "Greece", "Poland", "Sweden", "Norway", "Ireland", "Switzerland", "Belgium", "Austria", "Denmark", "Finland"], "elite": ["Slovenia", "Czech Republic", "Hungary", "Romania", "Croatia", "Serbia", "Iceland", "Bulgaria", "Slovakia", "Estonia", "Latvia", "Lithuania", "Belarus", "Bosnia and Herzegovina", "Albania", "Luxembourg", "Malta", "Cyprus", "Montenegro", "North Macedonia"], "kingpin": ["Liechtenstein", "Moldova", "San Marino", "Andorra", "Monaco", "Vatican City"]}, "wrong": "Canada", "answers": {"rookie": "France", "specialist": "Portugal", "elite": "Slovenia", "kingpin": "Liechtenstein"}}, {"cat": "History", "stake": 125000, "prompt": "Name a king or queen of England or Britain.", "pool": {"rookie": ["Henry VIII", "Elizabeth II", "Victoria", "Elizabeth I", "Charles III"], "specialist": ["Richard III", "George III", "William I", "Henry V", "Charles I", "Mary I", "Edward VIII", "George VI", "Richard I", "John"], "elite": ["Edward I", "Henry VII", "James I", "Anne", "Edward VI", "Henry II", "George V", "Charles II", "William III", "Mary II", "Edward VII", "George IV", "William IV", "George I", "George II", "James II", "Edward III"], "kingpin": ["Stephen", "Edward II", "Henry III", "Henry IV", "Henry VI", "Edward IV", "Edward V", "Richard II", "William II", "Henry I", "Lady Jane Grey", "Harold II", "Edward the Confessor", "Athelstan"]}, "wrong": "Napoleon", "answers": {"rookie": "Henry VIII", "specialist": "Richard III", "elite": "Edward I", "kingpin": "Stephen"}}, {"cat": "Wildcard", "stake": 175000, "prompt": "Name a Pok\u00e9mon.", "pool": {"rookie": ["Pikachu", "Charizard", "Mewtwo", "Eevee"], "specialist": ["Bulbasaur", "Squirtle", "Charmander", "Jigglypuff", "Snorlax", "Mew", "Gengar", "Lucario", "Psyduck", "Magikarp", "Gyarados", "Meowth"], "elite": ["Dragonite", "Blastoise", "Venusaur", "Ditto", "Onix", "Lapras", "Togepi", "Greninja", "Arcanine", "Machamp", "Slowpoke", "Bidoof", "Rayquaza", "Lugia"], "kingpin": ["Wooper", "Spheal", "Tyrogue", "Luvdisc", "Smoochum", "Kecleon", "Dunsparce", "Stunfisk", "Garbodor", "Klefki", "Wailord", "Sudowoodo", "Magcargo"]}, "wrong": "Agumon", "answers": {"rookie": "Pikachu", "specialist": "Bulbasaur", "elite": "Dragonite", "kingpin": "Wooper"}}, {"cat": "Sports", "stake": 250000, "prompt": "Name a club that has played in the Premier League.", "pool": {"rookie": ["Manchester United", "Liverpool", "Arsenal", "Chelsea", "Manchester City", "Tottenham Hotspur"], "specialist": ["Newcastle United", "Everton", "Aston Villa", "West Ham United", "Leeds United", "Leicester City"], "elite": ["Southampton", "Crystal Palace", "Wolverhampton Wanderers", "Brighton & Hove Albion", "Fulham", "Nottingham Forest", "Sunderland", "Middlesbrough", "Brentford", "Burnley", "Bournemouth", "Norwich City", "Watford", "Stoke City", "Blackburn Rovers", "Bolton Wanderers", "Sheffield United", "West Bromwich Albion", "Ipswich Town", "Derby County", "Coventry City", "Luton Town"], "kingpin": ["Swindon Town", "Barnsley", "Blackpool", "Oldham Athletic", "Bradford City", "Cardiff City", "Swansea City", "Hull City", "Reading", "Wigan Athletic", "Portsmouth", "Birmingham City", "Charlton Athletic", "Sheffield Wednesday", "Wimbledon", "Queens Park Rangers", "Huddersfield Town"]}, "wrong": "Celtic", "answers": {"rookie": "Manchester United", "specialist": "Newcastle United", "elite": "Southampton", "kingpin": "Swindon Town"}}, {"cat": "Trending", "stake": 375000, "prompt": "It's Christmas week: name a Christmas film.", "pool": {"rookie": ["Home Alone", "Elf", "Love Actually", "How the Grinch Stole Christmas", "Die Hard"], "specialist": ["The Polar Express", "The Holiday", "It's a Wonderful Life", "The Nightmare Before Christmas", "Miracle on 34th Street", "The Santa Clause", "The Muppet Christmas Carol", "Home Alone 2"], "elite": ["Scrooged", "Jingle All the Way", "Gremlins", "Bad Santa", "Four Christmases", "The Snowman", "Nativity!", "A Christmas Story", "Last Christmas", "Klaus", "White Christmas", "Arthur Christmas"], "kingpin": ["Tokyo Godfathers", "Krampus", "Rare Exports", "Joyeux Noel", "The Man Who Invented Christmas", "Get Santa", "Violent Night", "Better Watch Out", "Happiest Season"]}, "wrong": "Frozen", "answers": {"rookie": "Home Alone", "specialist": "The Polar Express", "elite": "Scrooged", "kingpin": "Tokyo Godfathers"}}];
var TIERS = ['rookie', 'specialist', 'elite', 'kingpin'];
var PCT = { rookie: 0.10, specialist: 0.35, elite: 0.70, kingpin: 1 };
var PCT_TXT = { rookie: '10%', specialist: '35%', elite: '70%', kingpin: '100%' };
var TEASE_MS = { rookie: 600, specialist: 650, elite: 750, kingpin: 900 };
var CLIMB_MS = { rookie: 800, specialist: 1300, elite: 1800, kingpin: 2400 };
var CASH_MS = { rookie: 1300, specialist: 1600, elite: 1900, kingpin: 2300 };
// How much cash each tier throws: a few notes for Rookie up to a flood of gold for Kingpin
var FX = {
  rookie:     { note: 0,  coin: 0,  bar: 0, rain: 0,  spread: 120, rise: 90,  stagger: 350, dur: 2300, s: 0.85 },
  specialist: { note: 0, coin: 0,  bar: 0, rain: 0,  spread: 160, rise: 140, stagger: 450, dur: 2200, s: 0.9 },
  elite:      { note: 0, coin: 6,  bar: 0, rain: 6,  spread: 190, rise: 190, stagger: 600, dur: 2100, s: 1 },
  kingpin:    { note: 0, coin: 14, bar: 8, rain: 16, spread: 220, rise: 240, stagger: 900, dur: 2000, s: 1.05 }
};
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function particle(kind, tier, R, c, rain, loop) {
  var x1 = Math.round((R() * 2 - 1) * c.spread), up = -Math.round(c.rise * (0.5 + R() * 0.5));
  var d = Math.round(R() * (loop ? 4000 : c.stagger)), t = Math.round((loop ? 4800 : c.dur) * (0.8 + R() * 0.4));
  var r = Math.round((R() * 2 - 1) * (kind === 'bar' ? 220 : 540)), sc = (c.s * (0.8 + R() * 0.35)).toFixed(2);
  var f = (kind === 'coin' ? 0.45 + R() * 0.4 : 0.35 + R() * 0.35).toFixed(2);
  var style = '--nc: var(--tier-' + tier + '); --x1: ' + (rain ? Math.round(x1 / 3) : x1) + 'px; --up: ' + up + 'px; --d: ' + d + 'ms; --t: ' + t + 'ms; --r: ' + r + 'deg; --s: ' + sc + '; --f: ' + f + 's';
  if (rain) style += '; --x0: ' + Math.round(6 + R() * 88) + '%';
  return { cls: 'dh-fx__p dh-fx__' + kind + (rain ? ' is-rain' : '') + (loop ? ' is-loop' : ''), style: style };
}
function makeFx(tier, seed) {
  var c = FX[tier], R = rng(seed * 97 + 13), out = [], k;
  ['note', 'coin', 'bar'].forEach(function (kind) { for (k = 0; k < c[kind]; k++) out.push(particle(kind, tier, R, c, false)); });
  var mix = tier === 'kingpin' ? ['coin', 'coin', 'bar'] : ['coin'];
  for (k = 0; k < c.rain; k++) out.push(particle(mix[k % mix.length], tier, R, c, true));
  return out;
}
// notes that rain behind the question panel while the bar climbs (colour comes from the container's --nc)
function makeRain(seed) {
  var R = rng(seed * 53 + 11), out = [];
  for (var k = 0; k < 30; k++) {
    var x1 = Math.round((R() * 2 - 1) * 40), d = Math.round(R() * 900), t = Math.round(1500 + R() * 900), r = Math.round((R() * 2 - 1) * 420);
    out.push({ cls: 'dh-fx__p dh-fx__note is-rain is-loop', style: '--x0: ' + Math.round(4 + R() * 92) + '%; --x1: ' + x1 + 'px; --d: ' + d + 'ms; --t: ' + t + 'ms; --r: ' + r + 'deg; --s: ' + (0.75 + R() * 0.4).toFixed(2) + '; --f: ' + (0.35 + R() * 0.35).toFixed(2) + 's' });
  }
  return out;
}
function makeLinger(seed) {
  var R = rng(seed * 31 + 7), out = [];
  for (var k = 0; k < 7; k++) out.push(particle(k % 3 ? 'coin' : 'bar', 'kingpin', R, FX.kingpin, true, true));
  return out;
}
var GLOW_I = { rookie: 0.55, specialist: 0.75, elite: 0.95, kingpin: 1 };
// £7,500 -> £7.5K, £175,000 -> £175K, £1,250,000 -> £1.25M
function short(v) {
  function trim(x) { return x.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1'); }
  if (v >= 1e6) return '£' + trim((v / 1e6).toFixed(2)) + 'M';
  if (v >= 1000) return '£' + trim((v / 1000).toFixed(1)) + 'K';
  return '£' + v;
}
function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
var ALIASES = {"united kingdom": ["uk", "britain", "great britain", "england", "scotland", "wales"], "netherlands": ["holland"], "czech republic": ["czechia"], "bosnia and herzegovina": ["bosnia"], "north macedonia": ["macedonia"], "vatican city": ["vatican", "holy see"], "ireland": ["republic of ireland", "eire"], "victoria": ["queen victoria"], "william i": ["william the conqueror"], "richard i": ["richard the lionheart"], "john": ["king john"], "anne": ["queen anne"], "lady jane grey": ["jane grey"], "harold ii": ["harold godwinson"], "athelstan": ["aethelstan"], "elizabeth ii": ["queen elizabeth", "queen elizabeth ii"], "charles iii": ["king charles", "king charles iii"], "manchester united": ["man utd", "man united", "man u"], "manchester city": ["man city"], "tottenham hotspur": ["tottenham", "spurs"], "newcastle united": ["newcastle"], "west ham united": ["west ham"], "leeds united": ["leeds"], "leicester city": ["leicester"], "wolverhampton wanderers": ["wolves", "wolverhampton"], "brighton hove albion": ["brighton"], "nottingham forest": ["forest", "notts forest"], "middlesbrough": ["boro"], "norwich city": ["norwich"], "stoke city": ["stoke"], "blackburn rovers": ["blackburn"], "bolton wanderers": ["bolton"], "sheffield united": ["sheff utd", "sheffield utd"], "west bromwich albion": ["west brom", "wba"], "ipswich town": ["ipswich"], "derby county": ["derby"], "coventry city": ["coventry"], "luton town": ["luton"], "swindon town": ["swindon"], "oldham athletic": ["oldham"], "bradford city": ["bradford"], "cardiff city": ["cardiff"], "swansea city": ["swansea"], "hull city": ["hull"], "wigan athletic": ["wigan"], "birmingham city": ["birmingham"], "charlton athletic": ["charlton"], "sheffield wednesday": ["sheff wednesday", "sheffield weds"], "wimbledon": ["afc wimbledon"], "queens park rangers": ["qpr"], "huddersfield town": ["huddersfield"], "crystal palace": ["palace"], "aston villa": ["villa"], "afc bournemouth": ["bournemouth"], "how the grinch stole christmas": ["grinch", "the grinch"], "it s a wonderful life": ["its a wonderful life", "wonderful life"], "nightmare before christmas": ["the nightmare before christmas"], "muppet christmas carol": ["the muppet christmas carol", "muppets christmas carol"], "home alone 2": ["home alone 2 lost in new york", "home alone lost in new york"], "santa clause": ["the santa clause"], "polar express": ["the polar express"], "holiday": ["the holiday"], "snowman": ["the snowman"], "nativity": ["nativity!"], "man who invented christmas": ["the man who invented christmas"], "joyeux noel": ["joyeux noël"]};
var MAX_HAUL = Q.reduce(function (a, x) { return a + x.stake; }, 0);
// % of the daily pot: one decimal under 10%, whole numbers above; never shows 100% unless all five are Kingpin
function pctOf(haul) {
  var p = haul / MAX_HAUL * 100;
  if (p <= 0) return '0%';
  if (p < 10) return (Math.round(p * 10) / 10).toString() + '%';
  if (p < 100) return Math.min(99, Math.round(p)) + '%';
  return '100%';
}
// SAMPLE standing until the backend has real players: a fixed curve from % taken (median player ~ 30%)
function standingOf(haul) {
  if (haul <= 0) return '—';
  var p = haul / MAX_HAUL * 100;
  return 'Top ' + Math.max(1, Math.min(99, Math.round(100 * Math.exp(-p / 23)))) + '%';
}
var MINI_RING = 'rig/mini-ring.webp';
// Rankings (Standing, Friendly Mob) stay hidden until Supabase is live
var MOB_ON = false;
function fastestOf(results) { var t = results.filter(function (r) { return r.tier && r.secs; }).map(function (r) { return r.secs; }); return t.length ? Math.min.apply(null, t).toFixed(1) + 's' : '—'; }
var SHARE_URL = 'milkshakebez.github.io/dailyheist';
// SAMPLE data for the menu screens until the real build saves history on the device
var HIST = [
  ['14/12/2026', ['kingpin', 'elite', null, 'specialist', 'rookie']], ['13/12/2026', ['elite', 'elite', 'kingpin', 'specialist', 'elite']],
  ['12/12/2026', ['rookie', null, 'specialist', 'elite', null]], ['11/12/2026', ['specialist', 'kingpin', 'rookie', null, 'specialist']],
  ['09/12/2026', [null, 'rookie', 'specialist', 'specialist', 'rookie']]
];
var MONTH = { 'VaultRat': [14, 6850000], 'Silent Sal': [11, 3920000], 'Big Ange': [8, 1610000], 'You': [11, 4280000] };
var FRIENDS = [['VaultRat', ['elite', 'kingpin', 'specialist', 'elite', 'specialist']], ['Silent Sal', ['specialist', null, 'elite', 'rookie', 'elite']], ['Big Ange', ['rookie', null, 'specialist', null, 'rookie']]];
var BADGES = [[1, 'Lookout'], [3, 'Getaway Driver'], [7, 'Safebreaker'], [14, 'Inside Man'], [30, 'Mastermind'], [60, 'Ghost'], [100, 'Kingpin of Kingpins'], [365, 'Legend']];
var BADGE_TIER = ['rookie', 'rookie', 'specialist', 'specialist', 'elite', 'elite', 'kingpin', 'kingpin'];
function haulOf(tiers) { return tiers.reduce(function (a, t, i) { return a + (t ? Q[i].stake * PCT[t] : 0); }, 0); }
var PIP = { rookie: 'R', specialist: 'S', elite: 'E', kingpin: 'K' };
function squares(tiers) { return tiers.map(function (t) { return { cls: 'dh-pip dh-t-' + (t || 'locked'), ch: t ? PIP[t] : '✕' }; }); }
function stripLabel(tiers) { return tiers.map(function (t, i) { return 'Vault ' + (i + 1) + ' ' + (t ? cap(t) : 'locked'); }).join(', '); }
function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
var EMOJI = { rookie: '🟦', specialist: '🟩', elite: '🟪', kingpin: '🟨' };
// lower-case, strip accents and punctuation, collapse spaces, drop a leading "the"
function norm(x) { return String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, ''); }
// every tier holds a list of accepted answers (the first is the example shown in QA);
// roman numerals also match as numbers: "Henry VIII" = "Henry 8" = "Henry 8th"
var ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8 };
function formsOf(a) {
  var n = norm(a), out = [n].concat(ALIASES[n] || []), m = n.match(/^(.*) (i|ii|iii|iv|v|vi|vii|viii)$/);
  if (m) { var k = ROMAN[m[2]], sfx = k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th'; out.push(m[1] + ' ' + k, m[1] + ' ' + k + sfx, m[1] + ' the ' + k + sfx); }
  return out;
}
function poolOf(q, k) { return (q.pool && q.pool[k]) || [q.answers[k]]; }
function matchAns(q, typed) {
  var n = norm(typed);
  for (var i = 0; i < TIERS.length; i++) {
    var list = poolOf(q, TIERS[i]);
    for (var j = 0; j < list.length; j++) if (formsOf(list[j]).indexOf(n) >= 0) return { tier: TIERS[i], ans: list[j] };
  }
  return null;
}
function matchTier(q, typed) { var m = matchAns(q, typed); return m ? m.tier : null; }
function dayOfMonth() { return +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric' }).format(new Date()); }
// spelling support: Damerau-Levenshtein distance, allowing more slips on longer answers
function editDist(a, b) {
  var m = a.length, n = b.length, d = [], i, j;
  for (i = 0; i <= m; i++) { d[i] = [i]; } for (j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
    var c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
function allowed(len) { return len <= 3 ? 0 : len <= 6 ? 1 : len <= 10 ? 2 : 3; }
// the closest answer on the list within the allowed slips; null when nothing is close or two answers are equally close
function nearAns(q, typed) {
  var n = norm(typed).replace(/ /g, ''); if (n.length < 3) return null;
  var best = null, second = 99;
  TIERS.forEach(function (k) {
    poolOf(q, k).forEach(function (a) {
      formsOf(a).forEach(function (f) {
        f = f.replace(/ /g, ''); var dist = editDist(n, f);
        if (dist > allowed(f.length)) return;
        if (!best || dist < best.dist) { if (best && best.ans !== a) second = Math.min(second, best.dist); best = { tier: k, ans: a, dist: dist }; }
        else if (best.ans !== a) second = Math.min(second, dist);
      });
    });
  });
  return best && second > best.dist ? best : null;
}
function nearTier(q, typed) { var m = nearAns(q, typed); return m ? m.tier : null; }
function ukDate() { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date()); }
function untilMidnight(now) {
  var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).forEach(function (x) { p[x.type] = +x.value; });
  var left = 86400 - (p.hour * 3600 + p.minute * 60 + p.second);
  function two(v) { return (v < 10 ? '0' : '') + v; }
  return two(Math.floor(left / 3600)) + ':' + two(Math.floor(left % 3600 / 60)) + ':' + two(left % 60);
}
// ---- 3D note rain (canvas) ----
// rainSync(count, tier, holdMs) is called on every render. It sets how many notes should be falling and in which tier colour.
// Notes are never removed mid-air: when the count drops, they finish falling and are not replaced, so the rain thins out naturally.
var RAIN = { el: null, ctx: null, img: null, spr: {}, notes: [], want: 0, tier: 'rookie', specKey: '', specAt: 0, hold: 0, raf: 0, last: 0, seed: 7, off: null };
var RAIN_N = [[0, 2], [10, 5], [35, 16], [70, 38], [100, 85]];
function rainCount(pct) {
  for (var i = 1; i < RAIN_N.length; i++) {
    var a = RAIN_N[i - 1], b = RAIN_N[i];
    if (pct <= b[0]) return Math.round(a[1] + (b[1] - a[1]) * (pct - a[0]) / (b[0] - a[0]));
  }
  return RAIN_N[RAIN_N.length - 1][1];
}
function rainRand() { RAIN.seed = (RAIN.seed * 16807) % 2147483647; return RAIN.seed / 2147483647; }
function rainSprite(tier) {
  if (!RAIN.img || !RAIN.img.complete || !RAIN.img.naturalWidth || !RAIN.el) return null;
  var col = (getComputedStyle(RAIN.el).getPropertyValue('--tier-' + tier) || '#cccccc').trim() || '#cccccc';
  if (RAIN.spr[col]) return RAIN.spr[col];
  var o = document.createElement('canvas'); o.width = RAIN.img.naturalWidth; o.height = RAIN.img.naturalHeight;
  var g = o.getContext('2d');
  g.drawImage(RAIN.img, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.3; g.drawImage(RAIN.img, 0, 0);
  RAIN.spr[col] = o; return o;
}
function rainNew(W, H) {
  var r = rainRand;
  return {
    x: (r() - 0.5) * W * 1.25, z: -120 + r() * 620, y: -H * 0.5 - 140 - r() * 220, t: 0,
    fall: 0.95 + r() * 0.6, vx: -90 + r() * 220,
    wob: 4 + r() * 3, wa: r() * 6.28, amp: 10 + r() * 22,
    pitch0: (r() - 0.5) * 1.2, pitchA: 0.5 + r() * 0.6,
    yawV: r() < 0.75 ? (r() < 0.5 ? -1 : 1) * (5 + r() * 7) : 0, yaw0: r() * 6.28,
    roll0: r() * 6.28, rollV: (r() - 0.5) * 5,
    bend: 0.04 + r() * 0.1, bendV: 6 + r() * 6, bp: r() * 6.28
  };
}
function rainRot(p, a, b, c) {
  var x = p[0], y = p[1], z = p[2], t;
  var ca = Math.cos(a), sa = Math.sin(a); t = y * ca - z * sa; z = y * sa + z * ca; y = t;
  var cb = Math.cos(b), sb = Math.sin(b); t = x * cb + z * sb; z = -x * sb + z * cb; x = t;
  var cc = Math.cos(c), sc = Math.sin(c); t = x * cc - y * sc; y = x * sc + y * cc; x = t;
  return [x, y, z];
}
var RAIN_L = (function () { var v = [-0.35, -0.6, -0.72], m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; })();
function rainDrawNote(c, sp, n, W, H, F, dpr) {
  var t = n.t, sway = Math.sin(t * n.wob + n.wa);
  var X = n.x + sway * n.amp + n.vx * t, Y = n.y, Z = n.z;
  var roll = n.roll0 + n.rollV * t + sway * 0.5, pitch = n.pitch0 + Math.cos(t * n.wob + n.wa) * n.pitchA;
  var yaw = n.yaw0 + n.yawV * t + (n.yawV ? 0 : Math.sin(t * n.wob * 0.7) * 0.6);
  var w = Math.min(160, W * 0.42), h = w * sp.height / sp.width, N = 10, bend = n.bend * Math.sin(t * n.bendV + n.bp), P = [], i;
  for (i = 0; i <= N; i++) {
    var u = i / N - 0.5, zl = (bend * (4 * u * u - 1 / 3) + 0.012 * Math.sin(u * 7 + t * n.bendV)) * w;
    P.push([rainRot([u * w, -h / 2, zl], yaw, pitch, roll), rainRot([u * w, h / 2, zl], yaw, pitch, roll)]);
  }
  function pr(p) { var s = F / (F + Z + p[2]); return [W / 2 + (X + p[0]) * s, H / 2 + (Y + p[1]) * s]; }
  var Q = P.map(function (s) { return [pr(s[0]), pr(s[1])]; });
  var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  Q.forEach(function (s) { s.forEach(function (p) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }); });
  if (maxx < -20 || minx > W + 20 || maxy < -20 || miny > H + 60) return;
  minx = Math.floor(minx - 3); miny = Math.floor(miny - 3);
  var bw = Math.ceil(maxx - minx + 6), bh = Math.ceil(maxy - miny + 6);
  if (bw < 2 || bh < 2) return;
  var o = RAIN.off || (RAIN.off = document.createElement('canvas'));
  var ow = Math.ceil(bw * dpr), oh = Math.ceil(bh * dpr);
  if (o.width < ow || o.height < oh) { o.width = Math.max(o.width, ow); o.height = Math.max(o.height, oh); }
  var g = o.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ow + 2, oh + 2);
  var shades = [];
  for (i = 0; i < N; i++) {
    var a = P[i][0], b = P[i + 1][0], d = P[i][1];
    var e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    var nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], m = Math.hypot(nx, ny, nz) || 1;
    nx /= m; ny /= m; nz /= m;
    var back = nz > 0, ndl = Math.abs(nx * RAIN_L[0] + ny * RAIN_L[1] + nz * RAIN_L[2]);
    shades.push({ b: (0.42 + 0.58 * ndl) * (back ? 0.6 : 1), s: Math.max(0, ndl - 0.88) * 3.5 * (back ? 0.3 : 1) });
    var q = [Q[i][0], Q[i + 1][0], Q[i + 1][1], Q[i][1]].map(function (p) { return [(p[0] - minx) * dpr, (p[1] - miny) * dpr]; });
    var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    g.save(); g.beginPath();
    q.forEach(function (p, j) { var dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1, x2 = p[0] + dx / l * 1.4 * dpr, y2 = p[1] + dy / l * 1.4 * dpr; if (j) g.lineTo(x2, y2); else g.moveTo(x2, y2); });
    g.closePath(); g.clip();
    var sx = sp.width / N, u0 = i * sx, ih = sp.height;
    var A = (q[1][0] - q[0][0]) / sx, B = (q[1][1] - q[0][1]) / sx, C = (q[3][0] - q[0][0]) / ih, D = (q[3][1] - q[0][1]) / ih;
    g.setTransform(A, B, C, D, q[0][0] - A * u0, q[0][1] - B * u0); g.drawImage(sp, 0, 0); g.restore();
  }
  var ma = [((Q[0][0][0] + Q[0][1][0]) / 2 - minx) * dpr, ((Q[0][0][1] + Q[0][1][1]) / 2 - miny) * dpr];
  var mb = [((Q[N][0][0] + Q[N][1][0]) / 2 - minx) * dpr, ((Q[N][0][1] + Q[N][1][1]) / 2 - miny) * dpr];
  if (Math.hypot(mb[0] - ma[0], mb[1] - ma[1]) > 1) {
    var gr = g.createLinearGradient(ma[0], ma[1], mb[0], mb[1]), gs = g.createLinearGradient(ma[0], ma[1], mb[0], mb[1]);
    shades.forEach(function (sh, k) { var f = (k + 0.5) / N; gr.addColorStop(f, 'rgba(0,0,0,' + (1 - sh.b).toFixed(3) + ')'); gs.addColorStop(f, 'rgba(255,255,240,' + Math.min(0.5, sh.s).toFixed(3) + ')'); });
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, ow, oh); g.fillStyle = gs; g.fillRect(0, 0, ow, oh); g.globalCompositeOperation = 'source-over';
  }
  var fade = Math.min(1, Math.max(0.4, 1 - (Z - 220) / 700));
  var vy = (H + 520) / n.fall * (0.55 + 0.9 * Math.min(1, n.t / n.fall));
  var blur = Z < -60 ? (-60 - Z) / 45 : (Z > 300 ? (Z - 300) / 150 : 0);
  if (blur > 0.3) c.filter = 'blur(' + (blur * dpr).toFixed(1) + 'px)';
  // motion blur: the same drawing repeated faintly behind, along the direction of travel
  var trail = [[0.028, 0.22], [0.014, 0.4], [0, 1]];
  trail.forEach(function (tr) {
    c.globalAlpha = fade * tr[1];
    c.drawImage(o, 0, 0, ow, oh, (minx - n.vx * tr[0]) * dpr, (miny - vy * tr[0]) * dpr, ow, oh);
  });
  c.filter = 'none'; c.globalAlpha = 1;
}
function rainFrame(ts) {
  RAIN.raf = 0;
  var el = RAIN.el; if (!el || !el.isConnected) return;
  var dt = RAIN.last ? Math.min(0.05, (ts - RAIN.last) / 1000) : 0.016; RAIN.last = ts;
  var dpr = Math.min(1.5, window.devicePixelRatio || 1), W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) { RAIN.raf = requestAnimationFrame(rainFrame); return; }
  if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); }
  if (RAIN.ctxEl !== el) { RAIN.ctx = el.getContext('2d'); RAIN.ctxEl = el; }
  var c = RAIN.ctx;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height);
  var want = RAIN.want;
  if (RAIN.hold && performance.now() - RAIN.specAt > RAIN.hold) want = 0;
  // top up: notes enter a few at a time so a jump in tier pours in rather than appearing all at once
  var add = Math.min(want - RAIN.notes.length, Math.max(1, Math.round(want * dt * 2.5)));
  for (var k = 0; k < add; k++) RAIN.notes.push(rainNew(W, H));
  var sp = rainSprite(RAIN.tier), F = Math.max(560, H * 1.15);
  var keep = [];
  RAIN.notes.forEach(function (n) {
    n.t += dt;
    var vy = (H + 520) / n.fall * (0.55 + 0.9 * Math.min(1, n.t / n.fall));
    n.y += vy * dt;
    if (n.y > H * 0.5 + 220) { if (keep.length + 0 < want) { var m = rainNew(W, H); keep.push(m); } return; }
    keep.push(n);
  });
  RAIN.notes = keep;
  if (sp) {
    keep.slice().sort(function (a, b) { return b.z - a.z; }).forEach(function (n) { rainDrawNote(c, sp, n, W, H, F, dpr); });
  }
  if (RAIN.notes.length || want > 0) RAIN.raf = requestAnimationFrame(rainFrame);
  else RAIN.last = 0;
}
function rainSync(count, tier, holdMs) {
  var key = count + '|' + tier + '|' + (holdMs || 0);
  if (key !== RAIN.specKey) { RAIN.specKey = key; RAIN.specAt = performance.now(); }
  RAIN.want = count; RAIN.tier = tier; RAIN.hold = holdMs || 0;
  if ((count > 0 || RAIN.notes.length) && !RAIN.raf && RAIN.el && typeof requestAnimationFrame === 'function') RAIN.raf = requestAnimationFrame(rainFrame);
}
function rainImg(el) {
  if (!el || el === RAIN.img) return;
  RAIN.img = el; RAIN.spr = {};
  if (!el.complete) el.addEventListener('load', function () { RAIN.spr = {}; }, { once: true });
}
function rainAttach(el) {
  if (!el) return;
  RAIN.el = el;
  if (el && (RAIN.want > 0 || RAIN.notes.length) && !RAIN.raf) RAIN.raf = requestAnimationFrame(rainFrame);
}

class Component extends DCLogic {
constructor(props) { super(props); this.state = Object.assign(this.fresh(false, false), this.prefs(), { vidOk: true }); this.vid = null; this.raf = null; this.timers = []; this.tick = null; this.clock = null; }
prefs() { return { mobView: 'day', menu: null, pass: false, passNoted: false, settings: { reduce: false, cb: false, corrections: true, clearWrong: true, buzz: true, link: false }, friends: FRIENDS.slice(), addCode: '', mobMsg: '', invited: false }; }
fresh(practice, qaOpen) { return { climb: 0, v: 0, phase: 'lobby', door: 'closed', wheel: 'locked', thunk: false, results: [], time: 25, typed: '', miss: '', missKind: '', guesses: [], tier: null, sliding: false, rattle: false, quick: false, fx: [], linger: [], practice: practice, qaOpen: qaOpen, copied: false, now: Date.now() }; }
componentWillUnmount() { this.clearAll(); }
clearAll() { this.timers.forEach(function (t) { clearTimeout(t); }); this.timers = []; if (this.climbT) { clearInterval(this.climbT); this.climbT = null; } if (this.tick) { clearInterval(this.tick); this.tick = null; } if (this.clock) { clearInterval(this.clock); this.clock = null; } }
at(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
start(quick) {
  var s = this;
  if (s.state.phase !== 'lobby' && s.state.phase !== 'door') return;
  if (quick) {
    // vaults 2-5: a quick flick of the wheel and a faster swing
    s.setState({ phase: 'opening', door: 'closed', wheel: 'locked', quick: true });
    var qv = s.vidSeg(0, 2.17, 1.7);   // quick: the clip at 1.7x opens in ~1.3s
    s.at(60, function () { s.setState({ wheel: 'free' }); });
    s.at(420, function () { s.setState({ door: 'unseal' }); });
    s.at(580, function () { s.setState({ door: 'open' }); });
    s.at(qv ? 1150 : 1000, function () { s.setState({ phase: 'zoom' }); });
    s.at(qv ? 2000 : 1850, function () { s.ask(); });
    return;
  }
  // vault 1: rattle -> wheel spins -> door unseals -> swings open on its hinge
  s.setState({ phase: 'opening', door: 'closed', wheel: 'locked', rattle: true, quick: false });
  var v1 = s.useVid() && !!s.vid; s.vidAt(0);
  s.at(360, function () { s.setState({ rattle: false, wheel: 'free' }); s.vidSeg(0, 2.17, 1); });
  s.at(1100, function () { s.setState({ door: 'unseal' }); });
  s.at(1380, function () { s.setState({ door: 'open' }); });
  s.at(v1 ? 2350 : 2050, function () { s.setState({ phase: 'zoom' }); });
  s.at(v1 ? 3450 : 3150, function () { s.ask(); });
}
ask() {
  var s = this;
  // the clock runs from when the question appeared, so it keeps going if the player leaves the app;
  // come back after 25s and the vault is locked. (The real build stores qStart on the device too.)
  var qStart = Date.now();
  s.setState({ phase: 'question', time: 25, qStart: qStart, typed: '', miss: '', missKind: '', guesses: [], suggest: null, typedAs: '' });
  if (s.tick) clearInterval(s.tick);
  s.tick = setInterval(function () {
    var t = Math.max(0, 25 - Math.floor((Date.now() - qStart) / 1000));
    if (t !== s.state.time) s.setState({ time: t });
    if (t <= 0) { clearInterval(s.tick); s.tick = null; s.fail(); }
  }, 250);
}
tryAnswer(raw) {
  var s = this; if (s.state.phase !== 'question') return;
  var q = Q[s.state.v], text = String(raw || '').trim(), n = norm(text);
  if (!n) { s.setState({ miss: 'Type an answer first.', missKind: 'info' }); return; }
  var hit = matchAns(q, text);
  if (hit) { s.answer(hit.tier, '', hit.ans); return; }
  var near = nearAns(q, text);
  if (near) {
    if (s.state.settings.corrections) { s.setState({ suggest: { tier: near.tier, ans: near.ans, typed: text }, typed: near.ans, miss: '', missKind: '' }); return; }
    s.answer(near.tier, text, near.ans); return;
  }
  if (s.state.guesses.indexOf(n) >= 0) { s.setState({ typed: '', miss: '“' + text + '” was already tried. Try another.', missKind: 'info' }); return; }
  if (s.state.settings.buzz) buzz(30);
  s.setState({ typed: s.state.settings.clearWrong ? '' : text, guesses: s.state.guesses.concat([n]), miss: '“' + text + '” didn’t trip the lock. Keep guessing.', missKind: 'miss' });
}
answer(tier, typedAs, ans) {
  var s = this; if (s.state.phase !== 'question') return;
  clearInterval(s.tick); s.tick = null;
  if (s.state.settings.buzz) buzz(tier === 'kingpin' ? [40, 40, 120] : 60);
  var q = Q[s.state.v];
  var res = s.state.results.concat([{ tier: tier, ans: ans || q.answers[tier], pay: q.stake * PCT[tier], secs: s.state.qStart ? Math.max(0.1, (Date.now() - s.state.qStart) / 1000) : 0 }]);
  // 1. the vault light flickers on in the tier colour, 2. the haul bursts out, 3. the reveal card rises
  // 0. the rarity bar climbs through the tiers and stops at this answer's tier,
  // 1. the vault light flickers on in the tier colour, 2. the haul bursts out, 3. the reveal card rises
  s.setState({ phase: 'climb', tier: tier, typed: ans || q.answers[tier], typedAs: typedAs || '', suggest: null, miss: '', results: res, climb: 0, fx: makeFx(tier, s.state.v + 1), linger: tier === 'kingpin' ? makeLinger(s.state.v + 1) : [] });
  var dur = CLIMB_MS[tier], goal = PCT[tier] * 100, t0 = Date.now();
  if (s.climbT) clearInterval(s.climbT);
  s.climbT = setInterval(function () {
    var k = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - k, 2.2);
    s.setState({ climb: goal * e });
    if (k >= 1) { clearInterval(s.climbT); s.climbT = null; }
  }, 40);
  var hold = dur + 380;
  s.at(hold, function () { s.setState({ phase: 'tease', climb: goal }); });
  s.at(hold + TEASE_MS[tier], function () { s.setState({ phase: 'cash' }); });
  s.at(hold + TEASE_MS[tier] + CASH_MS[tier], function () { s.setState({ phase: 'reveal' }); });
}
fail() {
  var s = this; if (s.state.phase !== 'question') return;
  if (s.tick) { clearInterval(s.tick); s.tick = null; }
  // camera snaps back, the door slams shut and the wheel locks
  if (s.state.settings.buzz) buzz([90, 50, 90]);
  s.setState({ phase: 'fail', door: 'open', tier: null, miss: '', suggest: null, results: s.state.results.concat([{ tier: null, ans: 'Clock expired', pay: 0 }]) });
  var fv = s.useVid() && !!s.vid; s.vidAt(2.17);
  s.at(420, function () { s.setState({ door: 'slam' }); s.vidSeg(2.29, 4.29, 2.6); });
  s.at(fv ? 1220 : 860, function () { s.thud(); s.setState({ door: 'closed', wheel: 'locked' }); });
}
next() {
  var s = this;
  if (s.state.phase !== 'reveal' && s.state.phase !== 'fail') return;
  if (s.state.v >= Q.length - 1) { s.report(); return; }
  var slideAt = 0;
  if (s.state.phase === 'reveal') {
    // pull back out of the vault, the door swings shut, then slide right
    var ev = s.useVid() && !!s.vid; s.vidAt(2.17);
    s.setState({ phase: 'exit', door: 'open' });
    s.at(620, function () { s.setState({ door: 'closing' }); s.vidSeg(2.29, 4.29, 1.6); });
    s.at(ev ? 1880 : 1320, function () { s.thud(); s.setState({ door: 'closed', wheel: 'locked' }); });
    slideAt = ev ? 2150 : 1600;
  } else { s.setState({ phase: 'exit' }); }
  s.at(slideAt, function () { s.setState({ sliding: true }); });
  // the next vault opens on its own: no extra tap
  s.at(slideAt + 920, function () { s.setState({ sliding: false, v: s.state.v + 1, phase: 'door', door: 'closed', wheel: 'locked', tier: null, typed: '', miss: '' }); s.vidAt(0); s.start(true); });
}
report() {
  var s = this;
  s.setState({ phase: 'report', tier: 'kingpin', now: Date.now() });
  if (s.clock) clearInterval(s.clock);
  s.clock = setInterval(function () { s.setState({ now: Date.now() }); }, 1000);
}
shareText() {
  var st = this.state, haul = st.results.reduce(function (a, r) { return a + r.pay; }, 0);
  var strip = st.results.map(function (r) { return r.tier ? EMOJI[r.tier] : '🟥'; }).join('');
  var cracked = st.results.filter(function (r) { return r.tier; }).length, fast = fastestOf(st.results);
  return 'Daily Heist · ' + ukDate() + (st.practice ? ' (practice)' : '') + '\n' + strip + '\n' + money(haul) + ' · ' + pctOf(haul) + ' of the daily pot' + '\n' + cracked + '/5 vaults · Best: ' + this.best() + (fast !== '—' ? ' · Fastest ' + fast : '') + (st.settings.link ? '\n' + SHARE_URL : '');
}
best() {
  var top = -1; this.state.results.forEach(function (r) { if (r.tier) top = Math.max(top, TIERS.indexOf(r.tier)); });
  return top < 0 ? 'None' : cap(TIERS[top]);
}
copy() {
  var s = this, text = s.shareText();
  try { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {}); } catch (e) {}
  s.setState({ copied: true }); s.at(2200, function () { s.setState({ copied: false }); });
}
// ---- Kling door clip: 0 -> 2.17s opens, 2.29 -> 4.29s closes (24 fps, frames 1-53 and 56-104)
useVid() { return this.state.vidOk && !this.state.settings.reduce; }
vidSeg(from, to, rate) {
  var s = this, v = s.vid; if (!v || !s.useVid()) return false;
  try {
    v.muted = true; v.pause(); v.currentTime = from; v.playbackRate = rate;
    var p = v.play(); if (p && p.catch) p.catch(function () { s.setState({ vidOk: false }); });
  } catch (e) { s.setState({ vidOk: false }); return false; }
  if (s.raf) cancelAnimationFrame(s.raf);
  var watch = function () { if (v.currentTime >= to - 0.03 || v.ended) { v.pause(); try { v.currentTime = to; } catch (e) {} s.raf = null; return; } s.raf = requestAnimationFrame(watch); };
  s.raf = requestAnimationFrame(watch);
  return true;
}
vidAt(t) { var v = this.vid; if (!v || !this.useVid()) return; try { if (this.raf) cancelAnimationFrame(this.raf); v.pause(); v.currentTime = t; } catch (e) {} }
thud() { var s = this; s.setState({ thunk: true }); s.at(340, function () { s.setState({ thunk: false }); }); }
acceptSuggest() { var g = this.state.suggest; if (g) this.answer(g.tier, g.typed, g.ans); }
rejectSuggest() {
  var s = this, g = s.state.suggest; if (!g) return;
  var n = norm(g.typed);
  if (s.state.settings.buzz) buzz(30);
  s.setState({ suggest: null, typed: s.state.settings.clearWrong ? '' : g.typed, guesses: s.state.guesses.concat([n]), miss: '“' + g.typed + '” didn’t trip the lock. Keep guessing.', missKind: 'miss' });
}
restart(practice) { this.clearAll(); this.vidAt(0); this.setState(this.fresh(practice === undefined ? this.state.practice : practice, this.state.qaOpen)); }
setPref(k) { var st = Object.assign({}, this.state.settings); st[k] = !st[k]; this.setState({ settings: st }); if (k === 'buzz' && st.buzz) buzz(20); }
addFriend() {
  var code = String(this.state.addCode || '').trim().toUpperCase();
  if (!/^MOB-[A-Z0-9]{4}$/.test(code)) { this.setState({ mobMsg: 'Mob codes look like MOB-7Q4K.' }); return; }
  if (code === 'MOB-7Q4K') { this.setState({ mobMsg: 'That’s your own code.' }); return; }
  var name = 'Recruit ' + code.slice(4);
  if (this.state.friends.some(function (f) { return f[0] === name; })) { this.setState({ mobMsg: name + ' is already in your mob.' }); return; }
  this.setState({ friends: this.state.friends.concat([[name, null]]), addCode: '', mobMsg: name + ' added to your mob.' });
}
renderVals() {
  var s = this, st = s.state, q = Q[st.v], ph = st.phase;
  // the haul only ticks up once the cash lands, not during the tease
  var banked = (ph === 'tease' || ph === 'climb') ? st.results.slice(0, -1) : st.results;
  var haul = banked.reduce(function (a, r) { return a + r.pay; }, 0);
  var inside = ph === 'zoom' || ph === 'question' || ph === 'climb' || ph === 'tease' || ph === 'cash' || ph === 'reveal' || ph === 'report';
  var cls = [];
  if (ph !== 'lobby' && ph !== 'door' && ph !== 'exit' && ph !== 'fail') cls.push('is-unlocking');
  if (st.rattle) cls.push('is-rattle');
  if (st.thunk) cls.push('is-thunk');
  if (st.quick) cls.push('is-quick');
  if (ph === 'question' || ph === 'climb') cls.push('is-asking');
  if (ph === 'climb') cls.push('is-climbing');
  if (s.useVid()) cls.push('has-video');
  if (st.door !== 'closed') cls.push('is-ajar');
  if (st.door === 'unseal' || st.door === 'open') cls.push('is-lit');
  if (inside) { cls.push('is-zoom'); cls.push('is-inside'); }
  var glowTier = (ph === 'tease' || ph === 'cash' || ph === 'reveal' || ph === 'report') ? st.tier : null;
  var device = 'dh-device' + (st.settings.reduce ? ' dh-reduce' : '') + (st.settings.cb ? ' dh-cb' : ''), glow = '';
  var edge = 'dh-edgeglow';
  var final = ph === 'question' && st.time <= 5, beat = st.time % 2 ? 'a' : 'b';
  if (glowTier) { device += ' dh-device--glow'; glow = '--gc: var(--tier-' + glowTier + '); --gg: var(--tier-' + glowTier + '-glow); --gi: ' + GLOW_I[glowTier]; edge += ph === 'tease' ? ' is-tease' : ' is-on' + (glowTier === 'kingpin' ? ' is-max' : ''); }
  if (ph === 'fail') { device += ' dh-device--glow dh-device--alarm'; glow = '--gc: var(--danger); --gg: var(--danger-glow)'; edge += ' is-alarm'; }
  if (final) edge += ' is-warn-' + beat;
  var nodes = [];
  for (var i = 0; i < 5; i++) {
    var r = banked[i], n = { num: i + 1, glyph: '', under: '', numCls: 'dh-wnode__num', cls: 'dh-wnode' };
    if (r) {
      if (r.tier) { n.cls = 'dh-wnode dh-wnode--cracked dh-t-' + r.tier; n.glyph = short(r.pay); n.numCls = 'dh-wnode__num dh-wnode__num--val'; n.under = cap(r.tier); }
      else { n.cls = 'dh-wnode dh-wnode--locked dh-t-locked'; n.under = 'Locked'; n.glyph = '✕'; n.numCls = 'dh-wnode__num dh-wnode__num--x'; }
    } else if (i === st.v && ph !== 'lobby' && ph !== 'report') { n.cls = 'dh-wnode dh-wnode--active'; n.under = '(Active)'; }
    nodes.push(n);
  }
  var t = st.tier;
  var chips = TIERS.map(function (k) { return { label: q.answers[k], pick: function () { s.tryAnswer(q.answers[k]); } }; });
  chips.splice(2, 0, { label: q.wrong, pick: function () { s.tryAnswer(q.wrong); } });
  var last = st.v >= Q.length - 1, left = Q.length - 1 - st.v, date = ukDate();
  var cracked = st.results.filter(function (r) { return r.tier; }).length;
  return {
    deviceClass: device, glowStyle: glow,
    worldClass: 'dh-world' + (st.sliding ? ' is-sliding' : '') + (s.useVid() ? ' has-video' : ''),
    sceneClass: cls.join(' '), door: st.door, wheel: st.wheel,
    sealClass: 'dh-rig__seal' + ((st.door === 'closed' || st.door === 'closing' || st.door === 'slam') ? '' : ' is-off'),
    roomTier: (ph === 'tease' || ph === 'cash' || ph === 'reveal' || ph === 'report') ? (ph === 'report' ? 'kingpin' : t) : 'rookie',
    roomMood: (ph === 'cash' || ph === 'reveal') ? 'bright' : 'dim',
    holeColor: ph === 'fail' ? 'danger-glow' : 'vault-light',
    alarm: ph === 'fail',
    showTease: ph === 'tease' || ph === 'cash', teaseClass: 'dh-tease' + (ph === 'cash' ? ' is-flood' : ''), teaseMs: t ? TEASE_MS[t] : 1000,
    tagClass: 'dh-tease__tag dh-t-' + (t || 'rookie'),
    showFx: ph === 'cash' || ph === 'reveal', fxClass: 'dh-fx' + (ph === 'reveal' ? ' is-out' : ''), fx: st.fx,
    fxLabel: t === 'kingpin' ? 'A flood of gold pours out of the vault' : (t === 'elite' ? 'Cash and coins burst out of the vault' : 'Notes flutter out of the vault'),
    showSheen: t === 'kingpin' && ph === 'cash',
    showLinger: t === 'kingpin' && ph === 'reveal', linger: st.linger,
    edgeClass: edge,
    hudLeft: date, practice: st.practice,
    haulText: money(haul),
    showTrack: ph !== 'lobby', nodes: nodes,
    isLobby: ph === 'lobby', isDoor: ph === 'door' || ph === 'opening',
    vnum: '0' + (st.v + 1), stakeText: money(q.stake), cat: q.cat, prompt: q.prompt,
    showStart: ph === 'lobby',
    start: function () { s.start(false); },
    isOpening: ph === 'opening' || ph === 'zoom',
    openingText: st.quick ? 'Vault 0' + (st.v + 1) + ' • get ready' : 'Disengaging lock… get ready',
    isQuestion: ph === 'question' || ph === 'climb', qaAnswering: ph === 'question', climbing: ph === 'climb',
    spacerClass: 'dh-spacer' + (ph === 'question' || ph === 'climb' ? ' is-off' : ''),
    lockLabel: ph === 'climb' ? 'Locked in' : 'Lock in',
    rainRef: function (el) { rainAttach(el); },
    rainImgRef: function (el) { rainImg(el); },
    rainSyncNow: (function () {
      var off = st.settings.reduce || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
      var reached = 'rookie'; TIERS.forEach(function (k) { if (st.climb >= PCT[k] * 100 - 0.01) reached = k; });
      if (off) rainSync(0, reached, 0);
      else if (ph === 'climb') rainSync(rainCount(st.climb), reached, 0);
      else if ((ph === 'tease' || ph === 'cash') && st.tier) rainSync(rainCount(PCT[st.tier] * 100), st.tier, 0);
      else if (ph === 'reveal' && st.tier) rainSync(rainCount(PCT[st.tier] * 100), st.tier, 2600);
      else rainSync(0, reached, 0);
      return '';
    })(),
    qpanelClass: 'dh-qpanel dh-rise' + (ph === 'climb' ? ' is-climb' : ''),
    ladder: TIERS.map(function (k, i) {
      var pos = PCT[k] * 100, hit = ph === 'climb' && st.climb >= pos - 0.01, final = hit && st.tier === k && st.climb >= PCT[st.tier] * 100 - 0.01;
      return { pos: pos + '%', label: cap(k), amt: short(q.stake * PCT[k]),
        tick: 'dh-ladder__tick dh-t-' + k + (hit ? ' is-hit' : ''),
        cls: 'dh-ladder__lab dh-t-' + k + (hit ? ' is-hit' : '') + (final ? ' is-final' : ''),
        lstyle: i === 3 ? 'right: 0' : 'left: ' + pos + '%' };
    }),
    ladderLabel: 'Payouts: ' + TIERS.map(function (k) { return cap(k) + ' ' + money(q.stake * PCT[k]); }).join(', '),
    ladderHint: ph === 'climb' ? 'Checking rarity…' : 'Rarer answers pay more',
    climbStyle: 'clip-path: inset(0 ' + (100 - (ph === 'climb' ? st.climb : 0)).toFixed(2) + '% 0 0)',
    climbAmt: ph === 'climb' ? money(Math.round(q.stake * st.climb / 100 / 50) * 50) : '', climbAmtClass: 'dh-ladder__amt dh-num' + (ph === 'climb' ? ' is-on' : ''),
    timerClass: 'dh-timer' + (final ? ' dh-timer--final dh-timer--tick-' + beat : (st.time <= 10 && ph === 'question' ? ' dh-timer--urgent' : '')), timeText: st.time + 's',
    typed: st.typed,
    onType: function (e) { s.setState({ typed: e.target.value, miss: '', missKind: '', suggest: null }); },
    submit: function (e) { if (e && e.preventDefault) e.preventDefault(); var g = s.state.suggest; if (g && norm(s.state.typed) === norm(g.ans)) { s.acceptSuggest(); return; } s.setState({ suggest: null }); s.tryAnswer(s.state.typed); },
    inputClass: 'dh-input' + (st.missKind === 'miss' ? ' dh-input--miss' : '') + (st.suggest && ph === 'question' ? ' dh-input--fix' : ''),
    hasSuggest: !!st.suggest && ph === 'question', suggestAns: st.suggest ? st.suggest.ans : '', suggestTyped: st.suggest ? st.suggest.typed : '',
    acceptSuggest: function () { s.acceptSuggest(); }, rejectSuggest: function () { s.rejectSuggest(); },
    corrected: !!st.typedAs, typedAs: st.typedAs,
    missMsg: st.miss, msgClass: 'dh-input__msg' + (st.missKind === 'miss' ? ' dh-input__msg--miss' : ''),
    chips: chips, timeout: function () { s.fail(); },
    isReveal: ph === 'reveal',
    rewardClass: 'dh-reward dh-rise dh-t-' + (t || 'rookie'),
    tierLabel: t ? cap(t) : '', pctText: t ? PCT_TXT[t] : '', answer: st.typed,
    amountText: t ? '+' + money(q.stake * PCT[t]) : '',
    isTop: t === 'kingpin', showTop: t !== 'kingpin',
    topAns: q.answers.kingpin, topAmt: money(q.stake),
    nextBtnClass: 'dh-btn ' + (t === 'kingpin' ? 'dh-btn--gold' : (t === 'elite' ? 'dh-btn--elite' : 'dh-btn--primary dh-btn--vents dh-btn--vents-gold')),
    nextLabel: last ? 'View heist report →' : 'Next vault →',
    isFail: ph === 'fail',
    hasHaul: haul > 0, safeHaul: money(haul), noHaul: haul <= 0,
    isReport: ph === 'report',
    reportTitle: cracked ? 'Heist complete' : 'Heist busted', reportTitleClass: 'display-xl up ' + (cracked ? 'dh-title-gold' : 'dh-title-danger'),
    bestTier: s.best() === 'None' ? '—' : s.best(), bestClass: s.best() === 'None' ? '' : 'dh-chip dh-t-' + s.best().toLowerCase(),
    log: st.results.map(function (r, i) { return { idx: '0' + (i + 1), ans: r.ans, chip: r.tier ? cap(r.tier) : 'Locked', pay: r.tier ? '+' + money(r.pay) : '£0', cls: 'dh-log__row dh-t-' + (r.tier || 'locked') }; }),
    shareText: ph === 'report' ? s.shareText() : '',
    copy: function () { s.copy(); }, copyLabel: st.copied ? 'Copied ✓' : 'Copy daily result',
    countdown: untilMidnight(st.now),
    pctTaken: pctOf(haul), meterStyle: haul > 0 ? 'width: ' + Math.min(100, haul / MAX_HAUL * 100).toFixed(2) + '%' : 'display: none', crackedText: cracked + '/5', fastest: fastestOf(st.results), mobOn: MOB_ON,
    showHudHaul: ph !== 'report' && ph !== 'lobby', trackClass: 'dh-wtrack' + (ph === 'report' ? ' dh-wtrack--quiet' : ''), eyebrowClass: 'dh-report__eyebrow' + (cracked ? '' : ' dh-report__eyebrow--bust'), maxText: short(MAX_HAUL), haulShort: short(haul),
    dialOffset: (276.5 * (1 - Math.min(1, haul / MAX_HAUL))).toFixed(1), dialClass: 'dh-dial dh-t-' + (s.best() === 'None' ? 'locked' : s.best().toLowerCase()),
    next: function () { s.next(); },
    vidRef: function (el) { s.vid = el; if (el) { el.muted = true; el.playsInline = true; } },
    vidFail: function () { s.setState({ vidOk: false }); },
    openMenu: function () { s.setState({ menu: 'root' }); }, closeMenu: function () { s.setState({ menu: null }); }, menuBack: function () { s.setState({ menu: 'root', mobMsg: '' }); },
    goHistory: function () { s.setState({ menu: 'history' }); }, goMob: function () { s.setState({ menu: 'mob' }); }, goSettings: function () { s.setState({ menu: 'settings' }); },
    showMenu: !!st.menu, menuSub: !!st.menu && st.menu !== 'root',
    menuTitle: ({ root: 'Menu', history: 'My Heist History', mob: 'Friendly Mob', settings: 'Settings' })[st.menu] || 'Menu',
    pgRoot: st.menu === 'root', pgHistory: st.menu === 'history', pgMob: st.menu === 'mob', pgSettings: st.menu === 'settings',
    dailySub: (ph === 'report' ? 'Today’s heist is done · ' : 'Today’s 5 vaults · ') + date,
    hCur: 4, hBest: 9, hPlayed: 23, hBestHaul: short(haulOf(HIST[1][1])), hBestPct: pctOf(haulOf(HIST[1][1])),
    hRows: HIST.map(function (h) { return { date: h[0], sq: squares(h[1]), label: stripLabel(h[1]), haul: money(haulOf(h[1])), pct: pctOf(haulOf(h[1])) }; }),
    ringSrc: MINI_RING,
    badges: BADGES.map(function (b, i) { var got = b[0] <= 9; return { src: MINI_RING, days: b[0], name: b[1], state: got ? 'Earned' : b[0] + '-day streak', cls: 'dh-badge dh-t-' + BADGE_TIER[i] + (got ? '' : ' is-locked') }; }),
    mobIsDay: st.mobView === 'day', mobIsMonth: st.mobView === 'month',
    mobDay: function () { s.setState({ mobView: 'day' }); }, mobMonth: function () { s.setState({ mobView: 'month' }); },
    todayDate: date, monthName: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', month: 'long' }).format(new Date()),
    monthDays: dayOfMonth(), monthPot: short(dayOfMonth() * MAX_HAUL),
    monthRows: (function () {
      var played = ph === 'report' && st.results.length === 5, pot = dayOfMonth() * MAX_HAUL;
      var rows = st.friends.map(function (f) {
        var m = MONTH[f[0]] || [0, 0], today = f[1] ? haulOf(f[1]) : 0;
        return { name: f[0], days: m[0] + (f[1] ? 1 : 0), haul: m[1] + today, me: false };
      });
      var mine = MONTH.You, myToday = played ? st.results.reduce(function (a, r) { return a + r.pay; }, 0) : 0;
      rows.push({ name: 'You', days: mine[0] + (played ? 1 : 0), haul: mine[1] + myToday, me: true });
      rows.sort(function (a, b) { return b.haul - a.haul; });
      return rows.map(function (r, i) {
        var p = r.haul / pot * 100;
        return { rank: r.days ? i + 1 : '–', name: r.name, sub: r.days ? r.days + ' of ' + dayOfMonth() + ' days played' : 'No heists yet this month',
          haul: r.days ? short(r.haul) : '—', pct: r.days ? pctOf(r.haul * MAX_HAUL / pot) : '', bar: 'width: ' + Math.min(100, p).toFixed(1) + '%',
          cls: 'dh-mrow dh-mrow--month' + (r.me ? ' is-you' : '') };
      });
    })(),
    mobCode: 'MOB-7Q4K', inviteLabel: st.invited ? 'Copied ✓' : 'Copy invite',
    copyInvite: function () { try { if (navigator.clipboard) navigator.clipboard.writeText('Join my mob on Daily Heist: MOB-7Q4K ' + SHARE_URL).catch(function () {}); } catch (e) {} s.setState({ invited: true }); s.at(2000, function () { s.setState({ invited: false }); }); },
    addCode: st.addCode, onCode: function (e) { s.setState({ addCode: e.target.value, mobMsg: '' }); },
    addFriend: function (e) { if (e && e.preventDefault) e.preventDefault(); s.addFriend(); }, mobMsg: st.mobMsg,
    mobRows: (function () {
      var played = ph === 'report' && st.results.length === 5;
      var rows = st.friends.map(function (f) { return { name: f[0], tiers: f[1], me: false }; });
      rows.push({ name: 'You', tiers: played ? st.results.map(function (r) { return r.tier; }) : null, me: true });
      rows.sort(function (a, b) { return (b.tiers ? haulOf(b.tiers) : -1) - (a.tiers ? haulOf(a.tiers) : -1); });
      return rows.map(function (r, i) {
        var h = r.tiers ? haulOf(r.tiers) : 0;
        return { rank: r.tiers ? i + 1 : '–', name: r.name, sub: r.tiers ? r.tiers.filter(Boolean).length + '/5 opened' : 'Not played yet',
          sq: r.tiers ? squares(r.tiers) : [0, 1, 2, 3, 4].map(function () { return { cls: 'dh-pip is-empty', ch: '' }; }), label: r.tiers ? stripLabel(r.tiers) : 'Not played yet',
          haul: r.tiers ? short(h) : '—', pct: r.tiers ? pctOf(h) : '', cls: 'dh-mrow' + (r.me ? ' is-you' : '') };
      });
    })(),
    settingsList: [
      ['reduce', 'Reduced motion', 'Calmer screens: no cash bursts, flicker or spinning alarms.'],
      ['cb', 'Colourblind mode', 'Brighter text and more distinct tier colours.'],
      ['corrections', 'Answer corrections', 'Preview a corrected spelling before it counts. Off accepts close spellings straight away.'],
      ['clearWrong', 'Clear wrong answers', 'Empty the answer box after a wrong guess.'],
      ['buzz', 'Vibration', 'A buzz when you open a vault, guess wrong or get locked out.'],
      ['link', 'Share link', 'Add a link to the game under your copied result.']
    ].map(function (o) { var on = !!st.settings[o[0]]; return { id: 'set-' + o[0], title: o[1], desc: o[2], on: on, label: on ? 'On' : 'Off', toggle: function () { s.setPref(o[0]); } }; }),
    showPass: st.pass, openPass: function () { var first = !s.state.passNoted; s.setState({ pass: true, passNoted: true }); /* real build: GoatCounter 'heist-pass-tap' once per device on first tap */ },
    closePass: function () { s.setState({ pass: false }); },
    passMsg: 'Thanks, your interest is noted.',
    qaOpen: st.qaOpen, qaLabel: st.qaOpen ? 'QA ▾' : 'QA ▸',
    toggleQa: function () { s.setState({ qaOpen: !s.state.qaOpen }); },
    practiceLabel: st.practice ? 'Practice mode: on' : 'Practice mode: off',
    togglePractice: function () { s.restart(!s.state.practice); },
    restart: function () { s.restart(); },
    footText: ph === 'lobby' ? 'Today’s pot: ' + money(MAX_HAUL) : (ph === 'report' ? (st.practice ? 'Practice run • not counted' : 'Daily heist • ' + date) : 'Vault stake ' + money(q.stake) + ' • Haul ' + money(haul))
  };
}
}
