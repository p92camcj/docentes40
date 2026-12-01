/**
 * Validacion.gs — Validación oral de la nota de práctica.
 *
 * nota final = práctica × (suelo + (1 − suelo) × validación)
 *   - práctica: 0-10 (la del recurso en PROGRESO o una escrita a mano).
 *   - validación: 0-1 (lo que el docente ve en directo: mini reto junto a la pantalla).
 *   - suelo: lo que vale la práctica aunque la validación sea 0. 0 = estricta, 0,5 = suave, 1 = sin validación.
 * Cada evaluación tiene su fórmula por defecto y cada alumno puede llevar otra. Todo se guarda con la fórmula usada.
 * Solo el docente: el alumnado no ve nada de esto.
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

/** Fórmulas y evaluaciones para la pestaña «Validar». */
function validacionesDatos() {
  exigirDocente_();
  return {
    formulas: formulas_(),
    evaluaciones: leer_('EVALUACIONES').map(function (e) { return { eval_id: e.eval_id, nombre: e.nombre, rec_id: e.rec_id, formula_id: e.formula_id }; })
  };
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

/** Crea o cambia una evaluación: { eval_id?, nombre, rec_id ('' = práctica a mano), formula_id }. */
function guardarEvaluacion(d) {
  exigirDocente_();
  d = d || {};
  var nombre = textoSeguro_(d.nombre, 60);
  if (!nombre) throw new Error('Ponle un nombre a la evaluación.');
  var rec = d.rec_id ? idSeguro_(d.rec_id) : '';
  if (rec && !CATALOGO[rec]) throw new Error('Laboratorio desconocido.');
  var f = idSeguro_(d.formula_id);
  if (!formulas_().some(function (x) { return x.formula_id === f; })) throw new Error('Fórmula desconocida.');
  var id = d.eval_id ? idSeguro_(d.eval_id) : 'E' + new Date().getTime().toString(36).toUpperCase() + aleatorio_(3);
  conBloqueo_(function () { guardarFila_('EVALUACIONES', ['eval_id'], { eval_id: id, nombre: nombre, rec_id: rec, formula_id: f, creada: ahora_() }); });
  return { eval_id: id };
}

/** Alumnado de un grupo para una evaluación: práctica, validación guardada y fórmula. */
function validacionGrupo(evalId, grupoId) {
  exigirDocente_();
  evalId = idSeguro_(evalId); grupoId = idSeguro_(grupoId);
  var ev = leer_('EVALUACIONES').filter(function (e) { return e.eval_id === evalId; })[0];
  if (!ev) throw new Error('Evaluación desconocida.');
  var prog = leer_('PROGRESO'), vals = leer_('VALIDACIONES');
  return leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).map(function (a) {
    var v = vals.filter(function (x) { return x.eval_id === evalId && x.alu_id === a.alu_id; })[0];
    var p = ev.rec_id ? prog.filter(function (x) { return x.alu_id === a.alu_id && x.rec_id === ev.rec_id; })[0] : null;
    var practica = p && p.nota !== '' ? Number(String(p.nota).replace(',', '.')) : (v && v.practica !== '' ? Number(String(v.practica).replace(',', '.')) : null);
    return { alu_id: a.alu_id, nombre: a.nombre, practica: practica, practica_auto: !!ev.rec_id,
      validacion: v && v.validacion !== '' ? Number(String(v.validacion).replace(',', '.')) : null,
      formula_id: v && v.formula_id ? v.formula_id : ev.formula_id, nota: v ? v.nota : '', comentario: v ? v.comentario : '' };
  }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
}

/** Guarda la validación de un alumno: { eval_id, alu_id, practica (si es a mano), validacion 0-1, formula_id, comentario }. */
function guardarValidacion(d) {
  exigirDocente_();
  d = d || {};
  var evalId = idSeguro_(d.eval_id), alu = idSeguro_(d.alu_id);
  var ev = leer_('EVALUACIONES').filter(function (e) { return e.eval_id === evalId; })[0];
  if (!ev) throw new Error('Evaluación desconocida.');
  if (!leer_('ALUMNADO').some(function (a) { return a.alu_id === alu; })) throw new Error('Alumno desconocido.');
  var f = formulas_().filter(function (x) { return x.formula_id === String(d.formula_id); })[0];
  if (!f) throw new Error('Fórmula desconocida.');
  var validacion = numeroEn_(d.validacion, 0, 1, 'La validación');
  var practica;
  if (ev.rec_id) {
    var p = progresoDe_(alu, ev.rec_id);
    practica = p && p.nota !== '' ? Number(String(p.nota).replace(',', '.')) : 0;
  } else {
    practica = numeroEn_(d.practica, 0, 10, 'La nota de práctica');
  }
  var nota = notaConSuelo_(practica, validacion, f.suelo);
  conBloqueo_(function () {
    guardarFila_('VALIDACIONES', ['eval_id', 'alu_id'], { eval_id: evalId, alu_id: alu, practica: coma_(practica), validacion: coma_(validacion),
      formula_id: f.formula_id, nota: coma_(nota), fecha: ahora_(), comentario: textoSeguro_(d.comentario, 300) });
  });
  return { nota: coma_(nota), practica: practica };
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
