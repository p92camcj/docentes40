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
function alumnoActual_() {
  var c = correoActivo_();
  if (!c || c.slice(-(DOMINIO.length + 1)) !== '@' + DOMINIO) return null;
  return leer_('ALUMNADO').filter(function (a) { return a.correo === c && a.activo !== 'no'; })[0] || null;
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

function conBloqueo_(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(20000);
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); }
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
