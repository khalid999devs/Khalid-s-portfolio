// Stands right behind #passage in index.html. While the app loads, the stars
// come in and form the galaxy. src/animations/passage.js goes on from here.
(function () {
  var w = window;
  var d = document;
  // Both from src/animations/level.js, put in by vite.config.js.
  __LEVEL__
  var known = firstLevel(w);
  d.documentElement.setAttribute('data-level', known.level);
  var boot = (w.__galaxy = {
    known: known,
    size: function (box) {
      var rect = box.getBoundingClientRect();
      var level = Number(d.documentElement.getAttribute('data-level'));
      var touch = matchMedia('(pointer: coarse)').matches;
      return {
        width: rect.width,
        height: rect.height,
        ratio: Math.min(w.devicePixelRatio || 1, level < 2 ? 1 : touch || level < 3 ? 1.5 : 2),
        count: level < 2 ? 7000 : touch || level < 3 ? 13000 : 26000,
      };
    },
  });
  if (d.documentElement.hasAttribute('data-boot-off')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var box = d.getElementById('passage');
  var canvas = box.lastChild;
  boot.at = performance.now();
  box.style.visibility = 'visible';
  box.firstChild.style.opacity = 1;
  if (!known.level || !w.Worker || !canvas.transferControlToOffscreen) return;

  var worker = new Worker(__WORKER__);
  var drawing = canvas.transferControlToOffscreen();
  boot.worker = worker;
  worker.onmessage = function (event) {
    // True or false, and later how long a frame took.
    if (typeof event.data === 'number') boot.pace = event.data;
    else boot.works = event.data;
  };
  worker.onerror = function () {
    boot.works = false;
  };
  worker.postMessage(['start', drawing, performance.timeOrigin], [drawing]);
  worker.postMessage(['size', boot.size(box)]);
  worker.postMessage(['gather', 1000]);
})();
