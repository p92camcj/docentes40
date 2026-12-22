/**
 * DefensasHoy.gs — Panel del docente «Defensas de hoy»: la defensa en directo.
 *
 *   - defensasHoy(): la cola de citas de hoy (todas las defensas), por hora, con su estado y su nota.
 *   - Iniciar / No presentado: estadoCitaDefensa (DefensasCitas.gs) con «en_curso» o «ausente» (la defensa vale 0).
 *   - defensaEnDirecto(defId, aluId): lo necesario para puntuar una cita: retos, preguntas, rúbrica, tiempos y lo que
 *     ya se guardó. resultadosDefensaEnDirecto(defId, aluId): solo los resultados de los labs, para consultarlos cada
 *     pocos segundos; salen de CacheService (aulaDefensaResultado los pone al guardarlos), no de la hoja.
 *   - terminarDefensa(r): guarda la puntuación y deja la cita «hecha». Solo con la cita iniciada (citaPuntuable_).
 *
 *   nota de la defensa = 10 × (peso_retos × media de los retos + peso_preguntas × media de estrellas / 5)
 */

function hoyLocal_() { return localDe_(new Date(ahoraMs_()).toISOString()).fecha; }
function msDe_(iso) { var t = iso ? new Date(iso).getTime() : NaN; return isNaN(t) ? null : t; }

/** Cola de citas de hoy de todas las defensas (sin las anuladas), por hora de inicio. */
function defensasHoy() {
  exigirDocente_();
  var hoy = hoyLocal_(), defs = {}, nombres = { DOCENTE: 'Docente (prueba)' }, res = {};
  leer_('DEFENSAS').forEach(function (x) { defs[x.def_id] = defensaObjeto_(x); });
  leer_('ALUMNADO').forEach(function (a) { nombres[a.alu_id] = a.nombre; });
  leer_('DEF_ALUMNO').forEach(function (r) { res[r.def_id + '|' + r.alu_id] = r; });
  var citas = activarCitasAuto_().filter(function (c) {
    return defs[c.def_id] && c.estado !== 'anulada' && msDe_(c.inicio) !== null && localDe_(c.inicio).fecha === hoy;
  }).map(function (c) {
    var d = defs[c.def_id], r = res[c.def_id + '|' + c.alu_id] || {};
    return { def_id: c.def_id, defensa: d.titulo, alu_id: c.alu_id, nombre: nombres[c.alu_id] || c.alu_id,
      inicio: localDe_(c.inicio).hora, fin: localDe_(c.fin).hora, ini_ms: msDe_(c.inicio), fin_ms: msDe_(c.fin),
      estado: c.estado, auto: c.auto === 'sí', empezada_ms: citaEnCurso_(c) ? msDe_(c.empezada) : null, duracion: d.duracion,
      /* Hora (local) a la que terminó todos sus retos; vacío si no está en «retos_hechos» */
      retos_hechos: c.estado === 'retos_hechos' && msDe_(c.retos_hechos) !== null ? localDe_(c.retos_hechos).hora : '',
      nota_defensa: r.nota_defensa || '', nota: r.nota || '',
      /* Veces que salió de la pantalla completa en el lab de su defensa (DefensasPantalla.gs) */
      salidas_pantalla: Number(c.salidas_pantalla) || 0 };
  }).sort(function (x, y) { return x.ini_ms - y.ini_ms; });
  return { fecha: hoy, ahora_ms: ahoraMs_(), citas: citas };
}

/** Todo lo de una cita para puntuarla en directo. */
function defensaEnDirecto(defId, aluId) {
  exigirDocente_();
  var d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  var c = leer_('DEF_CITAS').filter(function (x) { return x.def_id === d.def_id && x.alu_id === a.alu_id; })[0];
  if (!c || c.estado === 'anulada') throw new Error('Este alumno no tiene cita en esta defensa.');
  var r = retosDefensaAlumno_(d, a.alu_id), fila = r.fila || {};
  /* Las estrellas van una por pregunta, en el orden guardado (las de cada reto seguidas y después las sueltas) */
  var preguntas = json_(fila.preguntas, []).map(String), k = 0;
  var cuadra = r.retos.reduce(function (s, t) { return s + t.preguntas.length; }, 0) + r.preguntas.length === preguntas.length;
  /* Ayuda para puntuar (DefensasGuia.gs): solución de referencia de cada reto y lo esperado en cada pregunta */
  var guias = preguntas.map(function () { return ''; });
  var retos = r.retos.map(function (t) {
    var desde = k; k += t.preguntas.length;
    if (cuadra) t.preguntas.forEach(function (p, j) { guias[desde + j] = guiaPregunta_(t.reto, t.titulo, preguntas[desde + j]); });
    return { reto: t.reto, lab: t.lab, lab_titulo: CATALOGO[t.lab].titulo, numero: t.i + 1, titulo: t.titulo, gemelo: t.gemelo,
      solucion: solucionDefensa_(t.reto), preguntas: cuadra ? t.preguntas.map(function (p, j) { return desde + j; }) : [] };
  });
  return {
    def_id: d.def_id, defensa: d.titulo, alu_id: a.alu_id, nombre: a.nombre, estado: c.estado,
    inicio: localDe_(c.inicio).hora, fin: localDe_(c.fin).hora, ini_ms: msDe_(c.inicio), fin_ms: msDe_(c.fin),
    empezada_ms: msDe_(c.empezada), duracion: d.duracion, ahora_ms: ahoraMs_(), salidas_pantalla: Number(c.salidas_pantalla) || 0,
    peso_retos: d.peso_retos, peso_preguntas: d.peso_preguntas, estrellas_max: ESTRELLAS_MAX, rubrica: RUBRICA_ESTRELLAS,
    retos: retos, preguntas: preguntas, guias: guias,
    resultado_lab: resultadoLabCache_(d.def_id, a.alu_id),
    guardado: { estrellas: json_(fila.estrellas, []), resultado_retos: json_(fila.resultado_retos, []), comentario: fila.comentario || '',
      nota_defensa: fila.nota_defensa || '', nota: fila.nota || '', practica: fila.practica || '' }
  };
}

/** Resultados de los labs en directo (de la caché): se consulta cada pocos segundos. */
function resultadosDefensaEnDirecto(defId, aluId) {
  exigirDocente_();
  defId = idSeguro_(defId); aluId = idSeguro_(aluId);
  return { resultado_lab: resultadoLabCache_(defId, aluId), salidas_pantalla: salidasPantallaCache_(defId, aluId), ahora_ms: ahoraMs_() };
}

/**
 * Termina la defensa: { def_id, alu_id, retos (lista «lab:n»), resultado_retos (0-1 por reto), estrellas (0-5 por
 * pregunta, todas), comentario }. Guarda la nota y deja la cita «hecha». Solo si la cita está iniciada.
 */
function terminarDefensa(r) {
  exigirDocente_();
  r = r || {};
  var d = defensa_(r.def_id), a = alumnoDeDefensa_(d, r.alu_id);
  var x = puntuarDefensa_(d, a, r, true);
  x.estado = 'hecha';
  return x;
}
