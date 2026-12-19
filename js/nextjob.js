/* Next job card: shrink-to-fit.
   Works out, for the font the phone is actually using, the biggest size (28px at most) at which every word fits:
   NEXT / JOB clear of the seam, the game name and the line beside the arrow, and everything inside the card.
   All three big words share that size. It measures the words themselves (canvas text measuring) rather than the
   page layout, so it gives the same answer whenever it runs, and re-runs when the card changes size or fonts load. */
(function () {
  "use strict";
  var P = "dh-nextjob__", ARROW = 1.3, MAX = 28, MIN = 16, ONE_LINE_MIN = 26; // the game name goes on one line when it fits at 26px or more
  var ctx = document.createElement("canvas").getContext("2d");
  function style(el) {
    var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize) || 16;
    return { weight: cs.fontWeight, family: cs.fontFamily, ls: (parseFloat(cs.letterSpacing) || 0) / fs, upper: cs.textTransform === "uppercase" };
  }
  function lines(el) { return el.innerHTML.split(/<br\s*\/?>/i).map(function (t) { var d = document.createElement("div"); d.innerHTML = t; return d.textContent.trim(); }); }
  function width(text, st, size) {
    ctx.font = st.weight + " " + size + "px " + st.family;
    var t = st.upper ? text.toUpperCase() : text;
    return ctx.measureText(t).width + st.ls * size * t.length;
  }
  // the biggest size at which everything fits, with the game name as the given lines (0 if nothing fits)
  function biggest(card, N, floor) {
    var W = card.offsetWidth; if (!W) return 0;
    var left = card.querySelector("." + P + "left ." + P + "big"), name = card.querySelector("." + P + "name"), sub = card.querySelector("." + P + "sub");
    var sl = style(left), sn = style(name), ss = style(sub), L = lines(left), S = sub.textContent.trim();
    for (var s = MAX; s >= floor; s -= 0.5) {
      var lh = 0.94 * s, sub_s = Math.max(12, Math.round(s * 0.57)), ok = true;
      // left: lines centred on the card (52px); seam edge runs from 101px at the top to 73px at the bottom, keep 3px clear
      for (var i = 0; i < L.length && ok; i++) {
        var y = 52 - lh * L.length / 2 + lh * (i + 1) - 0.18 * s;
        if (12 + width(L[i], sl, s) > 101 - 28 * y / 104 - 3) ok = false;
      }
      // right: 100px in, 18px + 12px padding, 8px gap, then the arrow
      var room = W - 100 - 30 - 8 - ARROW * s;
      for (var j = 0; j < N.length && ok; j++) if (width(N[j], sn, s) > room) ok = false;
      if (ok && width(S, ss, sub_s) > room) ok = false;
      if (ok && lh * N.length + 6 + 1.25 * sub_s > 104 - 8) ok = false;
      if (ok) return s;
    }
    return 0;
  }
  function fit(card) {
    if (!card.offsetWidth) return;
    var name = card.querySelector("." + P + "name"), stacked = lines(name), one = [stacked.join(" ")];
    var s = biggest(card, one, ONE_LINE_MIN), oneLine = s > 0;
    if (!oneLine) s = biggest(card, stacked, MIN) || MIN;
    card.classList.toggle("is-oneline", oneLine);
    card.style.setProperty("--nj-big", s + "px");
    card.style.setProperty("--nj-sub", Math.max(12, Math.round(s * 0.57)) + "px");
  }
  // "Played today ✓": both games live on milkshakebez.github.io, so they can see each other's saved progress.
  // Once today's Daily Lock Pin is finished on this phone, the card says so instead of "Play as a crew",
  // so players aren't sent round in a loop between two finished games. The card still opens Daily Lock Pin.
  function pinDoneToday() {
    try {
      var key = "dailypin:" + DH.ukDate().split("/").reverse().join("-");   // Daily Lock Pin saves today as dailypin:YYYY-MM-DD
      var s = JSON.parse(localStorage.getItem(key) || "null");
      return !!(s && (s.status === "won" || s.status === "lost"));
    } catch (e) { return false; }
  }
  function markPlayed(card) {
    var done = pinDoneToday(), sub = card.querySelector("." + P + "sub");
    if (card.__done === done) return false;
    card.__done = done;
    card.classList.toggle("is-played", done);
    sub.textContent = done ? "Played today ✓" : "Play as a crew";
    card.setAttribute("aria-label", "Next job: Daily Lock Pin. " + (done ? "You’ve played today." : "Play as a crew.") + " Opens in a new tab.");
    return true;
  }
  function start() {
    var card = document.querySelector("." + P.slice(0, -2));
    if (!card) return;
    var again = function () { fit(card); };
    markPlayed(card);
    // finishing Daily Lock Pin in another tab, or coming back to this one, updates the card
    var recheck = function () { if (markPlayed(card)) again(); };
    window.addEventListener("storage", recheck);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) recheck(); });
    if (window.ResizeObserver) new ResizeObserver(again).observe(card); else window.addEventListener("resize", again);
    again();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", again);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

