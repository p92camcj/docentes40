/**
 * SesionesLab.gs — Hasta qué sesión de un lab llega cada grupo.
 *
 * Un lab con varias sesiones (Python, Linux) es una sola página con todos sus retos. Cada sesión del aula que lo lleva
 * abre el lab hasta una de sus sesiones:
 *   - automático: dentro de su SdA, la primera sesión del aula con el lab abre la sesión 1 del lab; la segunda, hasta la
 *     2, y así (como mucho, la última del lab);
 *   - o lo que elija el docente en «Abrir sesiones» (SESIONES.sesiones_lab, «python:2,linux:1»).
 * Un grupo llega hasta la más alta de sus sesiones abiertas; las anteriores siguen abiertas para repasar.
 *
 * Nunca se cierran los retos ya superados ni los de una tarea de Classroom del grupo. El docente lo ve todo y las
 * defensas van por su cuenta (DefensasEnCurso.gs). La página oculta lo que no está abierto (window.__aulaCerrado) y
 * aulaRecurso y aulaGuardarLocal lo rechazan.
 */
var MENSAJE_RETO_SIN_ABRIR = 'Este reto es de una sesión del laboratorio que tu profesor aún no ha abierto.';

/** Cuántas sesiones tiene un lab (1 si no está dividido o no tiene retos). */
function numSesionesLab_(rec) {
  var cfg = CATALOGO.hasOwnProperty(rec) ? CATALOGO[rec] : null;
  return cfg && cfg.retos ? tramosSesiones_(rec).length : 1;
}

/** «python:2,linux:1» → { python: 2, linux: 1 }. */
function leerSesionesLab_(t) {
  var o = {};
  listaCodigos_(t).forEach(function (x) { var m = /^([a-z]+):(\d{1,2})$/.exec(x); if (m && Number(m[2]) > 0) o[m[1]] = Number(m[2]); });
  return o;
}

/** Sesión del lab hasta la que abre cada sesión del aula que lo lleva: { ses_id: { n, auto, manual } }. */
function topesLab_(rec, sesiones) {
  var total = numSesionesLab_(rec), cuenta = {}, r = {};
  (sesiones || leer_('SESIONES')).filter(function (s) { return listaCodigos_(s.recursos).indexOf(rec) >= 0; }).sort(function (a, b) {
    return String(a.act).localeCompare(String(b.act), 'es', { numeric: true }) || (Number(a.n) || 0) - (Number(b.n) || 0);
  }).forEach(function (s) {
    cuenta[s.sda_id] = (cuenta[s.sda_id] || 0) + 1;
    var auto = Math.min(cuenta[s.sda_id], total), m = leerSesionesLab_(s.sesiones_lab)[rec];
    r[s.ses_id] = { n: m ? Math.min(m, total) : auto, auto: auto, manual: !!m };
  });
  return r;
}

/** Última sesión del lab abierta en un grupo (0 si el lab no está en ninguna sesión abierta). */
function hastaSesionLab_(grupoId, rec) {
  var topes = topesLab_(rec);
  return sesionesAbiertas_(grupoId).reduce(function (m, s) { return topes[s.ses_id] ? Math.max(m, topes[s.ses_id].n) : m; }, 0);
}

/**
 * Retos del lab que quien entra aún no puede hacer: { clave: sesión del lab }. yo: { alu_id, grupo_id, docente };
 * d: su PROGRESO.datos_json (si no se da, se lee solo cuando hace falta). Vacío para el docente.
 */
function retosSinAbrir_(yo, rec, d) {
  var r = {}, total = numSesionesLab_(rec);
  if (yo.docente || total < 2) return r;
  var hasta = hastaSesionLab_(yo.grupo_id, rec);
  if (hasta >= total) return r;
  if (!d) { var p = progresoDe_(yo.alu_id, rec); d = json_(p && p.datos_json, {}); }
  var enTarea = {};
  leer_('TAREAS').forEach(function (t) {
    /* Una tarea sin lista de retos es de todo el lab: no dice nada de la sesión */
    if (!json_(t.retos, []).length) return;
    if (t.grupo_id === yo.grupo_id && t.rec_id === rec && (t.estado === 'abierta' || t.estado === 'cerrada')) retosDeTarea_(t).forEach(function (i) { enTarea[i] = true; });
  });
  tramosSesiones_(rec).forEach(function (t, s) {
    if (s < hasta) return;
    for (var i = t.de; i < t.a; i++) {
      var k = claveDeIndice_(rec, i);
      if (!enTarea[i] && !superado_(d, CATALOGO[rec], k)) r[k] = s + 1;
    }
  });
  return r;
}

/** Para el panel: { python: { n, auto, manual, total } } de los labs con varias sesiones que lleva cada sesión del aula, por ses_id. */
function sesionesLabPanel_(sesiones) {
  var r = {};
  Object.keys(CATALOGO).forEach(function (rec) {
    var total = numSesionesLab_(rec);
    if (total < 2) return;
    var topes = topesLab_(rec, sesiones);
    Object.keys(topes).forEach(function (id) {
      (r[id] = r[id] || {})[rec] = { n: topes[id].n, auto: topes[id].auto, manual: topes[id].manual, total: total };
    });
  });
  return r;
}

/** «Abrir sesiones»: hasta qué sesión del lab abre una sesión del aula. n = 0: automático. */
function guardarSesionLab(sesId, rec, n) {
  exigirDocente_();
  sesId = idSeguro_(sesId); rec = idSeguro_(rec);
  var total = numSesionesLab_(rec);
  if (total < 2) throw new Error('Ese lab no está dividido en sesiones.');
  n = enteroEn_(n, 0, total);
  return conBloqueo_(function () {
    var s = leer_('SESIONES').filter(function (x) { return x.ses_id === sesId; })[0];
    if (!s) throw new Error('Sesión desconocida.');
    if (listaCodigos_(s.recursos).indexOf(rec) < 0) throw new Error('Esa sesión no lleva ese lab.');
    var o = leerSesionesLab_(s.sesiones_lab);
    if (n) o[rec] = n; else delete o[rec];
    guardarFila_('SESIONES', ['ses_id'], { ses_id: sesId, sesiones_lab: Object.keys(o).map(function (k) { return k + ':' + o[k]; }).join(',') });
    return true;
  });
}
