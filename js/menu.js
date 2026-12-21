// Daily Heist: the menu (Daily Heist, My Heist History, Settings) and the Heist Pass card.
// It talks to the game only through window.DHApp (see the end of js/game.js).

(function () {
  'use strict';

  // Rankings (Standing, Friendly Mob) stay hidden until Supabase is live
  var MOB_ON = false;

  function $(id) { return document.getElementById(id); }
  var app = window.DHApp, opener = null;

  // ---------- Opening and closing ----------
  var PAGES = { root: 'Menu', history: 'My Heist History', settings: 'Settings' };
  function openMenu(page) {
    if ($('menu').hidden) opener = document.activeElement;
    $('menu').hidden = false;
    Object.keys(PAGES).forEach(function (k) { $('pg' + k.charAt(0).toUpperCase() + k.slice(1)).hidden = k !== page; });
    $('menuTitle').textContent = PAGES[page];
    $('menuBack').hidden = page === 'root';
    if (page === 'root') fillRoot();
    if (page === 'history') fillHistory();
    if (page === 'settings') fillSettings();
    $('menu').querySelector('.dh-sheet__body').scrollTop = 0;
    (page === 'root' ? $('menuClose') : $('menuBack')).focus();
  }
  function closeAll() {
    $('menu').hidden = true; $('pass').hidden = true;
    if (opener && opener.focus) opener.focus();   // put the keyboard focus back where it was
    opener = null;
  }

  $('menuBtn').addEventListener('click', function () { openMenu('root'); });
  $('hudMenu').addEventListener('click', function () { openMenu('root'); });
  $('menuClose').addEventListener('click', closeAll);
  $('menuBack').addEventListener('click', function () { openMenu('root'); });
  $('goDaily').addEventListener('click', closeAll);
  $('goHistory').addEventListener('click', function () { app.countEvent('menu-history', 'Opened My Heist History'); openMenu('history'); });
  $('goSettings').addEventListener('click', function () { app.countEvent('menu-settings', 'Opened Settings'); openMenu('settings'); });
  $('goMob').hidden = !MOB_ON;
  // Our other games (they open in a new tab so the heist stays put)
  $('goPin').addEventListener('click', function () { app.countEvent('dailypin-menu', 'Opened Pin Lock Rivals from the menu'); });
  $('goLink').addEventListener('click', function () { app.countEvent('biglink-menu', 'Opened Big Link from the menu'); });
  // The Escape key closes whatever is open
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && (!$('menu').hidden || !$('pass').hidden)) closeAll();
  });

  // ---------- Menu ----------
  function fillRoot() {
    $('dailySub').textContent = (app.done() ? 'Today’s heist is done · ' : 'Today’s 5 vaults · ') + app.today;
  }

  // ---------- My Heist History (from the days saved on this device) ----------
  var PIP = { rookie: 'R', specialist: 'S', elite: 'E', kingpin: 'K' };
  function pips(tiers) {
    var box = document.createElement('span');
    box.className = 'dh-pips'; box.setAttribute('role', 'img');
    box.setAttribute('aria-label', tiers.map(function (t, i) { return 'Vault ' + (i + 1) + ' ' + (t ? DH.cap(t) : 'locked'); }).join(', '));
    tiers.forEach(function (t) {
      var p = document.createElement('span');
      p.className = 'dh-pip dh-t-' + (t || 'locked'); p.setAttribute('aria-hidden', 'true');
      p.textContent = t ? PIP[t] : '✕'; box.appendChild(p);
    });
    return box;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function fillHistory() {
    var hist = app.history(), s = DH.streaks(hist, app.today);
    $('hCur').textContent = s.current;
    $('hBest').textContent = s.best;
    $('hPlayed').textContent = hist.length;
    var top = hist.reduce(function (a, h) { return !a || h.haul > a.haul ? h : a; }, null);
    $('hBestHaul').textContent = top ? DH.short(top.haul) : '—';
    $('hBestPct').textContent = top ? DH.pctOf(top.haul, top.pot) : '';

    // Recent heists, newest first
    var rows = $('hRows'); rows.textContent = '';
    if (!hist.length) rows.appendChild(el('p', 'dh-note', 'No heists yet. Finish today’s to start your streak.'));
    hist.slice().sort(function (a, b) { return DH.dayNum(b.date) - DH.dayNum(a.date); }).slice(0, 10).forEach(function (h) {
      var row = el('div', 'dh-hrow');
      row.appendChild(el('span', 'dh-hrow__d', h.date));
      row.appendChild(pips(h.tiers));
      var r = el('span', 'dh-hrow__r', DH.money(h.haul));
      r.appendChild(el('span', null, DH.pctOf(h.haul, h.pot) + ' of pot'));
      row.appendChild(r);
      rows.appendChild(row);
    });

    // Crew badges, earned by your best streak
    var box = $('badges'); box.textContent = '';
    DH.BADGES.forEach(function (b) {
      var got = s.best >= b[0];
      var badge = el('div', 'dh-badge dh-t-' + b[2] + (got ? '' : ' is-locked'));
      var ico = el('div', 'dh-badge__ico');
      ico.appendChild(el('div', 'dh-badge__in', b[0]));
      var img = document.createElement('img'); img.src = 'assets/rig/mini-ring.webp'; img.alt = ''; ico.appendChild(img);
      badge.appendChild(ico);
      badge.appendChild(el('div', 'dh-badge__n', b[1]));
      badge.appendChild(el('div', 'dh-badge__k', got ? 'Earned' : b[0] + '-day streak'));
      box.appendChild(badge);
    });
  }

  // ---------- Settings ----------
  var SETTINGS = [
    ['reduce', 'Reduced motion', 'Calmer screens: no cash bursts, flicker or spinning alarms.'],
    ['cb', 'Colourblind mode', 'Brighter text and more distinct tier colours.'],
    ['corrections', 'Answer corrections', 'Preview a corrected spelling before it counts. Off accepts close spellings straight away.'],
    ['clearWrong', 'Clear wrong answers', 'Empty the answer box after a wrong guess.'],
    ['buzz', 'Vibration', 'A buzz when you open a vault, guess wrong or get locked out.'],
    ['link', 'Share link', 'Add a link to the game under your copied result.']
  ];
  function fillSettings() {
    var box = $('settingsList'), on = app.settings();
    box.textContent = '';
    SETTINGS.forEach(function (o) {
      var row = el('div', 'dh-setting'), txt = el('div');
      var t = el('div', 'dh-setting__t', o[1]); t.id = 'set-' + o[0];
      txt.appendChild(t); txt.appendChild(el('div', 'dh-setting__d', o[2])); row.appendChild(txt);
      var sw = el('button', 'dh-switch'); sw.type = 'button';
      sw.setAttribute('role', 'switch'); sw.setAttribute('aria-labelledby', 'set-' + o[0]);
      var knob = el('span', 'dh-switch__knob'); sw.appendChild(knob);
      function paint() { var v = !!app.settings()[o[0]]; sw.setAttribute('aria-checked', String(v)); knob.textContent = v ? 'On' : 'Off'; }
      paint();
      sw.addEventListener('click', function () { app.toggle(o[0]); paint(); });
      row.appendChild(sw); box.appendChild(row);
    });
  }

  // ---------- Heist Pass ----------
  // Each device's first tap is the demand signal, counted once per phone per day in GoatCounter as 'heist-pass-tap'.
  $('passBtn').addEventListener('click', function () {
    opener = document.activeElement;
    $('pass').hidden = false;
    $('passClose').focus();
    countOnce('heist-pass-tap');
  });
  $('passClose').addEventListener('click', closeAll);

  // Counted once per phone per day: the 'already counted' note includes today's date.
  function countOnce(name) { app.countEvent(name, 'Tapped Heist Pass (once per phone per day)', 'day'); }
})();
