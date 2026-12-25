/**
 * TutorPanel.gs — Pestaña «Profesor particular» del panel (solo docente): interruptor, preguntas por semana, tope de gasto,
 * preguntas extra a un alumno, gasto de la semana y del mes, uso por alumno y conversaciones. La cuota y la IA, en Tutor.gs.
 *
 * Quién lo puede usar no está aquí: es la función en pruebas «tutor» (Beta.gs, pestaña «Labs»).
 * Nada de esto llama a la IA. Las listas salen de TUTOR_MENSAJES sin sus textos; solo tutorConversacion lee los de una.
 */
var MAX_EXTRA_TUTOR = 100, MAX_CONVERSACIONES_TUTOR = 100;
/** Filtro de lab para las preguntas hechas sin elegir ninguno. */
var SIN_LAB_TUTOR = '-';

/**
 * De quién es cada seudónimo: { alu_id: { alu_id (el que lo representa), ids: [todos los suyos], correo, nombre, grupos: [los de
 * ahora] } }. Quien está en varios grupos es una sola persona, como en la cuota.
 */
function personasTutor_() {
  var porCorreo = {}, r = {};
  r.DOCENTE = { alu_id: 'DOCENTE', ids: ['DOCENTE'], correo: '', nombre: 'Tú (docente)', grupos: [grupoTaller_()].filter(String) };
  leer_('ALUMNADO').forEach(function (a) {
    var k = a.correo || a.alu_id, p = porCorreo[k];
    if (!p) p = porCorreo[k] = { alu_id: a.alu_id, ids: [], correo: a.correo, nombre: a.apellidos_nombre || a.nombre || a.alu_id, grupos: [] };
    p.ids.push(a.alu_id);
    if (a.activo !== 'no' && p.grupos.indexOf(a.grupo_id) < 0) p.grupos.push(a.grupo_id);
    r[a.alu_id] = p;
  });
  return r;
}
/** La persona de un seudónimo; si ya no está en ALUMNADO, una con solo ese seudónimo. */
function personaTutor_(personas, alu) {
  return personas.hasOwnProperty(alu) ? personas[alu] : (personas[alu] = { alu_id: alu, ids: [alu], correo: '', nombre: alu, grupos: [] });
}
function nombresGruposTutor_() {
  var r = {};
  leer_('GRUPOS').forEach(function (g) { r[g.grupo_id] = g.nombre; });
  return r;
}

/**
 * Lo gastado en el mes de ese instante (hora local), en euros: { mes: 'AAAA-MM', gasto }. Cada conversación cuenta en el mes de
 * su fecha. Lo demás de cada semana (preguntas que fallaron pero se cobraron, y las que están en marcha o se cortaron) no tiene
 * fecha propia: cuenta en el mes de su lunes. Así, la suma de los meses es la suma de las semanas.
 */
function gastoMesTutor_(cuotas, mensajes, ms) {
  var mes = localDe_(ms).fecha.slice(0, 7), a = Number(mes.slice(0, 4)), m = Number(mes.slice(5, 7));
  var siguiente = m === 12 ? (a + 1) + '-01' : a + '-' + ('0' + (m + 1)).slice(-2);
  /* Las fechas guardadas son ISO en UTC: se comparan como texto, sin convertirlas una a una */
  var desde = new Date(msLocal_(mes + '-01', '00:00')).toISOString(), hasta = new Date(msLocal_(siguiente + '-01', '00:00')).toISOString();
  var gasto = 0, porSemana = {};
  mensajes.forEach(function (x) {
    var c = eurosTutor_(x.coste, 0);
    porSemana[x.semana] = (porSemana[x.semana] || 0) + c;
    if (x.fecha >= desde && x.fecha < hasta) gasto += c;
  });
  cuotas.forEach(function (f) {
    if (f.alu_id === TOTAL_TUTOR && f.semana.slice(0, 7) === mes) gasto += eurosTutor_(f.coste, 0) - (porSemana[f.semana] || 0);
  });
  return { mes: mes, gasto: eurosTutor_(gasto, 0) };
}

/**
 * Global (docente): lo que enseña la pestaña, menos las conversaciones.
 *   { ajustes: { activo, preguntas, tope }, clave (¿está puesta la de la API?), ultimo_fallo (solo códigos), semana, mes, max_extra,
 *     gasto: { semana, mes, apartado }, alumnos: [{ alu_id, nombre, grupos, habilitado, usadas, extra, limite, gasto }] }
 * alumnos: quien tiene la función en pruebas y quien haya gastado o recibido algo esta semana. La suma de sus gastos más
 * «apartado» (preguntas en marcha o cortadas) es el gasto de la semana, el que se compara con el tope.
 */
function tutorPanel() {
  exigirDocente_();
  return conLecturaGuardada_(function () {
    var a = ajustesTutor_(), ms = ahoraMs_(), semana = semanaTutor_(ms), cuotas = leer_('TUTOR_CUOTA'), props = PropertiesService.getScriptProperties();
    var personas = personasTutor_(), grupos = nombresGruposTutor_(), beta = betaGuardada_().tutor, total = null, suyas = {}, salen = [];
    var anota = function (p) { if (!suyas[p.alu_id]) { suyas[p.alu_id] = []; salen.push(p); } return suyas[p.alu_id]; };
    Object.keys(personas).forEach(function (alu) { var p = personas[alu]; if (p.correo && beta.indexOf(p.correo) >= 0) anota(p); });
    cuotas.forEach(function (f) {
      if (f.semana !== semana) return;
      if (f.alu_id === TOTAL_TUTOR) total = f; else anota(personaTutor_(personas, f.alu_id)).push(f);
    });
    var suma = 0, alumnos = salen.map(function (p) {
      var s = sumaCuotaTutor_(suyas[p.alu_id], ms);
      suma += s.gasto;
      return { alu_id: p.alu_id, nombre: p.nombre, grupos: p.grupos.map(function (g) { return grupos[g] || g; }).join(' · '), habilitado: p.alu_id === 'DOCENTE' || beta.indexOf(p.correo) >= 0,
        usadas: s.usadas, extra: s.extra, limite: a.preguntas + s.extra, gasto: s.gasto };
    }).sort(function (x, y) { return y.usadas - x.usadas || x.nombre.localeCompare(y.nombre, 'es'); });
    var gasto = eurosTutor_(total && total.coste, 0), delMes = gastoMesTutor_(cuotas, leer_('TUTOR_MENSAJES'), ms);
    return { ajustes: a, clave: !!props.getProperty('ANTHROPIC_API_KEY'), ultimo_fallo: props.getProperty('TUTOR_ULTIMO_FALLO') || '', semana: semana, mes: delMes.mes, max_extra: MAX_EXTRA_TUTOR,
      gasto: { semana: gasto, mes: delMes.gasto, apartado: eurosTutor_(Math.max(0, gasto - suma), 0) }, alumnos: alumnos };
  });
}

/**
 * Global (docente): guarda los ajustes que lleguen, { activo?: true | false, preguntas?, tope? (euros) }; si uno no vale, ninguno.
 * Valen desde la siguiente pregunta, porque cada una los lee de la hoja. Devuelve ajustesTutor_().
 */
function guardarAjustesTutor(d) {
  exigirDocente_();
  d = d || {};
  var filas = [], pon = function (clave, v) { filas.push({ clave: clave, valor: validarAjuste_(clave, v), actualizado: ahora_() }); };
  if (d.activo !== undefined) {
    if (typeof d.activo !== 'boolean') throw new Error('El interruptor tiene que estar encendido o apagado.');
    pon('tutor_activo', d.activo ? 'sí' : 'no');
  }
  if (d.preguntas !== undefined) pon('tutor_preguntas_semana', d.preguntas);
  if (d.tope !== undefined) pon('tutor_tope_semana', d.tope);
  if (!filas.length) throw new Error('No hay nada que guardar.');
  conBloqueo_(function () { guardarFilas_('AJUSTES', ['clave'], filas); });
  return ajustesTutor_();
}

/**
 * Global (docente): deja en `extra` (0 a MAX_EXTRA_TUTOR) las preguntas de más de un alumno esta semana. No se suman a las que ya
 * tuviera: repetirlo no cambia nada, y 0 las quita. Valen en todos sus grupos y caducan el lunes. Devuelve { semana, extra, limite }.
 */
function guardarExtraTutor(alu, extra) {
  exigirDocente_();
  alu = idSeguro_(alu);
  if (extra === '' || extra === null || extra === undefined) throw new Error('Escribe cuántas preguntas extra.');
  extra = enteroEn_(extra, 0, MAX_EXTRA_TUTOR);
  var personas = personasTutor_();
  if (!personas.hasOwnProperty(alu)) throw new Error('Ese alumno no está en el aula.');
  var p = personas[alu], a = ajustesTutor_();
  return conBloqueo_(function () {
    var ms = ahoraMs_(), semana = semanaTutor_(ms), c = consumoTutor_(p.ids, semana, ms), filas = [];
    p.ids.forEach(function (id, i) {
      if (id === p.alu_id) filas.push({ alu_id: id, semana: semana, extra: extra, actualizado: new Date(ms).toISOString() });
      else if (c.mias[i] && tokensTutor_(c.mias[i].extra)) filas.push({ alu_id: id, semana: semana, extra: 0 });
    });
    guardarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, filas);
    return { semana: semana, extra: extra, limite: a.preguntas + extra };
  });
}

/** Una conversación es lo que un alumno pregunta en una semana sobre un lab (en un grupo). Lo que la identifica: */
function claveConversacionTutor_(m) { return JSON.stringify([m.alu_id, m.semana, m.rec_id, m.grupo_id || '']); }

/**
 * Global (docente): las conversaciones, la última primero y sin sus textos. d: { grupo?, lab? (un id, o SIN_LAB_TUTOR) }.
 * Devuelve { total, conversaciones: [{ alu_id, semana, lab, grupo_id, nombre, grupo, lab_titulo, preguntas, ultima, coste }] }, como mucho
 * MAX_CONVERSACIONES_TUTOR. Una pregunta sin lab no es de ningún grupo: sale en todos los de ese alumno.
 */
function tutorConversaciones(d) {
  exigirDocente_();
  d = d || {};
  var grupo = String(d.grupo || ''), lab = String(d.lab || '');
  return conLecturaGuardada_(function () {
    var personas = personasTutor_(), grupos = nombresGruposTutor_(), porClave = {}, lista = [];
    leer_('TUTOR_MENSAJES').forEach(function (m) {
      if (lab && m.rec_id !== (lab === SIN_LAB_TUTOR ? '' : lab)) return;
      var p = personaTutor_(personas, m.alu_id);
      if (grupo && (m.grupo_id ? m.grupo_id !== grupo : p.grupos.indexOf(grupo) < 0)) return;
      var k = claveConversacionTutor_(m), c = porClave[k];
      if (!c) {
        c = porClave[k] = { alu_id: m.alu_id, semana: m.semana, lab: m.rec_id, grupo_id: m.grupo_id || '', nombre: p.nombre,
          grupo: (m.grupo_id ? [m.grupo_id] : p.grupos).map(function (g) { return grupos[g] || g; }).join(' · '), preguntas: 0, ultima: '', coste: 0 };
        lista.push(c);
      }
      c.preguntas++;
      c.coste = eurosTutor_(c.coste + eurosTutor_(m.coste, 0), 0);
      if (m.fecha > c.ultima) c.ultima = m.fecha;
    });
    lista.sort(function (a, b) { return a.ultima < b.ultima ? 1 : a.ultima > b.ultima ? -1 : 0; });
    var salen = lista.slice(0, MAX_CONVERSACIONES_TUTOR);
    salen.forEach(function (c) { var cfg = c.lab ? labDe_(c.lab) : null; c.lab_titulo = cfg ? cfg.titulo : c.lab; });
    return { total: lista.length, conversaciones: salen };
  });
}

/** Global (docente): los mensajes de una conversación, en orden y con sus textos (textosTutor_). d: { alu_id, semana, lab, grupo_id }. */
function tutorConversacion(d) {
  exigirDocente_();
  d = d || {};
  var k = claveConversacionTutor_({ alu_id: String(d.alu_id || ''), semana: String(d.semana || ''), rec_id: String(d.lab || ''), grupo_id: String(d.grupo_id || '') });
  return conLecturaGuardada_(function () {
    return textosTutor_(leer_('TUTOR_MENSAJES').filter(function (m) { return claveConversacionTutor_(m) === k; }).sort(porFechaTutor_));
  });
}
