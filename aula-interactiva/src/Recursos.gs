/**
 * Recursos.gs — Sirve cada recurso dentro de la webapp y guarda su progreso.
 *
 * Las páginas de los recursos son las mismas que las de sus webapps sueltas. Antes de su código
 * se inyecta un «puente» que:
 *   1. Restaura su localStorage desde el servidor (así se sigue en otro dispositivo) y lo vuelve
 *      a subir cuando cambia.
 *   2. Redirige sus llamadas google.script.run (aulaEstado, guardarRetoPython…) a aulaRecurso(),
 *      que guarda en PROGRESO con el seudónimo del alumno.
 */
function recursoAbierto_(grupoId, rec) {
  return sesionesAbiertas_(grupoId).some(function (s) { return s.recursos.split(',').indexOf(rec) >= 0; });
}
function progresoDe_(aluId, rec) {
  return leer_('PROGRESO').filter(function (p) { return p.alu_id === aluId && p.rec_id === rec; })[0] || null;
}

function paginaRecurso_(rec, docente, alumno, grupoId) {
  var cfg = CATALOGO[rec];
  if (!cfg) return ContentService.createTextOutput('Ese laboratorio no existe.');
  if (!docente) {
    try { alumno = alumnoEn_(rec, grupoId); } catch (e) {
      return ContentService.createTextOutput('Este laboratorio no está abierto en tu grupo. Vuelve al aula: ' + urlApp_());
    }
  }
  var p = progresoDe_(docente ? 'DOCENTE' : alumno.alu_id, rec);
  var html = HtmlService.createHtmlOutputFromFile(cfg.archivo).getContent();
  var puente = '<script>' + puenteJs_({ rec: rec, prefijo: cfg.prefijo, url: urlApp_(), local: json_(p && p.local_json, {}), grupo: docente ? '' : alumno.grupo_id, version: cfg.titulo + ' · v' + versionDe_(rec),
    entrega: estadoEntrega_(docente ? 'DOCENTE' : alumno.alu_id, rec) }) + '\n' + avisosJs_() + '\n' + entregasJs_() + (docente ? '' : '\n' + notificacionesJs_()) + '</script>';
  var m = html.match(/<head[^>]*>/i);
  html = m ? html.replace(m[0], m[0] + puente) : puente + html;
  return HtmlService.createHtmlOutput(html).setTitle(cfg.titulo + ' · ' + NOMBRE_APP)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** JSON seguro dentro de un <script>: sin «<» (no puede cerrar la etiqueta) ni «//» (Apps Script lo toma por comentario). */
function jsonEnScript_(o) {
  return JSON.stringify(o).replace(/</g, '\\u003c').replace(/\//g, '\\/').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function puenteJs_(datos) {
  return [
    '(function () {',
    '  var AULA = ' + jsonEnScript_(datos) + ';',
    '  var ls = null; try { ls = window.localStorage; } catch (e) { ls = null; }',
    '  var set0 = ls ? Storage.prototype.setItem : null, del0 = ls ? Storage.prototype.removeItem : null;',
    '  function claves() { var k = []; for (var i = 0; ls && i < ls.length; i++) { var c = ls.key(i); if (c && c.indexOf(AULA.prefijo) === 0) k.push(c); } return k; }',
    '  if (ls) { try {',
    '    claves().forEach(function (c) { del0.call(ls, c); });',
    '    Object.keys(AULA.local || {}).forEach(function (c) { if (c.indexOf(AULA.prefijo) === 0) set0.call(ls, c, String(AULA.local[c])); });',
    '  } catch (e) {} }',
    '  var real = google.script.run, espera = null, sucio = false;',
    '  window.__aulaRun = real; window.__aulaRec = AULA.rec; window.__aulaPosAviso = "left:86px;bottom:8px"; window.__aulaEntrega = AULA.entrega; window.__aulaGrupo = AULA.grupo || ""; window.__aulaVersion = AULA.version || "";',
    '  window.__aulaRecargar = function () { var a = document.createElement("a"); a.href = AULA.url + "?r=" + encodeURIComponent(AULA.rec) + (AULA.grupo ? "&g=" + encodeURIComponent(AULA.grupo) : ""); a.target = "_top"; document.body.appendChild(a); a.click(); };',
    '  function foto() { var o = {}; claves().forEach(function (c) { o[c] = ls.getItem(c); }); return o; }',
    '  function subir() { if (espera) { clearTimeout(espera); espera = null; } if (!sucio) return; sucio = false;',
    '    real.withFailureHandler(function () { sucio = true; }).aulaGuardarLocal(AULA.rec, foto(), AULA.grupo || ""); }',
    '  function cambio(k) { if (String(k).indexOf(AULA.prefijo) !== 0) return; sucio = true; if (!espera) espera = setTimeout(subir, 3000); }',
    '  if (ls) {',
    '    Storage.prototype.setItem = function (k, v) { set0.call(this, k, v); if (this === ls) cambio(k); };',
    '    Storage.prototype.removeItem = function (k) { del0.call(this, k); if (this === ls) cambio(k); };',
    '  }',
    '  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") subir(); });',
    '  window.addEventListener("pagehide", subir);',
    '  function corredor(ok, ko) { return new Proxy({}, { get: function (_, p) {',
    '    if (p === "withSuccessHandler") return function (f) { return corredor(f, ko); };',
    '    if (p === "withFailureHandler") return function (f) { return corredor(ok, f); };',
    '    if (p === "withUserObject") return function () { return corredor(ok, ko); };',
    '    return function () { var r = real; if (ok) r = r.withSuccessHandler(ok); if (ko) r = r.withFailureHandler(ko);',
    '      r.aulaRecurso(AULA.rec, String(p), Array.prototype.slice.call(arguments), AULA.grupo || ""); };',
    '  } }); }',
    '  try { google.script.run = corredor(null, null); } catch (e) {}',
    '  document.addEventListener("DOMContentLoaded", function () {',
    '    var a = document.createElement("a"); a.href = AULA.url; a.target = "_top"; a.textContent = "← Aula";',
    '    a.setAttribute("style", "position:fixed;left:8px;bottom:8px;z-index:99999;padding:6px 10px;border-radius:16px;' +
      'background:#1a73e8;color:#fff;font:600 13px system-ui,sans-serif;text-decoration:none;opacity:.85");',
    '    document.body.appendChild(a);',
    '  });',
    '})();'
  ].join('\n');
}

/** Llamadas de la página del recurso (las que hacían sus webapps sueltas), con el seudónimo del alumno. */
function aulaRecurso(rec, metodo, args, grupoId) {
  exigirAlumno_();
  rec = idSeguro_(rec);
  var cfg = CATALOGO[rec], accion = METODOS_RECURSO[String(metodo)];
  if (!cfg || !accion) throw new Error('Llamada no válida.');
  var yo = alumnoEn_(rec, grupoId);
  args = Array.isArray(args) ? args.slice(0, 3) : [];
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === yo.grupo_id; })[0];
  var grupo = g ? g.nombre : '', correo = yo.docente ? correoDocente_() : correoActivo_();
  var p = progresoDe_(yo.alu_id, rec), datos = json_(p && p.datos_json, {});

  if (accion === 'estado') return { correo: correo, nombre: yo.nombre, grupo: grupo, hechos: hechosLista_(datos.hechos, cfg) };
  if (accion === 'estadoPython') {
    return { correo: correo, alumno: { nombre: yo.nombre, grupo: grupo }, hechos: datos.hechos || {}, codigos: datos.codigos || {}, pistas: datos.pistas || {} };
  }
  if (accion === 'alumnoPython') return true; /* el nombre y el grupo los pone el aula */

  return conBloqueo_(function () {
    var q = progresoDe_(yo.alu_id, rec), d = json_(q && q.datos_json, {}), retos = 0;
    if (accion === 'guardar') {
      var nuevos = (args[0] && Array.isArray(args[0].hechos)) ? args[0].hechos : [];
      d.hechos = hechosLista_((d.hechos || []).concat(nuevos), cfg);
      retos = d.hechos.length;
    } else if (accion === 'retoPython') {
      var id = String(args[0]);
      if (cfg.ids.indexOf(id) < 0) throw new Error('Reto desconocido.');
      d.hechos = d.hechos && typeof d.hechos === 'object' && !Array.isArray(d.hechos) ? d.hechos : {};
      d.codigos = d.codigos && typeof d.codigos === 'object' ? d.codigos : {};
      if (!d.hechos[id]) d.hechos[id] = ahora_();
      d.codigos[id] = String(args[1] == null ? '' : args[1]).slice(0, 2500);
      retos = Object.keys(d.hechos).filter(function (k) { return cfg.ids.indexOf(k) >= 0; }).length;
    } else if (accion === 'pistaPython') {
      var pid = String(args[0]), n = Number(args[1]);
      if (cfg.ids.indexOf(pid) < 0 || (n !== 1 && n !== 2)) throw new Error('Pista no válida.');
      d.hechos = d.hechos && typeof d.hechos === 'object' && !Array.isArray(d.hechos) ? d.hechos : {};
      d.pistas = d.pistas && typeof d.pistas === 'object' ? d.pistas : {};
      var ant = d.pistas[pid] || { n: 0, pen: false };
      /* La pista 2 solo resta si se abre antes de superar el reto; nunca se quita */
      if (n > ant.n) d.pistas[pid] = { n: n, pen: !!ant.pen || (n === 2 && !d.hechos[pid]), fecha: ahora_() };
      retos = Object.keys(d.hechos).filter(function (k) { return cfg.ids.indexOf(k) >= 0; }).length;
    }
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: rec, datos_json: JSON.stringify(d),
      retos: String(retos), nota: cfg.retos ? String(notaRetos_(d, cfg, retos)).replace('.', ',') : '',
      actualizado: ahora_() });
    return accion === 'guardar' ? { hechos: d.hechos } : true;
  });
}

/** Nota sobre 10. En Python, cada reto superado con la pista 2 vale 1 - PENALIZACION_PISTA. */
function notaRetos_(d, cfg, retos) {
  var puntos = retos;
  if (cfg.servidor === 'python') {
    puntos = 0;
    Object.keys(d.hechos || {}).forEach(function (k) {
      if (cfg.ids.indexOf(k) >= 0) puntos += d.pistas && d.pistas[k] && d.pistas[k].pen ? 1 - PENALIZACION_PISTA : 1;
    });
  }
  return Math.round(puntos / cfg.retos * 100) / 10;
}
/** Cuántos retos se han superado con la pista 2 (para el panel del docente). */
function pistasPenalizadas_(d) {
  return Object.keys(d.pistas || {}).filter(function (k) { return d.pistas[k].pen && d.hechos && d.hechos[k]; }).length;
}

/** Retos superados como lista de números 0…n-1, sin repetir y ordenada (nunca se pierden). */
function hechosLista_(lista, cfg) {
  var vistos = {};
  return (Array.isArray(lista) ? lista : []).map(Number).filter(function (n) {
    if (n !== Math.floor(n) || n < 0 || n >= cfg.retos || vistos[n]) return false;
    vistos[n] = true; return true;
  }).sort(function (a, b) { return a - b; });
}

/** Copia del localStorage del recurso (solo sus claves) para seguir en otro dispositivo. */
function aulaGuardarLocal(rec, foto, grupoId) {
  exigirAlumno_();
  rec = idSeguro_(rec);
  var cfg = CATALOGO[rec];
  if (!cfg) throw new Error('Laboratorio desconocido.');
  var yo = alumnoEn_(rec, grupoId);
  var limpio = {};
  Object.keys(foto || {}).slice(0, 50).forEach(function (k) {
    if (String(k).indexOf(cfg.prefijo) === 0 && String(k).length <= 80) limpio[k] = String(foto[k] == null ? '' : foto[k]);
  });
  var texto = JSON.stringify(limpio);
  if (texto.length > MAX_LOCAL) throw new Error('El progreso ocupa demasiado para guardarlo.');
  return conBloqueo_(function () {
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: rec, local_json: texto, actualizado: ahora_() });
    return true;
  });
}
