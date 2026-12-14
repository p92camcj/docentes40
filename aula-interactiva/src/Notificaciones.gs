/**
 * Notificaciones.gs — Ventanas emergentes para el alumnado:
 * - Al alumno cuyo aviso se ha resuelto: cómo se resolvió y un botón para recargar.
 * - A todo el alumnado que usa un recurso: cuando sale una versión mayor o cada 5 versiones menores.
 * Las páginas lo preguntan al abrirse y cada pocos minutos mientras están a la vista.
 */
var MENORES_POR_AVISO = 5;

/** Versiones que se anuncian a todos: cada cambio de X, y cada 5 cambios de Y desde el último anuncio. */
function hitos_(rec) {
  var h = VERSIONES[rec].historial, res = [], prev = null, menores = 0, desde = 0;
  h.forEach(function (x, i) {
    var p = x.v.split('.').map(Number), hito = false, mayor = false;
    if (prev) {
      if (p[0] > prev[0]) { hito = true; mayor = true; }
      else if (p[1] > prev[1] && ++menores >= MENORES_POR_AVISO) hito = true;
    }
    if (hito) {
      res.push({ clave: rec + '@' + x.v, rec: rec, recurso: tituloRecurso_(rec), version: x.v, mayor: mayor,
        cambios: h.slice(desde, i + 1).map(function (c) { return c.cambios; }) });
      menores = 0; desde = i + 1;
    }
    prev = p;
  });
  return res;
}
/** Los anuncios que ya existían al estrenar esto no se muestran (si no, saldrían todos de golpe). */
function hitosBase_() {
  var p = PropertiesService.getScriptProperties(), b = p.getProperty('HITOS_BASE');
  if (b === null) {
    b = Object.keys(VERSIONES).map(function (k) { return hitos_(k).map(function (x) { return x.clave; }).join(','); }).filter(String).join(',');
    p.setProperty('HITOS_BASE', b);
  }
  return b.split(',');
}
/** Recursos que el alumno usa: los de las sesiones abiertas alguna vez en sus grupos (y el aula). */
function recursosDelAlumno_(grupos) {
  var ses = leer_('APERTURAS').filter(function (a) { return grupos.indexOf(a.grupo_id) >= 0; }).map(function (a) { return a.ses_id; });
  var recs = ['aula'];
  leer_('SESIONES').forEach(function (s) {
    if (ses.indexOf(s.ses_id) >= 0) s.recursos.split(',').forEach(function (r) { if (r && recs.indexOf(r) < 0) recs.push(r); });
  });
  return recs;
}

/** Lo que hay que enseñar ahora a este alumno. */
function aulaNotificaciones() {
  var yo = exigirAlumno_();
  if (yo.docente) return { resueltos: [], novedades: [] };
  aplicarVersiones_();
  var filas = alumnosActuales_(), ids = filas.map(function (f) { return f.alu_id; });
  var resueltos = leer_('AVISOS').filter(function (a) {
    return ids.indexOf(a.alu_id) >= 0 && estadoAviso_(a.estado) === 'resuelto' && a.actualizado && !a.visto_alumno;
  }).map(function (a) {
    var r = json_(a.respuestas, []), sis = r.filter(function (x) { return x.de === 'sistema' && x.estado === 'resuelto'; }).pop() || {};
    var rec = a.rec_id && CATALOGO[a.rec_id] ? a.rec_id : 'aula';
    var ver = VERSIONES[rec].historial.filter(function (x) { return x.v === a.version; })[0];
    return { aviso_id: a.aviso_id, recurso: tituloRecurso_(a.rec_id), texto: String(a.texto).slice(0, 160), version: a.version || '',
      mensaje: sis.texto || 'Resuelto.', cambios: ver ? ver.cambios : '',
      profe: r.filter(function (x) { return x.de === 'profe' && x.fecha === sis.fecha; }).map(function (x) { return x.texto; }).join('\n') };
  });
  var base = hitosBase_(), vistas = novedadesVistasCache_(), enHoja = [];
  filas.forEach(function (f) { String(f.novedades_vistas || '').split(',').forEach(function (c) { if (c) { vistas.push(c); enHoja.push(c); } }); });
  /* Lo visto que aún no llegó a la hoja (bloqueo ocupado): se intenta guardar otra vez, sin esperar */
  var pend = vistas.filter(function (c) { return enHoja.indexOf(c) < 0; });
  if (pend.length) try { guardarNovedadesVistas_(pend, 2000); } catch (e) {}
  var novedades = [];
  recursosDelAlumno_(filas.map(function (f) { return f.grupo_id; })).forEach(function (rec) {
    var hs = VERSIONES[rec] ? hitos_(rec) : [], u = hs[hs.length - 1];
    if (u && base.indexOf(u.clave) < 0 && vistas.indexOf(u.clave) < 0) novedades.push(u);
  });
  return { resueltos: resueltos, novedades: novedades };
}

/** El alumno ha visto la ventana: { avisos: [ids], novedades: [claves] }. */
function aulaNotificacionesVistas(d) {
  var yo = exigirAlumno_();
  if (yo.docente) return true;
  d = d || {};
  var avisos = (Array.isArray(d.avisos) ? d.avisos : []).slice(0, 30).map(idSeguro_);
  var claves = [];
  Object.keys(VERSIONES).forEach(function (k) { hitos_(k).forEach(function (x) { claves.push(x.clave); }); });
  var nuevas = (Array.isArray(d.novedades) ? d.novedades : []).map(String).filter(function (c) { return claves.indexOf(c) >= 0; });
  /* Primero en la caché (sin bloqueo): si la hoja está ocupada, la ventana no vuelve a salir al recargar */
  if (nuevas.length) {
    var cache = CacheService.getScriptCache(), k = claveNovedadesCache_(), v = novedadesVistasCache_();
    nuevas.forEach(function (c) { if (v.indexOf(c) < 0) v.push(c); });
    if (k) cache.put(k, v.slice(-60).join(','), 21600);
  }
  try {
    conBloqueo_(function () {
      var filas = alumnosActuales_(), ids = filas.map(function (f) { return f.alu_id; });
      /* Solo las filas de esos avisos, y una escritura para todos */
      if (avisos.length) guardarFilas_('AVISOS', ['aviso_id'], buscarFilas_('AVISOS', ['aviso_id'], avisos.map(function (id) { return { aviso_id: id }; }))
        .filter(function (a) { return a && ids.indexOf(a.alu_id) >= 0; })
        .map(function (a) { return { aviso_id: a.aviso_id, visto_alumno: ahora_() }; }));
      if (nuevas.length) guardarNovedadesVistas_(nuevas);
    });
  } catch (e) { if (avisos.length) throw e; }
  return true;
}
function claveNovedadesCache_() { var c = correoActivo_(); return c ? 'novedades_vistas:' + c : ''; }
function novedadesVistasCache_() {
  var k = claveNovedadesCache_(), t = k ? CacheService.getScriptCache().get(k) : null;
  return t ? String(t).split(',').filter(String) : [];
}
/** Añade claves a novedades_vistas de las filas del alumno. Dentro de conBloqueo_ o, con espera, tomando el bloqueo sin insistir. */
function guardarNovedadesVistas_(nuevas, espera) {
  var hacer = function () {
    alumnosActuales_().forEach(function (f) {
      var v = String(f.novedades_vistas || '').split(',').filter(String), antes = v.length;
      nuevas.forEach(function (c) { if (v.indexOf(c) < 0) v.push(c); });
      if (v.length > antes) guardarFila_('ALUMNADO', ['alu_id', 'grupo_id'], { alu_id: f.alu_id, grupo_id: f.grupo_id, novedades_vistas: v.slice(-60).join(',') });
    });
  };
  if (!espera || bloqueoTomado_) return hacer();
  var l = LockService.getScriptLock();
  if (!l.tryLock(espera)) return;
  bloqueoTomado_ = true;
  try { hacer(); SpreadsheetApp.flush(); } finally { bloqueoTomado_ = false; l.releaseLock(); }
}

/** JS de la ventana emergente (aula y recursos). Sin «//» ni innerHTML. Usa window.__aulaRun y window.__aulaRecargar. */
function notificacionesJs_() {
  return [
    '(function () {',
    '  if (window.__aulaNotif) return; window.__aulaNotif = true;',
    '  var abierta = false, ultima = 0, vistas = {};',
    '  try { (localStorage.getItem("aula-novedades-vistas") || "").split(",").forEach(function (c) { if (c) vistas[c] = 1; }); } catch (e) {}',
    '  function el(tag, estilo, texto) { var e = document.createElement(tag); if (estilo) e.setAttribute("style", estilo); if (texto) e.textContent = texto; return e; }',
    '  function pedir() { if (abierta || document.hidden || !window.__aulaRun || Date.now() - ultima < 60000) return; ultima = Date.now();',
    '    window.__aulaRun.withSuccessHandler(mostrar).withFailureHandler(function () {}).aulaNotificaciones(); }',
    '  function mostrar(n) {',
    '    if (n) n.novedades = n.novedades.filter(function (x) { return !vistas[x.clave]; });',
    '    if (!n || abierta || (!n.resueltos.length && !n.novedades.length)) return; abierta = true;',
    '    var fondo = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.45 system-ui,sans-serif");',
    '    fondo.id = "aula-notif"; fondo.setAttribute("role", "dialog"); fondo.setAttribute("aria-modal", "true");',
    '    var caja = el("div", "background:#fff;color:#1f2328;width:100%;max-width:480px;max-height:88vh;overflow:auto;border-radius:16px;padding:20px;box-sizing:border-box;box-shadow:0 10px 40px rgba(0,0,0,.3)");',
    '    n.resueltos.forEach(function (a) {',
    '      caja.appendChild(el("div", "font-size:40px;text-align:center;line-height:1", "✅"));',
    '      caja.appendChild(el("h2", "margin:8px 0 4px;font-size:19px;text-align:center", "¡Tu aviso está resuelto!"));',
    '      caja.appendChild(el("p", "margin:0 0 10px;text-align:center;color:#5f6670;font-size:13px", a.recurso + (a.version ? " · versión " + a.version : "")));',
    '      if (a.texto) caja.appendChild(el("p", "margin:0 0 8px;padding:8px 10px;background:#f1f3f4;border-radius:8px;font-size:14px", "Tu aviso: «" + a.texto + "»"));',
    '      caja.appendChild(el("p", "margin:0 0 8px;color:#188038;font-weight:600", a.mensaje));',
    '      if (a.cambios) caja.appendChild(el("p", "margin:0 0 8px;font-size:14px", "Qué ha cambiado: " + a.cambios));',
    '      if (a.profe) caja.appendChild(el("p", "margin:0 0 8px;font-size:14px;border-left:3px solid #1a73e8;padding-left:10px", "Tu profesor: " + a.profe));',
    '      caja.appendChild(el("hr", "border:0;border-top:1px solid #dde1e6;margin:14px 0"));',
    '    });',
    '    n.novedades.forEach(function (x) {',
    '      caja.appendChild(el("div", "font-size:40px;text-align:center;line-height:1", x.mayor ? "🚀" : "✨"));',
    '      caja.appendChild(el("h2", "margin:8px 0 4px;font-size:19px;text-align:center", (x.mayor ? "¡Gran novedad en " : "Novedades en ") + x.recurso + "!"));',
    '      caja.appendChild(el("p", "margin:0 0 8px;text-align:center;color:#5f6670;font-size:13px", "Versión " + x.version));',
    '      var ul = el("ul", "margin:0 0 8px;padding-left:20px;font-size:14px"); x.cambios.forEach(function (c) { ul.appendChild(el("li", "", c)); }); caja.appendChild(ul);',
    '      caja.appendChild(el("hr", "border:0;border-top:1px solid #dde1e6;margin:14px 0"));',
    '    });',
    '    var vistos = { avisos: n.resueltos.map(function (a) { return a.aviso_id; }), novedades: n.novedades.map(function (x) { return x.clave; }) };',
    '    vistos.novedades.forEach(function (c) { vistas[c] = 1; });',
    '    try { localStorage.setItem("aula-novedades-vistas", Object.keys(vistas).slice(-60).join(",")); } catch (e) {}',
    '    var B = "font:inherit;border-radius:20px;padding:9px 16px;cursor:pointer;";',
    '    var recargar = el("button", B + "border:0;background:#1a73e8;color:#fff;font-weight:600", "🔄 Recargar ahora"); recargar.type = "button";',
    '    var luego = el("button", B + "border:1px solid #c7ccd1;background:#fff;color:#1f2328", "Más tarde"); luego.type = "button";',
    '    caja.appendChild(el("p", "margin:0 0 12px;font-size:13px;color:#5f6670;text-align:center", "Recarga la página para tener la versión nueva."));',
    '    var pie = el("div", "display:flex;gap:8px;justify-content:center;flex-wrap:wrap"); pie.appendChild(luego); pie.appendChild(recargar); caja.appendChild(pie);',
    '    function cerrar(y) { recargar.disabled = luego.disabled = true; var hecho = false;',
    '      function fin() { if (hecho) return; hecho = true; fondo.remove(); abierta = false; if (y) window.__aulaRecargar ? window.__aulaRecargar() : location.reload(); }',
    '      window.__aulaRun.withSuccessHandler(fin).withFailureHandler(fin).aulaNotificacionesVistas(vistos); setTimeout(fin, 4000); }',
    '    recargar.onclick = function () { cerrar(true); }; luego.onclick = function () { cerrar(false); };',
    '    fondo.appendChild(caja); document.body.appendChild(fondo); recargar.focus();',
    '  }',
    '  setTimeout(pedir, 2500); setInterval(pedir, 180000);',
    '  document.addEventListener("visibilitychange", function () { if (!document.hidden) pedir(); });',
    '})();'
  ].join('\n');
}
