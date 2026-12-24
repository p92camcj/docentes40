/**
 * RetosCriterios.gs — Qué criterios de evaluación evalúa cada reto de los laboratorios.
 *
 * Automático: cada reto de un lab hereda los criterios de las actividades en cuyas sesiones se usa ese lab
 * (SESIONES.recursos → ACTIVIDADES.criterios; si la actividad no tiene, los de su SdA).
 * Excepciones (hoja RETO_CRITERIOS): una fila por reto y criterio con ligado «sí» (se añade) o «no» (se quita).
 * La excepción manda sobre lo automático; si se borra, vuelve a mandar lo automático.
 *
 * Retos: «lab:índice» (índice desde 0, como en las defensas). Cada reto vale 0-1: 1 si está superado,
 * 1 − coste si se superó con la pista 2 (Pistas.gs) y 0 si no.
 *
 *   práctica de un alumno en un criterio = 10 × media aritmética de los retos ligados a ese criterio
 *
 * Los retos propios evaluables (RetosPropios.gs) son retos como los demás, con la clave «lab:RP-…»: están en el mapa, pero a
 * cada alumno solo le cuentan los de propiosQueCuentan_.
 * Cada reto pesa lo mismo, venga del lab que venga. Un criterio sin retos ligados no da nota (null).
 */

/** Labs con retos para los criterios y las notas: los del código (labsConPistas_) y los test propios (cada pregunta, un reto). */
function labsConRetos_() { return labsConPistas_().concat(labsTest_()); }
/** Las claves «lab:índice» de los retos de un lab. */
function retosDeLab_(rec) {
  var l = [], n = labDe_(rec).retos; for (var i = 0; i < n; i++) l.push(rec + ':' + i); return l;
}
/**
 * Sesiones de un lab: cada una agrupa sus retos seguidos (CATALOGO[rec].sesiones = cuántos retos tiene cada sesión;
 * sin ella, una sola sesión con todos). Desde la sesión 3 de Python, 10 retos por sesión. [{ de, a }] (índices, a sin incluir).
 */
function tramosSesiones_(rec) {
  var cfg = labDe_(rec), tam = cfg.sesiones || [cfg.retos], r = [], i = 0;
  tam.forEach(function (n) { if (i < cfg.retos) { r.push({ de: i, a: Math.min(i + n, cfg.retos) }); i += n; } });
  if (i < cfg.retos) r.push({ de: i, a: cfg.retos });
  return r;
}
/** Retos de cada sesión de un lab: [['python:0', …], …]. */
function sesionesDeLab_(rec) {
  return tramosSesiones_(rec).map(function (t) { var l = []; for (var i = t.de; i < t.a; i++) l.push(rec + ':' + i); return l; });
}
function retoSeguro_(v) {
  var m = /^([a-z]+):(\d+)$/.exec(String(v == null ? '' : v).trim());
  if (!m || labsConPistas_().indexOf(m[1]) < 0 || Number(m[2]) >= CATALOGO[m[1]].retos) throw new Error('Reto no válido: ' + String(v).slice(0, 20));
  return m[1] + ':' + Number(m[2]);
}
function listaCodigos_(t) { return String(t || '').split(',').map(function (x) { return x.trim(); }).filter(String); }

/**
 * Criterios automáticos de cada lab: { linux: ['TICO.1.2.1.'], … } (sin repetir, en orden de aparición).
 * `sesiones` (opcional): otras filas de SESIONES en vez de las guardadas (para ver cómo quedaría un cambio antes de
 * guardarlo, impactoLabs_ de Sesiones.gs). `todos`: también los labs sin retos, incluidos los propios (sus criterios son los de sus sesiones).
 */
function criteriosAutoLabs_(sesiones, todos) {
  var acts = leer_('ACTIVIDADES'), sdas = leer_('SDA'), labs = todos ? Object.keys(catalogo_()) : labsConRetos_(), r = {};
  (sesiones || leer_('SESIONES')).forEach(function (s) {
    var a = acts.filter(function (x) { return x.sda_id === s.sda_id && x.act === s.act; })[0];
    var cods = listaCodigos_(a && a.criterios);
    if (!cods.length) { var sda = sdas.filter(function (x) { return x.sda_id === s.sda_id; })[0]; cods = listaCodigos_(sda && sda.criterios); }
    listaCodigos_(s.recursos).forEach(function (rec) {
      if (labs.indexOf(rec) < 0) return;
      r[rec] = r[rec] || [];
      cods.forEach(function (c) { if (r[rec].indexOf(c) < 0) r[rec].push(c); });
    });
  });
  return r;
}

/**
 * Mapa final reto → criterios: { 'linux:0': { auto: [...], manual: { 'TICO.1.2.2.': false }, criterios: [...] }, … }.
 * Solo los retos de los labs con retos. `sesiones` (opcional), como en criteriosAutoLabs_.
 */
function mapaRetosCriterios_(sesiones) {
  var auto = criteriosAutoLabs_(sesiones), excep = leer_('RETO_CRITERIOS'), mapa = {};
  labsConRetos_().forEach(function (rec) {
    retosDeLab_(rec).forEach(function (k) { mapa[k] = { auto: (auto[rec] || []).slice(), manual: {}, criterios: [] }; });
    evaluablesLab_(rec).forEach(function (x) { mapa[rec + ':' + x.reto_id] = { auto: (auto[rec] || []).slice(), manual: {}, criterios: [], grupos: Object.keys(x.desde) }; });
  });
  excep.forEach(function (e) {
    if (!mapa[e.reto] || !e.criterio || (e.ligado !== 'sí' && e.ligado !== 'no')) return;
    mapa[e.reto].manual[e.criterio] = e.ligado === 'sí';
  });
  Object.keys(mapa).forEach(function (k) {
    var m = mapa[k], l = m.auto.filter(function (c) { return m.manual[c] !== false; });
    Object.keys(m.manual).forEach(function (c) { if (m.manual[c] && l.indexOf(c) < 0) l.push(c); });
    m.criterios = l;
  });
  return mapa;
}

/** Retos ligados a un criterio (según el mapa final). */
function retosDeCriterio_(criterio, mapa) {
  mapa = mapa || mapaRetosCriteriosFinal_();
  return Object.keys(mapa).filter(function (k) { return mapa[k].criterios.indexOf(criterio) >= 0; });
}

/** Una fila de PROGRESO cuenta para las notas; la de un test, solo si ya ha enviado algún intento (un borrador no es un 0). */
function filaCuenta_(p) { return !esIdLabPropio_(p.rec_id) || p.nota !== ''; }

/** Valor 0-1 de un reto para un alumno, con los datos de su PROGRESO (filas ya leídas). */
function valorReto_(reto, filasAlumno, costes) {
  var p = reto.split(':'), rec = p[0], clave = esClavePropia_(reto) ? p[1] : clavesRetos_(rec)[Number(p[1])];
  var fila = filasAlumno.filter(function (x) { return x.rec_id === rec; })[0];
  return valorRetoDatos_(json_(fila && fila.datos_json, {}), rec, clave, costes);
}

/**
 * Práctica de un alumno en un criterio (0-10, un decimal), como en sus notas por criterio (NotasCriterio.gs): en cada
 * sesión empezada de cada lab, la media de los retos ligados; la práctica es la media de esas sesiones.
 * null si el criterio no tiene retos ligados en ninguna sesión empezada. Un reto sin hacer cuenta 0.
 */
function practicaCriterio_(aluId, criterio, mapa) {
  var retos = retosDeCriterio_(criterio, mapa);
  if (!retos.length) return null;
  var filas = leer_('PROGRESO').filter(function (p) { return p.alu_id === aluId; }), c = costesPistas_();
  return practicaPorSesiones_(retos, filas, c, sesionesEmpezadas_(aluId));
}

/**
 * Práctica (0-10, un decimal) con unos retos: en cada sesión empezada de cada lab (empezadas = sesionesEmpezadas_), la
 * media del valor de sus retos que estén en la lista; luego, la media de esas sesiones. Así, una sesión nueva de un lab
 * no cambia lo que vale cada una de las anteriores. null si ninguna sesión empezada tiene retos de la lista.
 * filas: las de PROGRESO de un solo alumno. ctxPropios (contextoPropios_, para el bloqueo) y hasta: ver propiosQueCuentan_.
 */
function practicaPorSesiones_(retos, filas, costes, empezadas, ctxPropios, hasta) {
  var medias = [], labs = [];
  retos.forEach(function (k) { var rec = k.split(':')[0]; if (labs.indexOf(rec) < 0) labs.push(rec); });
  labs.forEach(function (rec) {
    var fila = filas.filter(function (p) { return p.rec_id === rec && filaCuenta_(p); })[0];
    if (!fila) return;
    var propios = propiosQueCuentan_(fila.alu_id, rec, json_(fila.datos_json, {}), ctxPropios, hasta);
    sesionesDeLab_(rec).forEach(function (ses, s) {
      var ks = ses.concat(idsPropiosSesion_(propios, s).map(function (id) { return rec + ':' + id; })).filter(function (k) { return retos.indexOf(k) >= 0; });
      if (!ks.length || !(empezadas[rec] && empezadas[rec][s])) return;
      medias.push(ks.reduce(function (t, k) { return t + valorReto_(k, filas, costes); }, 0) / ks.length);
    });
  });
  if (!medias.length) return null;
  return redondeo1_(medias.reduce(function (t, x) { return t + x; }, 0) / medias.length * 10);
}

/** Para el docente: la práctica de un alumno en un criterio ({ criterio, retos, practica (texto con coma o '') }). */
function practicaCriterio(aluId, criterio) {
  exigirDocente_();
  aluId = idSeguro_(aluId); criterio = idSeguro_(criterio);
  if (!leer_('ALUMNADO').some(function (a) { return a.alu_id === aluId; })) throw new Error('Alumno desconocido.');
  var mapa = mapaRetosCriteriosFinal_(), n = practicaCriterio_(aluId, criterio, mapa);
  return { criterio: criterio, retos: retosDeCriterio_(criterio, mapa).length, practica: n === null ? '' : coma_(n) };
}

/** Para el docente: el mapa de cada reto con sus criterios (automáticos, excepciones y finales). */
function retosCriteriosDatos() {
  exigirDocente_();
  var mapa = mapaRetosCriterios_();
  return { labs: labsConPistas_().map(function (rec) {
    var cfg = CATALOGO[rec];
    return { id: rec, titulo: tituloRecurso_(rec), retos: retosDeLab_(rec).map(function (k, i) {
      return { reto: k, n: i + 1, titulo: (cfg.nombres || [])[i] || 'Reto ' + (i + 1), auto: mapa[k].auto, manual: mapa[k].manual, criterios: mapa[k].criterios };
    }) };
  }), criterios: leer_('CRITERIOS').map(function (c) { return { codigo: c.codigo, curso: c.curso, texto: c.texto }; }) };
}

/**
 * Excepción reto a reto: { reto: 'lab:índice', criterio, ligado: true (añadir) | false (quitar) | null (quitar la
 * excepción: vuelve lo automático) }. El criterio tiene que existir en CRITERIOS o en alguna actividad o SdA.
 */
function guardarRetoCriterio(e) {
  exigirDocente_();
  e = e || {};
  var reto = retoSeguro_(e.reto), criterio = idSeguro_(e.criterio);
  var ligado = e.ligado === true || e.ligado === 'sí' ? 'sí' : e.ligado === false || e.ligado === 'no' ? 'no' : '';
  if (ligado) {
    var conocidos = leer_('CRITERIOS').map(function (c) { return c.codigo; });
    leer_('ACTIVIDADES').concat(leer_('SDA')).forEach(function (x) { conocidos = conocidos.concat(listaCodigos_(x.criterios)); });
    if (conocidos.indexOf(criterio) < 0) throw new Error('Criterio desconocido.');
  }
  conBloqueo_(function () {
    guardarFila_('RETO_CRITERIOS', ['reto', 'criterio'], { reto: reto, criterio: criterio, ligado: ligado, actualizado: ahora_() });
  });
  return { reto: reto, criterios: mapaRetosCriterios_()[reto].criterios };
}
