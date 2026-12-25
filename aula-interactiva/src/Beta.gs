/**
 * Beta.gs — Alumnado beta tester: funciones nuevas que solo ve el alumnado que el docente habilita.
 *
 * Cada función en pruebas tiene una clave en FUNCIONES_BETA. La lista de quién la prueba se guarda por correo (vale
 * en todos sus grupos) en la propiedad del script BETA: { clave: ['correo', …] }. El docente las ve siempre.
 * Para pasar una función a todo el alumnado, se quita su comprobación (esBeta_) y su clave de FUNCIONES_BETA.
 */
var FUNCIONES_BETA = {
  'crear-retos': { titulo: '🧩 Crear un reto con IA', descripcion: 'Preparar el texto para pedir a una IA un reto nuevo de Python o Linux.' },
  'tutor': { titulo: '🎓 Mi profesor particular', descripcion: 'Preguntar dudas a una IA, con un máximo de preguntas por semana. Le sale la tarjeta en su portada; mientras esté apagado, solo puede ver sus notas y sus retos.' }
};
var MAX_BETA_POR_FUNCION = 30;

function betaGuardada_() {
  var o = {};
  try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty('BETA') || '{}') || {}; } catch (e) { o = {}; }
  var limpio = {};
  Object.keys(FUNCIONES_BETA).forEach(function (k) { limpio[k] = Array.isArray(o[k]) ? o[k].map(String) : []; });
  return limpio;
}

/** ¿Puede usar quien está conectado la función en pruebas `clave`? El docente, siempre. */
function esBeta_(clave) {
  if (esDocente_()) return true;
  if (!FUNCIONES_BETA[clave]) return false;
  var c = correoActivo_();
  return !!c && betaGuardada_()[clave].indexOf(c) >= 0;
}

/** Las claves de las funciones en pruebas que ve quien está conectado (para alumnoDatos). */
function betaDe_() {
  if (esDocente_()) return Object.keys(FUNCIONES_BETA);
  var c = correoActivo_(), b = betaGuardada_();
  return Object.keys(FUNCIONES_BETA).filter(function (k) { return !!c && b[k].indexOf(c) >= 0; });
}

/** Para lanzar al principio de una global de una función en pruebas. */
function exigirBeta_(clave) {
  if (!esBeta_(clave)) throw new Error('Esta función está en pruebas y tu profesor no te la ha habilitado.');
}

/** Global (docente): las funciones en pruebas, quién las prueba y el alumnado activo para elegir. */
function betaDatos() {
  exigirDocente_();
  var b = betaGuardada_(), grupos = leer_('GRUPOS'), alumnado = leer_('ALUMNADO').filter(function (a) { return a.activo !== 'no' && a.correo; });
  var nombreGrupo = function (id) { var g = grupos.filter(function (x) { return x.grupo_id === id; })[0]; return g ? g.nombre : ''; };
  var porCorreo = {};
  alumnado.forEach(function (a) {
    var p = porCorreo[a.correo] || (porCorreo[a.correo] = { correo: a.correo, nombre: a.apellidos_nombre || a.nombre, grupos: [] });
    var g = nombreGrupo(a.grupo_id);
    if (g && p.grupos.indexOf(g) < 0) p.grupos.push(g);
  });
  var lista = Object.keys(porCorreo).map(function (c) { var p = porCorreo[c]; return { correo: c, nombre: p.nombre, grupos: p.grupos.join(' · ') }; })
    .sort(function (x, y) { return String(x.grupos).localeCompare(y.grupos, 'es') || String(x.nombre).localeCompare(y.nombre, 'es'); });
  return {
    funciones: Object.keys(FUNCIONES_BETA).map(function (k) {
      return { clave: k, titulo: FUNCIONES_BETA[k].titulo, descripcion: FUNCIONES_BETA[k].descripcion,
        alumnos: b[k].map(function (c) { return porCorreo[c] || { correo: c, nombre: c, grupos: '(ya no está en el aula)' }; }) };
    }),
    alumnado: lista
  };
}

/** Global (docente): habilita (`activar` true) o quita a un alumno, por su correo, de una función en pruebas. Idempotente. */
function guardarBeta(clave, correo, activar) {
  exigirDocente_();
  clave = String(clave || '');
  if (!FUNCIONES_BETA[clave]) throw new Error('Esa función no está en pruebas.');
  correo = textoSeguro_(correo, 120).toLowerCase();
  if (activar && !leer_('ALUMNADO').some(function (a) { return a.correo === correo && a.activo !== 'no'; })) throw new Error('Ese alumno no está en el aula.');
  return conBloqueo_(function () {
    var b = betaGuardada_(), l = b[clave].filter(function (c) { return c !== correo; });
    if (activar) {
      if (l.length >= MAX_BETA_POR_FUNCION) throw new Error('Como mucho ' + MAX_BETA_POR_FUNCION + ' alumnos por función en pruebas.');
      l.push(correo);
    }
    b[clave] = l;
    PropertiesService.getScriptProperties().setProperty('BETA', JSON.stringify(b));
    return { clave: clave, total: l.length };
  });
}
