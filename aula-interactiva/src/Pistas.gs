/**
 * Pistas.gs — Pistas en dos pasos en los laboratorios con retos (Python, Linux, von Neumann).
 *
 * La pista 1 no resta. La pista 2 ayuda más y, si se abre antes de superar el reto, ese reto vale
 * 1 - coste. El coste lo pone el docente: uno para todos, otro para un lab o para retos concretos
 * (manda el más concreto). Se guarda qué pistas abre cada alumno (PROGRESO.datos_json.pistas) y la
 * nota se recalcula al cambiar los costes.
 */
var PROP_COSTES = 'COSTES_PISTAS';

/** Labs del código con retos que se pueden puntuar: los de pistas, tareas, defensas y telemetría. Para notas y criterios, labsConRetos_. */
function labsConPistas_() { return Object.keys(CATALOGO).filter(function (k) { return CATALOGO[k].retos > 0 && CATALOGO[k].servidor; }); }

/** Clave del reto en d.pistas: el id en Python y el número (0…n-1, como texto) en los demás. '' si no vale. */
function claveReto_(rec, id) {
  var cfg = CATALOGO[rec]; if (!cfg) return '';
  if (cfg.servidor === 'python') return cfg.ids.indexOf(String(id)) >= 0 ? String(id) : '';
  var n = Number(id);
  return n === Math.floor(n) && n >= 0 && n < cfg.retos ? String(n) : '';
}
function clavesRetos_(rec) {
  var cfg = labDe_(rec);
  if (cfg.servidor === 'python') return cfg.ids.slice();
  var l = []; for (var i = 0; i < cfg.retos; i++) l.push(String(i)); return l;
}
function superado_(d, cfg, clave) {
  if (cfg.servidor === 'python') return !!(d.hechos && !Array.isArray(d.hechos) && d.hechos[clave]);
  return Array.isArray(d.hechos) && d.hechos.map(String).indexOf(String(clave)) >= 0;
}
function retosDe_(d, cfg) {
  if (cfg.servidor === 'python') return Object.keys(d.hechos && !Array.isArray(d.hechos) ? d.hechos : {}).filter(function (k) { return cfg.ids.indexOf(k) >= 0; }).length;
  return hechosLista_(d.hechos, cfg).length;
}

/* ---------- Costes ---------- */
function costesPistas_() {
  var c = json_(PropertiesService.getScriptProperties().getProperty(PROP_COSTES), null) || {};
  return { global: typeof c.global === 'number' ? c.global : COSTE_PISTA_INICIAL, labs: c.labs || {}, retos: c.retos || {} };
}
/** Lo que resta la pista 2 en un reto: el del reto, si no el del lab, si no el global. */
function costePista_(rec, clave, c) {
  c = c || costesPistas_();
  var k = rec + ':' + clave;
  if (c.retos.hasOwnProperty(k)) return c.retos[k];
  if (c.labs.hasOwnProperty(rec)) return c.labs[rec];
  return c.global;
}
/** Lo que necesita la página del lab: el coste del lab y los de sus retos con coste propio. */
function costesDeLab_(rec) {
  if (!CATALOGO[rec] || labsConPistas_().indexOf(rec) < 0) return {};
  var c = costesPistas_(), retos = {};
  clavesRetos_(rec).forEach(function (k) { if (c.retos.hasOwnProperty(rec + ':' + k)) retos[k] = c.retos[rec + ':' + k]; });
  return { lab: c.labs.hasOwnProperty(rec) ? c.labs[rec] : c.global, retos: retos };
}

/**
 * Valor 0-1 de un reto (clave como en d.pistas) con los datos del lab de un alumno (d = PROGRESO.datos_json): 1 superado,
 * 1 - coste si se hizo con la pista 2, 0 sin hacer. Es la única fuente: la usan notaRetos_, valorReto_ (criterios y
 * defensas) y la nota de cada tarea (TareasBloqueo.gs).
 */
function valorRetoDatos_(d, rec, k, c) {
  var cfg = labDe_(rec);
  if (!cfg || k === '' || k == null || !superado_(d || {}, cfg, String(k))) return 0;
  return d.pistas && d.pistas[k] && d.pistas[k].pen ? 1 - costePista_(rec, String(k), c || costesPistas_()) : 1;
}

/**
 * Nota provisional de un lab, sesión a sesión: cada sesión del lab (CATALOGO[rec].sesiones) tiene su propia nota sobre 10
 * con sus retos (cada uno vale 1, o 1 - coste si se hizo con la pista 2). Añadir una sesión nueva no cambia las anteriores.
 * Devuelve [nota de la sesión 1, de la 2, …] (un decimal). propios (propiosQueCuentan_, RetosPropios.gs): los retos propios
 * evaluables que le cuentan a ese alumno, uno más en su sesión.
 */
function notasSesionesDatos_(d, rec, c, propios) {
  var cfg = CATALOGO[rec]; if (!cfg || !cfg.retos) return [];
  c = c || costesPistas_();
  var claves = clavesRetos_(rec);
  return tramosSesiones_(rec).map(function (t, s) {
    var ks = claves.slice(t.de, t.a).concat(idsPropiosSesion_(propios, s));
    var puntos = ks.reduce(function (x, k) { return x + valorRetoDatos_(d, rec, k, c); }, 0);
    return Math.round(puntos / ks.length * 100) / 10;
  });
}
/**
 * Texto de la nota para PROGRESO.nota y el panel: «7,5» si el lab tiene una sola sesión; si tiene varias,
 * «S1 8 · S2 6,3 · S3 0», hasta la última sesión en la que ha superado algún reto (al menos la 1).
 */
function notaRetos_(d, rec, c, propios) {
  var n = notasSesionesDatos_(d, rec, c, propios);
  if (!n.length) return '';
  if (n.length === 1) return coma_(n[0]);
  var claves = clavesRetos_(rec), cfg = CATALOGO[rec], ultima = 0;
  tramosSesiones_(rec).forEach(function (t, s) {
    if (claves.slice(t.de, t.a).concat(idsPropiosSesion_(propios, s)).some(function (k) { return superado_(d || {}, cfg, k); })) ultima = s;
  });
  return n.slice(0, ultima + 1).map(function (x, s) { return 'S' + (s + 1) + ' ' + coma_(x); }).join(' · ');
}
/**
 * Nota de un lab de un alumno (0-10, un decimal): la media de sus sesiones empezadas (él o su grupo; NotasCriterio.gs),
 * cada una con su nota. Un lab sin retos usa PROGRESO.nota. 0 si no hay nada. hasta: ver propiosQueCuentan_.
 */
function notaLabAlumno_(aluId, rec, hasta) {
  var p = progresoDe_(aluId, rec);
  if (!p) return 0;
  if (!CATALOGO[rec] || !CATALOGO[rec].retos || labsConPistas_().indexOf(rec) < 0) {
    var n = p.nota !== '' ? Number(String(p.nota).replace(',', '.')) : 0;
    return isNaN(n) ? 0 : n;
  }
  var d = json_(p.datos_json, {}) || {};
  var notas = notasSesionesDatos_(d, rec, null, propiosQueCuentan_(aluId, rec, d, null, hasta)), emp = sesionesEmpezadas_(aluId)[rec] || {};
  var cuentan = notas.filter(function (x, s) { return emp[s]; });
  return cuentan.length ? redondeo1_(cuentan.reduce(function (t, x) { return t + x; }, 0) / cuentan.length) : 0;
}
/** Cuántos retos se han superado con la pista 2 (para el panel del docente). */
function pistasPenalizadas_(d, rec) {
  var cfg = CATALOGO[rec]; if (!cfg || !d.pistas) return 0;
  return Object.keys(d.pistas).filter(function (k) { return d.pistas[k].pen && superado_(d, cfg, k); }).length;
}

/** Para la pestaña «Pistas» del panel. */
function pistasDatos() {
  exigirDocente_();
  var c = costesPistas_();
  return { global: c.global, inicial: COSTE_PISTA_INICIAL, labs: labsConPistas_().map(function (k) {
    var cfg = CATALOGO[k];
    return { id: k, titulo: tituloRecurso_(k), coste: c.labs.hasOwnProperty(k) ? c.labs[k] : null,
      retos: clavesRetos_(k).map(function (r, i) {
        return { clave: r, n: i + 1, titulo: (cfg.nombres || [])[i] || 'Reto ' + (i + 1), coste: c.retos.hasOwnProperty(k + ':' + r) ? c.retos[k + ':' + r] : null };
      }) };
  }) };
}

function costeValido_(v) {
  var n = Number(String(v).replace(',', '.'));
  if (String(v).trim() === '' || isNaN(n) || n < 0 || n > 1) throw new Error('El coste va de 0 (no resta) a 1 (el reto no cuenta).');
  return Math.round(n * 100) / 100;
}
/**
 * Guarda los costes: { global, labs: { lab: coste|null }, retos: { 'lab:clave': coste|null } }.
 * null quita el coste propio (vuelve a mandar el del lab o el global). Recalcula las notas.
 */
function guardarCostesPistas(d) {
  exigirDocente_();
  d = d || {};
  var c = costesPistas_(), labs = labsConPistas_();
  if (d.global !== undefined && d.global !== null) c.global = costeValido_(d.global);
  Object.keys(d.labs || {}).forEach(function (k) {
    if (labs.indexOf(k) < 0) throw new Error('Laboratorio desconocido.');
    if (d.labs[k] === null || d.labs[k] === '') delete c.labs[k]; else c.labs[k] = costeValido_(d.labs[k]);
  });
  Object.keys(d.retos || {}).forEach(function (k) {
    var p = String(k).split(':');
    if (p.length !== 2 || labs.indexOf(p[0]) < 0 || claveReto_(p[0], p[1]) !== p[1]) throw new Error('Reto desconocido.');
    if (d.retos[k] === null || d.retos[k] === '') delete c.retos[k]; else c.retos[k] = costeValido_(d.retos[k]);
  });
  var ctx = contextoPropios_();
  var n = conBloqueo_(function () {
    PropertiesService.getScriptProperties().setProperty(PROP_COSTES, JSON.stringify(c));
    return recalcularNotas_(c, ctx);
  });
  return { notas: n, costes: costesPistas_() };
}
/**
 * Vuelve a calcular la nota de cada alumno en los labs con pistas, o solo en `rec` (dentro del bloqueo; ctx =
 * contextoPropios_() calculado antes). Guarda en lote las que cambian y devuelve cuántas.
 */
function recalcularNotas_(c, ctx, rec) {
  var labs = rec ? [rec] : labsConPistas_(), filas = [];
  leer_('PROGRESO').forEach(function (p) {
    if (labs.indexOf(p.rec_id) < 0) return;
    var d = json_(p.datos_json, {}) || {};
    var nota = notaRetos_(d, p.rec_id, c, propiosQueCuentan_(p.alu_id, p.rec_id, d, ctx));
    if (nota !== p.nota) filas.push({ alu_id: p.alu_id, rec_id: p.rec_id, nota: nota });
  });
  guardarFilas_('PROGRESO', ['alu_id', 'rec_id'], filas);
  return filas.length;
}
