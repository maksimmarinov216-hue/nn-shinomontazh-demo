/* Микро-анимации: появление блоков при прокрутке и блик под пальцем/курсором.
   Без зависимостей. Если JS выключен — всё видно сразу (класс .js ставится в <head>). */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Появление блоков
  var items = document.querySelectorAll('.reveal');
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  // 2. Интерактивный блик на карточках услуг и преимуществ
  if (reduce) return;
  var tiles = document.querySelectorAll('.price-list li, .tag-list li, .praise li, .demo-card');
  tiles.forEach(function (el) {
    el.classList.add('glare');
    var frame = 0, x = 0, y = 0;
    function paint() {
      frame = 0;
      el.style.setProperty('--gx', x + 'px');
      el.style.setProperty('--gy', y + 'px');
    }
    function move(ev) {
      var r = el.getBoundingClientRect();
      x = ev.clientX - r.left; y = ev.clientY - r.top;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', function (ev) { move(ev); el.classList.add('is-lit'); }, { passive: true });
    el.addEventListener('pointerenter', function () { el.classList.add('is-lit'); }, { passive: true });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (t) {
      el.addEventListener(t, function (ev) {
        var touch = ev.pointerType !== 'mouse';
        if (t === 'pointerup' && !touch) return; // мышь ещё над карточкой
        // на тач-экране блик немного задерживается после касания
        var delay = touch ? 450 : 0;
        setTimeout(function () { el.classList.remove('is-lit'); }, delay);
      }, { passive: true });
    });
  });
})();
