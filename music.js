/* Entry gate + landing-page music (Mahamrityunjaya mantra, looped).
   Phones and browsers never allow sound before the guest touches the page, so the
   page opens on a black screen with the Immersive Yoga logo. One tap: the logo
   zooms out, rings spread across the screen, the music starts and the page appears.
   The round gold button under the top bar turns the music off/on for that visit;
   every new visit starts with the music on. */
(function () {
  var btn = document.getElementById('music');
  var gate = document.getElementById('entry'), gateTap = document.getElementById('entryTap');
  var audio = new Audio('media/audio/mahamrityunjay.m4a');
  audio.loop = true; audio.preload = 'auto'; audio.volume = 0;
  var TARGET = 0.6, fadeId = 0, playing = false, off = false;   // every visit starts with music on
  try { localStorage.removeItem('iy-music'); } catch (e) { /* clears the old saved 'off' from earlier versions */ }

  function fade(to, ms, done) {
    cancelAnimationFrame(fadeId);
    var from = audio.volume, t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) fadeId = requestAnimationFrame(step); else if (done) done();
    })(t0);
  }
  function show() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(!off));
    btn.setAttribute('aria-label', off ? 'Turn music on' : 'Turn music off');
    var on = !off && !ducked;
    btn.classList.toggle('playing', on);
    btn.classList.toggle('waiting', on && !playing);
  }
  function play() {                                   // must run inside a tap/click handler on phones
    var p = audio.play();
    var ok = function () { playing = true; show(); fade(TARGET, 2500); };
    if (p && p.then) p.then(ok, function () { playing = false; show(); }); else ok();
  }
  function stop() { playing = false; show(); fade(0, 700, function () { audio.pause(); }); }

  if (btn) btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (ducked) { if (onReclaim) onReclaim(); off = false; if (!playing) play(); return; }
    if (!off && !playing) { play(); return; }
    off = !off;                                        // off for this visit only
    if (off) { stop(); if (window.IY) IY.once('music_off'); } else { show(); play(); }
  });

  // the film's sound and the mantra swap: only one plays at a time
  var ducked = false, onReclaim = null;
  window.IYMusic = {
    duck: function (on) {
      ducked = on; show();
      if (on) { if (playing) fade(0, 300, function () { if (ducked) audio.pause(); }); }
      else if (playing && !off) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); fade(TARGET, 900); }
    },
    onReclaim: function (fn) { onReclaim = fn; }        // the film mutes itself when the mantra is switched back on
  };

  // quiet when the tab is hidden; resume when they come back
  document.addEventListener('visibilitychange', function () {
    if (!playing || off || ducked) return;
    if (document.hidden) audio.pause(); else { audio.play().catch(function () {}); fade(TARGET, 1200); }
  });

  // ----- entry gate -----
  var root = document.documentElement;
  function enter() {
    if (!gate || gate.classList.contains('go')) return;
    // always start the page from the very top (browsers like to restore the old scroll position)
    window.scrollTo(0, 0); if (window.lenis) window.lenis.scrollTo(0, { immediate: true, force: true });
    if (window.IY) IY.once('enter', '', Math.round((Date.now() - (IY.started || Date.now())) / 1000));
    if (!off) play();                                  // the tap is the gesture that unlocks sound
    gate.classList.add('go', 'gone');
    root.classList.remove('entry-open');
    if (window.lenis) window.lenis.start();
    // replay the hero entrance so the page "arrives" as the rings spread
    if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo('.hero-media img', { scale: 1.12, opacity: 0 }, { scale: 1, opacity: 1, duration: 2, ease: 'power2.out', delay: .45 });
      gsap.fromTo('.hero-copy > *', { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: .1, ease: 'power3.out', delay: .9 });
    }
    setTimeout(function () { gate.remove(); }, 2000);
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (gate) {
    window.scrollTo(0, 0);
    root.classList.add('entry-open');
    if (window.lenis) window.lenis.stop();
    gateTap.addEventListener('click', enter);
    gate.addEventListener('click', enter);             // a tap anywhere on the black screen works too
    addEventListener('keydown', function k(e) { if (e.key === 'Enter' || e.key === ' ') { removeEventListener('keydown', k); enter(); } });
  }
  show();
})();

// WhatsApp help taps count too (anonymous, see festival.js)
(function () { var w = document.getElementById('waHelp'); if (w) w.addEventListener('click', function () { if (window.IY) IY.once('whatsapp', ''); }); })();
