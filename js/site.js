(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── navigation: solid bar after the hero, mobile menu, current section ── */
  var nav = document.getElementById('nav');
  var toggle = document.getElementById('menu-toggle');
  var links = Array.prototype.slice.call(document.querySelectorAll('#menu a:not(.btn)'));

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  document.getElementById('menu').addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });

  if ('IntersectionObserver' in window) {
    var sections = links.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          if (a.getAttribute('href') === '#' + en.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ── tape measure: 1px = 1mm, travels 1:1 with the page ── */
  var tape = document.getElementById('tape');
  var reading = document.getElementById('tape-reading');
  var marker = reading.parentNode;
  var level = 0.5; // the marker sits level with the mouse, or halfway down without one
  var ticking = false;

  function buildTape() {
    var h = Math.max(document.documentElement.scrollHeight, window.innerHeight);
    tape.style.height = h + 'px';
    Array.prototype.slice.call(tape.querySelectorAll('.tape__n')).forEach(function (n) { n.remove(); });
    for (var m = 1; m * 1000 < h; m++) {
      var n = document.createElement('span');
      n.className = 'tape__n';
      n.textContent = m + ' m';
      n.style.top = (m * 1000 + 8) + 'px';
      tape.appendChild(n);
    }
  }
  function frame() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    tape.style.transform = 'translate3d(0,' + (-y) + 'px,0)';
    marker.style.top = (level * 100) + '%';
    reading.classList.toggle('is-above', level > 0.95);
    reading.textContent = ((y + window.innerHeight * level) / 1000).toFixed(2) + ' m';
    nav.classList.toggle('is-solid', y > window.innerHeight * 0.55);
  }
  function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  if (!reduceMotion) window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    level = Math.max(0, Math.min(1, e.clientY / window.innerHeight)); onScroll();
  }, { passive: true });
  window.addEventListener('resize', function () { buildTape(); onScroll(); });
  window.addEventListener('load', function () { buildTape(); frame(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { buildTape(); }).observe(document.body);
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

  /* ── selected work: renders projects.js, otherwise the empty plate stays ── */
  var list = window.RHO_PROJECTS || [];
  if (list.length) {
    var grid = document.createElement('div');
    grid.className = 'projects';
    list.forEach(function (p) {
      var fig = document.createElement('figure');
      fig.className = 'project';
      var img = document.createElement('img');
      img.className = 'project__img';
      img.src = p.image; img.alt = p.alt || p.title; img.loading = 'lazy'; img.decoding = 'async';
      var title = document.createElement('h3');
      title.className = 'project__title'; title.textContent = p.title;
      var meta = document.createElement('p');
      meta.className = 'project__meta';
      meta.textContent = [p.type, p.location, p.year].filter(Boolean).join(', ');
      fig.appendChild(img); fig.appendChild(title); fig.appendChild(meta);
      grid.appendChild(fig);
    });
    document.getElementById('projects').appendChild(grid);
    var plate = document.getElementById('plate');
    if (plate) plate.remove();
  }


  /* ── drawings: tabs and enlarge ── */
  (function () {
    var root = document.querySelector('[data-views]');
    if (!root) return;
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    function show(tab) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        panel.hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; show(n); n.focus();
      });
    });
    var box = document.createElement('dialog');
    box.className = 'lightbox';
    box.innerHTML = '<button type="button" class="lightbox__close" aria-label="Close">Close</button><img alt="">';
    document.body.appendChild(box);
    var big = box.querySelector('img');
    Array.prototype.slice.call(root.querySelectorAll('.views__fig img')).forEach(function (img) {
      img.tabIndex = 0; img.setAttribute('role', 'button');
      function open() { big.src = img.src; big.alt = img.alt; if (box.showModal) box.showModal(); else box.setAttribute('open', ''); }
      img.addEventListener('click', open);
      img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    box.addEventListener('click', function () { box.close ? box.close() : box.removeAttribute('open'); });
  })();

  /* ── project photos: a figure with data-src swaps its placeholder for the photo once the file exists in /work ── */
  Array.prototype.slice.call(document.querySelectorAll('figure.ph[data-src]')).forEach(function (fig) {
    var probe = new Image();
    probe.onload = function () {
      var img = document.createElement('img');
      img.src = fig.dataset.src; img.alt = fig.dataset.alt || ''; img.decoding = 'async'; img.loading = 'lazy';
      fig.innerHTML = ''; fig.appendChild(img); fig.classList.add('is-photo');
    };
    probe.src = fig.dataset.src;
  });

  /* ── forms ── */
  var loadedAt = Date.now();
  Array.prototype.slice.call(document.querySelectorAll('form[data-endpoint]')).forEach(function (form) {
    var status = form.querySelector('.form__status');
    var button = form.querySelector('button[type="submit"]');
    var stamp = form.querySelector('input[name="t"]');
    if (stamp) stamp.value = String(loadedAt);

    function say(state, text) { status.dataset.state = state; status.textContent = text; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = new URLSearchParams(new FormData(form));
      var email = form.querySelector('input[type="email"]').value.trim();
      if (form.dataset.endpoint.indexOf('preview:') === 0) { say('ok', 'This is a preview, so nothing was sent. The form will work on rhointerior.com.'); return; }
      button.disabled = true; say('', 'Sending...');

      fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
        body: data.toString()
      }).then(function (res) {
        if (!res.ok) throw new Error('status ' + res.status);
        form.reset();
        if (stamp) stamp.value = String(loadedAt);
        say('ok', form.dataset.ok.replace('{email}', email));
      }).catch(function () {
        say('error', "That didn't send. Check your connection and try again, or write to design@rhointerior.com.");
      }).then(function () { button.disabled = false; });
    });
  });
})();
