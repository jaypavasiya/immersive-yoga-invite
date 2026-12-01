/* Experience flow: the six stages sit on a ring and turn left → right in an endless loop,
   one stage every few seconds, like a slow clock (6 → 1 → 2 …). The front card is full size and
   bright; cards going round the back shrink, dim and pass behind, which gives the ring its depth.
   Swipe/drag spins it, a dot jumps to a stage. No scroll hijacking, so nothing can freeze or go blank. */
(function () {
  var sec = document.querySelector('.xp'), stage = document.getElementById('xpStage');
  if (!sec || !stage) return;
  var cards = [].slice.call(stage.querySelectorAll('.xp-card'));
  var dots = [].slice.call(sec.querySelectorAll('.xp-dot'));
  var capN = document.getElementById('xpCapN'), capT = document.getElementById('xpCapT'), cap = capN.parentNode, capTimer = 0;
  var N = cards.length, STEP = 360 / N, HOLD = 500, MOVE = 1100;   // pause on each stage, then a smooth 1.1 s glide
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;                                   // stays a plain swipeable row
  sec.classList.add('xp-live');

  var ang = 0, target = 0, front = -1, visible = false, holdUntil = 0, drag = null, last = 0;
  function radius() { return Math.min(innerWidth * .36, 430); }

  function render() {
    var R = radius();
    for (var i = 0; i < N; i++) {
      var th = (i * STEP - ang) * Math.PI / 180;         // clockwise: the next stage waits on the right and glides right → left
      var x = Math.sin(th) * R, d = (Math.cos(th) + 1) / 2;   // d: 1 = front, 0 = back
      var s = .5 + .5 * d, y = (1 - d) * -26;
      var c = cards[i];
      c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
      c.style.opacity = (.18 + .82 * Math.pow(d, 1.4)).toFixed(3);
      c.style.filter = 'brightness(' + (.4 + .6 * d).toFixed(3) + ')';
      c.style.zIndex = Math.round(d * 100);
      c.style.setProperty('--d', d.toFixed(3));
    }
    var f = ((Math.round(ang / STEP) % N) + N) % N;    // which stage is at the front (ang = i·STEP puts stage i there)
    if (f !== front) {
      front = f;
      var fi = f;                                        // the title under the ring fades out, swaps, fades in
      // the title slides out to the left and the new one slides in from the right, like the cards
      cap.classList.remove('in'); cap.classList.add('out'); clearTimeout(capTimer);
      capTimer = setTimeout(function () {
        capN.textContent = (fi < 9 ? '0' : '') + (fi + 1); capT.textContent = cards[fi].querySelector('h3').textContent;
        cap.classList.remove('out'); cap.classList.add('in'); void cap.offsetWidth; cap.classList.remove('in');
      }, 280);
      dots.forEach(function (d, k) { d.classList.toggle('on', k === f); d.setAttribute('aria-current', k === f ? 'true' : 'false'); });
    }
  }

  var ease = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };   // easeInOutCubic
  var glide = null;                                     // { from, to, t0, dur }
  function glideTo(to, dur) { glide = { from: ang, to: to, t0: performance.now(), dur: dur || MOVE }; target = to; }
  function tick(t) {
    requestAnimationFrame(tick);
    if (!visible || document.hidden) { if (glide) glide.t0 = t - (glide.p || 0) * glide.dur; return; }
    if (!drag) {
      if (glide) {
        var k = Math.min(1, (t - glide.t0) / glide.dur); glide.p = k;
        ang = glide.from + (glide.to - glide.from) * ease(k);
        if (k >= 1) { glide = null; holdUntil = Math.max(holdUntil, t + HOLD); }
      } else if (t > holdUntil) glideTo(Math.round(ang / STEP) * STEP + STEP);   // next stage, left → right
    }
    render();
  }

  // swipe / drag to spin (vertical page scroll stays free: touch-action pan-y)
  stage.addEventListener('pointerdown', function (e) {
    glide = null; drag = { x: e.clientX, a: ang, id: e.pointerId, moved: false };
  });
  addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; stage.classList.add('dragging'); try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
    ang = drag.a - dx * (STEP / (radius() * .9));      // cards follow the finger; a card-width swipe ≈ one stage
    target = ang;
  });
  function end() {
    if (!drag) return;
    glideTo(Math.round(ang / STEP) * STEP, 500);      // settle on the nearest stage
    holdUntil = performance.now() + 2500;             // after a swipe, give them a moment to look
    drag = null; stage.classList.remove('dragging');
  }
  addEventListener('pointerup', end); addEventListener('pointercancel', end);

  dots.forEach(function (d, k) {
    d.addEventListener('click', function () {
      var cur = Math.round(ang / STEP), base = cur - (((cur % N) + N) % N);
      var to = base + k; if (to - cur > N / 2) to -= N; if (cur - to > N / 2) to += N;
      glideTo(to * STEP, 700); holdUntil = performance.now() + 2500;
    });
  });

  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }, { rootMargin: '100px 0px' }).observe(stage);
  // the phone Book bar steps aside while the ring and its title are on screen
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { document.documentElement.classList.toggle('xp-on', e[0].isIntersecting); }, { threshold: .35 }).observe(sec);
  else visible = true;
  holdUntil = performance.now() + 1200;
  render();
  requestAnimationFrame(tick);
})();
