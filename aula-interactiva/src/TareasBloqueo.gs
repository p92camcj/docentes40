/**
 * TareasBloqueo.gs — Retos bloqueados por una tarea de Classroom entregada o cerrada.
 *
 * Estado de la entrega de un alumno en una tarea: el último cambio de HISTORIAL_ENTREGAS (por fecha).
 *   TURNED_IN                       → «entregada»: sus retos quedan bloqueados (no cambian ni la nota ni el código).
 *   RECLAIMED_BY_STUDENT a tiempo   → «anulada»: se desbloquean (puede seguir y volver a entregar).
 *   RECLAIMED_BY_STUDENT tarde      → «anulada_tarde»: queda anotada (ANULADA_FUERA_DE_PLAZO, origen «aula») y siguen
 *                                     bloqueados.
 *   RETURNED (el docente devuelve)  → no cambia nada: la entrega sigue como estaba.
 *   CERRADA_POR_PLAZO (aula)        → «cerrada_plazo»: no entregó a tiempo (o anuló y no volvió a entregar); bloqueados
 *                                     y calificada como entregada (TareasCierre.gs). Pasado su vencimiento ya se bloquea
 *                                     aunque el disparador aún no lo haya anotado.
 * Una tarea «cerrada» bloquea sus retos a todo el grupo. Las prórrogas individuales (fila PRORROGA) cambian el
 * vencimiento de ese alumno.
 *
 * Al anotar una entrega (TURNED_IN) se congela la nota de la tarea en HISTORIAL_ENTREGAS (columnas nota y detalle): el
 * valor de cada reto (1 superado, 1 − coste con la pista 2, 0 sin hacer) y la nota orientativa, media aritmética de sus
 * criterios (NotasCriterio.gs, que guarda además las notas por criterio en NOTAS).
 * aulaRecurso y aulaGuardarLocal (Recursos.gs) rechazan los cambios en los retos bloqueados.
 */
var ESTADO_ANULADA_TARDE = 'ANULADA_FUERA_DE_PLAZO';
var MENSAJE_RETO_BLOQUEADO = 'Este reto está en una tarea ya entregada (o cerrada): puedes practicarlo, pero no cambia tu nota. ' +
  'Si quieres mejorarlo, anula la entrega en Classroom antes de que acabe el plazo.';

/** Clave del reto i de un lab (como en PROGRESO): el id en Python, el número como texto en los demás. */
function claveDeIndice_(rec, i) {
  var cfg = CATALOGO[rec];
  return cfg && cfg.servidor === 'python' ? String((cfg.ids || [])[i] || '') : String(i);
}

/**
 * Estado de la entrega de una tarea según las filas de HISTORIAL_ENTREGAS de ese alumno y tarea:
 * { estado: 'sin_entregar' | 'entregada' | 'anulada' | 'anulada_tarde' | 'cerrada_plazo', fecha, nota, vencimiento }.
 * vencimiento: el del alumno (su prórroga, si la tiene; TareasCierre.gs). Con «ahoraMs», quien sigue sin entregar (o
 * anuló a tiempo) cuando ya ha pasado su vencimiento sale «cerrada_plazo» aunque el disparador aún no lo haya anotado:
 * así sus retos se bloquean justo al vencer.
 */
function estadoEntregaTarea_(t, filas, ahoraMs) {
  var vIso = vencimientoAlumno_(t, filas), venc = vIso ? new Date(vIso).getTime() : NaN;
  var r = { estado: 'sin_entregar', fecha: '', nota: '', detalle: '' };
  filas.filter(function (f) { return f.estado === 'TURNED_IN' || f.estado === 'RECLAIMED_BY_STUDENT' || f.estado === ESTADO_CERRADA_PLAZO; })
    .map(function (f, i) { return { f: f, i: i, ms: new Date(f.fecha).getTime() }; })
    .sort(function (a, b) { return a.ms - b.ms || a.i - b.i; })
    .forEach(function (x) {
      if (x.f.estado === 'TURNED_IN') { r = { estado: 'entregada', fecha: x.f.fecha, nota: x.f.nota || '', detalle: x.f.detalle || '' }; return; }
      if (x.f.estado === ESTADO_CERRADA_PLAZO) {
        /* Un cierre anterior a su vencimiento actual ya no cuenta: luego se le dio una prórroga */
        if ((r.estado === 'sin_entregar' || r.estado === 'anulada') && !(x.ms < venc)) r = { estado: 'cerrada_plazo', fecha: x.f.fecha, nota: x.f.nota || '', detalle: x.f.detalle || '' };
        return;
      }
      if (r.estado !== 'entregada') return; /* anular sin haber entregado no cambia nada */
      r = { estado: !isNaN(venc) && x.ms > venc ? 'anulada_tarde' : 'anulada', fecha: x.f.fecha, nota: r.nota, detalle: r.detalle };
    });
  if (ahoraMs != null && (r.estado === 'sin_entregar' || r.estado === 'anulada') && !isNaN(venc) && ahoraMs > venc) {
    r = { estado: 'cerrada_plazo', fecha: vIso, nota: '', detalle: '' };
  }
  r.vencimiento = vIso;
  return r;
}

/**
 * Tareas (abiertas o cerradas) de un grupo y lab con el estado de la entrega de un alumno:
 * [{ tarea_id, titulo, enlace, vencimiento, estado_tarea, retos: [índices], claves: [claves], entrega, fecha, nota, bloqueada }].
 */
function tareasLabAlumno_(aluId, grupoId, rec) {
  if (!aluId || !grupoId || !CATALOGO[rec] || !CATALOGO[rec].retos) return [];
  var tareas = leer_('TAREAS').filter(function (t) {
    return t.tarea_id && t.grupo_id === grupoId && t.rec_id === rec && (t.estado === 'abierta' || t.estado === 'cerrada');
  });
  if (!tareas.length) return [];
  var hist = leer_('HISTORIAL_ENTREGAS').filter(function (f) { return f.alu_id === aluId; }), ahora = ahoraMs_();
  return tareas.map(function (t) {
    var e = estadoEntregaTarea_(t, hist.filter(function (f) { return f.tarea_id === t.tarea_id; }), ahora);
    var retos = retosDeTarea_(t);
    return { tarea_id: t.tarea_id, titulo: t.titulo || tituloTareaPorDefecto_(rec, retos), enlace: t.enlace || '', vencimiento: e.vencimiento || t.vencimiento,
      estado_tarea: t.estado, retos: retos, claves: retos.map(function (i) { return claveDeIndice_(rec, i); }),
      entrega: e.estado, fecha: e.fecha, nota: e.nota,
      bloqueada: t.estado === 'cerrada' || e.estado === 'entregada' || e.estado === 'anulada_tarde' || e.estado === 'cerrada_plazo' };
  });
}

/** { clave del reto: tarea_id } de los retos bloqueados de un alumno en un lab. */
function retosBloqueados_(aluId, grupoId, rec, tareas) {
  var m = {};
  (tareas || tareasLabAlumno_(aluId, grupoId, rec)).forEach(function (t) {
    if (t.bloqueada) t.claves.forEach(function (k) { if (k !== '' && !m.hasOwnProperty(k)) m[k] = t.tarea_id; });
  });
  return m;
}

/**
 * Nota de una tarea con el progreso actual de un alumno: { nota: '7,5', detalle: '{"0":1,"2":0.75}' }.
 * Cada reto vale lo que da valorRetoDatos_ (1 superado, 1 − coste si lo hizo con la pista 2, 0 sin hacer); el detalle
 * guarda ese valor (dos decimales) por reto. La nota es la orientativa de la tarea (calculoNotasTarea_, NotasCriterio.gs):
 * media aritmética de sus criterios o, si sus retos no tienen ninguno, 10 × media de sus retos.
 * crit: { índice: [códigos] } del lab (criteriosRetosLab_); si no se da, se lee.
 */
function notaTareaAlumno_(aluId, rec, retos, costes, crit) {
  var cfg = CATALOGO[rec];
  if (!cfg || !retos.length) return { nota: '', detalle: '' };
  var p = progresoDe_(aluId, rec), d = json_(p && p.datos_json, {}), c = costes || costesPistas_(), detalle = {};
  retos.forEach(function (i) {
    var k = claveDeIndice_(rec, i);
    detalle[k] = Math.round(valorRetoDatos_(d, rec, k, c) * 100) / 100;
  });
  var calc = calculoNotasTarea_(rec, detalleConCapturas_(detalle, notaCapturasMedalla_(aluId, rec)), crit || criteriosRetosLab_(rec));
  return { nota: coma_(calc.nota), detalle: JSON.stringify(detalle) };
}

/**
 * Completa los cambios de una tarea leídos de Classroom antes de anotarlos: a cada entrega (TURNED_IN) le pone la nota
 * congelada y, por cada anulación después del vencimiento, añade la fila ANULADA_FUERA_DE_PLAZO (origen «aula»).
 */
function completarCambiosTarea_(t, cambios) {
  var retos = retosDeTarea_(t), costes = null, crit = null, notas = {}, extra = [];
  /* Vencimiento de cada alumno: el de la tarea o el de su prórroga (TareasCierre.gs) */
  var prorrogas = prorrogasTarea_(t.tarea_id), venceDe = function (alu) {
    var v = prorrogas[alu] || t.vencimiento;
    return v ? new Date(v).getTime() : NaN;
  };
  /* Solo se calcula la nota de las entregas que aún no están anotadas (las anotadas ya tienen la suya) */
  var claves = ['alu_id', 'tarea_id', 'estado', 'fecha'], idx = indiceFilas_('HISTORIAL_ENTREGAS', claves);
  var anotada = function (c) { return !!idx[clave_([c.alu_id, c.tarea_id, c.estado, new Date(c.fecha).toISOString()])]; };
  cambios.forEach(function (c) {
    if (c.estado === 'TURNED_IN') {
      if (anotada(c)) return;
      if (!notas.hasOwnProperty(c.alu_id)) {
        costes = costes || costesPistas_(); crit = crit || criteriosRetosLab_(t.rec_id);
        notas[c.alu_id] = notaTareaAlumno_(c.alu_id, t.rec_id, retos, costes, crit);
      }
      c.nota = notas[c.alu_id].nota; c.detalle = notas[c.alu_id].detalle;
    } else if (c.estado === 'RECLAIMED_BY_STUDENT' && !isNaN(venceDe(c.alu_id)) && new Date(c.fecha).getTime() > venceDe(c.alu_id)) {
      extra.push({ alu_id: c.alu_id, tarea_id: c.tarea_id, estado: ESTADO_ANULADA_TARDE, fecha: c.fecha, origen: 'aula' });
    }
  });
  return cambios.concat(extra);
}

/**
 * Claves del localStorage de cada lab donde están los retos superados y las pistas. Linux y von Neumann guardan
 * { hechos: [números], … }; Python, { id: fecha }. Las pistas, { clave: { n, pen } } en los tres.
 */
var LOCAL_RETOS = {
  linux: { hechos: 'linux-terminal-progreso', lista: true, pistas: 'linux-terminal-pistas' },
  vonneumann: { hechos: 'von-neumann-retos', lista: true, pistas: 'von-neumann-pistas' },
  binario: { hechos: 'binario-ascii-retos', lista: true, pistas: 'binario-ascii-pistas' },
  python: { hechos: 'python-basico-hechos', lista: false, pistas: 'python-basico-pistas' }
};

/**
 * Deja en la copia del localStorage («limpio», ya filtrada) los retos bloqueados como están en el servidor (d =
 * PROGRESO.datos_json): superado o no y sus pistas. Así otro dispositivo no recibe un cambio rechazado. Devuelve las
 * claves de los retos que se han corregido.
 */
function localSinCambiosBloqueados_(rec, limpio, bloq, d) {
  var cfg = CATALOGO[rec], l = LOCAL_RETOS[rec], cambiados = [];
  if (!l || !cfg) return cambiados;
  var marcar = function (k) { if (cambiados.indexOf(k) < 0) cambiados.push(k); };
  var leerJson = function (k) { return limpio.hasOwnProperty(k) ? json_(limpio[k], null) : null; };
  var h = leerJson(l.hechos);
  if (h && typeof h === 'object') {
    var lista = l.lista ? (Array.isArray(h.hechos) ? h.hechos : null) : (Array.isArray(h) ? null : h), tocado = false;
    if (lista) Object.keys(bloq).forEach(function (k) {
      var servidor = superado_(d, cfg, k);
      if (l.lista) {
        var pos = lista.map(String).indexOf(k);
        if (servidor === (pos >= 0)) return;
        if (servidor) lista.push(Number(k)); else lista.splice(pos, 1);
      } else {
        if (servidor === !!lista[k]) return;
        if (servidor) lista[k] = d.hechos[k]; else delete lista[k];
      }
      tocado = true; marcar(k);
    });
    if (tocado) limpio[l.hechos] = JSON.stringify(h);
  }
  var p = leerJson(l.pistas);
  if (p && typeof p === 'object' && !Array.isArray(p)) {
    var cambio = false, srv = d.pistas && typeof d.pistas === 'object' ? d.pistas : {};
    Object.keys(bloq).forEach(function (k) {
      var a = p[k] ? { n: +p[k].n || 0, pen: !!p[k].pen } : null, b = srv[k] ? { n: +srv[k].n || 0, pen: !!srv[k].pen } : null;
      if (JSON.stringify(a) === JSON.stringify(b)) return;
      if (b) p[k] = b; else delete p[k];
      cambio = true; marcar(k);
    });
    if (cambio) limpio[l.pistas] = JSON.stringify(p);
  }
  return cambiados;
}

/**
 * Lo que el puente del lab necesita: las tareas del alumno en este lab, los retos bloqueados y los superados que tiene
 * guardados (para saber cuándo los ha hecho todos). d: PROGRESO.datos_json (si no se da, se lee).
 */
function tareasParaLab_(aluId, grupoId, rec, d) {
  var tareas = tareasLabAlumno_(aluId, grupoId, rec), cfg = CATALOGO[rec];
  if (!tareas.length) return { tareas: [], bloqueados: {}, superados: [] };
  if (!d) { var p = progresoDe_(aluId, rec); d = json_(p && p.datos_json, {}); }
  return { tareas: tareas.map(function (t) {
    return { tarea_id: t.tarea_id, titulo: t.titulo, enlace: t.enlace, vencimiento: t.vencimiento, cerrada: t.estado_tarea === 'cerrada' || t.entrega === 'cerrada_plazo',
      retos: t.retos, claves: t.claves, entrega: t.entrega, fecha: t.fecha, bloqueada: t.bloqueada };
  }), bloqueados: retosBloqueados_(aluId, grupoId, rec, tareas),
    superados: clavesRetos_(rec).filter(function (k) { return superado_(d, cfg, k); }) };
}

/**
 * JS del lab (solo si el puente puso window.__aulaTareas): aviso arriba con cada tarea del lab. Va al principio de la
 * página, en su sitio (no flotando), para no tapar el menú del lab.
 *   Entregada (o anulada tarde, o cerrada): «Tarea entregada», sus retos en modo práctica sin nota y, si aún se puede,
 *   cómo anularla en Classroom. Sin entregar y con todos sus retos superados: enlace «Entregar en Classroom».
 * Al volver de Classroom (o con «↻ Comprobar») pregunta otra vez al servidor (aulaTareasLab) y avisa al lab con el
 * evento «aula-tareas» para que repinte sus retos. Sin «//» ni innerHTML: textos con textContent.
 */
function tareasJs_() {
  return [
    '(function () {',
    '  if (!window.__aulaTareas || window.__aulaTareasJs) return; window.__aulaTareasJs = true;',
    '  var plegado = false, caja = null, fuera = false, pidiendo = false;',
    '  function el(tag, estilo, texto) { var e = document.createElement(tag); if (estilo) e.setAttribute("style", estilo); if (texto) e.textContent = texto; return e; }',
    '  function T() { return window.__aulaTareas || { tareas: [], bloqueados: {}, superados: [] }; }',
    '  function hecho(k) { return (T().superados || []).indexOf(String(k)) >= 0; }',
    '  function todos(t) { return t.claves.length > 0 && t.claves.every(hecho); }',
    '  function lista(t) { var n = t.retos.map(function (i) { return String(i + 1); }); return (n.length > 1 ? "retos " + n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : "reto " + n[0]); }',
    '  function fecha(iso) { var d = new Date(iso); return isNaN(d.getTime()) ? "" : d.toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }); }',
    '  function aTiempo(t) { var v = new Date(t.vencimiento).getTime(); return !t.cerrada && (isNaN(v) || Date.now() <= v); }',
    '  function enlace(t, texto) { var a = el("a", "color:#fff;background:#1a73e8;border-radius:14px;padding:4px 10px;text-decoration:none;font-weight:600;white-space:nowrap", texto);',
    '    a.href = t.enlace; a.target = "_blank"; a.rel = "noopener"; a.onclick = function () { fuera = true; }; return a; }',
    '  function linea(t) {',
    '    var p = el("div", "margin:4px 0;line-height:1.35"), b = el("b", "", "«" + t.titulo + "»");',
    '    if (t.bloqueada) {',
    '      p.appendChild(el("span", "", t.entrega === "cerrada_plazo" ? "🔒 Plazo terminado: " : t.cerrada ? "🔒 Tarea cerrada: " : "📌 Tarea entregada: ")); p.appendChild(b);',
    '      if (t.entrega === "cerrada_plazo") p.appendChild(el("span", "", ". Se ha cerrado al acabar el plazo y cuenta como entregada con lo que tenías hecho"));',
    '      p.appendChild(el("span", "", ". Sus " + lista(t) + " están en modo práctica: puedes repetirlos, pero no cambian tu nota."));',
    '      if (t.entrega === "anulada_tarde") p.appendChild(el("span", "", " Anulaste la entrega fuera de plazo, así que siguen entregados."));',
    '      else if (t.entrega === "entregada" && aTiempo(t) && t.enlace) { p.appendChild(el("span", "", " Si quieres mejorarlos, anula la entrega en Classroom antes del " + fecha(t.vencimiento) + ". "));',
    '        p.appendChild(enlace(t, "Abrir en Classroom ↗")); }',
    '      return p;',
    '    }',
    '    if (!todos(t) || !t.enlace) {',
    '      if (t.entrega !== "anulada") return null;',
    '      p.appendChild(el("span", "", "↩ Has anulado la entrega de ")); p.appendChild(b); p.appendChild(el("span", "", ": puedes seguir con sus " + lista(t) + " y volver a entregarla."));',
    '      return p;',
    '    }',
    '    p.appendChild(el("span", "", "✅ Has hecho todos los retos de ")); p.appendChild(b); p.appendChild(el("span", "", ". "));',
    '    p.appendChild(enlace(t, "Entregar en Classroom ↗"));',
    '    if (t.vencimiento) p.appendChild(el("span", "font-size:12px;opacity:.8", " Plazo: " + fecha(t.vencimiento) + "."));',
    '    return p;',
    '  }',
    '  function pintar() {',
    '    var lineas = T().tareas.map(linea).filter(Boolean);',
    '    if (!caja) { caja = el("div", "position:relative;margin:6px auto;width:min(620px,calc(100% - 16px));box-sizing:border-box;' +
      'background:#fff8e1;color:#3c2f00;border:1px solid #f0c36d;border-radius:12px;padding:6px 10px;font:14px system-ui,sans-serif");',
    '      caja.id = "aula-tareas"; caja.setAttribute("role", "status"); document.body.insertBefore(caja, document.body.firstChild); }',
    '    caja.textContent = ""; caja.style.display = lineas.length ? "" : "none";',
    '    if (!lineas.length) return;',
    '    var B = "font:inherit;font-size:12px;border:1px solid #d9b25a;border-radius:12px;background:#fff;color:#3c2f00;padding:2px 8px;cursor:pointer;margin-left:6px";',
    '    var cab = el("div", "display:flex;align-items:center;justify-content:space-between;gap:6px");',
    '    cab.appendChild(el("b", "", "📋 Tareas de Classroom" + (plegado ? " (" + lineas.length + ")" : "")));',
    '    var bots = el("span", ""), ref = el("button", B, pidiendo ? "Comprobando…" : "↻ Comprobar"), pl = el("button", B, plegado ? "▾ Ver" : "▴ Ocultar");',
    '    ref.type = "button"; ref.title = "Vuelve a mirar en Classroom si has entregado o anulado"; ref.disabled = pidiendo; ref.onclick = actualizar;',
    '    pl.type = "button"; pl.onclick = function () { plegado = !plegado; pintar(); };',
    '    bots.appendChild(ref); bots.appendChild(pl); cab.appendChild(bots); caja.appendChild(cab);',
    '    if (!plegado) lineas.forEach(function (p) { caja.appendChild(p); });',
    '  }',
    '  function actualizar() {',
    '    if (pidiendo || !window.__aulaRun) return; pidiendo = true; pintar();',
    '    window.__aulaRun.withSuccessHandler(function (r) { pidiendo = false; if (r) { window.__aulaTareas = r; try { window.dispatchEvent(new Event("aula-tareas")); } catch (e) {} } pintar(); })',
    '      .withFailureHandler(function () { pidiendo = false; pintar(); }).aulaTareasLab(window.__aulaRec || "", window.__aulaGrupo || "");',
    '  }',
    /* Lo que el servidor acepta como superado (aulaGuardar devuelve la lista; guardarRetoPython, true) */
    '  window.__aulaTrasGuardar = function (metodo, args, r) {',
    '    var s = T().superados = T().superados || [], antes = s.length;',
    '    if (metodo === "aulaGuardar" && r && Array.isArray(r.hechos)) r.hechos.forEach(function (n) { if (s.indexOf(String(n)) < 0) s.push(String(n)); });',
    '    if (metodo === "guardarRetoPython" && r === true && args && args[0] != null && s.indexOf(String(args[0])) < 0) s.push(String(args[0]));',
    '    if (s.length !== antes) pintar();',
    '  };',
    '  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && fuera) { fuera = false; actualizar(); } });',
    '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pintar); else pintar();',
    '})();'
  ].join('\n');
}

/**
 * Global: el lab vuelve a preguntar por sus tareas (al volver de Classroom o con «Comprobar de nuevo»). Sincroniza con
 * Classroom las tareas de ese grupo y lab (como mucho una vez cada ESPERA_TAREAS_LAB_S por tarea) y devuelve lo mismo
 * que recibe el puente al abrir el lab.
 */
var ESPERA_TAREAS_LAB_S = 20;
function aulaTareasLab(rec, grupoId) {
  exigirAlumno_();
  rec = idSeguro_(rec);
  if (!CATALOGO[rec]) throw new Error('Laboratorio desconocido.');
  var yo = alumnoEn_(rec, grupoId);
  try { sincronizarEntregas_({ grupo_id: yo.grupo_id, rec_id: rec, espera: ESPERA_TAREAS_LAB_S }); } catch (e) { /* se usa lo ya anotado */ }
  return tareasParaLab_(yo.alu_id, yo.grupo_id, rec);
}
