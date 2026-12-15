/* Immersive Yoga invitation — behaviour and motion.
   Order: content → countdown → calendar → sound → canvases → petal stage →
   gate → scroll choreography (only with GSAP and without reduced motion). */
(function () {
'use strict';

var E = window.EVENT;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var rand = function (a, b) { return a + Math.random() * (b - a); };
var pick = function (a) { return a[(Math.random() * a.length) | 0]; };
var NS = 'http://www.w3.org/2000/svg';
var root = document.documentElement;
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
var MOTION = !reduce && !!window.gsap && !!window.ScrollTrigger;
if (MOTION) root.classList.add('motion');

/* ================= PHOTOS ================= */
// a photo that fails (weak signal) is tried again; its description never shows inside the frame
$$('img[src]').forEach(function (im) {
  var src = im.getAttribute('src'), tries = 0, wait = [1500, 5000, 12000];
  var again = function () { im.src = src + '?r=' + (++tries); };
  var failed = function () {
    im.classList.add('img-off');
    if (tries < wait.length) setTimeout(again, wait[tries]);
    else addEventListener('online', again, { once: true });
  };
  im.addEventListener('error', failed);
  im.addEventListener('load', function () { im.classList.remove('img-off'); });
  if (im.loading !== 'lazy' && im.complete && !im.naturalWidth) failed();
});

/* ================= GUEST ================= */
var q = new URLSearchParams(location.search);
var rawName = (q.get('to') || q.get('name') || '').replace(/\s+/g, ' ').trim();
var nameChars = Array.from(rawName), named = nameChars.length > 40 ? nameChars.slice(0, 39).join('').trim() + '…' : rawName;
$$('[data-guest-pass]').forEach(function (el) { var t = el.classList.contains('t-name'); el.textContent = named || (t ? 'Our guest' : E.guestWhenNoName.pass); if (el.textContent.length > 11) el.classList.add('long'); });
if (!named) { var forEl = $('.pass .for'); if (forEl) { forEl.dataset.text = ''; forEl.textContent = ''; } var nm = $('.pass .name'); if (nm) { nm.textContent = 'You’re invited'; nm.classList.add('long'); } }
$$('[data-guest-letter]').forEach(function (el) { el.textContent = named || E.guestWhenNoName.letter; });
// emoji keep their own colours instead of turning into gold shapes
var EMOJI = /(\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}️‍]*)/u;
$$('[data-guest-pass]').forEach(function (el) {
  var parts = el.textContent.split(EMOJI); if (parts.length < 2) return;
  el.textContent = '';
  parts.forEach(function (t, i) {
    if (!t) return;
    if (i % 2) { var n = document.createElement('span'); n.className = 'emo'; n.textContent = t; el.appendChild(n); }
    else el.appendChild(document.createTextNode(t));
  });
});
// a name never breaks in the middle of a word: shrink until its longest word fits
function fitNames() {
  $$('[data-guest-pass]').forEach(function (el) {
    el.style.fontSize = ''; el.style.overflowWrap = 'normal';
    var px = parseFloat(getComputedStyle(el).fontSize);
    while (px > 19 && el.clientWidth && el.scrollWidth > el.clientWidth) { px -= 1; el.style.fontSize = px + 'px'; }
    el.style.overflowWrap = '';
  });
}
fitNames();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNames);
var fitW = innerWidth; addEventListener('resize', function () { if (innerWidth !== fitW) { fitW = innerWidth; fitNames(); } });
if (named) document.title = named + ', you’re invited — Immersive Yoga';

/* ================= DATES (shown in the event's own timezone) ================= */
var start = new Date(E.startISO), end = new Date(start.getTime() + E.durationMin * 60000);
var off = (function (iso) {
  var m = /([+-])(\d\d):?(\d\d)$/.exec(iso); if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
})(E.startISO);
var local = new Date(start.getTime() + off * 60000);
var M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
var D = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var hh = local.getUTCHours(), mm = local.getUTCMinutes();
var timeStr = ((hh % 12) || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (hh < 12 ? ' AM' : ' PM');
var dayN = local.getUTCDate(), monthS = M[local.getUTCMonth()], yearN = local.getUTCFullYear(), wd = D[local.getUTCDay()];
var hours = E.durationMin / 60;
var endL = new Date(local.getTime() + E.durationMin * 60000), eh = endL.getUTCHours(), em = endL.getUTCMinutes();
var endStr = ((eh % 12) || 12) + (em ? ':' + String(em).padStart(2, '0') : '') + (eh < 12 ? ' AM' : ' PM');
var rangeStr = (timeStr.slice(-2) === endStr.slice(-2) ? timeStr.slice(0, -3) : timeStr) + '–' + endStr;   // 6–9:30 PM
$$('[data-day]').forEach(function (e) { e.textContent = dayN; });
$$('[data-month]').forEach(function (e) { e.textContent = monthS; });
$$('[data-year]').forEach(function (e) { e.textContent = yearN; });
$$('[data-weekday]').forEach(function (e) { e.textContent = wd; });
$$('[data-time]').forEach(function (e) { e.textContent = rangeStr; });
$$('[data-chip]').forEach(function (e) { e.textContent = wd + ' · ' + dayN + ' ' + monthS + ' · ' + rangeStr; });
$$('[data-meta]').forEach(function (e) { e.textContent = wd + ' · ' + rangeStr + ' · Surat'; });
$$('[data-text]').forEach(function (e) { e.textContent = E[e.dataset.text]; });

/* ================= CONTENT ================= */
if (named) { var hl = $('.hero-line'); if (hl) hl.insertAdjacentHTML('beforebegin', '<p class="hero-for">' + esc(named) + ', your evening awaits</p>'); }
(function () {
  var h = $('#heroTitle'), t = h.textContent;
  h.setAttribute('aria-label', t);
  // letters animate one by one; each word stays unbreakable so lines never split mid-word
  h.innerHTML = t.split(' ').map(function (w) {
    return '<span class="word" aria-hidden="true">' + w.split('').map(function (c) { return '<span class="ch">' + esc(c) + '</span>'; }).join('') + '</span>';
  }).join(' ');
})();
$('#letterBody').innerHTML = E.letter.split(' ').map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' ');
$('#track').innerHTML = E.flow.map(function (f, i) {
  return '<article class="step"><figure><img data-src="media/' + f.img + '.webp" alt="" decoding="async"><span>' + (i + 1) + '</span></figure>' +
    '<div class="txt"><h3>' + esc(f.title) + '</h3><ul>' + f.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></article>';
}).join('');
var ICON = { pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>' };
var facts = [['Date', wd.slice(0, 3) + ', ' + dayN + ' ' + monthS.slice(0, 3)], ['Doors', E.doors], ['Journey', rangeStr]];
$('#facts').innerHTML = facts.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('');
$('#venue').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' + ICON.pin + '</svg><span>' + esc(E.venueName + ', ' + E.venueAddress.split(',')[0]) + '</span>';
// ticket number: stable per guest name
var seed = (function (str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; })((named || 'guest').toLowerCase());
var ticketNo = String(seed % 9000 + 1000);
$('#ticketNo').textContent = ticketNo;
// intention chips: tap one to press it onto the pass as a gold seal (remembered on this device)
(function () {
  var INT = ['Calm', 'Release', 'Energy', 'Clarity', 'Connection', 'Gratitude'];
  var ART = {
    Calm: '<path d="M3 9c3-2.5 6-2.5 9 0s6 2.5 9 0M3 14c3-2.5 6-2.5 9 0s6 2.5 9 0M7 19c1.7-1.2 3.3-1.2 5 0s3.3 1.2 5 0"/>',
    Release: '<path d="M19 4C10 4 6 9 6.5 16.5 14 17 19 13 19 4zM4 20l2.5-3.5M6.5 16.5C9 12.5 12 9.5 15 8"/>',
    Energy: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.100 2.100M16.6 16.6l2.100 2.100M18.7 5.3l-2.100 2.100M7.400 16.6l-2.100 2.100"/>',
    Clarity: '<path d="M12 3c.8 5.5 3.5 8.2 9 9-5.5.8-8.2 3.5-9 9-.8-5.5-3.5-8.2-9-9 5.5-.8 8.2-3.5 9-9z"/>',
    Connection: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',
    Gratitude: '<path d="M12 5c2.6 4 2.6 9 0 14-2.6-5-2.6-10 0-14zM12 19c-3.5-1.5-5.5-5-5.2-9.5M12 19c3.5-1.5 5.5-5 5.2-9.5M12 19c-4.5.3-8-1.7-9.5-6 1.6-.3 3-.1 4.5.5M12 19c4.5.3 8-1.7 9.5-6-1.6-.3-3-.1-4.5.5"/>'
  };
  var box = $('#intentChips'), stamp = $('#intentStamp'), note = $('#intentNote'), KEY = 'iy-intention';
  box.innerHTML = INT.map(function (t) { return '<button type="button" class="chip" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">' + ART[t] + '</svg>' + t + '</button>'; }).join('');
  function set(t, animate) {
    $$('.chip', box).forEach(function (c) { c.setAttribute('aria-pressed', String(c.textContent === t)); });
    stamp.hidden = !t;
    note.textContent = t ? t + ' is sealed on your pass. Tap it again to remove it.' : 'Choose one word to carry through the evening. It’s pressed onto your pass in gold.';
    stamp.innerHTML = t ? '<small>My intention</small><b>' + esc(t) + '</b>' : '';
    stamp.classList.remove('on');
    if (!t) return;
    // on phones the chips sit below the pass: bring the pass back into view, then press the seal
    var away = animate && stamp.getBoundingClientRect().top < 10;
    if (!away) { void stamp.offsetWidth; stamp.classList.add('on'); return; }
    stamp.style.visibility = 'hidden';
    var y = $('#ticket').getBoundingClientRect().top + scrollY - 40;
    if (lenis) lenis.scrollTo(y, { duration: .9 }); else scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(function () { stamp.style.visibility = ''; void stamp.offsetWidth; stamp.classList.add('on'); }, reduce ? 0 : 950);
  }
  box.addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    var t = c.getAttribute('aria-pressed') === 'true' ? '' : c.textContent;
    set(t, true);
    try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch (err) { /* storage blocked: still works for this visit */ }
  });
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (err) { /* ignore */ }
  if (saved && INT.indexOf(saved) > -1) set(saved, false); else set('', false);
})();
var BRING = {
  shoes: '<path d="M3 16.5c0-3 1-5.5 1.5-8 2 1.5 4 1.5 5.5 0l5.5 5c1.5 1 5.5.5 5.5 3.5v1.5H3z"/><path d="M11.5 10l-1.5 1.5M13.7 12l-1.5 1.5"/>',
  pouch: '<path d="M8 8c-3 2.5-4.5 5.5-4.5 8A4.5 4.5 0 0 0 8 20.5h8a4.5 4.5 0 0 0 4.5-4.5c0-2.5-1.5-5.5-4.5-8zM8 8L6.5 4h11L16 8zM8 8h8"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  wear: '<path d="M8.5 4L3.5 7l2 4L7.5 10v10h9V10l2 1 2-4-5-3c-1 2.5-6 2.5-7 0z"/>',
  water: '<path d="M10 3h4v3l1.5 2.5V19a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V8.5L10 6zM8.5 13h7"/>'
};
$('#bring').innerHTML = E.bring.map(function (b) { return '<li><i class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">' + BRING[b[0]] + '</svg></i><div><b>' + esc(b[1]) + '</b><span>' + esc(b[2]) + '</span></div></li>'; }).join('');
$('#map').href = E.mapUrl;
var festAbs = new URL(E.festivalUrl || '/', location.href).href;
$('#wa').href = 'https://wa.me/?text=' + encodeURIComponent('Join me at the Immersive Yoga Festival, Sat ' + dayN + ' ' + monthS.slice(0, 3) + ', Surat. Zones from ₹1,500: ' + festAbs + '?utm_source=pass&utm_medium=whatsapp&utm_campaign=referral');
// equaliser bars under the headset copy
$('#eq').innerHTML = Array.from({ length: 28 }, function () {
  return '<i style="animation-duration:' + rand(.9, 1.8).toFixed(2) + 's;animation-delay:-' + rand(0, 2).toFixed(2) + 's"></i>';
}).join('');

/* ---------- generated line art: mandalas and the closing lotus ---------- */
function petalPath(r0, r1, w) { // a petal pointing up from radius r0 to r1
  return 'M0 ' + (-r0) + 'C' + w + ' ' + (-(r0 + (r1 - r0) * .35)) + ' ' + (w * .55) + ' ' + (-(r0 + (r1 - r0) * .85)) + ' 0 ' + (-r1) +
    'C' + (-w * .55) + ' ' + (-(r0 + (r1 - r0) * .85)) + ' ' + (-w) + ' ' + (-(r0 + (r1 - r0) * .35)) + ' 0 ' + (-r0) + 'Z';
}
function mandala(svg, rings) {
  var out = '';
  rings.forEach(function (r) {
    if (r.circle) { out += '<circle r="' + r.circle + '" fill="none" stroke="currentColor" stroke-width="' + (r.sw || .4) + '" pathLength="1"' + (r.dash ? ' stroke-dasharray="' + r.dash + '"' : '') + '/>'; return; }
    for (var i = 0; i < r.n; i++) {
      out += '<path d="' + petalPath(r.r0, r.r1, r.w) + '" transform="rotate(' + (i * 360 / r.n + (r.off || 0)) + ')" fill="none" stroke="currentColor" stroke-width="' + (r.sw || .4) + '" pathLength="1"/>';
    }
  });
  svg.innerHTML = out;
}
mandala($('#mandala'), [
  { circle: 14, sw: .5 }, { n: 8, r0: 14, r1: 40, w: 11 }, { circle: 42 }, { n: 16, r0: 42, r1: 64, w: 8, off: 11.25 },
  { circle: 66, sw: .3 }, { n: 32, r0: 66, r1: 80, w: 4 }, { circle: 84, sw: .3, dash: '.004 .008' }, { n: 48, r0: 86, r1: 94, w: 2, off: 3.75 }, { circle: 97, sw: .3 }
]);
$$('.dmandala g').forEach(function (g) {
  mandala(g, [{ circle: 18, sw: .5 }, { n: 12, r0: 18, r1: 44, w: 9 }, { circle: 46, sw: .35 }, { n: 24, r0: 46, r1: 66, w: 6, off: 7.5 },
    { circle: 68, sw: .3, dash: '.004 .008' }, { n: 48, r0: 70, r1: 84, w: 3 }, { circle: 88, sw: .4 }, { n: 72, r0: 90, r1: 96, w: 1.6, off: 2.5 }, { circle: 98, sw: .3 }]);
});
mandala($('#ticketMandala'), [{ circle: 20 }, { n: 10, r0: 20, r1: 50, w: 12 }, { circle: 54 }, { n: 20, r0: 56, r1: 80, w: 7, off: 9 }, { circle: 84, dash: '.005 .01' }, { n: 40, r0: 86, r1: 96, w: 3 }]);
mandala($('#hostRing1'), [{ circle: 96, sw: .5 }, { n: 36, r0: 80, r1: 94, w: 4 }, { circle: 78, sw: .4, dash: '.006 .01' }]);
mandala($('#hostRing2'), [{ n: 12, r0: 50, r1: 92, w: 14 }, { circle: 48, sw: .5 }]);

var bloom = $('#bloom');
(function buildBloom() {
  var html = '<defs><radialGradient id="bloomGlow"><stop offset="0" stop-color="#2ca9fa" stop-opacity=".55"/><stop offset="1" stop-color="#2ca9fa" stop-opacity="0"/></radialGradient></defs>' +
    '<ellipse cx="0" cy="-40" rx="120" ry="90" fill="url(#bloomGlow)" class="bloom-glow"/>' +
    '<ellipse cx="0" cy="6" rx="105" ry="10" fill="none" stroke="#89c5f3" stroke-opacity=".35"/>' +
    '<ellipse cx="0" cy="6" rx="70" ry="6" fill="none" stroke="#89c5f3" stroke-opacity=".25"/>';
  var layers = [
    { angles: [-88, -66, -42, -20, 20, 42, 66, 88], L: 92, w: 30, fill: 'url(#gBloomOut)', op: .9 },
    { angles: [-54, -32, -12, 12, 32, 54], L: 106, w: 28, fill: 'url(#gPetal)', op: .95 },
    { angles: [-18, 0, 18], L: 116, w: 26, fill: 'url(#gBloomIn)', op: 1 }
  ];
  layers.forEach(function (ly, li) {
    ly.angles.forEach(function (a) {
      html += '<path class="petal-o" data-a="' + a + '" data-l="' + li + '" d="' + petalPath(0, ly.L, ly.w) + '" fill="' + ly.fill + '" fill-opacity="' + ly.op + '" stroke="#e8f4ff" stroke-opacity=".5" stroke-width=".8" transform="rotate(' + a + ')"/>';
    });
  });
  html += '<circle cx="0" cy="-8" r="5" fill="#f2cf8c"/>';
  bloom.innerHTML = html;
})();

/* ---------- toran: marigold garland with hanging bells ---------- */
(function () {
  var svg = $('#toran'); if (!svg) return;
  // one marigold: three rings of ruffled petals, drawn once and reused
  function ring(n, r, w, fill) { var s = ''; for (var i = 0; i < n; i++) s += '<ellipse cx="0" cy="' + (-r) + '" rx="' + w + '" ry="' + (w * 1.15) + '" transform="rotate(' + (i * 360 / n + n * 3) + ')" fill="' + fill + '"/>'; return s; }
  function bloom(id, c) { return '<g id="' + id + '"><circle r="7" fill="' + c[0] + '"/>' + ring(11, 6.6, 2.5, c[0]) + ring(9, 4.3, 2.2, c[1]) + ring(6, 2, 1.7, c[2]) + '</g>'; }
  var html = '<defs><linearGradient id="gBell" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f6526"/><stop offset=".45" stop-color="#ffe9b8"/><stop offset="1" stop-color="#9a6d2a"/></linearGradient>' +
    bloom('mariO', ['#b4470c', '#dd6a12', '#f58f25']) + bloom('mariY', ['#c67a0c', '#eda21c', '#ffc94d']) + '</defs>';
  function y(x) { var u = (x % 600) / 600; return 14 + Math.sin(u * Math.PI) * 46; }   // two swags, meeting at the seam
  var flower = function (id, x, y, s, r) { return '<use href="#' + id + '" transform="translate(' + x + ' ' + y.toFixed(1) + ') rotate(' + r + ') scale(' + s + ')"/>'; };
  [75, 225, 375, 525, 675, 825, 975, 1125].forEach(function (sx, k) {
    var top = y(sx), len = 30 + (k % 2) * 22, beads = '';
    for (var b = 14; b < len; b += 10) beads += flower(k % 2 ? 'mariY' : 'mariO', sx, top + b, .52, b * 7);
    html += '<g class="strand" style="animation-delay:-' + (k * .6).toFixed(1) + 's"><line x1="' + sx + '" y1="' + top + '" x2="' + sx + '" y2="' + (top + len) + '" stroke="#8f6526" stroke-width=".8"/>' + beads +
      '<path d="M' + (sx - 6) + ' ' + (top + len + 12) + 'c3-3 2-12 6-12s3 9 6 12z" fill="url(#gBell)"/><circle cx="' + sx + '" cy="' + (top + len + 13.4) + '" r="1.6" fill="#ffe9b8"/></g>';
  });
  for (var x = 4, n = 0; x < 1200; x += 12.5, n++) {
    if (n % 6 === 3) html += '<path d="M' + x + ' ' + (y(x) + 3).toFixed(1) + 'c-7 4-9 11-6 17 6-3 9-10 6-17zM' + x + ' ' + (y(x) + 3).toFixed(1) + 'c7 4 9 11 6 17-6-3-9-10-6-17z" fill="#2c6b45"/>';
    html += flower(n % 3 === 1 ? 'mariY' : 'mariO', x, y(x), 1, n * 37 % 360);
  }
  svg.innerHTML = html;
})();

/* ---------- divider breath waves ---------- */
var waves = $$('.divider .wave path');
function drawWaves(t) {
  var amp = 3 + 4 * (0.5 + 0.5 * Math.sin(t / 4000 * Math.PI * 2 / 2)); // 8s breath
  waves.forEach(function (p) {
    var d = 'M0 10';
    for (var x = 0; x <= 240; x += 6) d += ' L' + x + ' ' + (10 + Math.sin(x / 240 * Math.PI * 3 + t / 900) * amp * (x / 240)).toFixed(2);
    p.setAttribute('d', d);
  });
}
drawWaves(0);

/* ================= THE GUEST'S ZONE (?zone=) ================= */
(function () {
  var id = (q.get('zone') || '').toLowerCase(), z = E.zones && Object.prototype.hasOwnProperty.call(E.zones, id) ? E.zones[id] : null;
  if (E.festivalUrl && $('#festLink')) $('#festLink').href = E.festivalUrl;
  drawMap();
  if (!z) return;
  var tag = $('#zoneTag');
  tag.hidden = false; tag.style.setProperty('--c', z.color);
  // the whole ticket takes on the zone's colour
  var tk = $('#ticket'); tk.style.setProperty('--zc', z.color); tk.classList.add('zoned');
  tag.innerHTML = '<i></i><b>' + esc(z.name) + '</b><span>' + esc(z.tier) + '</span>';
  var gz = $('#gateZone'); if (gz) { gz.hidden = false; gz.style.setProperty('--c', z.color); gz.innerHTML = '<i></i><b>' + esc(z.name) + '</b>' + esc(z.tier); }
  var passCard = $('.pass'); if (passCard) passCard.style.setProperty('--zc', z.color);

  // mini hall map: the guest's zone lit; every zone in its mat colour when the link has no zone
  function drawMap() {
    var CX = 202, CY = 82.5, c = function (k) { return !z || k === id ? E.zones[k].color : '#2a3150'; }, o = z ? .85 : .6;
    var op = function (k) { return !z || k === id ? o : .6; };
    var rect = function (k, x, w) { return '<rect x="' + x + '" y="4" width="' + w + '" height="157" rx="5" fill="' + c(k) + '" fill-opacity="' + op(k) + '"/>'; };
    $('#miniMap svg').innerHTML = '<rect x="6" y="30" width="44" height="105" rx="5" fill="#1a1f3a"/>' +
      rect('shankara', 60, 141) + rect('sadashiv', 203, 119) + rect('samba', 327, 53) +
      '<circle cx="' + CX + '" cy="' + CY + '" r="75" fill="#0e1226"/><circle cx="' + CX + '" cy="' + CY + '" r="70" fill="' + c('shambho') + '" fill-opacity="' + op('shambho') + '"/>' +
      [22, 34, 46, 58].map(function (r) { return '<circle cx="' + CX + '" cy="' + CY + '" r="' + r + '" fill="none" stroke="#0e1226" stroke-opacity=".5" stroke-width="2.4"/>'; }).join('') +
      '<circle cx="' + CX + '" cy="' + CY + '" r="8" fill="#fff6dc"/>';
    $('#placeLabel').textContent = z ? 'Your place' : 'Four zones';
    $('#miniMapCap').innerHTML = z ? esc(z.where) + '<small>Mats ' + esc(z.codes) + '</small>' : 'Your zone is on your SortMyScene ticket';
  }
})();

(function () {
  var tk = $('#ticket'), sb = $('#sound'); if (!tk || !sb || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) { sb.classList.toggle('tucked', e[0].isIntersecting && innerWidth <= 760); }, { threshold: .15 }).observe($('#details'));   // the pass and everything under it
})();

// sound rings start from the glowing ear cup, wherever the crop puts it (28% / 37% of the photo)
(function () {
  var fig = $('#headset figure'), im = $('img', fig), rg = $('.rings', fig);
  function place() {
    var W = fig.clientWidth, H = fig.clientHeight, nw = im.naturalWidth || 1200, nh = im.naturalHeight || 1803, s = Math.max(W / nw, H / nh);
    var pos = getComputedStyle(im).objectPosition.split(' ').map(function (v) { return parseFloat(v) / 100; });
    rg.style.left = (W - nw * s) * pos[0] + nw * s * .285 + 'px'; rg.style.top = (H - nh * s) * pos[1] + nh * s * .373 + 'px';
  }
  im.addEventListener('load', place); addEventListener('resize', place); place();
})();

/* ================= COUNTDOWN (built once; digits update in place) ================= */
var countEl = $('#count'), cells = {};
countEl.innerHTML = [['days', 'days'], ['hours', 'hrs'], ['minutes', 'min'], ['seconds', 'sec']].map(function (k) { return '<div><b data-k="' + k[0] + '">00</b><span>' + k[1] + '</span></div>'; }).join('');
$$('b', countEl).forEach(function (b) { cells[b.dataset.k] = b; });
function tick() {
  var s = Math.max(0, Math.floor((start - Date.now()) / 1000));
  if (s === 0) {
    var over = Date.now() >= end, msg = over ? 'Thank you for being part of the evening.' : 'It’s happening now.';
    if (countEl.textContent !== msg) countEl.innerHTML = '<p class="meta">' + msg + '</p>';
    if (over) clearInterval(timer);
    return;
  }
  var v = { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
  Object.keys(v).forEach(function (k) {
    var t = String(v[k]).padStart(2, '0');
    if (cells[k].textContent !== t) {
      cells[k].textContent = t;
      if (!reduce) { cells[k].classList.remove('tick'); void cells[k].offsetWidth; cells[k].classList.add('tick'); }
    }
  });
}
var timer = setInterval(tick, 1000); tick();

/* ================= ADD TO CALENDAR ================= */
$('#cal').addEventListener('click', function () {
  var f = function (d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
  var escI = function (s) { return String(s).replace(/([,;\\])/g, '\\$1'); };
  var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Immersive Yoga//Invite//EN', 'BEGIN:VEVENT',
    'UID:immersive-yoga-' + f(start) + '@invite', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(start), 'DTEND:' + f(end),
    'SUMMARY:Immersive Yoga Festival · Surat', 'LOCATION:' + escI(E.venueName + ', ' + E.venueAddress),
    'DESCRIPTION:' + escI('An evening of movement, breath and sound. Doors open ' + E.doors + '. Show your SortMyScene ticket at the entrance.'),
    'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:Immersive Yoga tonight', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  var a = document.createElement('a'); a.href = url; a.download = 'immersive-yoga.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
});

/* ================= SOUND =================
   Background: the Mahamrityunjaya mantra, the same song as the main page, looped.
   On opening: one strike of a Nepalese singing bowl (CC BY 4.0).
   Both run through Web Audio gain nodes so the fades also work on iPhone,
   where <audio>.volume is read-only. */
var ctx, musicGain, playing = false, soundBtn = $('#sound');
var music = new Audio(); music.loop = true; music.preload = 'none';   // src set on first play (saves ~3 MB until opted in)
var bowl = new Audio('media/audio/bowl.m4a'); bowl.preload = 'auto';
function audioGraph() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  musicGain = ctx.createGain(); musicGain.gain.value = 0;
  ctx.createMediaElementSource(music).connect(musicGain); musicGain.connect(ctx.destination);
  var bowlGain = ctx.createGain(); bowlGain.gain.value = .8;
  ctx.createMediaElementSource(bowl).connect(bowlGain); bowlGain.connect(ctx.destination);
}
function fade(to, secs) {
  var t = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(t); musicGain.gain.setValueAtTime(musicGain.gain.value, t);
  musicGain.gain.linearRampToValueAtTime(to, t + secs);
}
function soundOn(withBowl) {
  try {
    audioGraph(); ctx.resume();
    if (withBowl) { bowl.currentTime = 0; bowl.play().catch(function () {}); }
    if (!music.src) music.src = 'media/audio/mahamrityunjay.m4a';
    music.play().catch(function () {});
    fade(.7, withBowl ? 6 : 2.5);
    playing = true; soundBtn.classList.add('on'); soundBtn.setAttribute('aria-pressed', 'true');
  } catch (e) { /* audio unavailable: the page works silently */ }
}
function soundOff() {
  if (!ctx) return;
  fade(0, 1.2);
  setTimeout(function () { if (!playing) music.pause(); }, 1300);
  playing = false; soundBtn.classList.remove('on'); soundBtn.setAttribute('aria-pressed', 'false');
}
soundBtn.addEventListener('click', function () { playing ? soundOff() : soundOn(false); });
document.addEventListener('visibilitychange', function () {
  if (!ctx) return;
  if (document.hidden) { music.pause(); } else if (playing) { ctx.resume(); music.play().catch(function () {}); }
});

/* ================= CANVASES: motes, dust, rising orbs, stars ================= */
function field(canvas, opts) {
  if (!canvas || reduce) return;
  var x = canvas.getContext('2d'), pts = [], dpr = Math.min(2, devicePixelRatio || 1), vis = true, W = 0, H = 0;
  function size() {
    var w0 = W, h0 = H;
    W = canvas.width = canvas.offsetWidth * dpr; H = canvas.height = canvas.offsetHeight * dpr;
    // phone toolbars fire resize while scrolling: keep every light where it is
    if (pts.length && w0 && h0) { pts.forEach(function (s) { s.x *= W / w0; s.y *= H / h0; }); return; }
    pts = Array.from({ length: opts.n }, function () {
      return { x: Math.random() * W, y: Math.random() * H, r: rand(opts.rMin || .3, opts.rMax || 1.6) * dpr, p: Math.random() * 6,
        v: rand(.05, .35) * dpr * (opts.speed || 1), c: pick(opts.colors), dx: rand(-.15, .15) * dpr };
    });
  }
  size(); addEventListener('resize', size);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(canvas);
  (function draw(t) {
    requestAnimationFrame(draw);
    if (!vis) return;
    x.clearRect(0, 0, W, H);
    pts.forEach(function (s) {
      if (opts.rise) { s.y -= s.v; s.x += s.dx + Math.sin(t / 2000 + s.p) * .2; if (s.y < -20) { s.y = H + 20; s.x = Math.random() * W; } }
      var a = .25 + .75 * Math.abs(Math.sin(t / 1600 + s.p));
      if (opts.glow) {
        var g = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 4);
        g.addColorStop(0, s.c.replace('A', (a * .9).toFixed(2))); g.addColorStop(1, s.c.replace('A', '0'));
        x.fillStyle = g; x.beginPath(); x.arc(s.x, s.y, s.r * 4, 0, 7); x.fill();
      } else {
        x.globalAlpha = a; x.fillStyle = s.c; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); x.globalAlpha = 1;
      }
    });
  })(0);
}
field($('#gateMotes'), { n: 60, colors: ['#f2cf8c', '#ffdf9e', '#cee9fd'], rise: true, speed: .6 });
field($('#orbs'), { n: 16, colors: ['rgba(137,197,243,A)', 'rgba(206,233,253,A)', 'rgba(242,207,140,A)'], rise: true, glow: true, rMin: 1.2, rMax: 3.2, speed: 1.4 });
field($('#stars'), { n: 170, colors: ['#e8f4ff', '#cee9fd', '#f2cf8c'] });

/* ================= PETAL STAGE =================
   A mound of lotus and marigold petals covers the date. Mouse: hovering or
   dragging brushes. Touch: sideways swipes brush (touch-action: pan-y keeps
   vertical scrolling native, so the page never feels stuck). ~25% uncovered
   → the rest blow away, a ring settles AROUND the date text, a few drift. */
var petalApi = !$('#petalStage') ? { build: function () {} } : (function () {
  var stage = $('#petalStage'), layer = $('#petalLayer'), card = $('#dateCard'), hint = $('#petalHint'), skip = $('#petalSkip');
  var SRC = ['lotus-white', 'lotus-ice', 'lotus-blue', 'lotus-deep', 'lavender', 'marigold', 'lotus-ice', 'lotus-white']
    .map(function (n) { return 'media/petals/' + n + '.svg'; });
  var W = 0, H = 0, S = {}, petals = [], cells = [], keepers = [], triggered = false, pending = false, enabled = false, down = false;
  var brushR = function () { return W < 500 ? 50 : 66; };

  function place(p) { p.el.style.transform = 'translate(' + (p.x - p.w / 2) + 'px,' + (p.y - p.h / 2) + 'px) rotate(' + p.rot + 'deg)'; }
  function add(x, y, size) {
    var img = document.createElement('img');
    img.className = 'petal'; img.src = pick(SRC); img.alt = ''; img.draggable = false;
    var p = { el: img, x: x, y: y, w: size * .66, h: size, rot: rand(0, 360), r: size * .42 };
    img.style.width = p.w + 'px'; img.style.height = p.h + 'px';
    place(p); layer.appendChild(img); petals.push(p);
  }
  // the box the date text actually occupies, in stage coordinates
  function textBox() {
    var sr = stage.getBoundingClientRect(), box = null;
    $$('.day, .month, .meta', card).forEach(function (el) {
      var r = el.getBoundingClientRect();
      var b = { l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top };
      box = box ? { l: Math.min(box.l, b.l), t: Math.min(box.t, b.t), r: Math.max(box.r, b.r), b: Math.max(box.b, b.b) } : b;
    });
    return box || { l: W * .3, t: H * .3, r: W * .7, b: H * .7 };
  }
  function build() {
    W = stage.clientWidth; H = stage.clientHeight;
    var tb = textBox();
    // the mound covers the date text with a soft margin
    S.cx = (tb.l + tb.r) / 2; S.cy = (tb.t + tb.b) / 2;
    S.a = Math.min(W * .47, (tb.r - tb.l) / 2 + 60); S.b = Math.min(H * .47, (tb.b - tb.t) / 2 + 40);
    layer.innerHTML = ''; petals = []; keepers = [];
    if (!MOTION) { reveal(); return; }
    var et = function (x, y) { return Math.hypot((x - S.cx) / S.a, (y - S.cy) / S.b); };
    var step = W < 500 ? 22 : 28, gx, gy;
    for (gy = S.cy - S.b - step; gy <= S.cy + S.b + step; gy += step)
      for (gx = S.cx - S.a - step; gx <= S.cx + S.a + step; gx += step) {
        var x = gx + rand(-step / 2, step / 2), y = gy + rand(-step / 2, step / 2), t = et(x, y);
        if (t > 1.18) continue;
        if (t > .92 && Math.random() < (t - .92) / .3) continue;
        add(x, y, t < .72 ? rand(52, 82) : rand(34, 58));
      }
    var n = Math.round(S.a * S.b * 4 / 1500);
    for (var i = 0; i < n; i++) {
      var fx, fy, tries = 0;
      do { fx = rand(S.cx - S.a, S.cx + S.a); fy = rand(S.cy - S.b, S.cy + S.b); } while (++tries < 12 && et(fx, fy) > .92);
      add(fx, fy, rand(26, 44));
    }
    for (i = 0; i < 16; i++) { var an = rand(0, Math.PI * 2), sp = rand(1.15, 1.6); add(S.cx + Math.cos(an) * S.a * sp, S.cy + Math.sin(an) * S.b * sp, rand(26, 46)); }
    // coverage is sampled only over the date text itself
    cells = [];
    for (var cy = tb.t + 12; cy < tb.b; cy += 26) for (var cx = tb.l + 12; cx < tb.r; cx += 26) cells.push([cx, cy]);
  }
  function coverage() {
    pending = false;
    if (triggered || !cells.length) return;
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
        p.x = Math.max(-30, Math.min(W + 30, x + dx / d * (R + 12)));
        p.y = Math.max(-30, Math.min(H + 30, y + dy / d * (R + 12)));
        p.rot += rand(-40, 40);
        p.el.classList.add('is-nudged'); place(p);
      }
    }
    if (!pending) { pending = true; requestAnimationFrame(coverage); }
  }
  function reveal() {
    card.classList.add('is-revealed');
    hint.classList.add('is-hidden'); skip.classList.add('is-hidden'); skip.tabIndex = -1; skip.setAttribute('aria-hidden', 'true');
  }
  // A spot on a ray out of the date's centre where the whole petal clears the
  // text box, kept inside the stage. Returns null when no such spot fits
  // (narrow phones): that keeper then blows away with the rest.
  function ringPos(k) {
    var tb = textBox(), cx = (tb.l + tb.r) / 2, cy = (tb.t + tb.b) / 2, c = Math.cos(k.ang), s = Math.sin(k.ang);
    var m = k.p.h / 2 + 8;                       // petal half-size plus air
    var hits = function (x, y) { return x > tb.l - m && x < tb.r + m && y > tb.t - m && y < tb.b + m; };
    var R = 10, x = cx, y = cy;
    while (R < 2000) { x = cx + c * R; y = cy + s * R; if (!hits(x, y)) break; R += 6; }
    R += k.gap; x = cx + c * R; y = cy + s * R;
    var pad = k.p.h / 2;
    x = Math.max(pad, Math.min(W - pad, x)); y = Math.max(pad, Math.min(H - pad, y));
    return hits(x, y) ? null : { x: x, y: y };
  }
  function blowAway() {
    if (triggered) return;
    triggered = true; down = false;
    layer.classList.add('petals-live');
    var cx = W / 2, cy = H / 2;
    var order = petals.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
    var keepIdx = order.slice(0, Math.min(Math.round(rand(10, 13)), petals.length));
    petals.forEach(function (p, i) {
      var k = keepIdx.indexOf(i), nx, ny, spin;
      p.el.classList.remove('is-nudged');
      if (k > -1) {
        var kp = { p: p, ang: k / keepIdx.length * Math.PI * 2 + rand(-.22, .22), gap: rand(2, 22), spin: rand(60, 240) * (Math.random() < .5 ? -1 : 1) };
        var pos = ringPos(kp);
        if (pos) { keepers.push(kp); nx = pos.x; ny = pos.y; spin = kp.spin; p.rot += spin; p.el.classList.add('is-flying'); }
        else k = -1;
      }
      if (k === -1) {
        var an = Math.atan2(p.y - cy, p.x - cx) + rand(-.25, .25), tx = Math.cos(an), ty = Math.sin(an);
        var ex = tx > 0 ? (W - cx) / tx : tx < 0 ? -cx / tx : Infinity, ey = ty > 0 ? (H - cy) / ty : ty < 0 ? -cy / ty : Infinity;
        var dist = Math.min(ex, ey) + p.h + rand(60, 220);
        nx = cx + tx * dist; ny = cy + ty * dist; spin = rand(180, 640) * (Math.random() < .5 ? -1 : 1); p.rot += spin;
        p.el.classList.add('is-gone');
      }
      p.x = nx; p.y = ny;
      p.el.style.transitionDelay = rand(0, .22) + 's';
      requestAnimationFrame(function () { place(p); });
    });
    reveal();
    stage.classList.remove('live');
    setTimeout(drift, 900);
    setTimeout(function () {
      layer.classList.remove('petals-live');
      petals = petals.filter(function (p) { if (p.el.classList.contains('is-gone')) { p.el.remove(); return false; } return true; });
    }, 2200);
  }
  function drift() {
    for (var i = 0, n = Math.round(rand(4, 6)); i < n; i++) {
      var img = document.createElement('img'), s = rand(28, 50);
      img.className = 'petal petal--drift'; img.src = pick(SRC); img.alt = ''; img.draggable = false;
      img.style.width = s * .66 + 'px'; img.style.height = s + 'px'; img.style.left = (i % 2 ? rand(.02, .14) : rand(.86, .97)) * W + 'px';   // side lanes, never across the date
      img.style.setProperty('--fall', (H + 160) + 'px');
      img.style.setProperty('--sway', rand(-18, 18) + 'px');
      img.style.setProperty('--spin', rand(160, 520) * (Math.random() < .5 ? -1 : 1) + 'deg');
      img.style.animationDuration = rand(11, 19) + 's'; img.style.animationDelay = rand(0, 6) + 's';
      layer.appendChild(img);
    }
  }

  skip.addEventListener('click', function () { blowAway(); });
  stage.style.touchAction = 'pan-y';   // vertical swipes always scroll the page
  var inView = false, settle;
  function enable() { if (enabled || triggered) return; enabled = true; stage.classList.add('live'); layer.classList.add('petals-live'); }
  function disable() { enabled = false; down = false; stage.classList.remove('live'); if (!triggered) layer.classList.remove('petals-live'); }
  function later() { clearTimeout(settle); settle = setTimeout(function () { if (inView) enable(); }, 400); }
  stage.addEventListener('pointerdown', function (e) { if (!enabled) return; down = true; brush(e); });
  stage.addEventListener('pointermove', function (e) {
    if (!enabled) return;
    if (down || e.pointerType === 'mouse') brush(e);
  }, { passive: true });
  addEventListener('pointerup', function () { down = false; });
  addEventListener('pointercancel', function () { down = false; });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { inView = en[0].intersectionRatio >= .8; inView ? later() : disable(); }, { threshold: [0, .5, .8, 1] }).observe(stage);
    addEventListener('scroll', function () { if (!enabled && !triggered && inView) later(); }, { passive: true });
  } else enable();

  var lastW = 0, rt;
  addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (stage.clientWidth === lastW && triggered) return;
      lastW = stage.clientWidth;
      if (!triggered) { build(); return; }
      // after the reveal: keep the ring centred on the date
      W = stage.clientWidth; H = stage.clientHeight;
      keepers.forEach(function (k) { var pos = ringPos(k); if (!pos) { k.p.el.style.opacity = 0; return; } k.p.el.style.opacity = ''; k.p.x = pos.x; k.p.y = pos.y; place(k.p); });
    }, 200);
  });
  return { build: function () { lastW = stage.clientWidth; build(); } };
})();

/* ================= GATE ================= */
var app = $('#app'), gate = $('#gate'), enter = $('#enter'), lenis = null;
// breath cue in sync with the 8 s ring around the button
var cue = $('#breathCue'), inhale = true;
var breathTimer = !reduce && setInterval(function () { cue.style.opacity = 0; setTimeout(function () { inhale = !inhale; cue.textContent = inhale ? 'Breathe in' : 'Breathe out'; cue.style.opacity = 1; }, 500); }, 4000);
// keep keyboard focus on the ticket until the doors open
gate.addEventListener('keydown', function (e) {
  if (e.key === 'Tab') { e.preventDefault(); enter.focus(); }
});
setTimeout(function () { try { enter.focus({ preventScroll: true }); } catch (e) { enter.focus(); } }, 300);

// gate entrance. The ticket, garland, lamp and ornaments enter with CSS
// animations (styles.css, "gate entrance"), which always finish in the visible
// state. Only the decorative mandala drawing runs here: if this loop stalls,
// nothing the guest needs is left hidden.
if (MOTION) {
  var dm = $$('.dmandala path, .dmandala circle');
  gsap.set(dm, { strokeDasharray: 1, strokeDashoffset: 1 });
  gsap.to(dm, { strokeDashoffset: 0, duration: 2.6, delay: .15, ease: 'power2.inOut', stagger: { each: .0025, from: 'start' },
    onComplete: function () { gsap.set(dm, { clearProps: 'strokeDasharray,strokeDashoffset' }); } });
  // safety net: whatever happens to the loop, the mandala is fully drawn after 5 s
  setTimeout(function () { gsap.set(dm, { clearProps: 'strokeDasharray,strokeDashoffset' }); }, 5000);
  // magnetic button (desktop)
  if (finePointer) {
    var mx = gsap.quickTo(enter, 'x', { duration: .4, ease: 'power3' }), my = gsap.quickTo(enter, 'y', { duration: .4, ease: 'power3' });
    enter.addEventListener('pointermove', function (e) { var r = enter.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * .25); my((e.clientY - r.top - r.height / 2) * .35); });
    enter.addEventListener('pointerleave', function () { mx(0); my(0); });
  }
}

function burst() { // a puff of petals out of the opening seam
  if (!MOTION) return;
  var SRC = ['lotus-white', 'lotus-ice', 'lotus-blue', 'marigold', 'lavender'];
  for (var i = 0; i < 46; i++) {
    var img = document.createElement('img'), s = rand(22, 46);
    img.src = 'media/petals/' + pick(SRC) + '.svg'; img.alt = ''; img.className = 'petal';
    img.style.cssText = 'position:absolute;left:50%;top:' + rand(30, 70) + '%;width:' + s * .66 + 'px;height:' + s + 'px;z-index:4';
    gate.appendChild(img);
    var ang = rand(-Math.PI, Math.PI), d = rand(200, Math.max(innerWidth, innerHeight) * .8);
    gsap.fromTo(img, { x: 0, y: 0, rotation: rand(0, 360), opacity: 1, scale: .4 },
      { x: Math.cos(ang) * d, y: Math.sin(ang) * d * .7 + rand(60, 200), rotation: '+=' + rand(-540, 540), scale: 1, opacity: 0,
        duration: rand(1.8, 3), ease: 'power2.out', delay: rand(.35, .7), onComplete: function () { this.targets()[0].remove(); } });
  }
}

var opened = false;
enter.addEventListener('click', function () {
  if (opened) return; opened = true;
  clearInterval(breathTimer);
  soundOn(true);
  root.classList.add('is-opening');
  burst();
  setTimeout(function () {
    root.classList.add('is-open');
    app.removeAttribute('inert');
    gate.setAttribute('aria-hidden', 'true');
    gate.setAttribute('inert', '');
    try { $('#heroTitle').focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
    petalApi.build();
    $$('img[data-src]').forEach(function (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); });
    // fetch the photos further down now, so they are ready before the guest scrolls to them
    $$('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; });
    if (lenis) lenis.start();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
    // once faded, take the opening screen out so nothing keeps animating behind the page
    setTimeout(function () { gate.style.display = 'none'; }, MOTION ? 1900 : 0);
  }, MOTION ? 2300 : 50);
  if (MOTION) {
    // the frame settles here; the photo inside it belongs to the scroll, so the two never fight
    gsap.fromTo('.hero-media', { scale: 1.2, transformOrigin: '50% 40%', filter: 'brightness(.45)' }, { scale: 1, filter: 'brightness(1)', duration: 3.2, ease: 'power2.out', delay: .4, clearProps: 'filter,transform' });
    gsap.from('.hero-date, .hero-line, .hero-for', { y: 24, opacity: 0, duration: 1.2, stagger: .15, ease: 'power3.out', delay: 1.6 });
    gsap.from('.arch .om', { scale: 0, svgOrigin: '50 1', duration: 1.6, ease: 'back.out(1.6)', delay: 1.8 });
    gsap.from('.hero-title .ch', { opacity: 0, y: 40, filter: 'blur(12px)', duration: 1.2, stagger: .04, ease: 'power3.out', delay: 1.2 });
    gsap.from('.arch .pond.l', { xPercent: -80, opacity: 0, duration: 1.8, ease: 'power3.out', delay: 1.9 });
    gsap.from('.arch .pond.r', { xPercent: 80, opacity: 0, duration: 1.8, ease: 'power3.out', delay: 1.9 });
  }
});

/* ================= WITHOUT MOTION: everything static, nothing hidden ================= */
if (!MOTION) {
  $$('.petal-o', bloom).forEach(function (p) { p.setAttribute('transform', 'rotate(' + p.dataset.a + ')'); });
  return;
}

/* ================= SCROLL CHOREOGRAPHY ================= */
gsap.registerPlugin(ScrollTrigger);
if (window.Lenis) {
  lenis = new Lenis({ duration: 1.2, smoothWheel: true });
  lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); lenis.scrollTo(a.getAttribute('href'), { offset: -20 }); }); });
}
// live breath waves while dividers are on screen
(function () {
  var seen = new Set(), io = new IntersectionObserver(function (en) { en.forEach(function (x) { seen[x.isIntersecting ? 'add' : 'delete'](x.target); }); });
  $$('.divider').forEach(function (d) { io.observe(d); });
  gsap.ticker.add(function (t) { if (seen.size) drawWaves(t * 1000); });
})();

// the thread of light: page progress
gsap.to('.thread i', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

// cursor glow
if (finePointer) {
  var glow = $('.cursor-glow'); glow.classList.add('on');
  var gx = gsap.quickTo(glow, 'x', { duration: .6, ease: 'power3' }), gy = gsap.quickTo(glow, 'y', { duration: .6, ease: 'power3' });
  addEventListener('pointermove', function (e) { gx(e.clientX); gy(e.clientY); }, { passive: true });
}

/* --- hero: walk through the arch --- */
var heroST = { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true };
gsap.fromTo('.hero-img', { scale: 1.08, yPercent: 0 }, { scale: 1.35, yPercent: 6, ease: 'none', scrollTrigger: heroST });
gsap.to('.hero-copy', { yPercent: -40, opacity: 0, ease: 'none', scrollTrigger: heroST });
gsap.to('.arch .a3', { scale: 3, svgOrigin: '50 60', opacity: 0, ease: 'none', scrollTrigger: heroST });
gsap.to('.arch .a2', { scale: 2.4, svgOrigin: '50 60', ease: 'none', scrollTrigger: heroST });
gsap.to('.arch .a1', { scale: 1.9, svgOrigin: '50 60', ease: 'none', scrollTrigger: heroST });
gsap.to('.arch .pond.l', { xPercent: -60, yPercent: 30, ease: 'none', scrollTrigger: heroST });
gsap.to('.arch .pond.r', { xPercent: 60, yPercent: 30, ease: 'none', scrollTrigger: heroST });
gsap.to('.scroll-cue', { opacity: 0, scrollTrigger: { trigger: '#hero', start: 'top top', end: '15% top', scrub: true } });
// the dotted line around the arch traces itself in once the doors open
var trace = $('.arch-trace'); trace.setAttribute('pathLength', '1');
gsap.fromTo(trace, { strokeDasharray: '0.004 0.006', strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: 3, delay: 2.6, ease: 'power2.inOut' });

/* --- letter: mandala draws itself, words light up --- */
var mPaths = $$('#mandala path, #mandala circle');
gsap.set(mPaths, { strokeDasharray: 1, strokeDashoffset: 1 });
gsap.to(mPaths, { strokeDashoffset: 0, stagger: { each: .004, from: 'center' }, ease: 'none', scrollTrigger: { trigger: '.letter', start: 'top 80%', end: 'bottom 40%', scrub: 1 } });
gsap.to('#letterBody .w', { opacity: 1, stagger: .08, ease: 'none', scrollTrigger: { trigger: '.letter', start: 'top 65%', end: 'bottom 70%', scrub: true } });
gsap.from('.letter .dear', { opacity: 0, y: 24, filter: 'blur(6px)', duration: 1.2, scrollTrigger: { trigger: '.letter', start: 'top 75%' } });
gsap.from('.letter .sign', { opacity: 0, y: 20, duration: 1, scrollTrigger: { trigger: '.letter .sign', start: 'top 90%' } });
gsap.from('.diyas .diya', { opacity: 0, y: 30, scale: .6, stagger: .15, duration: 1, ease: 'back.out(1.8)', scrollTrigger: { trigger: '.diyas', start: 'top 92%' } });

// dividers: the lotus outline draws in
$$('.divider').forEach(function (d) {
  gsap.fromTo($$('.lotusline path', d), { strokeDasharray: 120, strokeDashoffset: 120 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: .15, scrollTrigger: { trigger: d, start: 'top 90%' } });
});
// date section: the countdown boxes rise (the boxes persist; only digits change)
gsap.from('.count div', { y: 30, opacity: 0, stagger: .08, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '.count', start: 'top 92%' } });

/* --- headset: pinned for a moment on desktop while each benefit lights up in turn; phones light as they pass --- */
var mm2 = gsap.matchMedia(), hLines = $$('#lines p');
mm2.add('(min-width: 761px) and (min-height: 640px)', function () {
  var light = function (k) { hLines.forEach(function (p, i) { p.classList.toggle('on', i <= k); }); };
  light(0);
  gsap.fromTo('#headset figure img', { scale: 1.12 }, { scale: 1, transformOrigin: '28% 37%', ease: 'none', scrollTrigger: { trigger: '#headset', start: 'top top', end: '+=130%', pin: true, scrub: 1, refreshPriority: 10,
    onUpdate: function (s) { light(Math.min(hLines.length - 1, Math.floor(s.progress * 1.12 * hLines.length))); } } });
});
mm2.add('(max-width: 760px), (max-height: 639px)', function () {
  hLines.forEach(function (p) { ScrollTrigger.create({ trigger: p, start: 'top 78%', onEnter: function () { p.classList.add('on'); }, onLeaveBack: function () { p.classList.remove('on'); } }); });
});

/* --- flow: pinned sideways journey with a progress line --- */
var track = $('#track'), steps = $$('.step', track);
function dist() { return Math.max(0, track.scrollWidth - innerWidth); }
var flowTween = gsap.to(track, { x: function () { return -dist(); }, ease: 'none',
  scrollTrigger: { trigger: '#flow', start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 1, invalidateOnRefresh: true, snap: { snapTo: 1 / (steps.length - 1), duration: { min: .2, max: .6 }, delay: .1, ease: 'power1.inOut' },
    onUpdate: function (st) {
      $('#flowBar').style.transform = 'scaleX(' + st.progress + ')';
      $('#flowN').textContent = '0' + Math.min(steps.length, 1 + Math.floor(st.progress * steps.length * .999));
    } } });
// each card comes into focus as it passes the centre
steps.forEach(function (s) {
  gsap.fromTo(s, { scale: .9, opacity: .55 }, { scale: 1, opacity: 1, ease: 'sine.inOut', immediateRender: false,
    scrollTrigger: { trigger: s, containerAnimation: flowTween, start: 'left 95%', end: 'center 80%', scrub: true } });
  gsap.fromTo($('img', s), { scale: 1.18 }, { scale: 1, ease: 'none',
    scrollTrigger: { trigger: s, containerAnimation: flowTween, start: 'left right', end: 'right left', scrub: true } });
});
gsap.from('.flow-head > *', { y: 30, opacity: 0, stagger: .12, duration: 1, scrollTrigger: { trigger: '#flow', start: 'top 70%' } });

/* --- community: lines unmask, polaroids drop onto the cord --- */
gsap.to('.community .big span', { clipPath: 'inset(0 0 0% 0)', y: 0, stagger: .25, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: '.community .big', start: 'top 80%' } });
gsap.from('.polaroid', { y: -160, opacity: 0, rotation: function () { return rand(-25, 25); }, stagger: .14, duration: 1.1, ease: 'back.out(1.4)', scrollTrigger: { trigger: '.cord-wrap', start: 'top 85%' } });
if (lenis) lenis.on('scroll', function (e) { gsap.to('#cord', { skewX: gsap.utils.clamp(-6, 6, e.velocity * .25), duration: .5, overwrite: true }); });
// drag to scroll the cord with a mouse
(function () {
  var w = $('#cordWrap'), dragging = false, sx = 0, sl = 0;
  w.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; dragging = true; sx = e.clientX; sl = w.scrollLeft; w.style.cursor = 'grabbing'; });
  addEventListener('pointermove', function (e) { if (dragging) w.scrollLeft = sl - (e.clientX - sx); });
  addEventListener('pointerup', function () { dragging = false; w.style.cursor = ''; });
})();

/* --- pass: rises, then tilts with the pointer --- */
gsap.from('.pass-head h2', { y: 24, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.pass-head', start: 'top 85%' } });
gsap.from('#ticket', { y: 70, opacity: 0, rotationX: 14, transformPerspective: 1200, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '#ticket', start: 'top 88%' } });
gsap.from('.t-art > img', { scale: 1.18, duration: 2.2, ease: 'power2.out', scrollTrigger: { trigger: '#ticket', start: 'top 85%' } });
gsap.to('#ticketMandala', { rotation: 60, ease: 'none', scrollTrigger: { trigger: '#ticket', start: 'top bottom', end: 'bottom top', scrub: true } });
// one pass of light over the gold name as the pass lands
ScrollTrigger.create({ trigger: '#ticket', start: 'top 60%', once: true, onEnter: function () { $('#ticket').classList.add('lit'); } });
if (finePointer) {
  var tk = $('#ticket');
  tk.addEventListener('pointermove', function (e) {
    var r = tk.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    tk.style.setProperty('--mx', (px + .5) * 100 + '%'); tk.style.setProperty('--my', (py + .5) * 100 + '%');
    gsap.to(tk, { rotationY: px * 6, rotationX: -py * 6, transformPerspective: 1200, duration: .5, ease: 'power2.out' });
  });
  tk.addEventListener('pointerleave', function () { gsap.to(tk, { rotationY: 0, rotationX: 0, duration: .8, ease: 'power3.out' }); });
}

/* --- host: art rises, numbers count up --- */
gsap.from('.host-media', { y: 60, opacity: 0, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: '.host', start: 'top 80%' } });
gsap.from('.host .grid > div:last-child > *', { y: 30, opacity: 0, stagger: .1, duration: 1, scrollTrigger: { trigger: '.host', start: 'top 75%' } });
$$('[data-count]').forEach(function (b) {
  var o = { v: 0 }, target = +b.dataset.count, suf = b.dataset.suffix || '';
  ScrollTrigger.create({ trigger: b, start: 'top 92%', once: true, onEnter: function () {
    gsap.to(o, { v: target, duration: 2, ease: 'power2.out', onUpdate: function () { b.textContent = Math.round(o.v).toLocaleString('en-US') + suf; } });
  } });
});

/* --- outro: the lotus blooms as you arrive --- */
var bloomPetals = $$('.petal-o', bloom);
bloomPetals.forEach(function (p) { gsap.set(p, { rotation: +p.dataset.a * .08, svgOrigin: '0 0', scale: .35 }); });
var btl = gsap.timeline({ scrollTrigger: { trigger: '#outro', start: 'top 75%', end: 'center 55%', scrub: 1 } });
btl.to(bloomPetals, { rotation: function (i, el) { return +el.dataset.a; }, scale: 1, svgOrigin: '0 0', ease: 'power2.out',
  stagger: function (i, el) { return (2 - +el.dataset.l) * .08; } }, 0)
  .from('.bloom-glow', { opacity: 0, scale: .4, svgOrigin: '0 -40' }, 0)
  .from('.outro .q', { opacity: 0, y: 30 }, .2)
  .from('.outro h2', { opacity: 0, y: 30, filter: 'blur(8px)' }, .35);   // no letter-spacing: it re-wraps the line and jumps
gsap.to(bloom, { y: -8, duration: 4, ease: 'sine.inOut', repeat: -1, yoyo: true });

// pins and image sizes settle after everything loads
addEventListener('load', function () { ScrollTrigger.refresh(); });

// Rotating a phone (or resizing across 760px) rebuilds the pins. Remember which
// section the guest was reading and return there afterwards.
// The resize event fires before the old pins are torn down, so the section is
// read from the last settled scroll position, using section offsets measured
// at the previous refresh.
(function () {
  var sections = $$('main section');          // pinned sections sit inside a pin-spacer
  var offsets = [], stableY = scrollY, resizing = false, anchorIdx = -1, lastW = innerWidth;
  function measure() {
    offsets = sections.map(function (sec) {
      var st = ScrollTrigger.getAll().find(function (t) { return t.trigger === sec && t.vars.pin; });
      return st ? st.start : sec.getBoundingClientRect().top + scrollY;
    });
  }
  function indexAt(y) { var i = 0; offsets.forEach(function (o, k) { if (o <= y + innerHeight * .4) i = k; }); return i; }
  function endOf(i) { return offsets[i + 1] != null ? offsets[i + 1] : document.documentElement.scrollHeight - innerHeight; }
  var anchorFrac = 0, settle = null;
  addEventListener('scroll', function () { if (!resizing) stableY = scrollY; }, { passive: true });
  addEventListener('resize', function () {
    if (innerWidth === lastW || resizing) return;
    resizing = true; anchorIdx = indexAt(stableY);
    // how far through that section the guest was (e.g. card 4 of 6)
    var span = endOf(anchorIdx) - offsets[anchorIdx];
    anchorFrac = span > 0 ? Math.max(0, Math.min(1, (stableY - offsets[anchorIdx]) / span)) : 0;
  });
  ScrollTrigger.addEventListener('refresh', function () {
    measure();
    if (!resizing) return;
    // The pins for the new layout are added by gsap.matchMedia, which can run
    // after this first refresh (and triggers another). Restore only once the
    // refreshes have settled, from a fresh measurement.
    clearTimeout(settle);
    settle = setTimeout(function () {
      measure();
      lastW = innerWidth;
      var y = offsets[anchorIdx] + anchorFrac * (endOf(anchorIdx) - offsets[anchorIdx]);
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
      setTimeout(function () { resizing = false; stableY = scrollY; }, 250);
    }, 150);
  });
  measure();
})();
})();
