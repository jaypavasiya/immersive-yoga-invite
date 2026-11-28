/* Immersive Yoga Festival page.
   Sections: dates → countdown → petal date reveal → 3D zone selector →
   booking handoff to SortMyScene → scroll choreography. */
(function () {
'use strict';

var F = window.FESTIVAL;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var rand = function (a, b) { return a + Math.random() * (b - a); };
var pick = function (a) { return a[(Math.random() * a.length) | 0]; };
var NS = 'http://www.w3.org/2000/svg';
var root = document.documentElement;
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var MOTION = !reduce && !!window.gsap && !!window.ScrollTrigger;
if (MOTION) root.classList.add('motion');
var rupee = function (n) { return '₹' + n.toLocaleString('en-IN'); };

/* ================= DATES (event's own timezone, IST) ================= */
function parts(iso) {
  var d = new Date(iso), m = /([+-])(\d\d):?(\d\d)$/.exec(iso);
  var off = m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
  var l = new Date(d.getTime() + off * 60000), h = l.getUTCHours(), mi = l.getUTCMinutes();
  return { date: d, local: l, time: ((h % 12) || 12) + (mi ? ':' + String(mi).padStart(2, '0') : '') + (h < 12 ? ' AM' : ' PM') };
}
var S = parts(F.startISO), E = parts(F.endISO);
var M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
var D = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var wd = D[S.local.getUTCDay()], dayN = S.local.getUTCDate(), mon = M[S.local.getUTCMonth()], yr = S.local.getUTCFullYear();
var range = S.time.replace(' PM', '') + '–' + E.time;    // 6–9:30 PM
$$('[data-when]').forEach(function (e) { e.textContent = wd + ' ' + dayN + ' ' + mon + ' · ' + range; });
$$('[data-day]').forEach(function (e) { e.textContent = dayN; });
$$('[data-month]').forEach(function (e) { e.textContent = mon; });
$$('[data-year]').forEach(function (e) { e.textContent = yr; });
$$('[data-meta]').forEach(function (e) { e.textContent = wd + ' · ' + range + ' · Surat'; });

/* ================= COUNTDOWN ================= */
var countEl = $('#count'), cells = {};
countEl.innerHTML = ['days', 'hours', 'minutes', 'seconds'].map(function (k) { return '<div><b data-k="' + k + '">00</b><span>' + k + '</span></div>'; }).join('');
$$('b', countEl).forEach(function (b) { cells[b.dataset.k] = b; });
function tick() {
  var s = Math.max(0, Math.floor((S.date - Date.now()) / 1000));
  if (s === 0) { countEl.innerHTML = '<p class="meta">It’s happening now.</p>'; clearInterval(timer); return; }
  var v = { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
  Object.keys(v).forEach(function (k) {
    var t = String(v[k]).padStart(2, '0');
    if (cells[k].textContent !== t) { cells[k].textContent = t; if (!reduce) { cells[k].classList.remove('tick'); void cells[k].offsetWidth; cells[k].classList.add('tick'); } }
  });
}
var timer = setInterval(tick, 1000); tick();

/* ================= PARTICLES ================= */
function field(canvas, opts) {
  if (!canvas || reduce) return;
  var x = canvas.getContext('2d'), pts = [], dpr = Math.min(2, devicePixelRatio || 1), vis = true, W = 0, H = 0;
  function size() {
    W = canvas.width = canvas.offsetWidth * dpr; H = canvas.height = canvas.offsetHeight * dpr;
    pts = Array.from({ length: opts.n }, function () { return { x: Math.random() * W, y: Math.random() * H, r: rand(.4, 1.6) * dpr, p: Math.random() * 6, v: rand(.05, .35) * dpr, c: pick(opts.colors) }; });
  }
  size(); addEventListener('resize', size);
  new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(canvas);
  (function draw(t) {
    requestAnimationFrame(draw); if (!vis) return;
    x.clearRect(0, 0, W, H);
    pts.forEach(function (s) { s.y -= s.v; if (s.y < -10) { s.y = H + 10; s.x = Math.random() * W; }
      x.globalAlpha = .25 + .75 * Math.abs(Math.sin(t / 1600 + s.p)); x.fillStyle = s.c; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); });
    x.globalAlpha = 1;
  })(0);
}
field($('#heroDust'), { n: 70, colors: ['#cee9fd', '#89c5f3', '#f2cf8c'] });
field($('#dust'), { n: 90, colors: ['#89c5f3', '#cee9fd'] });

/* ================= PETAL STAGE (canvas) =================
   All petals live on ONE canvas: each petal variant is pre-rendered once with
   its shadow into a sprite, then drawn with drawImage. The loop only runs
   while something is moving and stops when everything has settled.
   Mouse: hover/drag brushes. Touch: sideways swipes brush; vertical swipes
   scroll (touch-action: pan-y). ~25% of the date uncovered → the rest blow
   away, a ring settles clear of the text, a few drift down the sides. */
(function () {
  var stage = $('#petalStage'), card = $('#dateCard'), hint = $('#petalHint'), skip = $('#petalSkip'), layer = $('#petalLayer');
  var cv = document.createElement('canvas'); cv.className = 'petal-canvas'; cv.setAttribute('aria-hidden', 'true');
  stage.insertBefore(cv, layer);
  var ctx = cv.getContext('2d');
  var NAMES = ['lotus-white', 'lotus-ice', 'lotus-blue', 'lotus-deep', 'lavender', 'marigold'];
  var WEIGHT = [0, 1, 0, 1, 2, 3, 4, 5, 1, 0];            // more white/ice, fewer marigold
  var sprites = [], dpr = Math.min(2, devicePixelRatio || 1);
  var W = 0, H = 0, petals = [], keepers = [], gridCells = [], triggered = false, enabled = false, down = false, running = false, covTimer = 0;
  var brushR = function () { return W < 500 ? 50 : 66; };

  // pre-render each petal (40x60 art) with a soft shadow into a sprite canvas, once
  function loadSprites() {
    return Promise.all(NAMES.map(function (n) {
      return new Promise(function (res) {
        var img = new Image(); img.onload = function () {
          var s = document.createElement('canvas'), sw = 40 * 2 + 16, sh = 60 * 2 + 16;
          s.width = sw; s.height = sh;
          var c = s.getContext('2d');
          c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
          c.drawImage(img, 8, 6, 80, 120);
          res(s);
        };
        img.onerror = function () { res(null); };
        img.src = 'media/petals/' + n + '.svg';
      });
    })).then(function (list) { sprites = list.filter(Boolean); });
  }
  function size() {
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  function textBox() {
    var sr = stage.getBoundingClientRect(), box = null;
    $$('.day, .month, .meta', card).forEach(function (el) {
      var r = el.getBoundingClientRect(), b = { l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top };
      box = box ? { l: Math.min(box.l, b.l), t: Math.min(box.t, b.t), r: Math.max(box.r, b.r), b: Math.max(box.b, b.b) } : b;
    });
    return box || { l: W * .3, t: H * .3, r: W * .7, b: H * .7 };
  }
  function add(x, y, sz) {
    var p = { x: x, y: y, tx: x, ty: y, rot: rand(0, 6.283), trot: 0, s: sz, r: sz * .42, sp: sprites[WEIGHT[(Math.random() * WEIGHT.length) | 0] % sprites.length], a: 1, ta: 1, vx: 0, vy: 0, vr: 0, mode: 0 };
    p.trot = p.rot; petals.push(p);
  }
  function build() {
    size();
    petals = []; keepers = [];
    if (!MOTION || !sprites.length) { reveal(); draw(); return; }
    var tb = textBox(), cx = (tb.l + tb.r) / 2, cy = (tb.t + tb.b) / 2;
    var a = Math.min(W * .47, (tb.r - tb.l) / 2 + 60), b = Math.min(H * .47, (tb.b - tb.t) / 2 + 40);
    var et = function (x, y) { return Math.hypot((x - cx) / a, (y - cy) / b); };
    var step = W < 500 ? 24 : 30, gx, gy;
    for (gy = cy - b - step; gy <= cy + b + step; gy += step)
      for (gx = cx - a - step; gx <= cx + a + step; gx += step) {
        var x = gx + rand(-step / 2, step / 2), y = gy + rand(-step / 2, step / 2), t = et(x, y);
        if (t > 1.18) continue; if (t > .92 && Math.random() < (t - .92) / .3) continue;
        add(x, y, t < .72 ? rand(54, 84) : rand(36, 60));
      }
    var n = Math.round(a * b * 3 / 1500);
    for (var i = 0; i < n; i++) { var fx, fy, tries = 0; do { fx = rand(cx - a, cx + a); fy = rand(cy - b, cy + b); } while (++tries < 12 && et(fx, fy) > .92); add(fx, fy, rand(28, 46)); }
    for (i = 0; i < 14; i++) { var an = rand(0, 6.283), sp = rand(1.15, 1.6); add(cx + Math.cos(an) * a * sp, cy + Math.sin(an) * b * sp, rand(26, 46)); }
    gridCells = [];
    for (var yy = tb.t + 12; yy < tb.b; yy += 26) for (var xx = tb.l + 12; xx < tb.r; xx += 26) gridCells.push([xx, yy]);
    draw();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i]; if (p.a <= .01) continue;
      var w = p.s * .66 * 1.2, h = p.s * 1.13;            // sprite has padding for the shadow
      ctx.globalAlpha = p.a;
      ctx.setTransform(dpr * Math.cos(p.rot), dpr * Math.sin(p.rot), -dpr * Math.sin(p.rot), dpr * Math.cos(p.rot), p.x * dpr, p.y * dpr);
      ctx.drawImage(p.sp, -w / 2, -h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }
  // one loop: eases petals toward their targets; stops by itself when settled
  function loop() {
    var moving = false;
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i];
      if (p.mode === 2) {                                  // blown away: fly out and fade
        p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vx *= .985; p.vy *= .985; p.a -= .018;
        if (p.a > 0) moving = true;
        continue;
      }
      var k = p.mode === 1 ? .07 : .28;                    // keepers glide, brushed petals snap
      var dx = p.tx - p.x, dy = p.ty - p.y, dr = p.trot - p.rot;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dr) > .3) { p.x += dx * k; p.y += dy * k; p.rot += dr * k; moving = true; }
    }
    draw();
    if (moving) requestAnimationFrame(loop);
    else { running = false; if (triggered) petals = petals.filter(function (p) { return p.mode !== 2; }); }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }
  function coverage() {
    covTimer = 0; if (triggered || !gridCells.length) return;
    var covered = 0;
    for (var k = 0; k < gridCells.length; k++) for (var i = 0; i < petals.length; i++) {
      var dx = gridCells[k][0] - petals[i].tx, dy = gridCells[k][1] - petals[i].ty;
      if (dx * dx + dy * dy < petals[i].r * petals[i].r) { covered++; break; }
    }
    if (1 - covered / gridCells.length >= .25) blowAway();
  }
  function brush(e) {
    if (triggered) return;
    var r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, R = brushR(), moved = false;
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i], dx = p.tx - x, dy = p.ty - y, d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        var d = Math.sqrt(d2) || 1; if (d2 < .01) { var an = rand(0, 6.283); dx = Math.cos(an); dy = Math.sin(an); d = 1; }
        p.tx = Math.max(-30, Math.min(W + 30, x + dx / d * (R + 12))); p.ty = Math.max(-30, Math.min(H + 30, y + dy / d * (R + 12)));
        p.trot += rand(-.7, .7); moved = true;
      }
    }
    if (moved) { kick(); if (!covTimer) covTimer = setTimeout(coverage, 120); }   // coverage at most ~8x a second
  }
  function reveal() { card.classList.add('is-revealed'); hint.classList.add('is-hidden'); skip.classList.add('is-hidden'); skip.tabIndex = -1; skip.setAttribute('aria-hidden', 'true'); }
  function ringPos(k) {
    var tb = textBox(), cx = (tb.l + tb.r) / 2, cy = (tb.t + tb.b) / 2, c = Math.cos(k.ang), s = Math.sin(k.ang), m = k.p.s / 2 + 8;
    var hits = function (x, y) { return x > tb.l - m && x < tb.r + m && y > tb.t - m && y < tb.b + m; };
    var R = 10, x = cx, y = cy;
    while (R < 2000) { x = cx + c * R; y = cy + s * R; if (!hits(x, y)) break; R += 6; }
    R += k.gap; x = cx + c * R; y = cy + s * R;
    var pad = k.p.s / 2; x = Math.max(pad, Math.min(W - pad, x)); y = Math.max(pad, Math.min(H - pad, y));
    return hits(x, y) ? null : { x: x, y: y };
  }
  function blowAway() {
    if (triggered) return; triggered = true; down = false; clearTimeout(covTimer);
    var cx = W / 2, cy = H / 2, order = petals.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
    var keepIdx = order.slice(0, Math.min(Math.round(rand(10, 13)), petals.length));
    petals.forEach(function (p, i) {
      var k = keepIdx.indexOf(i);
      if (k > -1) {
        var kp = { p: p, ang: k / keepIdx.length * 6.283 + rand(-.22, .22), gap: rand(2, 22) }, pos = ringPos(kp);
        if (pos) { keepers.push(kp); p.mode = 1; p.tx = pos.x; p.ty = pos.y; p.trot = p.rot + rand(1, 4) * (Math.random() < .5 ? -1 : 1); return; }
      }
      var an = Math.atan2(p.y - cy, p.x - cx) + rand(-.25, .25), sp = rand(9, 17);
      p.mode = 2; p.vx = Math.cos(an) * sp; p.vy = Math.sin(an) * sp; p.vr = rand(-.25, .25);
    });
    reveal(); stage.classList.remove('live'); kick();
    setTimeout(drift, 900);
  }
  function drift() {                                      // a few lightweight DOM petals falling down the side lanes
    for (var i = 0, n = Math.round(rand(4, 6)); i < n; i++) {
      var img = document.createElement('img'), s = rand(28, 50);
      img.className = 'petal petal--drift'; img.src = 'media/petals/' + pick(NAMES) + '.svg'; img.alt = ''; img.draggable = false;
      img.style.width = s * .66 + 'px'; img.style.height = s + 'px';
      img.style.left = (i % 2 ? rand(.02, .14) : rand(.86, .97)) * W + 'px';
      img.style.setProperty('--fall', (H + 160) + 'px'); img.style.setProperty('--sway', rand(-18, 18) + 'px');
      img.style.setProperty('--spin', rand(160, 520) * (Math.random() < .5 ? -1 : 1) + 'deg');
      img.style.animationDuration = rand(11, 19) + 's'; img.style.animationDelay = rand(0, 6) + 's';
      layer.appendChild(img);
    }
  }
  skip.addEventListener('click', blowAway);
  stage.style.touchAction = 'pan-y';
  var inView = false, settle;
  function enable() { if (enabled || triggered) return; enabled = true; stage.classList.add('live'); }
  function disable() { enabled = false; down = false; stage.classList.remove('live'); }
  function later() { clearTimeout(settle); settle = setTimeout(function () { if (inView) enable(); }, 400); }
  stage.addEventListener('pointerdown', function (e) { if (!enabled) return; down = true; brush(e); });
  stage.addEventListener('pointermove', function (e) { if (!enabled) return; if (down || e.pointerType === 'mouse') brush(e); }, { passive: true });
  addEventListener('pointerup', function () { down = false; });
  addEventListener('pointercancel', function () { down = false; });
  new IntersectionObserver(function (en) { inView = en[0].intersectionRatio >= .8; inView ? later() : disable(); }, { threshold: [0, .5, .8, 1] }).observe(stage);
  addEventListener('scroll', function () { if (!enabled && !triggered && inView) later(); }, { passive: true });
  var lastW = 0, rt;
  addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (stage.clientWidth === lastW) return; lastW = stage.clientWidth;
      if (!triggered) { build(); return; }
      size();
      keepers.forEach(function (k) { var pos = ringPos(k); if (!pos) { k.p.a = 0; return; } k.p.a = 1; k.p.tx = pos.x; k.p.ty = pos.y; });
      kick();
    }, 200);
  });
  // build once the petal art and fonts are ready, so petals cover the real text size
  Promise.all([loadSprites(), document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()]).then(function () { lastW = stage.clientWidth; build(); });
})();

/* ================= 3D ZONE SELECTOR =================
   The hall plan (Hall 3: 384 ft long, 165 ft wide) drawn in feet. The four
   price zones each sit on their own plane; the plan tilts into 3D and the
   planes lift apart, like the layout video. */
var CX = 202, CY = 82.5, R_CIRCLE = 70;          // Shambho circle: 140 ft across, centred 52.6% down the hall
var plan = $('#plan'), labelsBox = $('#labels'), chipsBox = $('#zoneChips'), panel = $('#zonePanel');
var ZONES = {};
F.zones.forEach(function (z) { ZONES[z.id] = z; });
var CODES = { shambho: 'SH1–SH600', shankara: 'SK1–SK304', sadashiv: 'SD1–SD376', samba: 'SA1–SA311' };

function arcs(rMin, rMax, step, color, dash) {
  var out = '';
  for (var r = rMin; r <= rMax; r += step) out += '<circle cx="' + CX + '" cy="' + CY + '" r="' + r.toFixed(1) + '" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-dasharray="' + dash + '" stroke-opacity=".85"/>';
  return out;
}
function drawZone(svg, z) {
  var id = z.id, c = z.color, body;
  svg.style.setProperty('--c', c);
  var glowF = '<filter id="g-' + id + '" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>';
  if (id === 'shambho') {
    body = '<defs>' + glowF + '</defs><circle class="glow" cx="' + CX + '" cy="' + CY + '" r="' + R_CIRCLE + '" fill="none" stroke="' + c + '" stroke-width="6" filter="url(#g-' + id + ')"/>' +
      '<circle class="fill" cx="' + CX + '" cy="' + CY + '" r="' + R_CIRCLE + '" fill="' + c + '" fill-opacity=".2" stroke="' + c + '" stroke-width="1.4"/>' +
      arcs(14, 66, 7.4, c, '2.2 1.6') +
      '<circle cx="' + CX + '" cy="' + CY + '" r="6" fill="#d9c6ff" stroke="#fff" stroke-width=".8"/>';
  } else {
    var rect = id === 'shankara' ? [60, 3, CX - 60, 159] : id === 'sadashiv' ? [CX, 3, 322 - CX, 159] : [325, 3, 56, 159];
    var mask = id === 'samba' ? '' : '<mask id="m-' + id + '" maskUnits="userSpaceOnUse"><rect x="0" y="0" width="384" height="165" fill="#fff"/><circle cx="' + CX + '" cy="' + CY + '" r="' + (R_CIRCLE + 3) + '" fill="#000"/></mask>';
    var clip = '<clipPath id="c-' + id + '"><rect x="' + rect[0] + '" y="' + rect[1] + '" width="' + rect[2] + '" height="' + rect[3] + '"/></clipPath>';
    var mats = id === 'samba' ? arcs(126, 198, 6.5, c, '2.2 1.6') : arcs(78, 152, 7, c, '2.2 1.6');
    body = '<defs>' + glowF + mask + clip + '</defs>' +
      '<rect class="glow" x="' + rect[0] + '" y="' + rect[1] + '" width="' + rect[2] + '" height="' + rect[3] + '" rx="2" fill="none" stroke="' + c + '" stroke-width="5" filter="url(#g-' + id + ')"' + (mask ? ' mask="url(#m-' + id + ')"' : '') + '/>' +
      '<g' + (mask ? ' mask="url(#m-' + id + ')"' : '') + ' clip-path="url(#c-' + id + ')">' +
      '<rect class="fill" x="' + rect[0] + '" y="' + rect[1] + '" width="' + rect[2] + '" height="' + rect[3] + '" rx="2" fill="' + c + '" fill-opacity=".18" stroke="' + c + '" stroke-width="1.4"/>' + mats + '</g>';
  }
  $('.hit', svg).innerHTML = body;
}
$$('.zone', plan).forEach(function (svg) { drawZone(svg, ZONES[svg.dataset.zone]); });

// anchors sit on each zone's plane; labels follow them in screen space
// label anchors on each zone's far edge, so names sit beside their zone, not on it
var ANCHOR = { shankara: [24, 6], shambho: [52.6, 2], sadashiv: [74, 6], samba: [93, 98] };
var anchors = {}, labels = {};
Object.keys(ANCHOR).forEach(function (id) {
  var a = document.createElement('div'); a.className = 'layer anchor z-' + id;
  a.style.cssText = 'inset:auto;left:' + ANCHOR[id][0] + '%;top:' + ANCHOR[id][1] + '%;width:1px;height:1px';   // inset first, or it resets left/top
  plan.appendChild(a); anchors[id] = a;
  var l = document.createElement('span'); l.textContent = ZONES[id].name; l.style.setProperty('--c', ZONES[id].color);
  labelsBox.appendChild(l); labels[id] = l;
});
function placeLabels() {
  var box = labelsBox.getBoundingClientRect();
  Object.keys(anchors).forEach(function (id) {
    var r = anchors[id].getBoundingClientRect();
    labels[id].style.left = (r.left - box.left) + 'px'; labels[id].style.top = (r.top - box.top - 8) + 'px';
  });
}

// chips (accessible radio group) — the 3D hall itself is decorative
chipsBox.innerHTML = F.zones.map(function (z) {
  return '<button type="button" class="chip" role="radio" aria-checked="false" data-zone="' + z.id + '" style="--c:' + z.color + '"><i></i>' + esc(z.name) + ' <small>' + rupee(z.price) + '</small></button>';
}).join('');
panel.classList.add('empty');
panel.innerHTML = '<p>Tap a zone in the hall, or pick one above, to see its place, price and seats.</p>';

var current = null;
function select(id, fromUser) {
  var z = ZONES[id]; if (!z) return;
  current = id;
  plan.classList.add('has-pick');
  $$('.zone', plan).forEach(function (svg) {
    var on = svg.dataset.zone === id; svg.classList.toggle('on', on);
    svg.style.setProperty('--lift', on ? 44 : 0); anchors[svg.dataset.zone].style.setProperty('--lift', on ? 44 : 0);
  });
  Object.keys(labels).forEach(function (k) { labels[k].classList.toggle('on', k === id); labels[k].classList.toggle('dim', k !== id); });
  $$('.chip', chipsBox).forEach(function (c) { c.setAttribute('aria-checked', String(c.dataset.zone === id)); });
  plan.style.setProperty('--zb', id === 'shambho' ? 159 : 115);
  followLabels(800);
  panel.classList.remove('empty');
  panel.style.setProperty('--zone', z.color);
  document.documentElement.style.setProperty('--zone', z.color);
  panel.innerHTML =
    '<div><div class="zp-name">' + esc(z.name) + '</div><div class="zp-tier">' + esc(z.tier) + '</div></div>' +
    '<div class="zp-price"><b>' + rupee(z.price) + '</b><small>per person</small></div>' +
    '<p class="zp-where">' + esc(z.where) + '</p>' +
    '<div class="zp-facts"><span>' + esc(z.mats) + ' mats</span><span>Mat codes ' + CODES[id] + '</span><span>Group of 5 · ' + rupee(z.group) + '</span></div>' +
    '<div class="zp-cta"><a class="btn primary" id="bookBtn" href="' + bookUrl(id) + '">Book ' + esc(z.name) + ' · ' + rupee(z.price) + ' →</a></div>' +
    '<p class="zp-note">You’ll finish on SortMyScene. Choose “' + esc(z.ticket) + '” there' + (z.ticket !== z.name ? ' (one ticket covers Shankara and Sadashiv)' : '') + '.</p>';
  $('#bookBtn').addEventListener('click', function (e) { e.preventDefault(); leave(id); });
  if (fromUser && MOTION) gsap.fromTo(panel, { y: 12, opacity: .4 }, { y: 0, opacity: 1, duration: .45, ease: 'power2.out', clearProps: 'transform,opacity' });
}
function bookUrl(id) {
  return F.ticketsUrl + '?utm_source=festival-page&utm_medium=zone-selector&utm_campaign=immersive-yoga-surat&zone=' + encodeURIComponent(id);
}
function leave(id) {
  var z = ZONES[id], ov = $('#leaving');
  $('#leavingText').textContent = 'Taking you to SortMyScene. Choose “' + z.ticket + '” there.';
  ov.classList.add('on');
  if (MOTION) gsap.to('.zone[data-zone="' + id + '"], .anchor.z-' + id, { '--lift': 120, duration: .7, ease: 'power2.in' });
  setTimeout(function () { location.href = bookUrl(id); }, MOTION ? 900 : 200);
}
// coming back with the browser's back button: hide the overlay again
addEventListener('pageshow', function () { $('#leaving').classList.remove('on'); });

chipsBox.addEventListener('click', function (e) { var c = e.target.closest('.chip'); if (c) select(c.dataset.zone, true); });
chipsBox.addEventListener('keydown', function (e) {
  if (!/Arrow(Left|Right|Up|Down)/.test(e.key)) return;
  e.preventDefault();
  var ids = F.zones.map(function (z) { return z.id; }), i = Math.max(0, ids.indexOf(current));
  i = (i + (/Right|Down/.test(e.key) ? 1 : -1) + ids.length) % ids.length;
  select(ids[i], true); $('.chip[data-zone="' + ids[i] + '"]', chipsBox).focus();
});
$$('.zone .hit', plan).forEach(function (g) { g.addEventListener('click', function () { select(g.closest('.zone').dataset.zone, true); }); });
$('#bookAny').addEventListener('click', function (e) { if (current) { e.preventDefault(); $('#zones').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); } });

// keep labels on their zones (cheap: four rects per frame, only while on screen)
var labelUntil = 0, labelRunning = false;
function followLabels(ms) {                        // track the labels for a short while, then stop
  labelUntil = Math.max(labelUntil, performance.now() + ms);
  if (labelRunning) return; labelRunning = true;
  (function step() { placeLabels(); if (performance.now() < labelUntil) requestAnimationFrame(step); else labelRunning = false; })();
}
addEventListener('resize', function () { followLabels(300); });

/* ================= WITHOUT MOTION: the exploded hall, static ================= */
if (!MOTION) { select('shambho', false); plan.classList.add('ready'); placeLabels(); return; }

/* ================= SCROLL + INTRO CHOREOGRAPHY ================= */
gsap.registerPlugin(ScrollTrigger);
var lenis = null;
if (window.Lenis) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function (e) { if (e.defaultPrevented) return; var h = a.getAttribute('href'); if (h.length < 2) return; e.preventDefault(); lenis.scrollTo(h, { offset: -10 }); }); });
}
gsap.to('.thread i', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

// hero entrance + parallax
gsap.from('.hero-copy > *', { y: 30, opacity: 0, duration: 1.2, stagger: .12, ease: 'power3.out', delay: .2 });
gsap.fromTo('.hero-media img', { scale: 1.15 }, { scale: 1, duration: 2.4, ease: 'power2.out' });
gsap.to('.hero-media img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
gsap.to('.hero-copy', { yPercent: -20, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '40% top', end: 'bottom top', scrub: true } });

// date + countdown
gsap.from('.date .kicker, .petal-hint', { y: 20, opacity: 0, stagger: .12, duration: 1, scrollTrigger: { trigger: '.date', start: 'top 70%' } });
gsap.from('.count div', { y: 30, opacity: 0, stagger: .08, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.count', start: 'top 92%' } });

// the hall: flat plan → scan line → tilt into 3D → zones lift apart → beam
gsap.set(plan, { '--rx': '0deg', '--rz': '0deg', '--ex': 0, '--sc': matchMedia('(max-width:640px)').matches ? .9 : 1 });
gsap.set('.zone', { clipPath: 'inset(0 100% 0 0)' });
gsap.set(labelsBox, { opacity: 0 });
var intro = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' }, onUpdate: placeLabels, onComplete: function () {
  plan.classList.add('ready');                     // enables smooth lift transitions + the GPU float
  if (!current) select('shambho', false);
  placeLabels();
} });
intro
  .fromTo('.scan', { left: '0%', opacity: 1 }, { left: '100%', duration: 1.3, ease: 'none' }, 0)
  .to('.zone', { clipPath: 'inset(0 0% 0 0)', duration: 1.3, ease: 'none' }, 0)
  .to('.scan', { opacity: 0, duration: .25 }, 1.25)
  .to(plan, { '--rx': '56deg', '--rz': '-30deg', '--sc': matchMedia('(max-width:640px)').matches ? .96 : 1, duration: 1.3 }, 1.2)
  .to(plan, { '--ex': 1, duration: 1.2, ease: 'power3.out' }, 2.2)
  .to(labelsBox, { opacity: 1, duration: .6 }, 2.8)
  .add(function () { gsap.set('.zone', { clearProps: 'clipPath' }); }, 3.4);
ScrollTrigger.create({ trigger: '#hallWrap', start: 'top 72%', once: true, onEnter: function () { intro.play(); } });
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  var tilt = $('#tilt'), tz = gsap.quickTo(tilt, 'rotationZ', { duration: .8, ease: 'power3' }), tx = gsap.quickTo(tilt, 'rotationX', { duration: .8, ease: 'power3' });
  $('#hallWrap').addEventListener('pointermove', function (e) {
    if (!plan.classList.contains('ready')) return;
    var b = this.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - .5, py = (e.clientY - b.top) / b.height - .5;
    tz(px * 10); tx(-py * 6); followLabels(900);
  });
  $('#hallWrap').addEventListener('pointerleave', function () { tz(0); tx(0); followLabels(900); });
}
// safety: if the intro never gets to run (e.g. a stalled tab), show the finished hall
setTimeout(function () { if (intro.progress() === 0 && $('#hallWrap').getBoundingClientRect().top < innerHeight) intro.progress(1); }, 6000);

gsap.from('.zones-head > *', { y: 24, opacity: 0, stagger: .1, duration: 1, scrollTrigger: { trigger: '.zones', start: 'top 75%' } });
gsap.from('.chip', { y: 16, opacity: 0, stagger: .06, duration: .6, ease: 'power2.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '#zoneChips', start: 'top 92%' } });
gsap.from('.steps li', { y: 40, opacity: 0, stagger: .12, duration: .9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.steps', start: 'top 85%' } });
gsap.from('.closing h2', { opacity: 0, letterSpacing: '.2em', duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: '.closing', start: 'top 80%' } });
addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
