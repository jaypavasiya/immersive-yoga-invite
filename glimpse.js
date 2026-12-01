/* Glimpse film: silent, looping, no controls. Loads only when the guest scrolls near it
   (desktop gets 1080p, phones 720p), plays while on screen, pauses when off screen.
   The small speaker button plays the film's own sound and pauses the mantra meanwhile. */
(function () {
  var v = document.getElementById('glimpseVideo'), snd = document.getElementById('glimpseSound');
  if (!v) return;
  v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');
  var loaded = false, visible = false;
  function load() {
    if (loaded) return; loaded = true;
    var big = Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1) >= 2200 && innerWidth >= 900;
    v.src = big ? v.dataset.srcLarge : v.dataset.srcSmall;
    v.preload = 'auto'; v.load();
  }
  function setSound(on) {
    v.muted = !on;
    snd.setAttribute('aria-pressed', String(on));
    snd.setAttribute('aria-label', on ? 'Mute the film' : "Play the film's sound");
    if (window.IYMusic) window.IYMusic.duck(on);
  }
  if (window.IYMusic) window.IYMusic.onReclaim(function () { setSound(false); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { if (e[0].isIntersecting) load(); }, { rootMargin: '600px 0px' }).observe(v);
    new IntersectionObserver(function (e) {
      visible = e[0].isIntersecting;
      if (visible) { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else { v.pause(); if (!v.muted) setSound(false); }
    }, { threshold: .35 }).observe(v);
  } else { load(); v.play(); }
  snd.addEventListener('click', function () {
    setSound(v.muted);
    if (!v.muted && window.IY) IY.once('video_sound');
    if (!v.muted && v.paused) v.play().catch(function () {});
  });
  // back on the tab: carry on if it is on screen
  document.addEventListener('visibilitychange', function () { if (!document.hidden && visible) v.play().catch(function () {}); });
})();
