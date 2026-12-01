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
if (window.gsap) root.classList.add('has-gsap');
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
$$('[data-wd]').forEach(function (e) { e.textContent = wd; });
$$('[data-dm]').forEach(function (e) { e.textContent = dayN + ' ' + mon; });
$$('[data-range]').forEach(function (e) { e.textContent = range; });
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
  var rt; size(); addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 200); });
  var running = false;
  new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis && !running) { running = true; requestAnimationFrame(draw); } }).observe(canvas);
  function draw(t) {
    if (!vis) { running = false; return; }                 // loop stops off screen; restarts when visible
    requestAnimationFrame(draw);
    x.clearRect(0, 0, W, H);
    pts.forEach(function (s) { s.y -= s.v; if (s.y < -10) { s.y = H + 10; s.x = Math.random() * W; }
      x.globalAlpha = .25 + .75 * Math.abs(Math.sin(t / 1600 + s.p)); x.fillStyle = s.c; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); });
    x.globalAlpha = 1;
  }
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
  var WEIGHT = [0, 1, 0, 1, 2, 3, 0, 1, 2, 0, 1, 5];      // white / ice / blue, ~1 in 12 gold, no lilac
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
  function reveal() {
    var hadFocus = document.activeElement === skip;
    card.classList.add('is-revealed'); document.documentElement.classList.add('date-revealed'); hint.classList.add('is-hidden'); skip.classList.add('is-hidden'); skip.tabIndex = -1; skip.setAttribute('aria-hidden', 'true');
    if (hadFocus) { card.tabIndex = -1; card.focus({ preventScroll: true }); }
  }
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
  new IntersectionObserver(function (en) { inView = en[0].intersectionRatio >= .6; inView ? later() : disable(); }, { threshold: [0, .5, .6, .8, 1] }).observe(stage);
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
var each = function (z) { return z.group ? Math.round(z.group / 5) : z.price; };   // per person in a group of 5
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
      '<circle class="stage-ring" cx="' + CX + '" cy="' + CY + '" r="11" fill="none" stroke="#f2cf8c" stroke-width="1" stroke-dasharray="2 2"/>' +
      '<circle class="stage-dot" cx="' + CX + '" cy="' + CY + '" r="7.5" fill="#f2cf8c" fill-opacity=".9" stroke="#fff6e0" stroke-width=".8"/>';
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
var ANCHOR = { shankara: [24, 6], shambho: [52.6, 2], sadashiv: [70, 98], samba: [93, 4] };
var anchors = {}, labels = {};
Object.keys(ANCHOR).forEach(function (id) {
  var a = document.createElement('div'); a.className = 'layer anchor z-' + id;
  a.style.cssText = 'inset:auto;left:' + ANCHOR[id][0] + '%;top:' + ANCHOR[id][1] + '%;width:1px;height:1px';   // inset first, or it resets left/top
  $('#spin').appendChild(a); anchors[id] = a;
  var l = document.createElement('span'); l.innerHTML = esc(ZONES[id].name) + '<em>' + rupee(each(ZONES[id])) + '</em>'; l.style.setProperty('--c', ZONES[id].color);
  labelsBox.appendChild(l); labels[id] = l;
});
var stageL = document.createElement('span'); stageL.className = 'stage-label'; stageL.textContent = 'Centre stage';
labelsBox.appendChild(stageL);
function placeStage() {
  var dot = $('.zone[data-zone="shambho"] .stage-dot'); if (!dot) return;
  var box = labelsBox.getBoundingClientRect(), r = dot.getBoundingClientRect();
  stageL.style.left = (r.left + r.width / 2 - box.left) + 'px'; stageL.style.top = (r.bottom - box.top + 6) + 'px';
}
function placeLabels() {
  var box = labelsBox.getBoundingClientRect(), placed = [];
  // highest planes first, so lower labels move out of their way
  ['shambho', 'shankara', 'sadashiv', 'samba'].forEach(function (id) {
    var r = anchors[id].getBoundingClientRect(), el = labels[id], w = el.offsetWidth, hgt = el.offsetHeight;
    var x = r.left - box.left, y = r.top - box.top - 8;
    var minX = w / 2 + 6, maxX = box.width - w / 2 - 6;
    x = Math.max(minX, Math.min(maxX, x));                              // keep inside the hall
    // the raised Shambho circle is an obstacle for the other labels
    var disc = $('.zone[data-zone="shambho"] .fill').getBoundingClientRect();
    var d = { l: disc.left - box.left - 6, r: disc.right - box.left + 6, t: disc.top - box.top - 4, b: disc.bottom - box.top + 4 };
    var onDisc = function () { return id !== 'shambho' && x + w / 2 > d.l && x - w / 2 < d.r && y > d.t && y - hgt < d.b; };
    var onLabel = function () { return placed.some(function (p) { return Math.abs(p.x - x) < (p.w + w) / 2 + 6 && Math.abs(p.y - y) < hgt + 4; }); };
    var dir = x < (d.l + d.r) / 2 ? -1 : 1;
    var up = id !== 'shambho' && r.top - box.top < (d.t + d.b) / 2 && d.t - hgt > 0;
    for (var k = 0; k < 40 && (onDisc() || onLabel()); k++) {
      var nx = x + dir * 10;
      if (nx >= minX && nx <= maxX) x = nx;                             // slide sideways away from the circle first
      else y += up ? -8 : 8;                                            // no room at the edge: step away from the circle (up for zones behind it, e.g. Samba)
    }
    placed.push({ x: x, y: y, w: w });
    el.style.left = x + 'px'; el.style.top = y + 'px';
  });
  placeStage();
}

// chips (accessible radio group) — the 3D hall itself is decorative
chipsBox.innerHTML = F.zones.map(function (z) {
  return '<button type="button" class="chip" role="radio" aria-checked="false" tabindex="' + (z.id === 'shambho' ? 0 : -1) + '" data-zone="' + z.id + '" style="--c:' + z.color + '"><i></i>' + esc(z.name) + ' <small>' + rupee(each(z)) + '</small></button>';
}).join('');
panel.classList.add('empty');
panel.innerHTML = '<p>Tap a zone in the hall, or pick one above, to see its place, price and seats.</p>';

var current = null, restored = null;
try { restored = sessionStorage.getItem('iy-zone'); if (!ZONES[restored]) restored = null; } catch (err) { /* ignore */ }
function select(id, fromUser) {
  if (fromUser && typeof IY !== 'undefined') IY.once('zone_view', id);
  var z = ZONES[id]; if (!z) return;
  current = id;
  try { sessionStorage.setItem('iy-zone', id); } catch (err) { /* private mode: fine */ }
  plan.classList.add('has-pick');
  $$('.zone', plan).forEach(function (svg) {
    var on = svg.dataset.zone === id; svg.classList.toggle('on', on);
    // only the picked zone lifts (Shankara and Sadashiv share a base level, but lift on their own)
    var lift = on ? 44 : 0;
    svg.style.setProperty('--lift', lift); anchors[svg.dataset.zone].style.setProperty('--lift', lift);
  });
  Object.keys(labels).forEach(function (k) { labels[k].classList.toggle('on', k === id); labels[k].classList.toggle('dim', k !== id); });
  $$('.chip', chipsBox).forEach(function (c) { var on = c.dataset.zone === id; c.setAttribute('aria-checked', String(on)); c.tabIndex = on ? 0 : -1; });
  plan.style.setProperty('--zb', id === 'shambho' ? 174 : 130);
  followLabels(800);
  panel.classList.remove('empty');
  panel.style.setProperty('--zone', z.color);
  document.documentElement.style.setProperty('--zone', z.color);
  panel.innerHTML =
    '<div><div class="zp-name">' + esc(z.name) + '</div>' + (z.meaning ? '<div class="zp-tier">' + esc(z.meaning) + '</div>' : '') + '</div>' +
    '<div class="zp-price"><b>' + rupee(each(z)) + '</b><small>per person, group of 5</small></div>' +
    '<div class="zp-facts">' + (z.group ? '<span>Group of 5 · ' + rupee(z.group) + (z.price * 5 > z.group ? ' <em>save ' + rupee(z.price * 5 - z.group) + '</em>' : '') + '</span>' : '') + '<span>Single ticket · ' + rupee(z.price) + '</span></div>' +
    '<div class="zp-cta"><a class="btn primary" id="bookBtn" href="' + bookUrl(id) + '">Book ' + esc(z.name) + ' →</a></div>';
  $('#bookBtn').addEventListener('click', function (e) { e.preventDefault(); leave(id); });
  updateBar(z); document.dispatchEvent(new Event('zonepicked'));
  if (fromUser && MOTION) gsap.fromTo(panel, { y: 12, opacity: .4 }, { y: 0, opacity: 1, duration: .45, ease: 'power2.out', clearProps: 'transform,opacity' });
}
function bookUrl(id) {
  return IY.ticketLink(F.ticketsUrl, id);            // SortMyScene tickets page (same page for every zone; carries the source tags)
}

/* ---------- interest tracker (anonymous) ----------
   Sends a tiny ping to /track/ when a guest looks at a zone, opens the booking popup,
   taps "Continue · I'm coming" (→ SortMyScene) or taps WhatsApp help. No names, numbers or IPs:
   just the action, the zone, where they came from (?utm_source=… or the referring site) and a
   random per-phone id so each person is counted once. Live numbers: /track/stats.php?key=… */
var IY = window.IY || { once: function () {}, send: function () {}, ticketLink: function (u) { return u; } };   // see track.js
var lastFocus = null, leavingId = null;
function leave(id) {
  leavingId = id; wentOn = false; IY.once('book_open', id);
  var z = ZONES[id], ov = $('#leaving');
  ov.style.setProperty('--zone', z.color);
  $('#leavingZone').textContent = z.name;
  $('#leavingTicket').textContent = '“' + z.ticket + '”';
  $('#leavingGo').href = bookUrl(id);
  lastFocus = document.activeElement;
  ov.classList.add('on');
  setTimeout(function () { $('#leavingGo').focus(); }, 60);
}
var wentOn = false;
function closeLeave() { if (!$('#leaving').classList.contains('on')) return; if (leavingId && !wentOn) IY.send('book_close', leavingId); $('#leaving').classList.remove('on'); if (lastFocus) lastFocus.focus(); }
$('#leavingX').addEventListener('click', closeLeave);
$('#leavingGo').addEventListener('click', function () { if (leavingId) { wentOn = true; IY.once('continue', leavingId); } });
$('#leaving').addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closeLeave();
  if (e.key === 'Tab') { var a = $('#leavingGo'), b = $('#leavingX'); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); } }
});
$('#leaving').addEventListener('click', function (e) { if (e.target === this) closeLeave(); });
// coming back with the browser's back button: hide the overlay again
addEventListener('pageshow', function () { $('#leaving').classList.remove('on'); });

// sticky booking bar (phones): mirrors the selected zone
function updateBar(z) {
  $('#bookBar').style.setProperty('--zone', z.color);
  $('#bbName').textContent = z.name; $('#bbPrice').textContent = rupee(each(z)) + ' each · group of 5';
}
$('#bbBtn').addEventListener('click', function (e) { if (current) { e.preventDefault(); leave(current); } });
(function () {
  var bar = $('#bookBar'), hero = $('.hero'), closing = $('.closing'), top = $('.topbar'), heroOut = false, closingIn = false, panelIn = false;
  function upd() {
    bar.classList.toggle('on', heroOut && !closingIn && !panelIn && !!current);
    bar.setAttribute('aria-hidden', String(!bar.classList.contains('on')));
    top.classList.toggle('scrolled', heroOut);
  }
  new IntersectionObserver(function (e) { heroOut = !e[0].isIntersecting; upd(); }, { rootMargin: '-40% 0px 0px 0px' }).observe(hero);
  new IntersectionObserver(function (e) { closingIn = e[0].isIntersecting; upd(); }).observe(closing);
  new IntersectionObserver(function (e) { panelIn = e[0].isIntersecting; upd(); }, { threshold: .35 }).observe(panel);
  document.addEventListener('zonepicked', upd);
})();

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
/* ---------- collapsible "Adjust view" strip ---------- */
(function () {
  var t = $('#toolsToggle'), body = $('#hallTools');
  t.addEventListener('click', function () {
    var open = t.getAttribute('aria-expanded') !== 'true';
    t.setAttribute('aria-expanded', String(open)); body.hidden = !open;
  });
})();

/* ---------- view controls: rotate (azimuth + elevation), move (pan), zoom ----------
   azimuth spins the floor on its own axis (#spin); elevation, pan and zoom act
   on the camera wrapper (#tilt). Plain transforms, no inherited variables. */
(function () {
  var spin = $('#spin'), tiltEl = $('#tilt'), wrap = $('#hallWrap'), bar = $('#hallControls');
  var V = { az: 0, el: 0, x: 0, y: 0, s: 1 }, mode = 'rotate';
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var idleT = 0;
  function armIdle() { clearTimeout(idleT); if (mode === 'move') idleT = setTimeout(function () { setMode('rotate'); }, 5000); }
  function apply(instant) {
    var d = instant ? 0 : .6;
    V.el = lim(V.el, -24, 22); V.s = lim(V.s, .7, 1.9);
    var maxPan = wrap.clientWidth * .45 * V.s; V.x = lim(V.x, -maxPan, maxPan); V.y = lim(V.y, -wrap.clientHeight * .4, wrap.clientHeight * .4);
    if (window.gsap) {
      gsap.to(spin, { rotationZ: V.az, duration: d, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(tiltEl, { rotationX: V.el, x: V.x, y: V.y, scale: V.s, duration: d, ease: 'power3.out', overwrite: 'auto' });
    } else {
      spin.style.transform = 'rotateZ(' + V.az + 'deg)';
      tiltEl.style.transform = 'translate(' + V.x + 'px,' + V.y + 'px) rotateX(' + V.el + 'deg) scale(' + V.s + ')';
    }
    followLabels(d * 1000 + 120);
  }
  /* slow constant turn of the hall so guests see every zone from every side.
     Pauses while someone drags, zooms or uses the controls, and resumes 4 s later. */
  var autoOn = !reduce, autoPaused = false, autoResume = 0, lastT = 0, hallInView = false;
  new IntersectionObserver(function (e) { hallInView = e[0].isIntersecting; }).observe(wrap);
  function pauseAuto() { autoPaused = true; clearTimeout(autoResume); autoResume = setTimeout(function () { autoPaused = false; }, 4000); }
  function autoTick(t) {
    requestAnimationFrame(autoTick);
    var dt = lastT ? Math.min(t - lastT, 50) : 0; lastT = t;
    if (!autoOn || autoPaused || drag || !hallInView || !plan.classList.contains('ready')) return;
    V.az += dt * 0.004;                              // 4 degrees a second: one full turn every 90 s
    gsap.set(spin, { rotationZ: V.az });
    placeLabels();
  }
  requestAnimationFrame(autoTick);
  ['pointerdown', 'wheel', 'keydown'].forEach(function (ev) { wrap.addEventListener(ev, pauseAuto, { passive: true }); });
  bar.addEventListener('click', pauseAuto);
  function setMode(m) {
    mode = m;
    $$('[data-mode]', bar).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === m)); });
    wrap.style.touchAction = m === 'move' ? 'none' : 'pan-y';     // Move mode takes the whole gesture
    wrap.classList.toggle('moving', m === 'move');
    armIdle();
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { setMode(b.dataset.mode); return; }
    var act = b.dataset.act;
    if (act === 'left') V.az -= 30; else if (act === 'right') V.az += 30;
    else if (act === 'up') V.el -= 8; else if (act === 'down') V.el += 8;
    else if (act === 'in') V.s *= 1.18; else if (act === 'out') V.s /= 1.18;
    else if (act === 'reset') V = { az: 0, el: 0, x: 0, y: 0, s: 1 };
    apply(reduce);
  });
  // dragging: a press that moves more than 6px is a drag (it doesn't select a zone)
  var drag = null, suppressClick = false;
  wrap.style.touchAction = 'pan-y';
  wrap.addEventListener('pointerdown', function (e) {
    if (!plan.classList.contains('ready') || e.button > 0 && e.button !== 2) return;
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, pan: mode === 'move' || e.shiftKey || e.button === 2, moved: false, id: e.pointerId };
  });
  wrap.addEventListener('contextmenu', function (e) { if (drag) e.preventDefault(); });
  addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
    if (!drag.moved) { drag.moved = true; wrap.classList.add('dragging'); try { wrap.setPointerCapture(e.pointerId); } catch (err) {} }
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) { V.x += dx; V.y += dy; armIdle(); } else { V.az += dx * .45; V.el += dy * .25; }
    apply(true);
  });
  function end() { if (drag && drag.moved) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 0); } drag = null; wrap.classList.remove('dragging'); }
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  wrap.addEventListener('click', function (e) { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
  // trackpad pinch / Ctrl+wheel zooms the hall (plain wheel keeps scrolling the page)
  wrap.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault(); V.s *= Math.exp(-e.deltaY * .002); apply(true);
  }, { passive: false });
  addEventListener('keydown', function (e) {
    if (!bar.contains(document.activeElement) && document.activeElement !== wrap) return;
    var k = e.key;
    if (k === 'ArrowLeft') V.az -= 15; else if (k === 'ArrowRight') V.az += 15; else if (k === 'ArrowUp') V.el -= 5; else if (k === 'ArrowDown') V.el += 5;
    else if (k === '+' || k === '=') V.s *= 1.12; else if (k === '-') V.s /= 1.12; else return;
    e.preventDefault(); apply(reduce);
  });
})();

if (!MOTION) { select(restored || 'shambho', false); plan.classList.add('ready'); placeLabels(); return; }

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
gsap.fromTo('.hero-media img', { scale: 1.08, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.8, ease: 'power2.out' });
if (!document.querySelector('.hero--poster')) gsap.to('.hero-media img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
if (!document.querySelector('.hero--poster')) gsap.to('.hero-copy', { yPercent: -20, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '40% top', end: 'bottom top', scrub: true } });

// date + countdown
gsap.from('.date .kicker', { y: 20, opacity: 0, stagger: .12, duration: 1, scrollTrigger: { trigger: '.date', start: 'top 70%' } });
gsap.from('.count div', { y: 30, opacity: 0, stagger: .08, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.count', start: 'top 92%' } });

// the hall: flat plan → scan line → tilt into 3D → zones lift apart → beam
gsap.set(plan, { '--rx': '0deg', '--rz': '0deg', '--ex': 0, '--sc': matchMedia('(max-width:640px)').matches ? .9 : 1 });
gsap.set('.zone', { clipPath: 'inset(0 100% 0 0)' });
gsap.set(labelsBox, { opacity: 0 });
var intro = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' }, onUpdate: placeLabels, onComplete: function () {
  plan.classList.add('ready');                     // enables smooth lift transitions + the GPU float
  plan.style.removeProperty('--sc');               // let the CSS breakpoint own the scale from here on
  if (!current) select(restored || 'shambho', false);
  placeLabels();
} });
intro
  .fromTo('.scan', { left: '0%', opacity: 1 }, { left: '100%', duration: .9, ease: 'none' }, 0)
  .to('.zone', { clipPath: 'inset(0 0% 0 0)', duration: .9, ease: 'none' }, 0)
  .to('.scan', { opacity: 0, duration: .2 }, .85)
  .to(plan, { '--rx': '44deg', '--rz': '-30deg', '--sc': matchMedia('(max-width:640px)').matches ? .96 : 1, duration: .9 }, .75)
  .to(plan, { '--ex': 1, duration: .9, ease: 'power3.out' }, 1.45)
  .to(labelsBox, { opacity: 1, duration: .5 }, 1.9)
  .add(function () { gsap.set('.zone', { clearProps: 'clipPath' }); }, 2.4);
ScrollTrigger.create({ trigger: '#hallWrap', start: 'top 72%', once: true, onEnter: function () { intro.play(); } });

// safety: if the intro never gets to run (e.g. a stalled tab), show the finished hall
setTimeout(function () { if (intro.progress() === 0 && $('#hallWrap').getBoundingClientRect().top < innerHeight) intro.progress(1); }, 6000);

gsap.from('.zones-head > *', { y: 24, opacity: 0, stagger: .1, duration: 1, scrollTrigger: { trigger: '.zones', start: 'top 75%' } });
gsap.from('.chip', { y: 16, opacity: 0, stagger: .06, duration: .6, ease: 'power2.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '#zoneChips', start: 'top 92%' } });
gsap.from('.host-photo, .host-grid > div > *', { y: 30, opacity: 0, stagger: .1, duration: 1, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.host', start: 'top 78%' } });
// closing: fade and rise only (animating letter-spacing re-wraps the line and makes it jump)
gsap.from('.closing h2', { opacity: 0, y: 34, filter: 'blur(8px)', duration: 1.3, ease: 'power3.out', clearProps: 'filter,transform', scrollTrigger: { trigger: '.closing', start: 'top 80%' } });
gsap.from('.closing-when, .closing-venue, .closing .hero-cta, .closing-pass', { opacity: 0, y: 18, duration: .9, stagger: .1, ease: 'power2.out', delay: .25, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.closing', start: 'top 80%' } });
addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
