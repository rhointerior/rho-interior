(function () {
  'use strict';

  var root = document.documentElement;
  /* every page but the welcome is a stack of full screens that scrolls inside <main> */
  var stack = document.querySelector('.stack'), screens = stack ? Array.prototype.slice.call(stack.children) : [];
  var page = window.rhoPage = {
    stack: stack, screens: screens,
    y: function () { return stack ? stack.scrollTop : window.scrollY || 0; },
    h: function () { return stack ? stack.clientHeight : window.innerHeight; },
    full: function () { return stack ? stack.scrollHeight : root.scrollHeight; },
    at: function () { var mid = page.y() + page.h() / 2, n = 0; screens.forEach(function (s, k) { if (s.offsetTop <= mid) n = k; }); return n; }
  };
  var from = Number(document.body.dataset.from || 0); // the ruler runs on: each page starts a metre further along
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── navigation: solid bar after the hero, mobile menu, current section ── */
  var nav = document.getElementById('nav');
  var toggle = document.getElementById('menu-toggle');

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  /* touch screens wide enough for the full menu have no hover: first tap opens the list, second tap follows the link */
  var groups = [].slice.call(document.querySelectorAll('.nav__group')), touched = false;
  function openGroup(g) { groups.forEach(function (x) { x.classList.toggle('is-open', x === g); }); }
  document.addEventListener('pointerdown', function (e) {
    touched = e.pointerType === 'touch';
    if (!e.target.closest || !e.target.closest('.nav__group')) openGroup(null);
  }, true);
  document.getElementById('menu').addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    var g = a.closest('.nav__group');
    if (touched && g && !a.classList.contains('nav__sub') && !g.classList.contains('is-open') && window.matchMedia('(min-width: 900px)').matches) {
      e.preventDefault(); openGroup(g); return;
    }
    openGroup(null); setMenu(false);
    if (a.classList.contains('nav__sub')) a.blur();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });

  /* ── tape measure: 1px = 1mm, travels 1:1 with the page ── */
  var tape = document.getElementById('tape');
  var reading = document.getElementById('tape-reading');
  var marker = reading.parentNode;
  var level = 0.5; // the marker sits level with the mouse, or halfway down without one
  var ticking = false;

  function buildTape() {
    var h = Math.max(page.full(), window.innerHeight);
    tape.style.height = h + 'px';
    Array.prototype.slice.call(tape.querySelectorAll('.tape__n')).forEach(function (n) { n.remove(); });
    for (var m = from ? 0 : 1; m * 1000 < h; m++) {
      var n = document.createElement('span');
      n.className = 'tape__n';
      n.textContent = (m + from) + ' m';
      n.style.top = (m * 1000 + 8) + 'px';
      tape.appendChild(n);
    }
  }
  function frame() {
    ticking = false;
    var y = page.y();
    tape.style.transform = 'translate3d(0,' + (-y) + 'px,0)';
    marker.style.top = (level * 100) + '%';
    reading.classList.toggle('is-above', level > 0.95);
    reading.textContent = (from + (y + window.innerHeight * level) / 1000).toFixed(2) + ' m';
    if (stack) {   // clear over a full picture or drawing at rest, solid while anything passes under it
      var s = screens[page.at()]; nav.classList.toggle('is-solid', !s.classList.contains('screen--bleed') || Math.abs(y - s.offsetTop) > 14);
    }
  }
  function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  if (!reduceMotion) window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    level = Math.max(0, Math.min(1, e.clientY / window.innerHeight)); onScroll();
  }, { passive: true });
  if (!reduceMotion) {
    ['touchstart', 'touchmove'].forEach(function (n) {
      document.addEventListener(n, function (e) {
        level = Math.max(0, Math.min(1, e.touches[0].clientY / window.innerHeight)); tape.parentNode.classList.add('is-read'); onScroll();
      }, { passive: true });
    });
    ['touchend', 'touchcancel'].forEach(function (n) { document.addEventListener(n, function () { tape.parentNode.classList.remove('is-read'); }); });
  }
  window.addEventListener('resize', function () { buildTape(); onScroll(); });
  window.addEventListener('load', function () { buildTape(); frame(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { buildTape(); }).observe(screens[0] || document.body);
  buildTape(); frame();

  /* ── arrival: a point of light opens into the ρ, then the room is measured ── */
  function arrive() {
    var glyph = document.getElementById('glyph');
    var mark = document.getElementById('mark');
    var hero = document.querySelector('.hero');
    if (!root.classList.contains('arrival')) return;
    if ((window.scrollY || 0) > 40 || !glyph.animate) { root.classList.remove('arrival'); return; }
    try { window.sessionStorage.setItem('rho-arrived', '1'); } catch (e) {}

    var anim = glyph.animate([
      { opacity: 0, transform: 'rotate(-540deg) scale(.015)', filter: 'blur(14px) brightness(2.6)' },
      { opacity: 1, transform: 'rotate(0deg) scale(1)', filter: 'blur(0) brightness(1)' }
    ], { duration: 3200, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });

    setTimeout(function () { mark.classList.add('is-measured'); }, 2500);
    setTimeout(function () { hero.classList.add('is-composed'); root.classList.add('nav-in'); }, 3100);
    setTimeout(function () { root.classList.remove('arrival', 'nav-in'); anim.cancel(); }, 5200);
  }
  arrive();

  /* ── enlarge a drawing ── */
  (function () {
    var imgs = Array.prototype.slice.call(document.querySelectorAll('[data-enlarge] img'));
    if (!imgs.length) return;
    var box = document.createElement('dialog');
    box.className = 'lightbox';
    box.innerHTML = '<button type="button" class="lightbox__close">Close</button><img alt="">';
    document.body.appendChild(box);
    var big = box.querySelector('img');
    imgs.forEach(function (img) {
      img.tabIndex = 0; img.setAttribute('role', 'button');
      function open() { big.src = img.src; big.alt = img.alt; box.showModal(); }
      img.addEventListener('click', open);
      img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    box.addEventListener('click', function () { box.close(); });
  })();

  /* ── finished photo: once /projects/davonne-finished.jpg exists it replaces the render ── */
  Array.prototype.slice.call(document.querySelectorAll('img[data-final]')).forEach(function (img) {
    var probe = new Image();
    probe.onload = function () { img.src = probe.src; };
    probe.src = img.dataset.final;
  });

  /* ── forms ── */
  var loadedAt = Date.now();
  Array.prototype.slice.call(document.querySelectorAll('form[data-endpoint]')).forEach(function (form) {
    var status = form.querySelector('.form__status');
    var button = form.querySelector('button[type="submit"]');
    var stamp = form.querySelector('input[name="t"]');

    function say(state, text) { status.dataset.state = state; status.textContent = text; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (stamp) stamp.value = String(Date.now() - loadedAt);   // how long the form was open: bots answer at once
      var data = new URLSearchParams(new FormData(form));
      var email = form.querySelector('input[type="email"]').value.trim();
      if (form.dataset.endpoint.indexOf('preview:') === 0) { say('ok', 'This is a preview, so nothing was sent. The form will work on rhointerior.com.'); return; }
      button.disabled = true; say('', 'Sending...');

      fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
        body: data.toString()
      }).then(function (res) {
        if (res.status === 429) { say('error', 'Too many tries in a row. Wait a few minutes and try again.'); return; }
        if (res.status === 422) { form.elements.rho_x7.value = ''; say('error', "That didn't go through. Wait a few seconds and press the button again, or write to design@rhointerior.com."); return; }
        if (!res.ok) throw new Error('status ' + res.status);
        form.reset();
        say('ok', form.dataset.ok.replace('{email}', email));
      }).catch(function () {
        say('error', "That didn't send. Check your connection and try again, or write to design@rhointerior.com.");
      }).then(function () { button.disabled = false; });
    });
  });
})();
