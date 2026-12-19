// Daily Heist: the game screen.
// How it works: everything about "right now" lives in one object, `state`.
// To change anything we update `state` and call render(), which makes the page match it.
// The rules (matching answers, payouts, money text) live in js/logic.js; the falling notes in js/rain.js.

(function () {
  'use strict';

  var T = DH.TIERS, PCT = DH.PCT;
  // Today's questions: days/YYYY-MM-DD.json for the UK date. If there's no file for today, the sample day is used.
  var SAMPLE_URL = 'data/sample-day.json';
  // What's saved on this device:
  //   dh-today    today's heist so far: { date, results, qStart } (qStart is set while a question is on screen,
  //               so the clock keeps running if the player leaves)
  //   dh-history  one entry per finished day, for My Heist History later
  var TODAY_KEY = 'dh-today';
  var HISTORY_KEY = 'dh-history';
  var SETTINGS_KEY = 'dh-settings';
  var today = DH.ukDate();               // the heist date (a new heist starts at midnight UK time)
  var DAY_URL = 'days/' + today.split('/').reverse().join('-') + '.json';

  // ---------- Small helpers ----------
  function $(id) { return document.getElementById(id); }
  // These only touch the page when a value actually changes. Rewriting unchanged classes and styles
  // many times a second made the browser recheck the whole screen and was a big cause of lag.
  function show(el, on) { if (el.hidden === on) el.hidden = !on; }
  function cls(el, v) { if (el.__cls !== v) { el.className = v; el.__cls = v; } }
  function txt(el, v) { v = String(v); if (el.__txt !== v) { el.textContent = v; el.__txt = v; } }
  function attr(el, k, v) { var key = '__a_' + k; if (el[key] !== v) { el.setAttribute(k, v); el[key] = v; } }
  function prop(el, k, v) { var key = '__p_' + k; if (el[key] !== v) { el.style.setProperty(k, v); el[key] = v; } }
  function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  function drop(key) { try { localStorage.removeItem(key); } catch (e) {} }
  function buzz(p) { if (settings.buzz) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} } }
  // GoatCounter: counts a named moment (no personal data, nothing the player types).
  // The script loads in the background, so if it isn't ready yet we try again for a few seconds.
  // once = count it only once per device; once = 'day' counts it once per device per UK day (Heist Pass taps).
  function countEvent(name, title, once) {
    var key = 'dh-counted-' + name + (once === 'day' ? '-' + today : ''), tries = 0;
    if (once && load(key)) return;
    (function send() {
      if (window.goatcounter && window.goatcounter.count) {
        try { window.goatcounter.count({ path: name, title: title || name, event: true }); if (once) save(key, true); } catch (e) {}
        return;
      }
      if (++tries < 10) setTimeout(send, 1000);
    })();
  }
  function systemReduce() { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function reduced() { return settings.reduce || systemReduce(); }

  // Settings (the Settings screen comes later; these are the prototype's defaults)
  var settings = Object.assign({ reduce: false, cb: false, corrections: true, clearWrong: true, buzz: true, link: true }, load(SETTINGS_KEY) || {});
  // The share link used to be off by default. Switch it on once for everyone, as it's how friends find the game;
  // players can still turn it off in Settings afterwards.
  if (!settings.linkOn2) { settings.link = true; settings.linkOn2 = true; save(SETTINGS_KEY, settings); }

  // ---------- State ----------
  var day = null;     // the five questions
  var state;
  function fresh() {
    return {
      // loading, lobby, opening, zoom, question, climb, tease, cash, reveal, fail, exit, door, report, error
      phase: 'loading',
      v: 0,             // which vault (0 = vault 1)
      door: 'closed', wheel: 'locked', rattle: false, thunk: false, quick: false, sliding: false, copied: false, mob: null,
      qStart: 0, time: DH.VAULT_SECONDS,
      miss: '', missKind: '', guesses: [], suggest: null,
      tier: null, ans: '', typedAs: '', climb: 0,
      results: [],      // one entry per finished vault: { tier, ans, pay, secs }
      vidOk: true, missN: 0
    };
  }
  state = fresh();

  // Timers we may need to cancel if the player starts again
  var timers = [], tick = null, climbT = null, vidRaf = null, clock = null;

  // Save today's progress straight away, so a reload never gives a second try
  function saveToday() {
    save(TODAY_KEY, { date: today, results: state.results, qStart: state.phase === 'question' ? state.qStart : 0 });
  }
  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function clearAll() {
    timers.forEach(clearTimeout); timers = [];
    if (tick) { clearInterval(tick); tick = null; }
    if (climbT) { cancelAnimationFrame(climbT); climbT = null; }
    if (clock) { clearInterval(clock); clock = null; }
  }
  function set(patch) { Object.assign(state, patch); render(); }

  // ---------- The door video (0 to 2.17s opens, 2.29 to 4.29s closes) ----------
  var vid = $('vid');
  vid.muted = true;
  vid.addEventListener('error', function () { set({ vidOk: false }); }, true);
  // iPhone Safari shows nothing until the video's first frame is decoded. Until then the door picture underneath
  // stays visible, so the door never vanishes when the heist starts.
  ['playing', 'seeked'].forEach(function (ev) {
    vid.addEventListener(ev, function () { if (!state.vidReady && vid.readyState >= 2) set({ vidReady: true }); });
  });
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

  // ---------- The flow ----------
  // Opening a vault door.
  // Vault 1 (from the lobby): the door rattles, the wheel spins, the door swings open, the camera moves in.
  // Vaults 2 to 5: a quick flick of the wheel and a faster swing.
  function start() {
    if ((state.phase !== 'lobby' && state.phase !== 'door') || !day) return;
    if (state.v > 0) {
      if (state.phase === 'lobby') countEvent('heist-resume', 'Came back mid-heist');
      set({ phase: 'opening', door: 'closed', wheel: 'locked', quick: true });
      var qv = vidSeg(0, 2.17, 2.2);   // the clip at 2.2x speed opens in about 1s
      at(40, function () { set({ wheel: 'free' }); });
      at(320, function () { set({ door: 'unseal' }); });
      at(440, function () { set({ door: 'open' }); });
      at(qv ? 880 : 800, function () { set({ phase: 'zoom' }); });
      countdown(ASK_MS);
      return;
    }
    if (!state.results.length) {
      countEvent('heist-start', 'Started a heist');
      // played on an earlier day too: a returning player (once per day per device)
      if ((load(HISTORY_KEY) || []).some(function (h) { return h.date !== today; })) countEvent('returning-player', 'Came back for another day');
    }
    set({ phase: 'opening', door: 'closed', wheel: 'locked', rattle: true, quick: false });
    var v1 = useVid(); vidAt(0);
    at(360, function () { set({ rattle: false, wheel: 'free' }); vidSeg(0, 2.17, 1); });
    at(1100, function () { set({ door: 'unseal' }); });
    at(1380, function () { set({ door: 'open' }); });
    at(v1 ? 2350 : 2050, function () { set({ phase: 'zoom' }); });
    countdown(ASK_MS);
  }

  // While the door opens, the question is already on screen with "Clock starts in 3, 2, 1" (like Krillion),
  // so the wait is reading time. The clock only starts when the answer box appears.
  var ASK_MS = 3000;
  function countdown(ms) {
    set({ preN: Math.ceil(ms / 1000) });
    for (var n = Math.ceil(ms / 1000) - 1; n >= 1; n--) (function (n) { at(ms - n * 1000, function () { set({ preN: n }); }); })(n);
    at(ms, function () { ask(Date.now()); });
  }

  // Show the question and start the clock.
  // The start time is saved on the device, so the clock keeps running if the player leaves.
  function ask(qStart) {
    if (Date.now() - qStart < 1500) countEvent('vault-' + (state.v + 1) + '-start', 'Reached vault ' + (state.v + 1));
    set({ phase: 'question', door: 'open', wheel: 'free', qStart: qStart, time: DH.secondsLeft(qStart, Date.now()),
      miss: '', missKind: '', guesses: [], tried: [], suggest: null, typedAs: '', tier: null, ans: '' });
    saveToday();
    setInput('');
    // the ring drains with a 25s animation; if we're resuming, start it part-way through
    $('timerArc').style.animationDelay = -((Date.now() - qStart) / 1000) + 's';
    // If "Next vault" opened the keyboard, move it across to the answer box. On a computer, just focus the box.
    // (A phone's first vault waits for the player to tap the box, so the keyboard doesn't cover the door.)
    if (window.DHKeyboard && DHKeyboard.primed()) DHKeyboard.handOver();
    else if (!matchMedia('(pointer: coarse)').matches) $('answer').focus();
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
    if (state.guesses.indexOf(n) >= 0) { setInput(''); set({ miss: 'You’ve already tried “' + text + '”. Try another.', missKind: 'miss', missN: state.missN + 1 }); return; }
    buzz(30);
    if (!state.guesses.length) countEvent('vault-' + (state.v + 1) + '-miss', 'Wrong guess in vault ' + (state.v + 1));
    if (settings.clearWrong) setInput('');
    set({ guesses: state.guesses.concat([n]), tried: (state.tried || []).concat([text]), miss: '“' + text + '” isn’t a match. Keep guessing.', missKind: 'miss', missN: state.missN + 1 });
  }

  // A right answer: the rarity bar climbs to its tier, then the light, the cash and the reveal card
  function answer(tier, typedAs, ans) {
    if (state.phase !== 'question') return;
    clearInterval(tick); tick = null;
    countEvent('vault-' + (state.v + 1) + '-opened', 'Opened vault ' + (state.v + 1));
    countEvent('tier-' + tier, DH.cap(tier) + ' answer');
    buzz(tier === 'kingpin' ? [40, 40, 120] : 60);
    var q = day[state.v];
    setInput(ans);
    closeKeyboard();   // the keyboard goes down so the rarity bar's climb and the reveal have the whole screen
    var secs = Math.max(0.1, (Date.now() - state.qStart) / 1000);
    set({ phase: 'climb', tier: tier, ans: ans, typedAs: typedAs || '', suggest: null, miss: '', missKind: '', climb: 0,
      results: state.results.concat([{ tier: tier, ans: ans, pay: DH.payout(q, tier), secs: Math.round(secs * 10) / 10 }]) });
    saveToday();
    var dur = DH.CLIMB_MS[tier], goal = PCT[tier] * 100, t0 = Date.now();
    var climbStep = function () {
      if (state.phase !== 'climb') { climbT = null; return; }
      var k = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - k, 2.2);
      set({ climb: goal * e });
      climbT = k < 1 ? requestAnimationFrame(climbStep) : null;
    };
    climbT = requestAnimationFrame(climbStep);
    var hold = dur + 380;
    at(hold, function () { set({ phase: 'tease', climb: goal }); });
    at(hold + DH.TEASE_MS[tier], function () { set({ phase: 'cash' }); });
    at(hold + DH.TEASE_MS[tier] + DH.CASH_MS[tier], function () { set({ phase: 'reveal' }); });
  }

  // The clock ran out: the door slams shut and the alarm goes
  function fail(instant) {
    if (state.phase !== 'question' && !instant) return;
    if (tick) { clearInterval(tick); tick = null; }
    countEvent('vault-' + (state.v + 1) + '-locked', instant ? 'Vault ' + (state.v + 1) + ' locked: left the app' : 'Vault ' + (state.v + 1) + ' locked: time ran out');
    if (instant) countEvent('left-mid-vault', 'Left the app during a question');
    if (!instant) buzz([90, 50, 90]); // no buzz when the page has just opened: phones block it before a tap
    closeKeyboard();
    var res = state.results.concat([{ tier: null, ans: 'Clock expired', pay: 0 }]);
    if (instant) { set({ phase: 'fail', door: 'closed', wheel: 'locked', tier: null, results: res }); saveToday(); return; }
    set({ phase: 'fail', door: 'open', tier: null, miss: '', suggest: null, results: res });
    saveToday();
    var fv = useVid(); vidAt(2.17);
    at(420, function () { set({ door: 'slam' }); vidSeg(2.29, 4.29, 2.6); });
    at(fv ? 1220 : 860, function () { thud(); set({ door: 'closed', wheel: 'locked' }); });
  }

  // "Next vault": pull back out of the vault, the door swings shut, slide across to the next door,
  // and it opens on its own (no extra tap). After vault 5 this button shows the report instead.
  function next() {
    if (state.phase !== 'reveal' && state.phase !== 'fail') return;
    if (state.v >= day.length - 1) { report(); return; }
    // Open the keyboard now, during the tap, so it's ready when the next question appears (phones only)
    if (window.DHKeyboard) DHKeyboard.prime();
    var slideAt = 0;
    if (state.phase === 'reveal') {
      var ev = useVid(); vidAt(2.17);
      set({ phase: 'exit', door: 'open' });
      at(380, function () { set({ door: 'closing' }); vidSeg(2.29, 4.29, 2.4); });
      at(ev ? 1230 : 980, function () { thud(); set({ door: 'closed', wheel: 'locked' }); });
      slideAt = ev ? 1400 : 1150;
    } else { set({ phase: 'exit' }); }
    at(slideAt, function () { set({ sliding: true }); });
    at(slideAt + 620, function () {
      set({ sliding: false, v: state.v + 1, phase: 'door', door: 'closed', wheel: 'locked', tier: null, ans: '', miss: '' });
      setInput(''); vidAt(0); start();
    });
  }

  // The heist report. Also saves the finished day to the history on this device.
  function report() {
    clearAll();
    set({ phase: 'report', v: day.length - 1, tier: null, now: Date.now() });
    var hist = load(HISTORY_KEY) || [];
    if (!hist.some(function (h) { return h.date === today; })) {
      hist.push({ date: today, tiers: state.results.map(function (r) { return r.tier; }),
        haul: DH.haulOf(state.results), pot: DH.potOf(day),
        fastest: parseFloat(DH.fastestOf(state.results)) || null });
      save(HISTORY_KEY, hist);
      countEvent('heist-complete', 'Finished all five vaults');
    }
    // Send the score (once) and fetch the Criminal Average. If it fails, the report just leaves it out.
    if (window.DHScores && !state.mob) {
      var res = state.results;
      DHScores.sendAndFetch(today, { haul: DH.haulOf(res), pot: DH.potOf(day),
        tiers: res.map(function (r) { return r.tier || 'locked'; }),
        fastest: parseFloat(DH.fastestOf(res)) || null
      }).then(function (mob) { if (mob) set({ mob: mob }); });
    }
    // The countdown to the next heist; at midnight the page reloads into the new day
    clock = setInterval(function () {
      if (DH.ukDate() !== today) { location.reload(); return; }
      $('countdown').textContent = DH.untilMidnight();
    }, 1000);
  }

  // "Share your heist report": opens the phone's share sheet (recent contacts, WhatsApp, Messages…).
  // Where there's no share sheet (most computers), it copies the text instead.
  function shareResult() {
    var text = DH.shareText(state.results, DH.potOf(day), today, settings.link, DH.streaks(load(HISTORY_KEY) || [], today).current);
    if (navigator.share) {
      countEvent('share-sheet', 'Opened the share sheet');
      navigator.share({ text: text }).catch(function (e) {
        // AbortError = the player closed the sheet, which is fine. Anything else: copy instead.
        if (!e || e.name !== 'AbortError') copyText(text);
      });
      return;
    }
    copyText(text);
  }
  function copyText(text) {
    countEvent('share-copy', 'Copied the daily result');
    var done = function () { set({ copied: true }); at(2200, function () { set({ copied: false }); }); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  // Older browsers: copy through a hidden text box
  function fallbackCopy(text) {
    var t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
  }

  // ---------- The answer box ----------
  var input = $('answer');
  function setInput(v) { input.value = v; }
  function closeKeyboard() { if (document.activeElement === input) input.blur(); }
  input.addEventListener('input', function () {
    if (state.suggest || state.missKind === 'info') set({ miss: '', missKind: '', suggest: null });
    else if (state.missKind === 'miss') set({ missKind: 'soft' });
  });
  function submitAnswer() {
    var g = state.suggest;
    if (g && DH.norm(input.value) === DH.norm(g.ans)) { countEvent('spelling-fix-used', 'Accepted a spelling suggestion'); answer(g.tier, g.typed, g.ans); return; }
    if (g) set({ suggest: null });
    tryAnswer(input.value);
  }
  $('answerForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var typing = document.activeElement === input;
    submitAnswer();
    // Still guessing: keep the keyboard up for the next try. (This runs during the tap, so phones allow it.)
    if (typing && state.phase === 'question' && document.activeElement !== input) input.focus();
  });
  // Tapping Lock in on a phone would normally take focus off the answer box and close the keyboard, so every
  // wrong guess meant tapping the box again. Instead, while the keyboard is up, the tap submits straight away
  // and the box keeps its focus.
  $('lockBtn').addEventListener('touchend', function (e) {
    if (document.activeElement !== input || $('lockBtn').disabled || state.phase !== 'question') return;
    e.preventDefault();
    submitAnswer();
  });

  $('startBtn').addEventListener('click', start);
  $('rNext').addEventListener('click', next);
  $('fNext').addEventListener('click', next);
  $('copyBtn').addEventListener('click', shareResult);
  $('pinCard').addEventListener('click', function () { countEvent('dailypin-report', 'Opened Daily Lock Pin from the report'); });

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
  var bodyEl = document.querySelector('.dh-body');
  function render() {
    var st = state, ph = st.phase, q = day ? day[st.v] : null, t = st.tier;
    // the haul only ticks up once the cash lands
    var banked = (ph === 'tease' || ph === 'climb') ? st.results.slice(0, -1) : st.results;
    var haul = banked.reduce(function (a, r) { return a + r.pay; }, 0);
    var inside = ph === 'zoom' || ph === 'question' || ph === 'climb' || ph === 'tease' || ph === 'cash' || ph === 'reveal' || ph === 'report';
    // The colour of the moment. While the bar climbs, the room warms to the tier it has reached; the reveal
    // lights it fully; and as the door swings shut it keeps the colour you earned (red for a locked vault).
    var lastTier = (ph === 'exit' && st.results[st.v]) ? st.results[st.v].tier : null;
    var reached = 'rookie';
    if (ph === 'climb') T.forEach(function (k) { if (st.climb >= PCT[k] * 100 - 0.01) reached = k; });
    var glowTier = (ph === 'tease' || ph === 'cash' || ph === 'reveal') ? t : (ph === 'report' ? 'kingpin' : lastTier);
    var lobbyish = ph === 'lobby' || ph === 'loading' || ph === 'error';
    var resuming = ph === 'lobby' && st.results.length > 0;   // came back mid-heist
    var last = day && st.v >= day.length - 1;
    var final = ph === 'question' && st.time <= 5, beat = st.time % 2 ? 'a' : 'b';

    // The scene: door, camera, room
    var sceneCls = ['dh-pane', 'dh-pane--cur', 'dh-scene'];
    if (!lobbyish && ph !== 'fail' && ph !== 'exit' && ph !== 'door') sceneCls.push('is-unlocking');
    if (st.rattle) sceneCls.push('is-rattle');
    if (st.thunk) sceneCls.push('is-thunk');
    if (st.quick) sceneCls.push('is-quick');
    if (ph === 'question' || ph === 'climb') sceneCls.push('is-asking');
    if (ph === 'climb') sceneCls.push('is-climbing');
    if (useVid()) sceneCls.push('has-video');
    if (st.vidReady) sceneCls.push('vid-ready');
    if (st.door !== 'closed') sceneCls.push('is-ajar');
    if (st.door === 'unseal' || st.door === 'open') sceneCls.push('is-lit');
    if (inside) sceneCls.push('is-zoom', 'is-inside');
    cls($('scene'), sceneCls.join(' '));
    cls($('world'), 'dh-world' + (st.sliding ? ' is-sliding' : '') + (useVid() ? ' has-video' : ''));
    attr($('rig'), 'data-door', st.door); attr($('rig'), 'data-wheel', st.wheel);
    cls($('seal'), 'dh-rig__seal' + ((st.door === 'closed' || st.door === 'closing' || st.door === 'slam') ? '' : ' is-off'));
    attr($('room'), 'data-tier', ph === 'climb' ? reached : (glowTier || 'rookie'));
    attr($('room'), 'data-mood', (ph === 'cash' || ph === 'reveal' || lastTier) ? 'bright' : (ph === 'climb' || ph === 'tease' ? 'warm' : 'dim'));
    prop($('paint'), '--spill', ph === 'fail' ? 'var(--danger-glow)' : (lastTier ? 'var(--tier-' + lastTier + '-glow)' : 'var(--vault-light)'));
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
    cls($('device'), device); attr($('device'), 'style', glow);
    cls($('edge'), edge); attr($('edge'), 'style', glow);

    // The cash
    // (No centre beam or "Bypass accepted" tag: the cash and the reveal card celebrate the answer.)
    syncRain();

    // Top bar and footer
    txt($('date'), today);
    show($('hudHaul'), (!lobbyish || resuming) && ph !== 'report');
    show($('hudMenu'), ph === 'report');   // the menu stays reachable after today's heist
    txt($('haul'), DH.money(haul));
    txt($('foot'), lobbyish ? 'Today’s pot: ' + DH.money(day ? DH.potOf(day) : 1000000)
      : (ph === 'report' ? 'Daily heist • ' + today : 'Vault stake ' + DH.money(q.stake) + ' • Haul ' + DH.money(haul)));

    // Vault pips
    show(track, !lobbyish || resuming);
    nodes.forEach(function (n, i) {
      var r = banked[i], c = 'dh-wnode', glyph = '', under = '', numCls = 'dh-wnode__num';
      if (r && r.tier) { c += ' dh-wnode--cracked dh-t-' + r.tier; glyph = DH.short(r.pay); numCls += ' dh-wnode__num--val'; under = DH.cap(r.tier); }
      else if (r) { c += ' dh-wnode--locked dh-t-locked'; under = 'Locked'; glyph = '✕'; numCls += ' dh-wnode__num--x'; }
      else if (i === st.v && ph !== 'report') { c += ' dh-wnode--active'; under = resuming ? 'Next' : '(Active)'; }
      cls(n.el, c); cls(n.num, numCls); txt(n.num, glyph); txt(n.under, under);
    });
    cls($('track'), 'dh-wtrack' + (ph === 'report' ? ' dh-wtrack--quiet' : ''));

    // Lobby and door
    show($('lobbyHead'), ph === 'lobby' || ph === 'loading');
    show($('lobbyActions'), ph === 'lobby' || ph === 'loading');
    $('startBtn').disabled = ph !== 'lobby';
    txt($('startEyebrow'), resuming ? 'Vault 0' + (st.v + 1) + ' of 05' : 'Enter the vault');
    txt($('startLabel'), resuming ? 'Continue heist →' : 'Start heist →');
    show($('doorHead'), ph === 'door' || ph === 'opening' || ph === 'zoom');
    show($('preQ'), (ph === 'opening' || ph === 'zoom') && !!q);
    if (q) txt($('preQText'), q.prompt);
    txt($('preCount'), st.preN ? 'Clock starts in ' + st.preN : '');
    cls($('spacer'), 'dh-spacer' + (ph === 'question' || ph === 'climb' || ph === 'report' ? ' is-off' : ''));
    cls(bodyEl, 'dh-body' + (ph === 'report' ? ' is-report' : ''));
    show($('loadError'), ph === 'error');
    if (!q) return;
    txt($('doorNum'), '0' + (st.v + 1));
    txt($('doorStake'), DH.money(q.stake));

    // The question panel
    var asking = ph === 'question' || ph === 'climb';
    show($('qpanel'), asking);
    cls($('qpanel'), 'dh-qpanel dh-rise' + (ph === 'climb' ? ' is-climb' : ''));
    cls($('timer'), 'dh-timer' + (final ? ' dh-timer--final dh-timer--tick-' + beat : (st.time <= 10 && ph === 'question' ? ' dh-timer--urgent' : '')));
    txt($('timeText'), st.time + 's');
    attr($('timer'), 'aria-label', st.time + ' seconds left');
    txt($('qStake'), DH.money(q.stake));
    txt($('qText'), q.prompt);
    attr($('ladder'), 'aria-label', 'Payouts: ' + T.map(function (k) { return DH.cap(k) + ' ' + DH.money(DH.payout(q, k)); }).join(', '));
    txt($('ladderHint'), ph === 'climb' ? 'Checking rarity…' : 'Rarer answers pay more');
    txt($('climbAmt'), ph === 'climb' ? DH.money(Math.round(q.stake * st.climb / 100 / 50) * 50) : '');
    cls($('climbAmt'), 'dh-ladder__amt dh-num' + (ph === 'climb' ? ' is-on' : ''));
    prop($('ladderFill'), 'clip-path', 'inset(0 ' + (100 - (ph === 'climb' ? st.climb : 0)).toFixed(1) + '% 0 0)');
    T.forEach(function (k, i) {
      var hit = ph === 'climb' && st.climb >= PCT[k] * 100 - 0.01, fin = hit && t === k;
      cls(ticks[i], 'dh-ladder__tick dh-t-' + k + (hit ? ' is-hit' : ''));
      cls(labels[i], 'dh-ladder__lab dh-t-' + k + (hit ? ' is-hit' : '') + (fin ? ' is-final' : ''));
      txt(labels[i].firstChild, DH.cap(k));
      txt(labels[i].lastChild, DH.short(DH.payout(q, k)));
    });
    input.readOnly = ph === 'climb';
    $('lockBtn').disabled = ph === 'climb';
    txt($('lockBtn'), ph === 'climb' ? 'Locked in' : 'Lock in');
    cls($('inputWrap'), 'dh-input' + (st.missKind === 'miss' ? ' dh-input--miss' + (st.missN % 2 ? ' is-b' : '') : '') + (st.suggest && ph === 'question' ? ' dh-input--fix' : ''));
    var tried = ph === 'question' ? (st.tried || []) : [], triedBox = $('tried'), triedKey = tried.join('\u0001');
    show(triedBox, ph === 'question');   // keeps its row for the whole question, so a wrong guess never moves the box
    if (triedBox.__key !== triedKey) {
      triedBox.__key = triedKey; triedBox.textContent = '';
      tried.forEach(function (g) { var c = document.createElement('span'); c.className = 'dh-tried__g'; c.textContent = g; triedBox.appendChild(c); });
      triedBox.scrollLeft = triedBox.scrollWidth;   // one row: the newest guess stays in view
    }
    show($('fix'), !!st.suggest && ph === 'question');
    if (st.suggest) { txt($('fixFrom'), '“' + st.suggest.typed + '”'); txt($('fixTo'), '“' + st.suggest.ans + '”'); }
    txt($('msg'), st.miss);
    cls($('msg'), 'dh-input__msg' + (st.missKind === 'miss' ? ' dh-input__msg--miss' : (st.missKind === 'soft' ? ' dh-input__msg--soft' : '')));

    // The reveal card
    show($('reward'), ph === 'reveal');
    if (t) {
      cls($('reward'), 'dh-reward dh-rise dh-t-' + t);
      txt($('rBadge'), DH.cap(t) + ' tier • ' + DH.PCT_TXT[t] + ' payout');
      txt($('rAns'), st.ans);
      show($('rCorrected'), !!st.typedAs);
      txt($('rCorrected'), 'Spelling corrected from “' + st.typedAs + '”');
      txt($('rAmt'), '+' + DH.money(DH.payout(q, t)));
      show($('rTop'), t === 'kingpin');
      show($('rAlt'), t !== 'kingpin');
      cls($('rNext'), 'dh-btn ' + (t === 'kingpin' ? 'dh-btn--gold' : (t === 'elite' ? 'dh-btn--elite' : 'dh-btn--primary dh-btn--vents dh-btn--vents-gold')));
    }
    var nextLbl = last ? 'View heist report →' : 'Next vault →'; txt($('rNext'), nextLbl); txt($('fNext'), nextLbl);
    txt($('rAltAns'), DH.topAnswer(q)); txt($('fAltAns'), DH.topAnswer(q));
    txt($('rAltAmt'), DH.money(q.stake)); txt($('fAltAmt'), DH.money(q.stake));

    // The locked card
    show($('failCard'), ph === 'fail');
    var safe = $('fSafe');
    if (safe.__haul === haul) {} else if ((safe.__haul = haul) > 0) { safe.textContent = 'Time’s up, but your '; var b = document.createElement('b'); b.textContent = DH.money(haul); safe.appendChild(b); safe.appendChild(document.createTextNode(' haul is safe.')); }
    else safe.textContent = 'Time’s up.';

    // The heist report
    show($('report'), ph === 'report');
    if (ph === 'report') {
      var all = st.results, total = DH.haulOf(all), pot = DH.potOf(day), opened = DH.openedOf(all), best = DH.bestOf(all);
      txt($('repTitle'), opened ? 'Heist complete' : 'Heist busted');
      cls($('repTitle'), 'dh-report__eyebrow' + (opened ? '' : ' dh-report__eyebrow--bust'));
      txt($('repHaul'), DH.money(total));
      txt($('repPct'), DH.pctOf(total, pot));
      txt($('repMax'), DH.short(pot)); txt($('repMax2'), DH.short(pot));
      attr($('repMeter'), 'aria-label', DH.pctOf(total, pot) + ' of the ' + DH.short(pot) + ' daily pot');
      attr($('repFill'), 'style', total > 0 ? 'width: ' + Math.min(100, total / pot * 100).toFixed(2) + '%' : 'display: none');
      txt($('repOpened'), opened + '/5');
      txt($('repBest'), best ? DH.cap(best) : '—');
      cls($('repBest'), best ? 'dh-chip dh-t-' + best : '');
      txt($('repFast'), DH.fastestOf(all));
      var log = $('repLog'), logKey = JSON.stringify(all);
      if (log.__key !== logKey) { log.__key = logKey; log.textContent = '';
      all.forEach(function (r, i) {
        var row = document.createElement('div'); row.className = 'dh-log__row dh-t-' + (r.tier || 'locked');
        [['dh-log__idx', '0' + (i + 1)], ['dh-log__ans', r.ans], ['dh-chip', r.tier ? DH.cap(r.tier) : 'Locked'],
         ['dh-log__pay dh-num', r.tier ? '+' + DH.money(r.pay) : '£0']].forEach(function (c) {
          var sp = document.createElement('span'); sp.className = c[0]; sp.textContent = c[1]; row.appendChild(sp);
        });
        log.appendChild(row);
      }); }
      txt($('copyBtn'), st.copied ? 'Copied ✓' : 'Share your heist report');
      // The Criminal Average: a mask on the meter and a line under it. Hidden if the scores couldn't be fetched.
      var mob = st.mob;
      // Only shown once at least 5 players have finished today's heist.
      var avgOn = !!(mob && mob.enough);
      show($('repAvgCap'), avgOn);
      show($('repAvgTrack'), avgOn);
      if (avgOn) {
        txt($('repAvgLbl'), 'Criminal Average Score ');
        txt($('repAvg'), mob.average + '%');
        prop($('repAvgPin'), 'left', Math.max(0, Math.min(100, mob.average)) + '%');
        attr($('repAvgTrack'), 'aria-label', 'Criminal Average Score ' + mob.average + '%');
      }
      txt($('countdown'), DH.untilMidnight());
    }
  }

  // ---------- What the menu (js/menu.js) is allowed to use ----------
  window.DHApp = {
    today: today,
    settings: function () { return settings; },
    // Flip a setting on or off, save it, and redraw the game with it
    toggle: function (key) {
      settings[key] = !settings[key];
      save(SETTINGS_KEY, settings);
      if (key === 'buzz' && settings.buzz) buzz(20);   // a little buzz so you feel it's on
      if (key === 'cb' && typeof rainColoursChanged === 'function') rainColoursChanged();   // re-tint the falling notes
      render();
    },
    history: function () { return load(HISTORY_KEY) || []; },
    done: function () { var s = load(TODAY_KEY); return !!(s && s.date === today && day && (s.results || []).length >= day.length); },
    load: load, save: save, countEvent: countEvent
  };

  // ---------- Start up: load the questions, then resume a running vault if there is one ----------
  render();
  fetch(DAY_URL, { cache: 'no-cache' })
    .then(function (r) { if (r.ok) return r; return fetch(SAMPLE_URL, { cache: 'no-cache' }); })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (questions) {
      day = questions;
      drop('dh-run');   // the first version's saved record, no longer used
      var saved = load(TODAY_KEY);
      if (!saved || saved.date !== today) { drop(TODAY_KEY); set({ phase: 'lobby' }); return; }
      var results = saved.results || [];
      if (results.length >= day.length) {
        // Already played today: straight to the report and the countdown
        set({ results: results }); report(); return;
      }
      set({ results: results, v: results.length });
      if (saved.qStart) {
        // The player left mid-question. Back in time: carry on. Too late: the vault is locked.
        set({ phase: 'question', door: 'open', wheel: 'free' });
        if (DH.secondsLeft(saved.qStart, Date.now()) > 0) ask(saved.qStart);
        else fail(true);
        vidAt(2.17);
      } else {
        // Between vaults: back to the lobby with "Continue heist"
        set({ phase: 'lobby' });
      }
    })
    .catch(function () { set({ phase: 'error' }); });
})();
