/**
 * Utiles.gs — Identidad, roles, bloqueo y saneado de entradas.
 */
function correoActivo_() {
  return String(Session.getActiveUser().getEmail() || '').toLowerCase();
}
function correoDocente_() {
  return String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
}
function esDocente_() {
  var c = correoActivo_();
  return !!c && c === correoDocente_();
}
/** La fila de ALUMNADO activa del que entra (si está en varios grupos, la primera). */
/** Todas las filas del alumno: una por cada grupo suyo (p. ej. TIC y Creación Digital). */
function alumnosActuales_() {
  var c = correoActivo_();
  if (!c || c.slice(-(DOMINIO.length + 1)) !== '@' + DOMINIO) return [];
  return leer_('ALUMNADO').filter(function (a) { return a.correo === c && a.activo !== 'no'; });
}
function alumnoActual_() { return alumnosActuales_()[0] || null; }

/**
 * El alumno dentro de un recurso: la fila del grupo donde ese recurso está abierto
 * (la del grupo indicado si también lo tiene abierto). El docente, como en exigirAlumno_().
 */
function alumnoEn_(rec, grupoId) {
  if (esDocente_()) return exigirAlumno_();
  var filas = alumnosActuales_();
  if (!filas.length) throw new Error('No estás en ningún grupo del aula. Pregunta a tu profesor.');
  var abiertas = filas.filter(function (a) { return recursoAbierto_(a.grupo_id, rec); });
  var a = abiertas.filter(function (x) { return grupoId && x.grupo_id === String(grupoId); })[0] || abiertas[0];
  if (!a) throw new Error('Este laboratorio no está abierto en tu grupo.');
  return { alu_id: a.alu_id, grupo_id: a.grupo_id, nombre: a.nombre, docente: false };
}

/** Cada función global empieza con uno de estos dos. */
function exigirDocente_() {
  if (!esDocente_()) throw new Error('Solo para el docente.');
  return correoActivo_();
}
/** Devuelve { alu_id, grupo_id, nombre, docente } del alumno, o del docente (que hace de alumno en el Taller). */
function exigirAlumno_() {
  if (esDocente_()) return { alu_id: 'DOCENTE', grupo_id: grupoTaller_(), nombre: 'Docente', docente: true };
  var a = alumnoActual_();
  if (!a) throw new Error('No estás en ningún grupo del aula. Pregunta a tu profesor.');
  return { alu_id: a.alu_id, grupo_id: a.grupo_id, nombre: a.nombre, docente: false };
}
function grupoTaller_() {
  var t = leer_('GRUPOS').filter(function (g) { return g.es_taller === 'sí'; })[0];
  return t ? t.grupo_id : '';
}

/**
 * Bloqueo de escritura (uno para todo el script: alumnado y docente comparten la cola). Dentro, solo leer lo justo y
 * escribir; lo lento (cálculos, Classroom, Drive, GitHub) va antes. Espera hasta ESPERA_BLOQUEO_MS y, si no llega,
 * da un mensaje claro. Un conBloqueo_ dentro de otro no vuelve a pedirlo (antes lo soltaba al acabar el de dentro).
 */
var ESPERA_BLOQUEO_MS = 30000, bloqueoTomado_ = false;
var MENSAJE_OCUPADO = 'El aula está muy ocupada ahora mismo (muchos guardando a la vez) y no se ha podido guardar. ' +
  'Espera unos segundos y vuelve a pulsar: lo que ya estaba guardado no se ha perdido.';
function conBloqueo_(fn) {
  if (bloqueoTomado_) return fn();
  var l = LockService.getScriptLock();
  if (!l.tryLock(ESPERA_BLOQUEO_MS)) throw new Error(MENSAJE_OCUPADO);
  bloqueoTomado_ = true;
  /* Dentro se lee lo último (lo leído antes de esperar puede haber cambiado); al salir, igual (Hojas.gs) */
  olvidarLecturas_();
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { bloqueoTomado_ = false; olvidarLecturas_(); l.releaseLock(); }
}

/** Texto plano, sin caracteres de control, corto y que no empiece como una fórmula. */
function textoSeguro_(v, max) {
  var t = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max || 200);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}
/** Identificador: letras, cifras, guion, guion bajo, dos puntos y punto. */
function idSeguro_(v) {
  var t = String(v == null ? '' : v).trim();
  if (!/^[A-Za-z0-9_.:\-#]{1,80}$/.test(t)) throw new Error('Identificador no válido.');
  return t;
}
function enteroEn_(v, min, max) {
  var n = Number(v);
  if (n !== Math.floor(n) || n < min || n > max) throw new Error('Número fuera de rango.');
  return n;
}
function ahora_() { return new Date().toISOString(); }
function aleatorio_(n) {
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < n; i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
  return s;
}
function json_(t, defecto) { try { return t ? JSON.parse(t) : defecto; } catch (e) { return defecto; } }
