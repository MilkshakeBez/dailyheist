// Daily Heist: the game screen.
// How it works: everything about "right now" lives in one object, `state`.
// To change anything we update `state` and call render(), which makes the page match it.
// The rules (matching answers, payouts, money text) live in js/logic.js; the falling notes in js/rain.js.

(function () {
  'use strict';

  var T = DH.TIERS, PCT = DH.PCT;
  var DAY_URL = 'data/sample-day.json';  // later: today's file, e.g. days/2026-12-17.json
  var RUN_KEY = 'dh-run';                // the running vault saved on this device (so the timer survives leaving)
  var SETTINGS_KEY = 'dh-settings';

  // ---------- Small helpers ----------
  function $(id) { return document.getElementById(id); }
  function show(el, on) { el.hidden = !on; }
  function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  function drop(key) { try { localStorage.removeItem(key); } catch (e) {} }
  function buzz(p) { if (settings.buzz) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} } }
  function systemReduce() { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function reduced() { return settings.reduce || systemReduce(); }

  // Settings (the Settings screen comes later; these are the prototype's defaults)
  var settings = Object.assign({ reduce: false, cb: false, corrections: true, clearWrong: true, buzz: true }, load(SETTINGS_KEY) || {});

  // ---------- State ----------
  var day = null;     // the five questions
  var state;
  function fresh() {
    return {
      phase: 'loading', // loading, lobby, opening, zoom, question, climb, tease, cash, reveal, fail, error
      v: 0,             // which vault (0 = vault 1)
      door: 'closed', wheel: 'locked', rattle: false, thunk: false,
      qStart: 0, time: DH.VAULT_SECONDS,
      miss: '', missKind: '', guesses: [], suggest: null,
      tier: null, ans: '', typedAs: '', climb: 0,
      results: [],      // one entry per finished vault: { tier, ans, pay }
      fx: [], linger: [], vidOk: true
    };
  }
  state = fresh();

  // Timers we may need to cancel if the player starts again
  var timers = [], tick = null, climbT = null, vidRaf = null;
  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function clearAll() {
    timers.forEach(clearTimeout); timers = [];
    if (tick) { clearInterval(tick); tick = null; }
    if (climbT) { clearInterval(climbT); climbT = null; }
  }
  function set(patch) { Object.assign(state, patch); render(); }

  // ---------- The door video (0 to 2.17s opens, 2.29 to 4.29s closes) ----------
  var vid = $('vid');
  vid.muted = true;
  vid.addEventListener('error', function () { set({ vidOk: false }); }, true);
  function useVid() { return state.vidOk && !reduced(); }
  function vidSeg(from, to, rate) {
    if (!useVid()) return false;
    try {
      vid.muted = true; vid.pause(); vid.currentTime = from; vid.playbackRate = rate;
      var p = vid.play(); if (p && p.catch) p.catch(function () { set({ vidOk: false }); });
    } catch (e) { set({ vidOk: false }); return false; }
    if (vidRaf) cancelAnimationFrame(vidRaf);
    var watch = function () {
      if (vid.currentTime >= to - 0.03 || vid.ended) { vid.pause(); try { vid.currentTime = to; } catch (e) {} vidRaf = null; return; }
      vidRaf = requestAnimationFrame(watch);
    };
    vidRaf = requestAnimationFrame(watch);
    return true;
  }
  function vidAt(t) {
    if (!useVid()) return;
    try { if (vidRaf) cancelAnimationFrame(vidRaf); vid.pause(); vid.currentTime = t; } catch (e) {}
  }
  function thud() { set({ thunk: true }); at(340, function () { set({ thunk: false }); }); }

  // ---------- Gold coins for Elite and Kingpin (from the prototype) ----------
  var FX = {
    rookie: { coin: 0, bar: 0, rain: 0, spread: 120, rise: 90, stagger: 350, dur: 2300, s: 0.85 },
    specialist: { coin: 0, bar: 0, rain: 0, spread: 160, rise: 140, stagger: 450, dur: 2200, s: 0.9 },
    elite: { coin: 6, bar: 0, rain: 6, spread: 190, rise: 190, stagger: 600, dur: 2100, s: 1 },
    kingpin: { coin: 14, bar: 8, rain: 16, spread: 220, rise: 240, stagger: 900, dur: 2000, s: 1.05 }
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
    ['coin', 'bar'].forEach(function (kind) { for (k = 0; k < c[kind]; k++) out.push(particle(kind, tier, R, c, false)); });
    var mix = tier === 'kingpin' ? ['coin', 'coin', 'bar'] : ['coin'];
    for (k = 0; k < c.rain; k++) out.push(particle(mix[k % mix.length], tier, R, c, true));
    return out;
  }
  function makeLinger(seed) {
    var R = rng(seed * 31 + 7), out = [];
    for (var k = 0; k < 7; k++) out.push(particle(k % 3 ? 'coin' : 'bar', 'kingpin', R, FX.kingpin, true, true));
    return out;
  }
  function fillFx(box, list) {
    box.textContent = '';
    list.forEach(function (p) {
      var d = document.createElement('div'); d.className = p.cls; d.setAttribute('style', p.style);
      d.appendChild(document.createElement('i')); box.appendChild(d);
    });
  }

  // ---------- The flow ----------
  // Lobby -> Start heist: the door rattles, the wheel spins, the door swings open, the camera moves in
  function start() {
    if (state.phase !== 'lobby' || !day) return;
    set({ phase: 'opening', door: 'closed', wheel: 'locked', rattle: true });
    var v1 = useVid(); vidAt(0);
    at(360, function () { set({ rattle: false, wheel: 'free' }); vidSeg(0, 2.17, 1); });
    at(1100, function () { set({ door: 'unseal' }); });
    at(1380, function () { set({ door: 'open' }); });
    at(v1 ? 2350 : 2050, function () { set({ phase: 'zoom' }); });
    at(v1 ? 3450 : 3150, function () { ask(Date.now()); });
  }

  // Show the question and start the clock.
  // The start time is saved on the device, so the clock keeps running if the player leaves.
  function ask(qStart) {
    save(RUN_KEY, { date: DH.ukDate(), v: state.v, qStart: qStart });
    set({ phase: 'question', door: 'open', wheel: 'free', qStart: qStart, time: DH.secondsLeft(qStart, Date.now()),
      miss: '', missKind: '', guesses: [], suggest: null, typedAs: '' });
    setInput('');
    // the ring drains with a 25s animation; if we're resuming, start it part-way through
    $('timerArc').style.animationDelay = -((Date.now() - qStart) / 1000) + 's';
    if (!matchMedia('(pointer: coarse)').matches) $('answer').focus();
    if (tick) clearInterval(tick);
    tick = setInterval(checkClock, 250);
    checkClock();
  }
  function checkClock() {
    if (state.phase !== 'question') return;
    var t = DH.secondsLeft(state.qStart, Date.now());
    if (t !== state.time) set({ time: t });
    if (t <= 0) fail();
  }

  // Lock in pressed
  function tryAnswer(raw) {
    if (state.phase !== 'question') return;
    var q = day[state.v], text = String(raw || '').trim(), n = DH.norm(text);
    if (!n) { set({ miss: 'Type an answer first.', missKind: 'info' }); return; }
    var hit = DH.matchAns(q, text);
    if (hit) { answer(hit.tier, '', hit.ans); return; }
    var near = DH.nearAns(q, text);
    if (near) {
      // a close spelling: suggest the right answer, lock in again to confirm
      if (settings.corrections) { setInput(near.ans); set({ suggest: { tier: near.tier, ans: near.ans, typed: text }, miss: '', missKind: '' }); return; }
      answer(near.tier, text, near.ans); return;
    }
    if (state.guesses.indexOf(n) >= 0) { setInput(''); set({ miss: '“' + text + '” was already tried. Try another.', missKind: 'info' }); return; }
    buzz(30);
    if (settings.clearWrong) setInput('');
    set({ guesses: state.guesses.concat([n]), miss: '“' + text + '” didn’t trip the lock. Keep guessing.', missKind: 'miss' });
  }

  // A right answer: the rarity bar climbs to its tier, then the light, the cash and the reveal card
  function answer(tier, typedAs, ans) {
    if (state.phase !== 'question') return;
    clearInterval(tick); tick = null;
    drop(RUN_KEY);
    buzz(tier === 'kingpin' ? [40, 40, 120] : 60);
    var q = day[state.v];
    setInput(ans);
    set({ phase: 'climb', tier: tier, ans: ans, typedAs: typedAs || '', suggest: null, miss: '', climb: 0,
      results: state.results.concat([{ tier: tier, ans: ans, pay: DH.payout(q, tier) }]),
      fx: makeFx(tier, state.v + 1), linger: tier === 'kingpin' ? makeLinger(state.v + 1) : [] });
    var dur = DH.CLIMB_MS[tier], goal = PCT[tier] * 100, t0 = Date.now();
    climbT = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - k, 2.2);
      set({ climb: goal * e });
      if (k >= 1) { clearInterval(climbT); climbT = null; }
    }, 40);
    var hold = dur + 380;
    at(hold, function () { set({ phase: 'tease', climb: goal }); });
    at(hold + DH.TEASE_MS[tier], function () { set({ phase: 'cash' }); });
    at(hold + DH.TEASE_MS[tier] + DH.CASH_MS[tier], function () { set({ phase: 'reveal' }); });
  }

  // The clock ran out: the door slams shut and the alarm goes
  function fail(instant) {
    if (state.phase !== 'question' && !instant) return;
    if (tick) { clearInterval(tick); tick = null; }
    drop(RUN_KEY);
    if (!instant) buzz([90, 50, 90]); // no buzz when the page has just opened: phones block it before a tap
    var res = state.results.concat([{ tier: null, ans: 'Clock expired', pay: 0 }]);
    if (instant) { set({ phase: 'fail', door: 'closed', wheel: 'locked', results: res }); return; }
    set({ phase: 'fail', door: 'open', tier: null, miss: '', suggest: null, results: res });
    var fv = useVid(); vidAt(2.17);
    at(420, function () { set({ door: 'slam' }); vidSeg(2.29, 4.29, 2.6); });
    at(fv ? 1220 : 860, function () { thud(); set({ door: 'closed', wheel: 'locked' }); });
  }

  // For now there is one vault: "Next vault" goes back to the lobby. Vaults 2 to 5 come next.
  function next() {
    if (state.phase !== 'reveal' && state.phase !== 'fail') return;
    clearAll();
    var vidOk = state.vidOk;
    state = fresh(); state.vidOk = vidOk; state.phase = 'lobby';
    vidAt(0); setInput('');
    render();
  }

  // ---------- The answer box ----------
  var input = $('answer');
  function setInput(v) { input.value = v; }
  input.addEventListener('input', function () {
    if (state.miss || state.suggest) set({ miss: '', missKind: '', suggest: null });
  });
  $('answerForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var g = state.suggest;
    if (g && DH.norm(input.value) === DH.norm(g.ans)) { answer(g.tier, g.typed, g.ans); return; }
    if (g) set({ suggest: null });
    tryAnswer(input.value);
  });

  $('startBtn').addEventListener('click', start);
  $('rNext').addEventListener('click', next);
  $('fNext').addEventListener('click', next);

  // When the player comes back to the app, check the clock straight away
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkClock(); });

  // ---------- The falling notes ----------
  rainAttach($('rain'));
  rainImg($('rainImg'));
  function syncRain() {
    var ph = state.phase, reached = 'rookie';
    T.forEach(function (k) { if (state.climb >= PCT[k] * 100 - 0.01) reached = k; });
    if (reduced()) rainSync(0, reached, 0);
    else if (ph === 'climb') rainSync(rainCount(state.climb), reached, 0);
    else if ((ph === 'tease' || ph === 'cash') && state.tier) rainSync(rainCount(PCT[state.tier] * 100), state.tier, 0);
    else if (ph === 'reveal' && state.tier) rainSync(rainCount(PCT[state.tier] * 100), state.tier, 2600);
    else rainSync(0, reached, 0);
  }

  // ---------- Build the parts that repeat (vault pips, rarity bar labels) ----------
  var track = $('track'), nodes = [];
  for (var i = 0; i < 5; i++) {
    var n = document.createElement('div');
    n.innerHTML = '<div class="dh-wnode__label">Vault ' + (i + 1) + '</div><div class="dh-wnode__wheel"><div class="dh-mv" aria-hidden="true"><div class="dh-mv__inside"></div><div class="dh-mv__alarm"></div><img class="dh-mv__ring" src="assets/rig/mini-ring.webp" alt=""><div class="dh-mv__door"><img src="assets/rig/mini-door.webp" alt=""><img class="dh-mv__wheel" src="assets/rig/mini-wheel.webp" alt=""></div></div><span class="dh-wnode__num"></span></div><div class="dh-wnode__cash dh-num"></div>';
    track.appendChild(n);
    nodes.push({ el: n, num: n.querySelector('.dh-wnode__num'), under: n.querySelector('.dh-wnode__cash') });
  }
  var ticks = [], labels = [];
  T.forEach(function (k, i) {
    var pos = PCT[k] * 100;
    var tk = document.createElement('span'); tk.style.left = pos + '%'; $('ladderBar').appendChild(tk); ticks.push(tk);
    var lb = document.createElement('span'); lb.setAttribute('style', i === 3 ? 'right: 0' : 'left: ' + pos + '%');
    lb.innerHTML = '<b></b><span></span>'; $('ladderLabels').appendChild(lb); labels.push(lb);
  });

  // ---------- render(): make the page match `state` ----------
  function render() {
    var st = state, ph = st.phase, q = day ? day[st.v] : null, t = st.tier;
    // the haul only ticks up once the cash lands
    var banked = (ph === 'tease' || ph === 'climb') ? st.results.slice(0, -1) : st.results;
    var haul = banked.reduce(function (a, r) { return a + r.pay; }, 0);
    var inside = ph === 'zoom' || ph === 'question' || ph === 'climb' || ph === 'tease' || ph === 'cash' || ph === 'reveal';
    var glowTier = (ph === 'tease' || ph === 'cash' || ph === 'reveal') ? t : null;
    var final = ph === 'question' && st.time <= 5, beat = st.time % 2 ? 'a' : 'b';

    // The scene: door, camera, room
    var cls = ['dh-pane', 'dh-pane--cur', 'dh-scene'];
    if (ph !== 'lobby' && ph !== 'loading' && ph !== 'error' && ph !== 'fail') cls.push('is-unlocking');
    if (st.rattle) cls.push('is-rattle');
    if (st.thunk) cls.push('is-thunk');
    if (ph === 'question' || ph === 'climb') cls.push('is-asking');
    if (ph === 'climb') cls.push('is-climbing');
    if (useVid()) cls.push('has-video');
    if (st.door !== 'closed') cls.push('is-ajar');
    if (st.door === 'unseal' || st.door === 'open') cls.push('is-lit');
    if (inside) cls.push('is-zoom', 'is-inside');
    $('scene').className = cls.join(' ');
    $('world').className = 'dh-world' + (useVid() ? ' has-video' : '');
    $('rig').dataset.door = st.door; $('rig').dataset.wheel = st.wheel;
    $('seal').className = 'dh-rig__seal' + ((st.door === 'closed' || st.door === 'closing' || st.door === 'slam') ? '' : ' is-off');
    $('room').dataset.tier = glowTier || 'rookie';
    $('room').dataset.mood = (ph === 'cash' || ph === 'reveal') ? 'bright' : 'dim';
    $('paint').style.setProperty('--spill', ph === 'fail' ? 'var(--danger-glow)' : 'var(--vault-light)');
    show($('alarm'), ph === 'fail');

    // The frame glow in the tier colour (or red for the alarm)
    var device = 'dh-device' + (settings.reduce ? ' dh-reduce' : '') + (settings.cb ? ' dh-cb' : ''), glow = '', edge = 'dh-edgeglow';
    if (glowTier) {
      device += ' dh-device--glow';
      glow = '--gc: var(--tier-' + glowTier + '); --gg: var(--tier-' + glowTier + '-glow); --gi: ' + DH.GLOW_I[glowTier];
      edge += ph === 'tease' ? ' is-tease' : ' is-on' + (glowTier === 'kingpin' ? ' is-max' : '');
    }
    if (ph === 'fail') { device += ' dh-device--glow dh-device--alarm'; glow = '--gc: var(--danger); --gg: var(--danger-glow)'; edge += ' is-alarm'; }
    if (final) edge += ' is-warn-' + beat;
    $('device').className = device; $('device').setAttribute('style', glow);
    $('edge').className = edge; $('edge').setAttribute('style', glow);

    // The light and the cash
    show($('tease'), ph === 'tease' || ph === 'cash');
    $('tease').className = 'dh-tease' + (ph === 'cash' ? ' is-flood' : '');
    $('tease').style.setProperty('--tt', (t ? DH.TEASE_MS[t] : 1000) + 'ms');
    $('teaseTag').className = 'dh-tease__tag dh-t-' + (t || 'rookie');
    $('teaseAns').textContent = st.ans;
    var showFx = (ph === 'cash' || ph === 'reveal') && !reduced();
    if (showFx && $('fx').hidden) fillFx($('fxBits'), st.fx);
    show($('fx'), showFx);
    $('fx').className = 'dh-fx' + (ph === 'reveal' ? ' is-out' : '');
    $('fx').setAttribute('aria-label', t === 'kingpin' ? 'A flood of gold pours out of the vault' : (t === 'elite' ? 'Cash and coins burst out of the vault' : 'Notes flutter out of the vault'));
    show($('sheen'), t === 'kingpin' && ph === 'cash');
    var showLinger = t === 'kingpin' && ph === 'reveal' && !reduced();
    if (showLinger && $('linger').hidden) fillFx($('linger'), st.linger);
    show($('linger'), showLinger);
    syncRain();

    // Top bar and footer
    $('date').textContent = DH.ukDate();
    show($('hudHaul'), ph !== 'lobby' && ph !== 'loading' && ph !== 'error');
    $('haul').textContent = DH.money(haul);
    $('foot').textContent = (ph === 'lobby' || ph === 'loading' || ph === 'error') ? 'Today’s pot: ' + DH.money(day ? day.reduce(function (a, x) { return a + x.stake; }, 0) : 1000000)
      : 'Vault stake ' + DH.money(q.stake) + ' • Haul ' + DH.money(haul);

    // Vault pips
    show(track, ph !== 'lobby' && ph !== 'loading' && ph !== 'error');
    nodes.forEach(function (n, i) {
      var r = banked[i], c = 'dh-wnode', glyph = '', under = '', numCls = 'dh-wnode__num';
      if (r && r.tier) { c += ' dh-wnode--cracked dh-t-' + r.tier; glyph = DH.short(r.pay); numCls += ' dh-wnode__num--val'; under = DH.cap(r.tier); }
      else if (r) { c += ' dh-wnode--locked dh-t-locked'; under = 'Locked'; glyph = '✕'; numCls += ' dh-wnode__num--x'; }
      else if (i === st.v) { c += ' dh-wnode--active'; under = '(Active)'; }
      n.el.className = c; n.num.className = numCls; n.num.textContent = glyph; n.under.textContent = under;
    });
    $('track').className = 'dh-wtrack';

    // Lobby and door
    show($('lobbyHead'), ph === 'lobby' || ph === 'loading');
    show($('lobbyActions'), ph === 'lobby' || ph === 'loading');
    $('startBtn').disabled = ph !== 'lobby';
    show($('doorHead'), ph === 'opening');
    show($('openingText'), ph === 'opening' || ph === 'zoom');
    $('spacer').className = 'dh-spacer' + (ph === 'question' || ph === 'climb' ? ' is-off' : '');
    show($('loadError'), ph === 'error');
    if (!q) return;
    $('doorNum').textContent = '0' + (st.v + 1);
    $('doorStake').textContent = DH.money(q.stake);
    $('doorCat').textContent = q.cat;

    // The question panel
    var asking = ph === 'question' || ph === 'climb';
    show($('qpanel'), asking);
    $('qpanel').className = 'dh-qpanel dh-rise' + (ph === 'climb' ? ' is-climb' : '');
    $('timer').className = 'dh-timer' + (final ? ' dh-timer--final dh-timer--tick-' + beat : (st.time <= 10 && ph === 'question' ? ' dh-timer--urgent' : ''));
    $('timeText').textContent = st.time + 's';
    $('timer').setAttribute('aria-label', st.time + ' seconds left');
    $('qCat').textContent = q.cat;
    $('qStake').textContent = DH.money(q.stake);
    $('qText').textContent = q.prompt;
    $('ladder').setAttribute('aria-label', 'Payouts: ' + T.map(function (k) { return DH.cap(k) + ' ' + DH.money(DH.payout(q, k)); }).join(', '));
    $('ladderHint').textContent = ph === 'climb' ? 'Checking rarity…' : 'Rarer answers pay more';
    $('climbAmt').textContent = ph === 'climb' ? DH.money(Math.round(q.stake * st.climb / 100 / 50) * 50) : '';
    $('climbAmt').className = 'dh-ladder__amt dh-num' + (ph === 'climb' ? ' is-on' : '');
    $('ladderFill').style.clipPath = 'inset(0 ' + (100 - (ph === 'climb' ? st.climb : 0)).toFixed(2) + '% 0 0)';
    T.forEach(function (k, i) {
      var hit = ph === 'climb' && st.climb >= PCT[k] * 100 - 0.01, fin = hit && t === k;
      ticks[i].className = 'dh-ladder__tick dh-t-' + k + (hit ? ' is-hit' : '');
      labels[i].className = 'dh-ladder__lab dh-t-' + k + (hit ? ' is-hit' : '') + (fin ? ' is-final' : '');
      labels[i].firstChild.textContent = DH.cap(k);
      labels[i].lastChild.textContent = DH.short(DH.payout(q, k));
    });
    input.readOnly = ph === 'climb';
    $('lockBtn').disabled = ph === 'climb';
    $('lockBtn').textContent = ph === 'climb' ? 'Locked in' : 'Lock in';
    $('inputWrap').className = 'dh-input' + (st.missKind === 'miss' ? ' dh-input--miss' : '') + (st.suggest && ph === 'question' ? ' dh-input--fix' : '');
    show($('fix'), !!st.suggest && ph === 'question');
    if (st.suggest) { $('fixFrom').textContent = '“' + st.suggest.typed + '”'; $('fixTo').textContent = '“' + st.suggest.ans + '”'; }
    $('msg').textContent = st.miss;
    $('msg').className = 'dh-input__msg' + (st.missKind === 'miss' ? ' dh-input__msg--miss' : '');

    // The reveal card
    show($('reward'), ph === 'reveal');
    if (t) {
      $('reward').className = 'dh-reward dh-rise dh-t-' + t;
      $('rBadge').textContent = DH.cap(t) + ' tier • ' + DH.PCT_TXT[t] + ' payout';
      $('rAns').textContent = st.ans;
      show($('rCorrected'), !!st.typedAs);
      $('rCorrected').textContent = 'Spelling corrected from “' + st.typedAs + '”';
      $('rAmt').textContent = '+' + DH.money(DH.payout(q, t));
      show($('rTop'), t === 'kingpin');
      show($('rAlt'), t !== 'kingpin');
      $('rNext').className = 'dh-btn ' + (t === 'kingpin' ? 'dh-btn--gold' : (t === 'elite' ? 'dh-btn--elite' : 'dh-btn--primary dh-btn--vents dh-btn--vents-gold'));
    }
    $('rAltAns').textContent = $('fAltAns').textContent = DH.topAnswer(q);
    $('rAltAmt').textContent = $('fAltAmt').textContent = DH.money(q.stake);

    // The locked card
    show($('failCard'), ph === 'fail');
    var safe = $('fSafe');
    if (haul > 0) { safe.textContent = 'Time’s up, but your '; var b = document.createElement('b'); b.textContent = DH.money(haul); safe.appendChild(b); safe.appendChild(document.createTextNode(' haul is safe.')); }
    else safe.textContent = 'Time’s up.';
  }

  // ---------- Start up: load the questions, then resume a running vault if there is one ----------
  render();
  fetch(DAY_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (questions) {
      day = questions;
      var run = load(RUN_KEY);
      if (run && run.date === DH.ukDate() && run.v === 0 && run.qStart) {
        // The player left mid-question. Back in time: carry on. Too late: the vault is locked.
        set({ phase: 'question', door: 'open', wheel: 'free', v: run.v });
        if (DH.secondsLeft(run.qStart, Date.now()) > 0) { ask(run.qStart); }
        else { state.phase = 'question'; fail(true); }
        vidAt(2.17);
      } else {
        drop(RUN_KEY);
        set({ phase: 'lobby' });
      }
    })
    .catch(function () { set({ phase: 'error' }); });
})();
