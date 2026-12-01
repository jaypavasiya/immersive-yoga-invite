/* Anonymous visit tracker + optional Meta Pixel.
   Sends tiny events to /track/ (our own server; see track/index.php for the list).
   Meta Pixel: put the Pixel ID in window.FESTIVAL.metaPixel (index.html). Empty = no Meta code loads.
   Exposes window.IY = { once, send, ticketLink }. */
(function () {
  'use strict';
  var F = window.FESTIVAL || {};
  var ls = null, ss = null;
  try { ls = window.localStorage; ss = window.sessionStorage; } catch (e) {}
  function get(s, k) { try { return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function put(s, k, v) { try { if (s) s.setItem(k, v); } catch (e) {} }

  // ---- who (a random code per phone, nothing personal) ----
  var vid = get(ls, 'iy-vid');
  if (!vid) { vid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-6); put(ls, 'iy-vid', vid); }
  if (!ls) vid = 'nostore';
  var visitNo = parseInt(get(ss, 'iy-n'), 10);
  if (!visitNo) { visitNo = (parseInt(get(ls, 'iy-visits'), 10) || 0) + 1; put(ls, 'iy-visits', String(visitNo)); put(ss, 'iy-n', String(visitNo)); }

  // ---- where they came from (utm tags on the link, else the referring site) ----
  var q = new URLSearchParams(location.search), tag = {};
  try { tag = JSON.parse(get(ss, 'iy-utm') || '{}') || {}; } catch (e) { tag = {}; }
  var ref = '';
  try { if (document.referrer) { var h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h !== location.hostname) ref = h; } } catch (e) {}
  if (q.get('utm_source') || q.get('src') || !tag.s) {
    var s = q.get('utm_source') || q.get('src') || '';
    if (!s && ref) s = /instagram/.test(ref) ? 'instagram' : /facebook|^fb\.|^m\.facebook|^l\.facebook/.test(ref) ? 'facebook'
      : /whatsapp|wa\.me/.test(ref) ? 'whatsapp' : /google\./.test(ref) ? 'google' : /youtube|youtu\.be/.test(ref) ? 'youtube' : ref;
    if (!s && q.get('fbclid')) s = 'meta-ads';
    if (!s && q.get('gclid')) s = 'google-ads';
    tag = { s: s || tag.s || 'direct', m: q.get('utm_medium') || (q.get('fbclid') ? 'paid' : '') || tag.m || '',
            c: q.get('utm_campaign') || tag.c || '', a: q.get('utm_content') || tag.a || '',
            f: q.get('fbclid') || tag.f || '' };
    put(ss, 'iy-utm', JSON.stringify(tag));
  }

  // ---- send ----
  function send(ev, zone, detail) {
    var body = new URLSearchParams({ e: ev, z: zone || '', d: detail == null ? '' : String(detail), v: vid, n: visitNo,
                                     s: tag.s, m: tag.m, c: tag.c, a: tag.a });
    try { if (navigator.sendBeacon && navigator.sendBeacon('track/', body)) return; } catch (e) {}
    try { fetch('track/', { method: 'POST', body: body, keepalive: true, mode: 'same-origin' }); } catch (e) {}
  }
  var seen = {};
  function once(ev, zone, detail) {
    var k = ev + '|' + (zone || '') + '|' + (detail || '');
    if (seen[k]) return; seen[k] = 1;
    send(ev, zone, detail); pixel(ev, zone, detail);
  }

  // ---- Meta Pixel (only when an ID is set) ----
  var PID = String(F.metaPixel || '').trim(), fbOn = /^\d{8,20}$/.test(PID);
  if (fbOn) {
    /* Meta's standard loader */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PID);
    fbq('track', 'PageView');
  }
  function zoneInfo(id) {
    var z = (F.zones || []).filter(function (x) { return x.id === id; })[0];
    return z ? { content_name: z.name, content_ids: [z.id], content_type: 'product', value: Math.round(z.group / 5), currency: 'INR' } : {};
  }
  function pixel(ev, zone, detail) {
    if (!fbOn || !window.fbq) return;
    try {
      if (ev === 'zone_view') fbq('track', 'ViewContent', zoneInfo(zone));
      else if (ev === 'book_open') fbq('track', 'AddToCart', zoneInfo(zone));
      else if (ev === 'continue') fbq('track', 'InitiateCheckout', zoneInfo(zone));
      else if (ev === 'whatsapp') fbq('track', 'Contact');
      else if (ev === 'enter') fbq('trackCustom', 'EnteredExperience');
      else if (ev === 'video_sound') fbq('trackCustom', 'FilmSoundOn');
      else if (ev === 'section' && detail === 'zones') fbq('trackCustom', 'SawZones');
      else if (ev === 'section' && detail === 'closing') fbq('trackCustom', 'ReadToEnd');
    } catch (e) {}
  }

  // ---- ticket link: carry the source tags to SortMyScene so its reports (and pixel) see them ----
  function ticketLink(base, zone) {
    try {
      var u = new URL(base);
      u.searchParams.set('utm_source', tag.s || 'direct');
      u.searchParams.set('utm_medium', tag.m || 'landing');
      u.searchParams.set('utm_campaign', tag.c || 'immersive-yoga-dec19');
      if (zone) u.searchParams.set('utm_content', zone);
      if (tag.f) u.searchParams.set('fbclid', tag.f);
      return u.toString();
    } catch (e) { return base; }
  }

  window.IY = { once: once, send: send, ticketLink: ticketLink };

  // ---- page-level events ----
  if (!get(ss, 'iy-visit')) { put(ss, 'iy-visit', '1'); send('visit', '', ref); }
  var t0 = Date.now(), lastSent = 0;
  function leaving() {
    var secs = Math.round((Date.now() - t0) / 1000);
    if (secs - lastSent < 5) return; lastSent = secs; send('leave', '', secs);
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leaving(); });
  addEventListener('pagehide', leaving);
  window.IY.started = t0;

  document.addEventListener('DOMContentLoaded', function () {
    // how far they scroll
    var parts = [['glimpse', '#glimpse'], ['date', '#date'], ['zones', '#zones'], ['journey', '#journey'], ['host', '#host'], ['closing', '.closing']];
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { once('section', '', e.target.getAttribute('data-iy')); io.unobserve(e.target); } });
      }, { threshold: 0.3 });
      parts.forEach(function (p) { var el = document.querySelector(p[1]); if (el) { el.setAttribute('data-iy', p[0]); io.observe(el); } });
    }
    // small links worth knowing about
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a'); if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/google\.com\/maps/.test(href)) once('maps');
      else if (/^pass(\.html)?([?#]|$)/.test(href)) once('pass_open');
    }, true);
  });
})();
