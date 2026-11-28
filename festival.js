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

/* ================= PETAL STAGE (moved from the guest pass) =================
   Mouse: hover/drag brushes. Touch: sideways swipes brush; vertical swipes
   scroll (touch-action: pan-y). ~25% of the date uncovered → the rest blow
   away, a ring settles clear of the text, a few drift down the sides. */
(function () {
  var stage = $('#petalStage'), layer = $('#petalLayer'), card = $('#dateCard'), hint = $('#petalHint'), skip = $('#petalSkip');
  var SRC = ['lotus-white', 'lotus-ice', 'lotus-blue', 'lotus-deep', 'lavender', 'marigold', 'lotus-ice', 'lotus-white'].map(function (n) { return 'media/petals/' + n + '.svg'; });
  var W = 0, H = 0, St = {}, petals = [], cells = [], keepers = [], triggered = false, pending = false, enabled = false, down = false;
  var brushR = function () { return W < 500 ? 50 : 66; };
  function place(p) { p.el.style.transform = 'translate(' + (p.x - p.w / 2) + 'px,' + (p.y - p.h / 2) + 'px) rotate(' + p.rot + 'deg)'; }
  function add(x, y, size) {
    var img = document.createElement('img'); img.className = 'petal'; img.src = pick(SRC); img.alt = ''; img.draggable = false;
    var p = { el: img, x: x, y: y, w: size * .66, h: size, rot: rand(0, 360), r: size * .42 };
    img.style.width = p.w + 'px'; img.style.height = p.h + 'px'; place(p); layer.appendChild(img); petals.push(p);
  }
  function textBox() {
    var sr = stage.getBoundingClientRect(), box = null;
    $$('.day, .month, .meta', card).forEach(function (el) {
      var r = el.getBoundingClientRect(), b = { l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top };
      box = box ? { l: Math.min(box.l, b.l), t: Math.min(box.t, b.t), r: Math.max(box.r, b.r), b: Math.max(box.b, b.b) } : b;
    });
    return box || { l: W * .3, t: H * .3, r: W * .7, b: H * .7 };
  }
  function build() {
    W = stage.clientWidth; H = stage.clientHeight;
    var tb = textBox();
    St.cx = (tb.l + tb.r) / 2; St.cy = (tb.t + tb.b) / 2;
    St.a = Math.min(W * .47, (tb.r - tb.l) / 2 + 60); St.b = Math.min(H * .47, (tb.b - tb.t) / 2 + 40);
    layer.innerHTML = ''; petals = []; keepers = [];
    if (!MOTION) { reveal(); return; }
    var et = function (x, y) { return Math.hypot((x - St.cx) / St.a, (y - St.cy) / St.b); };
    var step = W < 500 ? 22 : 28, gx, gy;
    for (gy = St.cy - St.b - step; gy <= St.cy + St.b + step; gy += step)
      for (gx = St.cx - St.a - step; gx <= St.cx + St.a + step; gx += step) {
        var x = gx + rand(-step / 2, step / 2), y = gy + rand(-step / 2, step / 2), t = et(x, y);
        if (t > 1.18) continue; if (t > .92 && Math.random() < (t - .92) / .3) continue;
        add(x, y, t < .72 ? rand(52, 82) : rand(34, 58));
      }
    var n = Math.round(St.a * St.b * 4 / 1500);
    for (var i = 0; i < n; i++) { var fx, fy, tries = 0; do { fx = rand(St.cx - St.a, St.cx + St.a); fy = rand(St.cy - St.b, St.cy + St.b); } while (++tries < 12 && et(fx, fy) > .92); add(fx, fy, rand(26, 44)); }
    for (i = 0; i < 16; i++) { var an = rand(0, Math.PI * 2), sp = rand(1.15, 1.6); add(St.cx + Math.cos(an) * St.a * sp, St.cy + Math.sin(an) * St.b * sp, rand(26, 46)); }
    cells = [];
    for (var cy = tb.t + 12; cy < tb.b; cy += 26) for (var cx = tb.l + 12; cx < tb.r; cx += 26) cells.push([cx, cy]);
  }
  function coverage() {
    pending = false; if (triggered || !cells.length) return;
    var covered = 0;
    for (var k = 0; k < cells.length; k++) for (var i = 0; i < petals.length; i++) {
      var dx = cells[k][0] - petals[i].x, dy = cells[k][1] - petals[i].y;
      if (dx * dx + dy * dy < petals[i].r * petals[i].r) { covered++; break; }
    }
    if (1 - covered / cells.length >= .25) blowAway();
  }
  function brush(e) {
    if (triggered) return;
    var r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, R = brushR();
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i], dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d < R) {
        if (d < .01) { var a = rand(0, Math.PI * 2); dx = Math.cos(a); dy = Math.sin(a); d = 1; }
        p.x = Math.max(-30, Math.min(W + 30, x + dx / d * (R + 12))); p.y = Math.max(-30, Math.min(H + 30, y + dy / d * (R + 12)));
        p.rot += rand(-40, 40); p.el.classList.add('is-nudged'); place(p);
      }
    }
    if (!pending) { pending = true; requestAnimationFrame(coverage); }
  }
  function reveal() { card.classList.add('is-revealed'); hint.classList.add('is-hidden'); skip.classList.add('is-hidden'); skip.tabIndex = -1; skip.setAttribute('aria-hidden', 'true'); }
  function ringPos(k) {
    var tb = textBox(), cx = (tb.l + tb.r) / 2, cy = (tb.t + tb.b) / 2, c = Math.cos(k.ang), s = Math.sin(k.ang), m = k.p.h / 2 + 8;
    var hits = function (x, y) { return x > tb.l - m && x < tb.r + m && y > tb.t - m && y < tb.b + m; };
    var R = 10, x = cx, y = cy;
    while (R < 2000) { x = cx + c * R; y = cy + s * R; if (!hits(x, y)) break; R += 6; }
    R += k.gap; x = cx + c * R; y = cy + s * R;
    var pad = k.p.h / 2; x = Math.max(pad, Math.min(W - pad, x)); y = Math.max(pad, Math.min(H - pad, y));
    return hits(x, y) ? null : { x: x, y: y };
  }
  function blowAway() {
    if (triggered) return; triggered = true; down = false; layer.classList.add('petals-live');
    var cx = W / 2, cy = H / 2, order = petals.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
    var keepIdx = order.slice(0, Math.min(Math.round(rand(10, 13)), petals.length));
    petals.forEach(function (p, i) {
      var k = keepIdx.indexOf(i), nx, ny, spin; p.el.classList.remove('is-nudged');
      if (k > -1) {
        var kp = { p: p, ang: k / keepIdx.length * Math.PI * 2 + rand(-.22, .22), gap: rand(2, 22), spin: rand(60, 240) * (Math.random() < .5 ? -1 : 1) };
        var pos = ringPos(kp);
        if (pos) { keepers.push(kp); nx = pos.x; ny = pos.y; spin = kp.spin; p.rot += spin; p.el.classList.add('is-flying'); } else k = -1;
      }
      if (k === -1) {
        var an = Math.atan2(p.y - cy, p.x - cx) + rand(-.25, .25), tx = Math.cos(an), ty = Math.sin(an);
        var ex = tx > 0 ? (W - cx) / tx : tx < 0 ? -cx / tx : Infinity, ey = ty > 0 ? (H - cy) / ty : ty < 0 ? -cy / ty : Infinity;
        var dist = Math.min(ex, ey) + p.h + rand(60, 220);
        nx = cx + tx * dist; ny = cy + ty * dist; spin = rand(180, 640) * (Math.random() < .5 ? -1 : 1); p.rot += spin; p.el.classList.add('is-gone');
      }
      p.x = nx; p.y = ny; p.el.style.transitionDelay = rand(0, .22) + 's';
      requestAnimationFrame(function () { place(p); });
    });
    reveal(); stage.classList.remove('live');
    setTimeout(drift, 900);
    setTimeout(function () { layer.classList.remove('petals-live'); petals = petals.filter(function (p) { if (p.el.classList.contains('is-gone')) { p.el.remove(); return false; } return true; }); }, 2200);
  }
  function drift() {
    for (var i = 0, n = Math.round(rand(4, 6)); i < n; i++) {
      var img = document.createElement('img'), s = rand(28, 50);
      img.className = 'petal petal--drift'; img.src = pick(SRC); img.alt = ''; img.draggable = false;
      img.style.width = s * .66 + 'px'; img.style.height = s + 'px';
      img.style.left = (i % 2 ? rand(.02, .14) : rand(.86, .97)) * W + 'px';      // side lanes, never across the date
      img.style.setProperty('--fall', (H + 160) + 'px'); img.style.setProperty('--sway', rand(-18, 18) + 'px');
      img.style.setProperty('--spin', rand(160, 520) * (Math.random() < .5 ? -1 : 1) + 'deg');
      img.style.animationDuration = rand(11, 19) + 's'; img.style.animationDelay = rand(0, 6) + 's';
      layer.appendChild(img);
    }
  }
  skip.addEventListener('click', blowAway);
  stage.style.touchAction = 'pan-y';
  var inView = false, settle;
  function enable() { if (enabled || triggered) return; enabled = true; stage.classList.add('live'); layer.classList.add('petals-live'); }
  function disable() { enabled = false; down = false; stage.classList.remove('live'); if (!triggered) layer.classList.remove('petals-live'); }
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
      if (stage.clientWidth === lastW && triggered) return; lastW = stage.clientWidth;
      if (!triggered) { build(); return; }
      W = stage.clientWidth; H = stage.clientHeight;
      keepers.forEach(function (k) { var pos = ringPos(k); if (!pos) { k.p.el.style.opacity = 0; return; } k.p.el.style.opacity = ''; k.p.x = pos.x; k.p.y = pos.y; place(k.p); });
    }, 200);
  });
  // build once fonts have settled so the petals cover the real text size
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { lastW = stage.clientWidth; build(); });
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
  if (id === 'shambho') {
    body = '<circle class="fill" cx="' + CX + '" cy="' + CY + '" r="' + R_CIRCLE + '" fill="' + c + '" fill-opacity=".2" stroke="' + c + '" stroke-width="1.4"/>' +
      arcs(14, 66, 7.4, c, '2.2 1.6') +
      '<circle cx="' + CX + '" cy="' + CY + '" r="6" fill="#d9c6ff" stroke="#fff" stroke-width=".8"/>';
  } else {
    var rect = id === 'shankara' ? [60, 3, CX - 60, 159] : id === 'sadashiv' ? [CX, 3, 322 - CX, 159] : [325, 3, 56, 159];
    var mask = id === 'samba' ? '' : '<mask id="m-' + id + '" maskUnits="userSpaceOnUse"><rect x="0" y="0" width="384" height="165" fill="#fff"/><circle cx="' + CX + '" cy="' + CY + '" r="' + (R_CIRCLE + 3) + '" fill="#000"/></mask>';
    var clip = '<clipPath id="c-' + id + '"><rect x="' + rect[0] + '" y="' + rect[1] + '" width="' + rect[2] + '" height="' + rect[3] + '"/></clipPath>';
    var mats = id === 'samba' ? arcs(126, 198, 6.5, c, '2.2 1.6') : arcs(78, 152, 7, c, '2.2 1.6');
    body = '<defs>' + mask + clip + '</defs><g' + (mask ? ' mask="url(#m-' + id + ')"' : '') + ' clip-path="url(#c-' + id + ')">' +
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
var hallVisible = true;
new IntersectionObserver(function (en) { hallVisible = en[0].isIntersecting; }).observe($('#hallWrap'));
(function loop() { requestAnimationFrame(loop); if (hallVisible) placeLabels(); })();
addEventListener('resize', placeLabels);

/* ================= WITHOUT MOTION: the exploded hall, static ================= */
if (!MOTION) { select('shambho', false); placeLabels(); return; }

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
var intro = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' }, onComplete: function () {
  if (!current) select('shambho', false);
  // gentle breathing float on each plane
  ['samba', 'sadashiv', 'shankara', 'shambho'].forEach(function (id, i) {
    gsap.to(['.zone[data-zone="' + id + '"]', '.anchor.z-' + id], { '--bob': 5, duration: 2.4 + i * .4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * .3 });
  });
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
// safety: if the intro never gets to run (e.g. a stalled tab), show the finished hall
setTimeout(function () { if (intro.progress() === 0 && $('#hallWrap').getBoundingClientRect().top < innerHeight) intro.progress(1); }, 6000);

gsap.from('.zones-head > *', { y: 24, opacity: 0, stagger: .1, duration: 1, scrollTrigger: { trigger: '.zones', start: 'top 75%' } });
gsap.from('.chip', { y: 16, opacity: 0, stagger: .06, duration: .6, ease: 'power2.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '#zoneChips', start: 'top 92%' } });
gsap.from('.steps li', { y: 40, opacity: 0, stagger: .12, duration: .9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.steps', start: 'top 85%' } });
gsap.from('.closing h2', { opacity: 0, letterSpacing: '.2em', duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: '.closing', start: 'top 80%' } });
addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
