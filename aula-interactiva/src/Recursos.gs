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
  return buscarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: aluId, rec_id: rec });
}

/**
 * defensa = true: el lab abre en modo defensa libre (retos gemelos donde los haya, sin pistas y sin guardar nada).
 * defensa = '<def_id>': la defensa en curso del alumno (DefensasEnCurso.gs): además, solo sus retos de este lab, y cada
 * «Comprobar» va a DEF_ALUMNO. Si su cita no está en curso, no se sirve nada del lab.
 * probar = '<reto_id>': el docente prueba un reto propio (RetosPropios.gs): el lab se abre en ese reto, aunque sea de práctica
 * de un alumno. Para el alumnado se ignora.
 */
function paginaRecurso_(rec, docente, alumno, grupoId, defensa, probar) {
  var cfg = labDe_(rec);
  if (!cfg) return ContentService.createTextOutput('Ese laboratorio no existe.');
  var cita = null;
  if (typeof defensa === 'string' && defensa) {
    /* No hace falta que el lab esté abierto en una sesión: basta con la cita en curso */
    try { cita = defensaDelLab_(exigirAlumno_(), defensa, rec); } catch (e) { cita = null; }
    if (!cita) return ContentService.createTextOutput('Tu defensa no está en curso. Espera a que tu profesor la empiece y vuelve al aula: ' + urlApp_());
    if (!cita.retos.length) return ContentService.createTextOutput('En tu defensa no hay retos de este laboratorio. Vuelve al aula: ' + urlApp_());
    defensa = true;
  } else if (!docente) {
    try { alumno = alumnoEn_(rec, grupoId); } catch (e) {
      return ContentService.createTextOutput('Este laboratorio no está abierto en tu grupo. Vuelve al aula: ' + urlApp_());
    }
  }
  defensa = defensa === true;
  /* Estado de las entregas de las tareas de este grupo y lab (como mucho una vez cada pocos minutos; nunca falla) */
  if (!defensa) sincronizarEntregasLab_(docente ? grupoTaller_() : alumno.grupo_id, rec);
  /* En modo defensa no viaja nada guardado del alumno (ni su localStorage ni su código) */
  var p = defensa ? null : progresoDe_(docente ? 'DOCENTE' : alumno.alu_id, rec);
  /* Tareas de Classroom de este lab: entregadas (modo práctica) o con todo hecho (enlace para entregar) */
  var tareas = null;
  if (!defensa) {
    try { tareas = tareasParaLab_(docente ? 'DOCENTE' : alumno.alu_id, docente ? grupoTaller_() : alumno.grupo_id, rec, json_(p && p.datos_json, {})); } catch (e) { tareas = null; }
  }
  if (tareas && !tareas.tareas.length) tareas = null;
  /* Retos de las sesiones del lab que su grupo aún no tiene abiertas (SesionesLab.gs) */
  var sinAbrir = defensa || docente ? {} : retosSinAbrir_(alumno, rec, json_(p && p.datos_json, {}));
  probar = defensa ? '' : retoAProbar_(rec, docente, probar);
  var local = json_(p && p.local_json, {});
  if (probar) local = localParaProbar_(rec, cfg.prefijo, local, probar);
  var html = HtmlService.createHtmlOutputFromFile(cfg.archivo).getContent();
  var puente = '<script>' + puenteJs_({ rec: rec, prefijo: cfg.prefijo, url: urlApp_(), local: local, probar: probar || undefined, grupo: docente || cita ? '' : alumno.grupo_id, version: cfg.titulo + (cfg.propio ? '' : ' · v' + versionDe_(rec)),
    entrega: defensa ? null : estadoEntrega_(docente ? 'DOCENTE' : alumno.alu_id, rec), costes: costesDeLab_(rec), defensa: defensa,
    cita: cita ? { def_id: cita.def_id, nombre: cita.nombre, retos: cita.retos } : null, tareas: tareas, sin_abrir: sinAbrir,
    lab: cfg.propio ? fichaLabPropio_(docente ? { alu_id: 'DOCENTE', grupo_id: '' } : alumno, rec, cfg, p) : undefined }) + '\n' +
    /* Defensa en curso: pantalla completa, marco verde (rojo parpadeante al final) y temporizador (DefensasPantalla.gs) */
    (cita ? defensaPantallaJs_(cita.def_id, cita.pantalla) + '\n' : '') + avisosJs_() +
    (defensa ? '' : '\n' + entregasJs_() + (tareas ? '\n' + tareasJs_() : '') + (docente ? '' : '\n' + notificacionesJs_()) +
      (labsTelemetria_().indexOf(rec) >= 0 ? '\n' + telemetriaJs_() : '')) + '</script>';
  var m = html.match(/<head[^>]*>/i);
  html = m ? html.replace(m[0], m[0] + puente) : puente + html;
  return HtmlService.createHtmlOutput(html).setTitle(cfg.titulo + ' · ' + NOMBRE_APP).setFaviconUrl(FAVICON_LABS)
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
    '  var DEF = AULA.defensa === true;',
    /* En modo defensa no se toca el localStorage del lab: ni se restaura ni se sube (no cambia el progreso) */
    '  var ls = null; if (!DEF) { try { ls = window.localStorage; } catch (e) { ls = null; } }',
    '  var set0 = ls ? Storage.prototype.setItem : null, del0 = ls ? Storage.prototype.removeItem : null;',
    '  function claves() { var k = []; for (var i = 0; ls && i < ls.length; i++) { var c = ls.key(i); if (c && c.indexOf(AULA.prefijo) === 0) k.push(c); } return k; }',
    '  if (ls) { try {',
    '    claves().forEach(function (c) { del0.call(ls, c); });',
    '    Object.keys(AULA.local || {}).forEach(function (c) { if (c.indexOf(AULA.prefijo) === 0) set0.call(ls, c, String(AULA.local[c])); });',
    '  } catch (e) {} }',
    '  var real = google.script.run, espera = null, sucio = false;',
    '  window.__aulaRun = real; window.__aulaRec = AULA.rec; window.__aulaPosAviso = "left:86px;bottom:8px"; window.__aulaEntrega = AULA.entrega; window.__aulaGrupo = AULA.grupo || ""; window.__aulaVersion = AULA.version || ""; window.__aulaDefensa = DEF; if (AULA.lab) window.__aulaLab = AULA.lab;',
    '  window.__aulaCostePista = function (id) { var c = AULA.costes || {}; id = String(id); return c.retos && c.retos.hasOwnProperty(id) ? c.retos[id] : (typeof c.lab === "number" ? c.lab : 0.25); };',
    '  window.__aulaRecargar = function () { var a = document.createElement("a"); a.href = AULA.url + "?r=" + encodeURIComponent(AULA.rec) + (AULA.grupo ? "&g=" + encodeURIComponent(AULA.grupo) : "") + (AULA.cita ? "&defensa=" + encodeURIComponent(AULA.cita.def_id) : DEF ? "&defensa=1" : ""); a.target = "_top"; document.body.appendChild(a); a.click(); };',
    /* Defensa en curso: solo sus retos de este lab; cada «Comprobar» se apunta en DEF_ALUMNO (nunca en PROGRESO) */
    '  window.__aulaDefensaRetos = AULA.cita ? AULA.cita.retos.slice() : null; window.__aulaDefensaNombre = AULA.cita ? AULA.cita.nombre : "";',
    '  window.__aulaDefensaResultado = function (reto, datos, alAcabar) { if (!AULA.cita) return; var fin = alAcabar || function () {};',
    '    real.withSuccessHandler(function (r) { fin(true, r); }).withFailureHandler(function (e) { fin(false, e && e.message ? e.message : "No se ha podido guardar."); })',
    '      .aulaDefensaResultado(AULA.cita.def_id, AULA.rec, reto, datos || {}); };',
    /* Tareas de Classroom: retos bloqueados (modo práctica en el lab) y aviso con el enlace para entregar (tareasJs_) */
    '  window.__aulaTareas = AULA.tareas || null;',
    '  window.__aulaBloqueado = function (clave) { var t = window.__aulaTareas; return !!(t && t.bloqueados && Object.prototype.hasOwnProperty.call(t.bloqueados, String(clave))); };',
    /* Sesiones del lab que su grupo aún no tiene abiertas: la página no enseña esos retos ni su teoría */
    '  window.__aulaCerrado = function (clave) { return Object.prototype.hasOwnProperty.call(AULA.sin_abrir || {}, String(clave)); };',
    '  function trasGuardar(metodo, args, r) { try { if (window.__aulaTrasGuardar) window.__aulaTrasGuardar(metodo, args, r); } catch (e) {} }',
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
    /* En modo defensa, ninguna llamada del lab llega a aulaRecurso: así no se puede escribir en PROGRESO */
    '    if (DEF) return function () { if (ko) setTimeout(function () { ko(new Error("En la defensa no se guarda el progreso.")); }, 0); };',
    '    return function () { var r = real, args = Array.prototype.slice.call(arguments);',
    /* El docente prueba un reto propio: se pide con los demás (el servidor solo se lo da a él) */
    '      if (AULA.probar && (p === "retosPropiosPython" || p === "aulaRetosPropios")) args = [AULA.probar];',
    '      r = r.withSuccessHandler(function (x) { trasGuardar(String(p), args, x); if (ok) ok(x); }); if (ko) r = r.withFailureHandler(ko);',
    '      r.aulaRecurso(AULA.rec, String(p), args, AULA.grupo || ""); };',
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
  var cfg = labDe_(rec), accion = METODOS_RECURSO[String(metodo)];
  /* En un lab propio solo valen sus acciones: las de los labs del código dejarían progreso sin sentido */
  var propia = TIPO_DE_ACCION_PROPIA.hasOwnProperty(accion);
  if (!cfg || !accion || !!cfg.propio !== propia) throw new Error('Llamada no válida.');
  var yo = alumnoEn_(rec, grupoId);
  args = Array.isArray(args) ? args.slice(0, 3) : [];
  if (propia) return accionLabPropio_(accion, yo, rec, cfg, args);
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === yo.grupo_id; })[0];
  var grupo = g ? g.nombre : '', correo = yo.docente ? correoDocente_() : correoActivo_();
  var p = progresoDe_(yo.alu_id, rec), datos = json_(p && p.datos_json, {});

  if (accion === 'estadoReflexion' || accion === 'guardarReflexion') {
    if (!esReflexion_(rec)) throw new Error('Llamada no válida.');
    return accionReflexion_(accion, yo, rec, args);
  }
  if (accion === 'estado') return { correo: correo, nombre: yo.nombre, grupo: grupo, hechos: hechosLista_(datos.hechos, cfg), pistas: datos.pistas || {} };
  if (accion === 'estadoPython') {
    return { correo: correo, alumno: { nombre: yo.nombre, grupo: grupo }, hechos: datos.hechos || {}, codigos: datos.codigos || {}, pistas: datos.pistas || {} };
  }
  if (accion === 'alumnoPython') return true; /* el nombre y el grupo los pone el aula */
  /* Retos propios que le tocan en este lab: los aprobados para su grupo y los suyos de práctica (RetosPropios.gs) */
  if (accion === 'retosPropios') {
    var ocultos = [], propiosLab = retosPropiosLab_(yo, rec, args[0], datos, ocultos);
    return ocultos.length ? { retos: propiosLab, sin_abrir: ocultos } : { retos: propiosLab };
  }

  /* Retos de una tarea entregada o cerrada: no cambian (ni superados, ni código, ni pistas) (TareasBloqueo.gs) */
  var bloq = retosBloqueados_(yo.alu_id, yo.grupo_id, rec), rechazados = [], sinAbrir = retosSinAbrir_(yo, rec, datos);
  /* Retos propios (RetosPropios.gs), antes del bloqueo: qué evaluables hay y si «RP-…» es de los aprobados que le salen */
  var ctxPropios = LAB_PROPIOS_EN_NOTA[rec] ? contextoPropios_() : null, idPropio = '';
  if ((accion === 'retoPython' || accion === 'pista') && RE_RETO_PROPIO_ID.test(String(args[0]))) {
    if (filasRetosPropiosLab_(yo, rec).some(function (s) { return s.tipo === 'sesion' && s.fila.reto_id === String(args[0]); })) idPropio = String(args[0]);
  }
  return conBloqueo_(function () {
    var q = progresoDe_(yo.alu_id, rec), d = json_(q && q.datos_json, {}), retos = 0;
    if (accion === 'guardar') {
      var ya = hechosLista_(d.hechos, cfg), nuevos = hechosLista_((args[0] && Array.isArray(args[0].hechos)) ? args[0].hechos : [], cfg);
      /* Los nuevos de retos bloqueados no entran; el resto, sí (no se lanza error: el lab volvería a intentarlo sin fin) */
      nuevos = nuevos.filter(function (n) {
        if (ya.indexOf(n) >= 0 || !(bloq.hasOwnProperty(String(n)) || sinAbrir.hasOwnProperty(String(n)))) return true;
        rechazados.push(n); return false;
      });
      d.hechos = hechosLista_(ya.concat(nuevos), cfg);
      retos = d.hechos.length;
    } else if (accion === 'retoPython') {
      var id = String(args[0]);
      if (cfg.ids.indexOf(id) < 0 && id !== idPropio) throw new Error('Reto desconocido.');
      if (bloq.hasOwnProperty(id)) throw new Error(MENSAJE_RETO_BLOQUEADO);
      if (sinAbrir.hasOwnProperty(id)) throw new Error(MENSAJE_RETO_SIN_ABRIR);
      d.hechos = d.hechos && typeof d.hechos === 'object' && !Array.isArray(d.hechos) ? d.hechos : {};
      d.codigos = d.codigos && typeof d.codigos === 'object' ? d.codigos : {};
      if (!d.hechos[id]) d.hechos[id] = ahora_();
      /* El código de un reto propio va solo en la copia del navegador (local_json) */
      if (!idPropio) d.codigos[id] = String(args[1] == null ? '' : args[1]).slice(0, 2500);
      retos = Object.keys(d.hechos).filter(function (k) { return cfg.ids.indexOf(k) >= 0; }).length;
    } else if (accion === 'pista') {
      var pid = idPropio || claveReto_(rec, args[0]), n = Number(args[1]);
      if (!pid || (n !== 1 && n !== 2)) throw new Error('Pista no válida.');
      if (bloq.hasOwnProperty(pid)) throw new Error(MENSAJE_RETO_BLOQUEADO);
      if (sinAbrir.hasOwnProperty(pid)) throw new Error(MENSAJE_RETO_SIN_ABRIR);
      /* En un reto propio que no le cuenta, las pistas no restan: no se anotan */
      if (idPropio && idsPropiosSesion_(propiosQueCuentan_(yo.alu_id, rec, d, ctxPropios)).indexOf(idPropio) < 0) return true;
      d.pistas = d.pistas && typeof d.pistas === 'object' ? d.pistas : {};
      var ant = d.pistas[pid] || { n: 0, pen: false };
      /* La pista 2 solo cuenta si se abre antes de superar el reto; nunca se quita */
      if (n > ant.n) d.pistas[pid] = { n: n, pen: !!ant.pen || (n === 2 && !superado_(d, cfg, pid)), fecha: ahora_() };
      if (n > ant.n) anotarPistaTelemetria_(yo.alu_id, rec, pid, n);
      retos = retosDe_(d, cfg);
    }
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: rec, datos_json: JSON.stringify(d),
      retos: String(retos), nota: cfg.retos ? notaRetos_(d, rec, null, ctxPropios ? propiosQueCuentan_(yo.alu_id, rec, d, ctxPropios) : null) : '',
      actualizado: ahora_() });
    return accion === 'guardar' ? { hechos: d.hechos, rechazados: rechazados } : true;
  });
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
  var cfg = labDe_(rec);
  if (!cfg) throw new Error('Laboratorio desconocido.');
  var yo = alumnoEn_(rec, grupoId);
  var limpio = {};
  Object.keys(foto || {}).slice(0, 50).forEach(function (k) {
    if (String(k).indexOf(cfg.prefijo) === 0 && String(k).length <= 80) limpio[k] = String(foto[k] == null ? '' : foto[k]);
  });
  /* Retos de una tarea entregada o cerrada: en la copia se quedan como en el servidor (TareasBloqueo.gs) */
  var bloq = retosBloqueados_(yo.alu_id, yo.grupo_id, rec), rechazados = [], aMedias = !yo.docente && hastaSesionLab_(yo.grupo_id, rec) < numSesionesLab_(rec);
  if (aMedias || Object.keys(bloq).length) {
    var p = progresoDe_(yo.alu_id, rec), d = json_(p && p.datos_json, {});
    /* Igual con los de las sesiones del lab sin abrir (SesionesLab.gs) */
    rechazados = localSinCambiosBloqueados_(rec, limpio, Object.assign({}, aMedias ? retosSinAbrir_(yo, rec, d) : {}, bloq), d);
  }
  var texto = JSON.stringify(limpio);
  if (texto.length > MAX_LOCAL) throw new Error('El progreso ocupa demasiado para guardarlo.');
  return conBloqueo_(function () {
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: rec, local_json: texto, actualizado: ahora_() });
    return rechazados.length ? { rechazados: rechazados } : true;
  });
}
