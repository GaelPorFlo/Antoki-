// Antoki · aplica el tema (auto / claro / oscuro) antes de pintar la página, para que no parpadee.
(function () {
  var t = 'auto';
  try { t = JSON.parse(localStorage.getItem('antoki.tema')) || 'auto'; } catch (e) {}
  var oscuro = t === 'oscuro' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-tema', oscuro ? 'oscuro' : 'claro');
})();
