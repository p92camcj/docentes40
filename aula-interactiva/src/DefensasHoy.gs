/**
 * DefensasHoy.gs — Panel del docente «Defensas de hoy»: la defensa en directo.
 *
 *   - defensasHoy(): la cola de citas de hoy (todas las defensas), por hora, con su estado y su nota.
 *   - Iniciar / No presentado: estadoCitaDefensa (DefensasCitas.gs) con «en_curso» o «ausente» (la defensa vale 0).
 *   - defensaEnDirecto(defId, aluId): lo necesario para puntuar una cita: retos, preguntas, rúbrica, tiempos y lo que
 *     ya se guardó. resultadosDefensaEnDirecto(defId, aluId): solo los resultados de los labs, para consultarlos cada
 *     pocos segundos; salen de CacheService (aulaDefensaResultado los pone al guardarlos), no de la hoja.
 *   - terminarDefensa(r): guarda la puntuación y deja la cita «hecha». Solo con la cita iniciada (citaPuntuable_).
 *   - Cola del oral: pasan por el oral los marcados con «🔎 Dudo» (marcarDudaDefensa; el aula lo propone con
 *     indiciosDuda_) y los alumnos al azar por franja que elija el docente en cada defensa (2 por defecto,
 *     cambiarOralPorFranja) entre los que terminan sus retos (decidirSorteoOral_, sorteo estable guardado en
 *     DEF_CITAS.oral), por orden de llegada (defensasHoy().cola).
 *
 *   nota de la defensa = 10 × (peso_retos × media de los retos + peso_preguntas × media de estrellas / 5)
 */

function hoyLocal_() { return localDe_(new Date(ahoraMs_()).toISOString()).fecha; }
function msDe_(iso) { var t = iso ? new Date(iso).getTime() : NaN; return isNaN(t) ? null : t; }

/**
 * Cola de citas de hoy de todas las defensas (sin las anuladas), por hora de inicio. Cada cita lleva además lo de la
 * cola del oral: su franja, si salió en el sorteo, la marca «Dudo» y sus indicios. cola: las que pasan por el oral
 * (sorteadas o dudosas), por orden de llegada (hora de «retos terminados»; las que aún no han llegado, al final).
 */
function defensasHoy() {
  exigirDocente_();
  var hoy = hoyLocal_(), defs = {}, nombres = { DOCENTE: 'Docente (prueba)' }, res = {}, escritos = {};
  leer_('DEFENSAS').forEach(function (x) { defs[x.def_id] = defensaObjeto_(x); });
  leer_('ALUMNADO').forEach(function (a) { nombres[a.alu_id] = a.nombre; });
  leer_('DEF_ALUMNO').forEach(function (r) { res[r.def_id + '|' + r.alu_id] = r; });
  leer_('DEF_ESCRITO').forEach(function (r) { escritos[r.def_id + '|' + r.alu_id] = r; });
  var todas = sortearOral_(defs);
  var citas = todas.filter(function (c) {
    return defs[c.def_id] && c.estado !== 'anulada' && msDe_(c.inicio) !== null && localDe_(c.inicio).fecha === hoy;
  }).map(function (c) {
    var d = defs[c.def_id], r = res[c.def_id + '|' + c.alu_id] || {}, fr = franjaDeCita_(d, c);
    var indicios = indiciosDuda_(c, todas, res, escritos[c.def_id + '|' + c.alu_id]);
    var dudo = c.dudo === 'sí' || c.dudo === 'no' ? c.dudo : '';
    var dudoso = dudo === 'sí' || (dudo === '' && indicios.length > 0), sorteo = c.oral === 'sorteo';
    return { def_id: c.def_id, defensa: d.titulo, alu_id: c.alu_id, nombre: nombres[c.alu_id] || c.alu_id,
      inicio: localDe_(c.inicio).hora, fin: localDe_(c.fin).hora, ini_ms: msDe_(c.inicio), fin_ms: msDe_(c.fin),
      estado: c.estado, auto: c.auto === 'sí', empezada_ms: citaEnCurso_(c) ? msDe_(c.empezada) : null, duracion: d.duracion,
      /* Hora (local) a la que terminó todos sus retos; vacío si no está en «retos_hechos» */
      retos_hechos: c.estado === 'retos_hechos' && msDe_(c.retos_hechos) !== null ? localDe_(c.retos_hechos).hora : '',
      nota_defensa: r.nota_defensa || '', nota: r.nota || '',
      /* Veces que salió de la pantalla completa en el lab de su defensa (DefensasPantalla.gs) */
      salidas_pantalla: Number(c.salidas_pantalla) || 0,
      /* Cola del oral */
      franja: fr.texto, franja_clave: c.def_id + '|' + fr.clave, llegada_ms: msDe_(c.retos_hechos),
      llegada: msDe_(c.retos_hechos) !== null ? localDe_(c.retos_hechos).hora : '',
      sorteo: sorteo, dudo: dudo, indicios: indicios, propuesto: dudo === '' && indicios.length > 0, dudoso: dudoso,
      en_cola: sorteo || dudoso };
  }).sort(function (x, y) { return x.ini_ms - y.ini_ms; });
  var cola = citas.filter(function (c) { return c.en_cola; }).sort(function (x, y) {
    if ((x.llegada_ms === null) !== (y.llegada_ms === null)) return x.llegada_ms === null ? 1 : -1;
    return (x.llegada_ms || x.ini_ms) - (y.llegada_ms || y.ini_ms) || x.ini_ms - y.ini_ms;
  }).map(function (c) { return { def_id: c.def_id, alu_id: c.alu_id }; });
  /* Defensas con citas hoy y cuántos al azar por franja pasan por el oral en cada una (lo elige el docente) */
  var deHoy = [];
  citas.forEach(function (c) {
    if (deHoy.some(function (x) { return x.def_id === c.def_id; })) return;
    var d = defs[c.def_id];
    deHoy.push({ def_id: d.def_id, titulo: d.titulo, oral_por_franja: d.oral_por_franja });
  });
  return { fecha: hoy, ahora_ms: ahoraMs_(), citas: citas, cola: cola, defensas: deHoy, oral_max: ORAL_POR_FRANJA_MAX };
}

/* ---------- Cola del oral: sorteo estable por franja y alumnado dudoso ---------- */

/** Alumnos al azar de cada franja que pasan por el oral (además de los dudosos), por defecto; el docente lo cambia por defensa. */
var ORAL_POR_FRANJA = 2, ORAL_POR_FRANJA_MAX = 30;
function oralPorFranja_(v) {
  var n = Number(String(v == null ? '' : v).replace(',', '.'));
  return String(v == null ? '' : v).trim() === '' || isNaN(n) ? ORAL_POR_FRANJA : Math.max(0, Math.min(ORAL_POR_FRANJA_MAX, Math.round(n)));
}
/*
 * Indicios para proponer «Dudo» (solo proponen: el docente lo quita o lo pone). Retos muy rápidos: menos de
 * seg_por_reto segundos por reto desde que empezó la cita hasta que terminó sus retos, o, con al menos min_comparar
 * compañeros de la misma defensa ya terminados, rapidez (su tiempo por reto / la mediana de los demás) ≤ rapidez.
 * Escrito: alguna salida de la pestaña mientras lo hacía.
 */
var UMBRALES_DUDA = { seg_por_reto: 60, rapidez: 0.4, min_comparar: 3 };

/** Franja de la defensa en la que cae la cita: { clave: 'AAAA-MM-DDTHH:MM', texto: 'HH:MM–HH:MM' } (el día si no cae en ninguna). */
function franjaDeCita_(d, c) {
  var l = localDe_(c.inicio), m = minutos_(l.hora);
  var f = (d.franjas || []).filter(function (x) { return x.fecha === l.fecha && minutos_(x.inicio) <= m && m < minutos_(x.fin); })[0];
  return f ? { clave: f.fecha + 'T' + f.inicio, texto: f.inicio + '–' + f.fin } : { clave: l.fecha, texto: 'fuera de franja' };
}

/**
 * Sorteo del oral, por defensa y franja, decidido una sola vez al llegar cada alumno a «retos terminados» y guardado en
 * DEF_CITAS.oral («sorteo» o «no»): no cambia aunque luego lleguen otros, se recargue o alguien falte. Muestreo
 * secuencial (Knuth, algoritmo S): por orden de llegada, cada uno entra con probabilidad k / n, k = plazas que quedan y
 * n = alumnos de la franja aún sin decidir que pueden llegar (él incluido; no cuentan anuladas, ausentes ni cerradas sin
 * terminar los retos). Así, si llegan todos, salen exactamente k y cada uno con la misma probabilidad. El número al
 * azar es fijo (mezclaFija_ de defensa + franja + alumno): repetir el cálculo da lo mismo. Devuelve los cambios.
 */
function decidirSorteoOral_(citas, defs) {
  var grupos = {}, cambios = [];
  citas.forEach(function (c) {
    var d = defs[c.def_id];
    if (!d || msDe_(c.inicio) === null) return;
    var k = c.def_id + '|' + franjaDeCita_(d, c).clave;
    (grupos[k] = grupos[k] || []).push(c);
  });
  Object.keys(grupos).forEach(function (k) {
    var l = grupos[k], decidido = {};
    var llega = function (c) { return msDe_(c.retos_hechos) !== null; };
    var puede = function (c) { return c.estado !== 'anulada' && c.estado !== 'ausente' && !(c.estado === 'hecha' && !llega(c)); };
    var plazas = oralPorFranja_(defs[l[0].def_id].oral_por_franja) - l.filter(function (c) { return c.oral === 'sorteo'; }).length;
    l.filter(function (c) { return c.oral !== 'sorteo' && c.oral !== 'no' && llega(c); })
      .sort(function (x, y) { return msDe_(x.retos_hechos) - msDe_(y.retos_hechos) || (x.alu_id < y.alu_id ? -1 : 1); })
      .forEach(function (c) {
        var n = l.filter(function (x) { return x.oral !== 'sorteo' && x.oral !== 'no' && !decidido[x.alu_id] && (puede(x) || x === c); }).length;
        var sale = plazas > 0 && mezclaFija_(k + '|' + c.alu_id + '|oral') < plazas / Math.max(1, n);
        decidido[c.alu_id] = true;
        if (sale) plazas--;
        cambios.push({ def_id: c.def_id, alu_id: c.alu_id, oral: sale ? 'sorteo' : 'no' });
      });
  });
  return cambios;
}

/**
 * El docente elige cuántos alumnos al azar por franja pasan por el oral en una defensa (0 a 30; por defecto 2). Se guarda
 * en DEFENSAS.oral_por_franja y se aplica en el momento a cada franja, sin tocar a quien ya hizo el oral:
 *   - más: entran los que esperan el oral (retos terminados) y no salieron, por su número al azar fijo (el menor
 *     primero); si no llegan, las plazas que quedan se sortean entre los que vayan llegando (como siempre).
 *   - menos: salen de la cola los sorteados que aún esperan, por su número al azar (el mayor primero); quien ya hizo el
 *     oral sigue contando.
 * Devuelve { oral_por_franja, entran: [alu_id], salen: [alu_id] }.
 */
function cambiarOralPorFranja(defId, n) {
  exigirDocente_();
  var d = defensa_(defId), t = String(n == null ? '' : n).trim(), num = Number(t.replace(',', '.'));
  if (!t || isNaN(num) || num !== Math.floor(num) || num < 0 || num > ORAL_POR_FRANJA_MAX) {
    throw new Error('Los alumnos al azar por franja van de 0 a ' + ORAL_POR_FRANJA_MAX + '.');
  }
  var entran = [], salen = [];
  conBloqueo_(function () {
    guardarFila_('DEFENSAS', ['def_id'], { def_id: d.def_id, oral_por_franja: String(num) });
    d.oral_por_franja = num;
    var defs = {}; defs[d.def_id] = d;
    /* Primero, el sorteo de quien haya llegado sin decidir aún (con el número nuevo) */
    var citas = leer_('DEF_CITAS'), cambios = decidirSorteoOral_(citas, defs), por = {};
    cambios.forEach(function (x) { por[x.alu_id] = x.oral; });
    citas.forEach(function (c) { if (por[c.alu_id] && c.def_id === d.def_id) c.oral = por[c.alu_id]; });
    var grupos = {};
    citas.filter(function (c) { return c.def_id === d.def_id && msDe_(c.inicio) !== null; }).forEach(function (c) {
      var k = d.def_id + '|' + franjaDeCita_(d, c).clave; (grupos[k] = grupos[k] || []).push(c);
    });
    Object.keys(grupos).forEach(function (k) {
      var l = grupos[k], azar = function (c) { return mezclaFija_(k + '|' + c.alu_id + '|oral'); };
      var dentro = l.filter(function (c) { return c.oral === 'sorteo'; }).length;
      if (dentro < num) {
        l.filter(function (c) { return c.oral === 'no' && c.estado === 'retos_hechos'; }).sort(function (x, y) { return azar(x) - azar(y); })
          .slice(0, num - dentro).forEach(function (c) { c.oral = 'sorteo'; entran.push(c.alu_id); });
      } else if (dentro > num) {
        l.filter(function (c) { return c.oral === 'sorteo' && c.estado === 'retos_hechos'; }).sort(function (x, y) { return azar(y) - azar(x); })
          .slice(0, dentro - num).forEach(function (c) { c.oral = 'no'; salen.push(c.alu_id); });
      }
    });
    var cambiados = {};
    cambios.forEach(function (x) { cambiados[x.alu_id] = true; });
    entran.concat(salen).forEach(function (a) { cambiados[a] = true; });
    guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], citas.filter(function (c) { return c.def_id === d.def_id && cambiados[c.alu_id]; })
      .map(function (c) { return { def_id: d.def_id, alu_id: c.alu_id, oral: c.oral, actualizado: ahora_() }; }));
  });
  return { oral_por_franja: num, entran: entran, salen: salen };
}

/** Decide el sorteo de quien acaba de llegar (si hay alguno) y devuelve DEF_CITAS al día. Solo escribe si hace falta. */
function sortearOral_(defs) {
  var citas = activarCitasAuto_();
  if (!decidirSorteoOral_(citas, defs).length) return citas;
  conBloqueo_(function () {
    guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], decidirSorteoOral_(leer_('DEF_CITAS'), defs).map(function (x) {
      return { def_id: x.def_id, alu_id: x.alu_id, oral: x.oral, actualizado: ahora_() };
    }));
  });
  return leer_('DEF_CITAS');
}

function retosDeFila_(r) {
  var p = r ? json_(r.propuesta, null) : null;
  return p && Array.isArray(p.retos) ? p.retos.length : r ? json_(r.retos, []).length : 0;
}
/** Segundos por reto desde que empezó la cita hasta que terminó sus retos (null si no ha terminado). */
function segPorReto_(c, res) {
  var desde = msDe_(c.empezada) || msDe_(c.inicio), hasta = msDe_(c.retos_hechos);
  if (desde === null || hasta === null || hasta < desde) return null;
  return (hasta - desde) / 1000 / Math.max(1, retosDeFila_(res[c.def_id + '|' + c.alu_id]));
}
/** Indicios para proponer «Dudo»: textos para el docente (nunca restan nota ni llegan al alumno). */
function indiciosDuda_(c, citas, res, escrito) {
  var r = [], t = segPorReto_(c, res), u = UMBRALES_DUDA, min = duracionTexto_;
  if (t !== null) {
    var otros = citas.filter(function (x) { return x.def_id === c.def_id && x.alu_id !== c.alu_id; })
      .map(function (x) { return segPorReto_(x, res); }).filter(function (x) { return x !== null; });
    var med = otros.length >= u.min_comparar ? mediana_(otros) : null;
    if (t < u.seg_por_reto) r.push('⚡ Retos muy rápidos: ' + min(t) + ' por reto (menos de ' + min(u.seg_por_reto) + ')');
    else if (med && t <= u.rapidez * med) r.push('⚡ Retos muy rápidos: ' + min(t) + ' por reto frente a ' + min(med) + ' de mediana en la defensa');
  }
  var salidas = escrito ? Number(escrito.salidas) || 0 : 0;
  if (salidas > 0) r.push('🚪 Salió ' + salidas + (salidas === 1 ? ' vez' : ' veces') + ' de la pestaña en el escrito');
  return r;
}

/**
 * Marca «🔎 Dudo» del docente en la cita de un alumno: true (pasa por el oral), false (no, aunque tenga indicios) o
 * null (vuelve a lo propuesto por los indicios). Devuelve { dudo: 'sí' | 'no' | '' }.
 */
function marcarDudaDefensa(defId, aluId, dudo) {
  exigirDocente_();
  var d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  var v = dudo === true ? 'sí' : dudo === false ? 'no' : '';
  conBloqueo_(function () {
    var c = buscarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id });
    if (!c || c.estado === 'anulada') throw new Error('Ese alumno no tiene cita.');
    guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, dudo: v, actualizado: ahora_() });
  });
  return { dudo: v };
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
