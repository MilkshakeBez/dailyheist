// Copied unchanged from design/reference/rain-engine.js.
// Daily Heist 3D note rain. Usage: rainAttach(canvasEl); rainImg(noteImgEl /* assets/note-rain.webp, loaded */);
// then call rainSync(count, tier, holdMs) whenever the game state changes. rainCount(pct) turns the rarity bar % into a note count.
// Tier colours are read from the CSS variables --tier-rookie / --tier-specialist / --tier-elite / --tier-kingpin on the canvas.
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
