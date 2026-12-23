/**
 * DefensasEnCurso.gs — La defensa del alumno mientras su cita está en curso.
 *
 * El docente empieza la cita (estado «en_curso» en DEF_CITAS, DefensasCitas.gs). Solo entonces:
 *   - El alumno ve en el aula el apartado «Defensa» con sus retos y sus preguntas (aulaDefensaEnCurso, y también
 *     alumnoDatos().defensa_en_curso). Si la cita no está en curso, el servidor no devuelve nada (null).
 *   - Abre cada lab en modo defensa a través del puente (?r=<lab>&defensa=<def_id>): solo sus retos de ese lab (el
 *     gemelo si lo hay), sin pistas, sin su código ni su progreso guardados, y sin guardar nada en PROGRESO.
 *   - Cada «Comprobar» del lab va a aulaDefensaResultado, que lo apunta en DEF_ALUMNO.resultado_lab
 *     ({ 'lab:n': { superado, intentos, superado_en, ultimo, respuesta } }). Nunca toca PROGRESO.
 * Cuando todos sus retos están superados o entregados, la cita pasa a «retos_hechos» (DEF_CITAS.retos_hechos = la hora):
 * sigue abierta como en curso hasta que el docente la cierra («hecha»); le queda el cuestionario escrito de teoría
 * (DefensasEscrito.gs, va en la misma vista) y el oral.
 * El docente ve ese resultado en defensaDetalle (resultado_lab) y, en directo, en el panel «Defensas de hoy»
 * (DefensasHoy.gs), que lo lee de CacheService cada pocos segundos (resultadoLabCache_).
 * En el Taller, el docente hace de alumno ficticio (DOCENTE) con su propia cita.
 */
var RESPUESTA_DEFENSA_MAX = 2500;

/**
 * El alumno ve su defensa desde que empieza (al pulsar «Iniciar» o, si va «a su hora», a su hora de inicio) durante
 * la duración de la cita más el margen. Después deja de verla aunque siga «en curso» (el docente puede puntuarla igual).
 */
function dentroDelTiempo_(d, c) {
  var desde = new Date(c.empezada || c.inicio).getTime();
  if (isNaN(desde)) desde = new Date(c.inicio).getTime();
  return ahoraMs_() < desde + (d.duracion + d.margen) * 60000;
}

/**
 * Citas «a su hora» (auto = sí) que ya han llegado a su hora de inicio y aún no han acabado: pasan a «en curso» con
 * empezada = su hora de inicio. Devuelve DEF_CITAS al día. Solo escribe (con bloqueo) si hay alguna que activar.
 */
function activarCitasAuto_() {
  var ahora = ahoraMs_();
  var toca = function (c) {
    return c.estado === 'reservada' && c.auto === 'sí' && new Date(c.inicio).getTime() <= ahora && ahora < new Date(c.fin).getTime();
  };
  var citas = leer_('DEF_CITAS');
  if (!citas.some(toca)) return citas;
  conBloqueo_(function () {
    guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], leer_('DEF_CITAS').filter(toca).map(function (c) {
      return { def_id: c.def_id, alu_id: c.alu_id, estado: 'en_curso', empezada: new Date(new Date(c.inicio).getTime()).toISOString(), actualizado: ahora_() };
    }));
  });
  return leer_('DEF_CITAS');
}

/**
 * «Iniciar todas a su hora» (activar = false: quitarlo): las citas reservadas de hoy empiezan solas a su hora. Antes se
 * prepara la propuesta de retos de quien aún no la tenga. Devuelve { citas, avisos }.
 */
function iniciarCitasASuHora(activar) {
  exigirDocente_();
  var hoy = hoyLocal_(), si = activar !== false;
  var deHoy = function (c) { return c.estado === 'reservada' && localDe_(c.inicio).fecha === hoy; };
  var avisos = [];
  if (si) leer_('DEF_CITAS').filter(deHoy).forEach(function (c) {
    try {
      var d = defensa_(c.def_id);
      if (!retosDefensaAlumno_(d, c.alu_id).retos.length) proponerRetosDefensa(d.def_id, c.alu_id);
    } catch (e) { avisos.push(c.alu_id + ': ' + e.message); }
  });
  var n = conBloqueo_(function () {
    var l = leer_('DEF_CITAS').filter(deHoy);
    guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], l.map(function (c) { return { def_id: c.def_id, alu_id: c.alu_id, auto: si ? 'sí' : '', actualizado: ahora_() }; }));
    return l.length;
  });
  return { citas: n, avisos: avisos };
}

/**
 * Cierra (como «hecha») todas las citas que sigan en curso, también las de «retos terminados» (no quedan pendientes de
 * oral): el alumnado deja de ver su defensa. Devuelve cuántas.
 */
function cerrarDefensasEnCurso() {
  exigirDocente_();
  var abiertas = conBloqueo_(function () {
    var l = leer_('DEF_CITAS').filter(citaEnCurso_);
    guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], l.map(function (c) {
      return { def_id: c.def_id, alu_id: c.alu_id, estado: 'hecha', actualizado: ahora_() };
    }));
    return l;
  });
  recalcularCerradasConfirma_(abiertas);
  return { cerradas: abiertas.length };
}

/**
 * Citas recién cerradas: en las defensas «confirma» (la defensa se cierra sin puntuar si no pasó por el oral), la nota de
 * cada criterio se calcula ya (DefensasNotas.gs). citas: [{ def_id, alu_id }].
 */
function recalcularCerradasConfirma_(citas) {
  var por = {};
  citas.forEach(function (c) { (por[c.def_id] = por[c.def_id] || []).push(c.alu_id); });
  leer_('DEFENSAS').forEach(function (x) {
    if (!por[x.def_id]) return;
    var d = defensaObjeto_(x);
    if (d.calculo === CALCULO_CONFIRMA) recalcularNotasDefensa_(d, por[x.def_id]);
  });
}

/** Retos de la defensa de un alumno (propuesta o sorteo): { retos: [{ reto, lab, i, titulo, gemelo, preguntas }], preguntas }. */
function retosDefensaAlumno_(d, aluId) {
  var fila = buscarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: aluId });
  if (!fila) return { fila: null, retos: [], preguntas: [] };
  var p = json_(fila.propuesta, null), retos = [];
  var valido = function (k) {
    var m = /^([a-z]+):(\d+)$/.exec(String(k || ''));
    return m && CATALOGO[m[1]] && CATALOGO[m[1]].retos && Number(m[2]) < CATALOGO[m[1]].retos ? { lab: m[1], i: Number(m[2]) } : null;
  };
  if (p && Array.isArray(p.retos)) {
    p.retos.forEach(function (r) {
      var v = valido(r.reto);
      if (v) retos.push({ reto: r.reto, lab: v.lab, i: v.i, titulo: r.titulo_defensa || versionDefensa_(r.reto).titulo_defensa,
        gemelo: r.version === 'gemelo', preguntas: Array.isArray(r.preguntas) ? r.preguntas.map(String) : [] });
    });
    return { fila: fila, retos: retos, preguntas: [] };
  }
  /* Sorteo antiguo (sortearRetosDefensa): retos sin preguntas propias; las preguntas, todas juntas */
  json_(fila.retos, []).forEach(function (k) {
    var v = valido(k), ver = v ? versionDefensa_(k) : null;
    if (v) retos.push({ reto: k, lab: v.lab, i: v.i, titulo: ver.titulo_defensa, gemelo: ver.version === 'gemelo', preguntas: [] });
  });
  return { fila: fila, retos: retos, preguntas: json_(fila.preguntas, []).map(String) };
}

/**
 * La defensa en curso del que entra (alumno o docente en el Taller): { d, alu_id, cita } o null.
 * defId (opcional): solo esa defensa. Lee DEF_CITAS en el momento: en cuanto la cita deja de estar en curso, null.
 */
function defensaEnCurso_(yo, defId) {
  var filas = yo.docente ? [{ alu_id: 'DOCENTE', grupo_id: yo.grupo_id }] : alumnosActuales_();
  if (!filas.length) return null;
  var defensas = leer_('DEFENSAS');
  var citas = activarCitasAuto_().filter(function (c) { return citaEnCurso_(c) && (!defId || c.def_id === defId); });
  for (var i = 0; i < citas.length; i++) {
    var c = citas[i], f = filas.filter(function (x) { return x.alu_id === c.alu_id; })[0];
    var fd = defensas.filter(function (x) { return x.def_id === c.def_id; })[0];
    if (!f || !fd || !f.grupo_id) continue;
    var d = defensaObjeto_(fd);
    if (d.grupos.indexOf(f.grupo_id) >= 0 && dentroDelTiempo_(d, c)) return { d: d, alu_id: c.alu_id, cita: c };
  }
  return null;
}

/** Lo que ve el alumno de su defensa en curso: retos (con su título de defensa y preguntas) y cómo le van. */
function vistaDefensaEnCurso_(x) {
  var r = retosDefensaAlumno_(x.d, x.alu_id), lab = r.fila ? json_(r.fila.resultado_lab, {}) : {};
  return {
    def_id: x.d.def_id, nombre: x.d.titulo, seudonimo: x.alu_id,
    inicio: localDe_(x.cita.inicio).hora, fin: localDe_(x.cita.fin).hora,
    retos: r.retos.map(function (t) {
      var hecho = lab[t.reto] || {};
      return { reto: t.reto, lab: t.lab, lab_titulo: CATALOGO[t.lab].titulo, numero: t.i + 1, titulo: t.titulo, gemelo: t.gemelo,
        preguntas: t.preguntas, superado: hecho.superado === true, intentos: Number(hecho.intentos) || 0 };
    }),
    preguntas: r.preguntas,
    /* Ya ha superado o entregado todos sus retos: solo le queda el oral */
    retos_hechos: x.cita.estado === 'retos_hechos',
    /* Con los retos terminados, su cuestionario escrito de teoría (se crea la primera vez; DefensasEscrito.gs) */
    escrito: escritoSinFallo_(x)
  };
}
/* Si no se puede crear ahora (bloqueo ocupado), sin cuestionario: el aula lo vuelve a pedir en 30 s y nada más falla */
function escritoSinFallo_(x) {
  try { return vistaEscrito_(escritoDefensa_(x)); } catch (e) { return null; }
}

/** Para el aula del alumno: su defensa si la cita está en curso; si no, null (no devuelve nada más). */
function aulaDefensaEnCurso() {
  var yo = exigirAlumno_();
  return aulaDefensaEnCursoDe_(yo);
}
function aulaDefensaEnCursoDe_(yo) {
  var x = defensaEnCurso_(yo);
  return x ? vistaDefensaEnCurso_(x) : null;
}

/**
 * Para la página del lab (Recursos.gs): los retos de este lab en la defensa en curso { def_id, nombre, retos: [índices],
 * pantalla: { fin_ms, ahora_ms, salidas } (temporizador y pantalla completa, DefensasPantalla.gs) }, o null si la cita no
 * está en curso (o la defensa no es suya).
 */
function defensaDelLab_(yo, defId, rec) {
  var x = defensaEnCurso_(yo, idSeguro_(defId));
  if (!x) return null;
  var retos = retosDefensaAlumno_(x.d, x.alu_id).retos.filter(function (t) { return t.lab === rec; }).map(function (t) { return t.i; });
  return { def_id: x.d.def_id, nombre: x.d.titulo, retos: retos, pantalla: datosPantallaDefensa_(x) };
}

/**
 * Desde el lab en modo defensa, cada «Comprobar»: datos = { superado, respuesta (código u órdenes) }.
 * Solo con la cita en curso y solo para un reto de su defensa. Se guarda en DEF_ALUMNO.resultado_lab; nunca en PROGRESO.
 * Un reto superado sigue superado aunque luego falle otro intento.
 */
function aulaDefensaResultado(defId, rec, reto, datos) {
  var yo = exigirAlumno_();
  defId = idSeguro_(defId); rec = idSeguro_(rec);
  if (!CATALOGO[rec] || !CATALOGO[rec].retos) throw new Error('Laboratorio desconocido.');
  var clave = rec + ':' + enteroEn_(reto, 0, CATALOGO[rec].retos - 1);
  datos = datos && typeof datos === 'object' ? datos : {};
  var sinCurso = 'Tu defensa no está en curso: no se ha guardado.';
  var x = defensaEnCurso_(yo, defId);
  if (!x) throw new Error(sinCurso);
  return conBloqueo_(function () {
    /* Dentro, solo se comprueba que la cita sigue en curso (lo demás se ha mirado antes) */
    var c = buscarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: x.d.def_id, alu_id: x.alu_id });
    if (!citaEnCurso_(c)) throw new Error(sinCurso);
    var r = retosDefensaAlumno_(x.d, x.alu_id);
    if (!r.retos.some(function (t) { return t.reto === clave; })) throw new Error('Ese reto no es de tu defensa.');
    var lab = json_(r.fila.resultado_lab, {}), antes = lab[clave] || {};
    var ahora = ahora_(), superado = antes.superado === true || datos.superado === true;
    var nuevo = { superado: superado, intentos: Math.min(999, (Number(antes.intentos) || 0) + 1), ultimo: ahora };
    if (superado) nuevo.superado_en = antes.superado_en || ahora;
    /* Entregado: el lab lo da por acabado sin corrección automática (lo valora el docente); también sigue así */
    if (antes.entregado === true || datos.entregado === true) { nuevo.entregado = true; nuevo.entregado_en = antes.entregado_en || ahora; }
    var resp = datos.respuesta == null ? antes.respuesta : String(datos.respuesta).slice(0, RESPUESTA_DEFENSA_MAX);
    if (resp) nuevo.respuesta = resp;
    lab[clave] = nuevo;
    guardarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: x.d.def_id, alu_id: x.alu_id, resultado_lab: JSON.stringify(lab), actualizado: ahora });
    /* Todos sus retos superados o entregados: la cita pasa a «retos terminados» con la hora (sigue abierta para el oral) */
    var hechos = retosTerminados_(r.retos, lab);
    if (hechos && c.estado === 'en_curso') {
      guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: x.d.def_id, alu_id: x.alu_id, estado: 'retos_hechos',
        retos_hechos: c.retos_hechos || new Date(ahoraMs_()).toISOString(), actualizado: ahora });
    }
    /* El panel del docente lo lee de la caché cada pocos segundos (resultadosDefensaEnDirecto) */
    ponerResultadoLabCache_(x.d.def_id, x.alu_id, lab);
    var res = { reto: clave, superado: nuevo.superado, intentos: nuevo.intentos };
    if (hechos) res.retos_hechos = true;
    return res;
  });
}

/** ¿Están todos los retos de la defensa superados o entregados? (false si no tiene retos) */
function retosTerminados_(retos, lab) {
  return retos.length > 0 && retos.every(function (t) { var h = lab[t.reto] || {}; return h.superado === true || h.entregado === true; });
}

/* ---------- Caché de los resultados en directo (CacheService) ---------- */
var CACHE_DEFENSA_SEG = 21600;
function cacheDefensa_() {
  try { return typeof CacheService === 'undefined' ? null : CacheService.getScriptCache(); } catch (e) { return null; }
}
function claveCacheDefensa_(defId, aluId) { return 'deflab|' + defId + '|' + aluId; }
function ponerResultadoLabCache_(defId, aluId, lab) {
  var c = cacheDefensa_();
  if (c) { try { c.put(claveCacheDefensa_(defId, aluId), JSON.stringify(lab || {}), CACHE_DEFENSA_SEG); } catch (e) { /* demasiado grande: se leerá de la hoja */ } }
}
/** resultado_lab de un alumno: de la caché si está; si no, de DEF_ALUMNO (y se guarda en la caché). */
function resultadoLabCache_(defId, aluId) {
  var c = cacheDefensa_(), t = c ? c.get(claveCacheDefensa_(defId, aluId)) : null;
  if (t !== null && t !== undefined) return json_(t, {});
  var fila = leer_('DEF_ALUMNO').filter(function (r) { return r.def_id === defId && r.alu_id === aluId; })[0];
  var lab = fila ? json_(fila.resultado_lab, {}) : {};
  ponerResultadoLabCache_(defId, aluId, lab);
  return lab;
}
