/* Runs before first paint. Decides whether the arrival animation plays. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var seen = window.sessionStorage.getItem('rho-arrived');
    var atTop = !location.hash || location.hash === '#top';
    if (d.hasAttribute('data-home') && !reduce && !seen && atTop) d.classList.add('arrival');
  } catch (e) { /* storage blocked: skip the arrival */ }
  // Safety net: never leave the page hidden if site.js fails to load.
  setTimeout(function () { d.classList.remove('arrival'); }, 7000);
})();
