/* Other games cards at the bottom of the heist report (Pin Lock Rivals and Big Link).

   1. Shrink-to-fit: works out, for the font the phone is actually using, the biggest size (28px at most) at which
      the game name and the line under it fit beside the arrow. It measures the words themselves (canvas text
      measuring) rather than the page layout, so it gives the same answer whenever it runs, and re-runs when the
      card changes size or fonts load.
   2. "Played today ✓": all three games live on milkshakebez.github.io, so they can see each other's saved progress.
      Once today's game is finished on this phone, its card says so instead of its usual line, so players aren't
      sent round in a loop between finished games. The card still opens the game. */
(function () {
  "use strict";
  var MAX = 28, MIN = 16, ARROW = 40, PAD = 18 + 14 + 8; // padding left + right + gap before the arrow
  var ctx = document.createElement("canvas").getContext("2d");
  function style(el) {
    var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize) || 16;
    return { weight: cs.fontWeight, family: cs.fontFamily, ls: (parseFloat(cs.letterSpacing) || 0) / fs, upper: cs.textTransform === "uppercase" };
  }
  function width(text, st, size) {
    ctx.font = st.weight + " " + size + "px " + st.family;
    var t = st.upper ? text.toUpperCase() : text;
    return ctx.measureText(t).width + st.ls * size * t.length;
  }
  function fit(card) {
    var W = card.offsetWidth; if (!W) return;
    var name = card.querySelector(".dh-gamecard__name"), sub = card.querySelector(".dh-gamecard__sub");
    var sn = style(name), ss = style(sub), N = name.textContent.trim(), S = sub.textContent.trim(), room = W - PAD - ARROW;
    var s = MAX;
    for (; s > MIN; s -= 0.5) {
      var sub_s = Math.max(12, Math.round(s * 0.54));
      if (width(N, sn, s) <= room && width(S, ss, sub_s) <= room) break;
    }
    card.style.setProperty("--gc-big", s + "px");
    card.style.setProperty("--gc-sub", Math.max(12, Math.round(s * 0.54)) + "px");
  }

  function todayISO() { return DH.ukDate().split("/").reverse().join("-"); }
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } }
  var played = {
    // Pin Lock Rivals saves today's race as dailypin:race:YYYY-MM-DD = { round, rounds: { 0: { status }, 1: … } }
    pinCard: function () {
      var day = todayISO(), r = read("dailypin:race:" + day), cur = r && r.rounds && r.rounds[r.round];
      if (cur && (cur.status === "won" || cur.status === "lost")) return true;
      var s = read("dailypin:" + day); // the older crew version saved dailypin:YYYY-MM-DD = { status }
      return !!(s && (s.status === "won" || s.status === "lost"));
    },
    // Big Link saves today's board as biglink-today = { no, state: { status } }, where no is the puzzle number:
    // 1 on 09/11/2026 (its launch day, UK time), counting up by one each day.
    linkCard: function () {
      var t = read("biglink-today"); if (!t || !t.state) return false;
      var d = todayISO().split("-"), no = Math.round((Date.UTC(+d[0], d[1] - 1, +d[2]) - Date.UTC(2026, 10, 9)) / 864e5) + 1;
      return t.no === no && (t.state.status === "won" || t.state.status === "lost");
    }
  };
  function markPlayed(card) {
    var done = false; try { done = played[card.id](); } catch (e) {}
    if (card.__done === done) return false;
    card.__done = done;
    var sub = card.querySelector(".dh-gamecard__sub"), name = card.querySelector(".dh-gamecard__name").textContent.trim();
    card.classList.toggle("is-played", done);
    sub.textContent = done ? "Played today ✓" : sub.getAttribute("data-play");
    card.setAttribute("aria-label", name + ". " + (done ? "You’ve played today." : sub.textContent + ".") + " Opens in a new tab.");
    return true;
  }

  function start() {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".dh-gamecard"));
    if (!cards.length) return;
    var again = function () { cards.forEach(fit); };
    var recheck = function () { var changed = false; cards.forEach(function (c) { if (markPlayed(c)) changed = true; }); if (changed) again(); };
    recheck();
    // "Play other games" stops hopping while the game cards are on screen
    var btn = document.getElementById("otherBtn"), box = document.getElementById("otherGames");
    if (btn && box && window.IntersectionObserver) new IntersectionObserver(function (es) {
      btn.classList.toggle("is-seen", es[es.length - 1].isIntersecting);
    }, { threshold: 0.5 }).observe(box);
    // finishing another game in another tab, or coming back to this one, updates the cards
    window.addEventListener("storage", recheck);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) recheck(); });
    if (window.ResizeObserver) { var ro = new ResizeObserver(again); cards.forEach(function (c) { ro.observe(c); }); } else window.addEventListener("resize", again);
    again();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", again);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
