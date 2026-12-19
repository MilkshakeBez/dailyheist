// Daily Heist: keeping the question on screen while the phone keyboard is open.
//
// The problem: on iPhone, opening the keyboard doesn't make the page shorter. Safari slides the whole page up
// instead, so the answer box sits above the keyboard but the timer and the question slide off the top.
// On a 25-second clock, players couldn't see the clock.
//
// The fix: the browser tells us how much of the screen is still visible (window.visualViewport).
// While the player is typing an answer and the keyboard is up, we:
//   1. size the game to exactly the visible part and move it to where Safari has slid the view (dh-kb on <html>),
//   2. switch the question screen to a compact layout (css/site.css, "Typing an answer") so the timer,
//      the question, the answer box and Lock in all fit above the keyboard with nothing to scroll.
// When the keyboard closes, everything goes back to normal.
//
// It also gives the game a hidden "stand-in" box (DHKeyboard.prime), so tapping "Next vault" can open the
// keyboard straight away: iPhones only open the keyboard during a tap, and the next answer box doesn't exist
// yet at that moment. When the question appears, the keyboard moves across to the real answer box.

(function () {
  'use strict';
  var root = document.documentElement;
  var answer = document.getElementById('answer');
  var vv = window.visualViewport;
  var full = 0;        // the visible height with no keyboard, remembered so we can tell when the keyboard is up
  var on = false, lastH = -1, lastTop = -1, lastW = -1;

  // A stand-in box, invisible and out of the way, that can hold the keyboard open between vaults.
  // font-size 16px stops iPhones zooming in when it's focused.
  var proxy = document.createElement('input');
  proxy.type = 'text';
  proxy.setAttribute('aria-hidden', 'true');
  proxy.setAttribute('tabindex', '-1');
  ['autocomplete', 'autocorrect', 'autocapitalize'].forEach(function (k) { proxy.setAttribute(k, 'off'); });
  proxy.setAttribute('spellcheck', 'false');
  proxy.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;border:0;padding:0;margin:0;font-size:16px;pointer-events:none;';
  document.body.appendChild(proxy);

  function coarse() { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; }

  function update() {
    var h = vv ? vv.height : window.innerHeight;
    var top = vv ? vv.offsetTop : 0;
    var w = vv ? vv.width : window.innerWidth;
    var typing = document.activeElement === answer;
    // Remember the tallest visible height while nobody is typing. (Just after typing stops, the keyboard may
    // still be closing, so we only ever let this grow.) Turning the phone round starts it again.
    if (w !== lastW) { lastW = w; full = 0; }
    if (!typing && document.activeElement !== proxy) full = Math.max(full, h);
    var kb = typing && full > 0 && h < full - 120;   // the keyboard is at least 120px tall
    if (kb !== on) { on = kb; root.classList.toggle('dh-kb', kb); }
    if (kb && (h !== lastH || top !== lastTop)) {
      lastH = h; lastTop = top;
      root.style.setProperty('--kb-h', h + 'px');
      root.style.setProperty('--kb-top', top + 'px');
    }
  }

  if (vv) { vv.addEventListener('resize', update); vv.addEventListener('scroll', update); }
  window.addEventListener('resize', update);
  document.addEventListener('focusin', update);
  // On focusout the keyboard may still be closing; check now and again once it has gone
  document.addEventListener('focusout', function () { update(); setTimeout(update, 300); });
  update();

  window.DHKeyboard = {
    // During a tap: open the keyboard now (phones only), ready for the next answer box
    prime: function () {
      if (!coarse()) return;
      proxy.value = '';
      try { proxy.focus({ preventScroll: true }); } catch (e) { proxy.focus(); }
    },
    // Is the stand-in box holding the keyboard open? (false if the player closed it during the door)
    primed: function () { return document.activeElement === proxy; },
    // The question is up: move the keyboard across to the answer box. Anything typed early is thrown away,
    // as the clock hadn't started.
    handOver: function () {
      proxy.value = '';
      try { answer.focus({ preventScroll: true }); } catch (e) { answer.focus(); }
    },
    update: update
  };
})();
