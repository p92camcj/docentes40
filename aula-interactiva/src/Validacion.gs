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

/** Nota validada más reciente de cada recurso para un alumno (para Progreso). */
function validadasDe_(vals, evals, aluId) {
  var r = {};
  vals.filter(function (v) { return v.alu_id === aluId; }).forEach(function (v) {
    var e = evals.filter(function (x) { return x.eval_id === v.eval_id; })[0];
    if (e && e.rec_id && (!r[e.rec_id] || v.fecha > r[e.rec_id].fecha)) r[e.rec_id] = { nota: v.nota, fecha: v.fecha };
  });
  return r;
}
