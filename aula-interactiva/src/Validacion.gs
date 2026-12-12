/**
 * Validacion.gs — Fórmulas de la nota con defensa: nota = práctica × (suelo + (1 − suelo) × validación).
 *   - suelo: lo que vale la práctica aunque la validación sea 0. 0 = estricta, 0,5 = suave, 1 = sin validación.
 * La pestaña «Validar» (validación oral por evaluación) se quitó el 12-12-2026: hacía lo mismo que las defensas.
 * Las validaciones ya guardadas (VALIDACIONES) se conservan y siguen contando en las notas por criterio.
 */
var FORMULAS_INICIALES = [
  { formula_id: 'estricta', nombre: 'Estricta', suelo: 0 },
  { formula_id: 'suave', nombre: 'Suave', suelo: 0.5 },
  { formula_id: 'muy-suave', nombre: 'Muy suave', suelo: 0.7 },
  { formula_id: 'sin-validacion', nombre: 'Sin validación', suelo: 1 }
];

function redondeo1_(x) { return Math.round(x * 10) / 10; }
function numeroEn_(v, min, max, que) {
  var n = Number(String(v == null ? '' : v).replace(',', '.'));
  if (String(v == null ? '' : v).trim() === '' || isNaN(n) || n < min || n > max) throw new Error(que + ' tiene que ir de ' + min + ' a ' + max + '.');
  return n;
}
function notaConSuelo_(practica, validacion, suelo) { return redondeo1_(practica * (suelo + (1 - suelo) * validacion)); }
function coma_(x) { return String(x).replace('.', ','); }

function formulas_() {
  var f = leer_('FORMULAS');
  if (!f.length) {
    conBloqueo_(function () {
      if (leer_('FORMULAS').length) return;
      FORMULAS_INICIALES.forEach(function (x) {
        guardarFila_('FORMULAS', ['formula_id'], { formula_id: x.formula_id, nombre: x.nombre, suelo: String(x.suelo), creada: ahora_() });
      });
    });
    f = leer_('FORMULAS');
  }
  return f.map(function (x) { return { formula_id: x.formula_id, nombre: x.nombre, suelo: Number(String(x.suelo).replace(',', '.')) || 0 }; });
}

/** Nueva fórmula: { nombre, suelo (0-1) }. */
function guardarFormula(d) {
  exigirDocente_();
  d = d || {};
  var nombre = textoSeguro_(d.nombre, 40);
  if (!nombre) throw new Error('Ponle un nombre a la fórmula.');
  var suelo = numeroEn_(d.suelo, 0, 1, 'El suelo');
  var id = 'F' + new Date().getTime().toString(36).toUpperCase() + aleatorio_(3);
  conBloqueo_(function () { guardarFila_('FORMULAS', ['formula_id'], { formula_id: id, nombre: nombre, suelo: String(suelo), creada: ahora_() }); });
  return { formula_id: id };
}

/**
 * Docente, desde el informe técnico de una tarea: pide (o quita, con pedir: false) la validación oral de un alumno.
 * { tarea_id, alu_id, pedir? }. Solo con la entrega congelada (fila de la tarea en ANALISIS con estado). Se guarda en
 * ANALISIS.oral_pedida como { fecha, retos } (los retos con indicios; vacío = la tarea entera); el recálculo del
 * análisis no la borra. Devuelve lo guardado (null si se quita). La cola del oral la lee con peticionesValidacionOral_.
 */
function pedirValidacionOral(d) {
  exigirDocente_();
  d = d || {};
  var clave = { alu_id: idSeguro_(d.alu_id), tarea_id: idSeguro_(d.tarea_id), reto: '' }, pedir = d.pedir !== false;
  return conBloqueo_(function () {
    var f = buscarFila_('ANALISIS', CLAVES_ANALISIS, clave);
    if (!f || !f.estado) throw new Error('Este alumno no tiene la tarea entregada: no hay nada que validar.');
    var o = pedir ? { fecha: ahora_(), retos: (json_(f.indicadores, {}) || {}).retos_con_indicios || [] } : null;
    guardarFila_('ANALISIS', CLAVES_ANALISIS, Object.assign({}, clave, { oral_pedida: o ? JSON.stringify(o) : '' }));
    SpreadsheetApp.flush();
    return o;
  });
}

/** Validaciones orales pedidas por el docente (con la entrega aún congelada): [{ alu_id, tarea_id, rec_id, fecha, retos }]. */
function peticionesValidacionOral_() {
  return leer_('ANALISIS').filter(function (f) { return f.reto === '' && f.estado && f.oral_pedida; }).map(function (f) {
    var o = json_(f.oral_pedida, {}) || {};
    return { alu_id: f.alu_id, tarea_id: f.tarea_id, rec_id: f.rec_id, fecha: o.fecha || '', retos: o.retos || [] };
  });
}

/** Nota validada más reciente de cada recurso para un alumno (para Progreso). */
function validadasDe_(vals, evals, aluId) {
  var r = {};
  vals.filter(function (v) { return v.alu_id === aluId; }).forEach(function (v) {
    var e = evals.filter(function (x) { return x.eval_id === v.eval_id; })[0];
    if (e && e.rec_id && (!r[e.rec_id] || v.fecha > r[e.rec_id].fecha)) r[e.rec_id] = { nota: v.nota, fecha: v.fecha };
  });
  return r;
}
