// Same as js/rain.js (the version the game uses). Kept here for reference.
// Daily Heist 3D note rain (canvas).
// Usage: rainAttach(canvasEl); rainImg(noteImgEl /* assets/note-rain.webp */);
// then call rainSync(count, tier, holdMs) whenever the game state changes. rainCount(pct) turns the rarity bar % into a note count.
// Tier colours are read once per tier from the CSS variables --tier-rookie / --tier-specialist / --tier-elite / --tier-kingpin;
// call rainColoursChanged() after switching colour-blind colours on or off.
//
// How it stays fast on phones:
// - Each tier's note is tinted and pre-shaded once, at a small size, into a strip of ready-made images (dark to bright).
// - Every frame, each note is drawn as a few slices copied straight from those images with a cheap transform.
//   No masks, no filters and no gradients per note, which is what made the first version slow.
// - Notes never get removed mid-air: when the count drops they finish falling and aren't replaced, so the rain thins out naturally.

var RAIN = { el: null, ctx: null, ctxEl: null, img: null, spr: {}, col: {}, notes: [], want: 0, tier: 'rookie',
  specKey: '', specAt: 0, hold: 0, raf: 0, last: 0, seed: 7 };
// Notes on screen at each point of the rarity bar: [bar %, notes]
var RAIN_N = [[0, 2], [10, 5], [35, 14], [70, 30], [100, 60]];
var RAIN_SLICES = 4;        // each note is drawn as 4 slices, enough for a smooth curl at this speed
var RAIN_SHADES = 10;       // pre-shaded brightness steps (front and back of the note)
var RAIN_W = 240;           // the note image is shrunk to this width once; it's never drawn bigger than ~160px

function rainCount(pct) {
  for (var i = 1; i < RAIN_N.length; i++) {
    var a = RAIN_N[i - 1], b = RAIN_N[i];
    if (pct <= b[0]) return Math.round(a[1] + (b[1] - a[1]) * (pct - a[0]) / (b[0] - a[0]));
  }
  return RAIN_N[RAIN_N.length - 1][1];
}
function rainRand() { RAIN.seed = (RAIN.seed * 16807) % 2147483647; return RAIN.seed / 2147483647; }
function rainColour(tier) {
  if (!RAIN.col[tier]) RAIN.col[tier] = (getComputedStyle(RAIN.el).getPropertyValue('--tier-' + tier) || '').trim() || '#cccccc';
  return RAIN.col[tier];
}
function rainColoursChanged() { RAIN.col = {}; RAIN.spr = {}; }

// The tinted note in RAIN_SHADES brightness steps, plus a back side (darker) and a light catch (brighter).
function rainSprite(tier) {
  var img = RAIN.img;
  if (!img || !img.complete || !img.naturalWidth || !RAIN.el) return null;
  var col = rainColour(tier);
  if (RAIN.spr[col]) return RAIN.spr[col];
  var w = RAIN_W, h = Math.round(w * img.naturalHeight / img.naturalWidth);
  var base = document.createElement('canvas'); base.width = w; base.height = h;
  var g = base.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.3; g.drawImage(img, 0, 0, w, h);
  var shades = [];
  for (var s = 0; s < RAIN_SHADES; s++) {
    // brightness from 0.25 (edge-on back side) up to 1.15 (catching the light)
    var b = 0.25 + 0.9 * s / (RAIN_SHADES - 1);
    var o = document.createElement('canvas'); o.width = w; o.height = h;
    var k = o.getContext('2d');
    k.drawImage(base, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    if (b < 1) { k.fillStyle = 'rgba(0,0,0,' + (1 - b).toFixed(3) + ')'; k.fillRect(0, 0, w, h); }
    else { k.fillStyle = 'rgba(255,255,240,' + ((b - 1) * 2).toFixed(3) + ')'; k.fillRect(0, 0, w, h); }
    shades.push(o);
  }
  RAIN.spr[col] = { w: w, h: h, shades: shades };
  return RAIN.spr[col];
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

var RAIN_L = (function () { var v = [-0.35, -0.6, -0.72], m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; })();
// reused buffers, so drawing a note creates no garbage
var RAIN_PX = new Float32Array((RAIN_SLICES + 1) * 6), RAIN_Q = new Float32Array((RAIN_SLICES + 1) * 4);

function rainDrawNote(c, sp, n, W, H, F, dpr) {
  var t = n.t, sway = Math.sin(t * n.wob + n.wa);
  var X = n.x + sway * n.amp + n.vx * t, Y = n.y, Z = n.z;
  var roll = n.roll0 + n.rollV * t + sway * 0.5, pitch = n.pitch0 + Math.cos(t * n.wob + n.wa) * n.pitchA;
  var yaw = n.yaw0 + n.yawV * t + (n.yawV ? 0 : Math.sin(t * n.wob * 0.7) * 0.6);
  var w = Math.min(160, W * 0.42), h = w * sp.h / sp.w, N = RAIN_SLICES, bend = n.bend * Math.sin(t * n.bendV + n.bp);
  var ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch), cc = Math.cos(roll), sc = Math.sin(roll);
  var P = RAIN_PX, Q = RAIN_Q, i, j;
  // the corners of each slice: rotate in 3D, then project onto the screen
  for (i = 0; i <= N; i++) {
    var u = i / N - 0.5, zl = (bend * (4 * u * u - 1 / 3) + 0.012 * Math.sin(u * 7 + t * n.bendV)) * w;
    for (j = 0; j < 2; j++) {
      var x = u * w, y = (j ? 0.5 : -0.5) * h, z = zl, tt;
      tt = y * ca - z * sa; z = y * sa + z * ca; y = tt;
      tt = x * cb + z * sb; z = -x * sb + z * cb; x = tt;
      tt = x * cc - y * sc; y = x * sc + y * cc; x = tt;
      var o = i * 6 + j * 3; P[o] = x; P[o + 1] = y; P[o + 2] = z;
      var s = F / (F + Z + z), q = i * 4 + j * 2;
      Q[q] = (W / 2 + (X + x) * s) * dpr; Q[q + 1] = (H / 2 + (Y + y) * s) * dpr;
    }
  }
  // skip notes that are completely off screen
  var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
  for (i = 0; i < Q.length; i += 2) { minx = Math.min(minx, Q[i]); maxx = Math.max(maxx, Q[i]); miny = Math.min(miny, Q[i + 1]); maxy = Math.max(maxy, Q[i + 1]); }
  if (maxx < 0 || minx > W * dpr || maxy < 0 || miny > H * dpr + 40) return;

  var fade = Math.min(1, Math.max(0.4, 1 - (Z - 220) / 700));
  var vy = (H + 520) / n.fall * (0.55 + 0.9 * Math.min(1, n.t / n.fall));
  // nearer notes get one faint copy behind them, which reads as motion blur
  var passes = Z < 80 ? 2 : 1;
  var sw = sp.w / N, ih = sp.h;
  for (var pass = 0; pass < passes; pass++) {
    var ghost = passes === 2 && pass === 0, ox = ghost ? -n.vx * 0.022 * dpr : 0, oy = ghost ? -vy * 0.022 * dpr : 0;
    c.globalAlpha = fade * (ghost ? 0.3 : 1);
    for (i = 0; i < N; i++) {
      // slice normal, for the shading
      var a0 = i * 6, a1 = (i + 1) * 6, b0 = i * 6 + 3;
      var e1x = P[a1] - P[a0], e1y = P[a1 + 1] - P[a0 + 1], e1z = P[a1 + 2] - P[a0 + 2];
      var e2x = P[b0] - P[a0], e2y = P[b0 + 1] - P[a0 + 1], e2z = P[b0 + 2] - P[a0 + 2];
      var nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, m = Math.hypot(nx, ny, nz) || 1;
      var ndl = Math.abs((nx * RAIN_L[0] + ny * RAIN_L[1] + nz * RAIN_L[2]) / m);
      var bright = (0.42 + 0.58 * ndl) * (nz > 0 ? 0.6 : 1) + (ndl > 0.88 && nz <= 0 ? (ndl - 0.88) * 1.2 : 0);
      var lvl = Math.max(0, Math.min(RAIN_SHADES - 1, Math.round((bright - 0.25) / 0.9 * (RAIN_SHADES - 1))));
      // map the slice of the image onto its screen position (top-left, top-right, bottom-left corners)
      var q0 = i * 4, q1 = (i + 1) * 4, q3 = i * 4 + 2, u0 = i * sw;
      var A = (Q[q1] - Q[q0]) / sw, B = (Q[q1 + 1] - Q[q0 + 1]) / sw, C = (Q[q3] - Q[q0]) / ih, D = (Q[q3 + 1] - Q[q0 + 1]) / ih;
      c.setTransform(A, B, C, D, Q[q0] - A * u0 + ox, Q[q0 + 1] - B * u0 + oy);
      // a little overlap between slices hides the seams
      c.drawImage(sp.shades[lvl], u0, 0, Math.min(sw + 1, sp.w - u0), ih, u0, 0, Math.min(sw + 1, sp.w - u0), ih);
    }
  }
}

function rainFrame(ts) {
  RAIN.raf = 0;
  var el = RAIN.el; if (!el || !el.isConnected) return;
  var dt = RAIN.last ? Math.min(0.05, (ts - RAIN.last) / 1000) : 0.016; RAIN.last = ts;
  // Drawn at normal resolution, not phone-sharp: the notes are fast, blurred by motion and behind frosted glass,
  // so extra sharpness can't be seen but would cost up to 4x the drawing work.
  var dpr = 1, W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) { RAIN.raf = requestAnimationFrame(rainFrame); return; }
  if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); }
  if (RAIN.ctxEl !== el) { RAIN.ctx = el.getContext('2d'); RAIN.ctxEl = el; }
  var c = RAIN.ctx;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, el.width, el.height);
  var want = RAIN.want;
  if (RAIN.hold && performance.now() - RAIN.specAt > RAIN.hold) want = 0;
  // top up: notes enter a few at a time so a jump in tier pours in rather than appearing all at once
  var add = Math.min(want - RAIN.notes.length, Math.max(1, Math.round(want * dt * 2.5)));
  for (var k = 0; k < add; k++) RAIN.notes.push(rainNew(W, H));
  var sp = rainSprite(RAIN.tier), F = Math.max(560, H * 1.15);
  var keep = [];
  for (var i = 0; i < RAIN.notes.length; i++) {
    var n = RAIN.notes[i];
    n.t += dt;
    n.y += (H + 520) / n.fall * (0.55 + 0.9 * Math.min(1, n.t / n.fall)) * dt;
    if (n.y > H * 0.5 + 220) { if (keep.length < want) keep.push(rainNew(W, H)); continue; }
    keep.push(n);
  }
  RAIN.notes = keep;
  if (sp) {
    keep.sort(function (a, b) { return b.z - a.z; });   // far notes first
    for (i = 0; i < keep.length; i++) rainDrawNote(c, sp, keep[i], W, H, F, dpr);
  }
  if (RAIN.notes.length || want > 0) RAIN.raf = requestAnimationFrame(rainFrame);
  else { RAIN.last = 0; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height); }
}
function rainSync(count, tier, holdMs) {
  var key = count + '|' + tier + '|' + (holdMs || 0);
  if (key === RAIN.specKey) return;   // nothing changed: no work
  RAIN.specKey = key; RAIN.specAt = performance.now();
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
