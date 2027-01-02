/* Evita que se quede guardada una versión antigua: pregunta cuál es la última sin pasar por la memoria del navegador y, si no es esta, recarga.
   Al publicar cambios: node version.mjs (sube el número en todas partes). */
(function () {
  'use strict';
  const V = document.documentElement.dataset.v, u = new URL(location.href);
  window.VERSION_MIRADA = V;
  document.querySelectorAll('[data-version]').forEach(e => { e.textContent = 'Versión ' + V; });
  fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(d => {
    const n = String(d.version); if (n === V || u.searchParams.get('v') === n) return;
    u.searchParams.set('v', n); location.replace(u.href);
  }).catch(() => { /* sin conexión: se sigue con la que hay */ });
})();
