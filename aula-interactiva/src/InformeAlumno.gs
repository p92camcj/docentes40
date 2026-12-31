/**
 * InformeAlumno.gs — Informe formativo de cada tarea para el alumno, al devolver las calificaciones.
 *
 * Qué ve el alumno (solo el suyo, con su cuenta; nunca un parámetro con el alumno):
 *   - sus notas por criterio en la tarea (NOTAS con tarea_id, NotasCriterio.gs) explicadas reto a reto: 10 × media
 *     aritmética del valor congelado de sus retos (1 superado, 1 − coste con la pista 2, 0 sin superar);
 *   - lo que ha hecho bien y recomendaciones concretas (con el apartado de la Teoría del lab de los bancos de preguntas);
 *   - su evolución: la nota de cada criterio en sus tareas anteriores ya devueltas del mismo grupo (materia);
 *   - la nota de la tarea, con el aviso de que es orientativa y no entra en ninguna media (la media va por criterios y
 *     competencias);
 *   - su medalla, solo si el lab da medallas (las mismas que la página del lab; la prueba 57 lo comprueba).
 * No lleva indicios, rapidez frente al grupo, teclas ni texto pegado: de ANALISIS solo se leen pistas, intentos y teoría.
 *
 * Cuándo: solo con la entrega congelada (entregada, anulada tarde o cerrada por plazo) y después de la devolución: la
 * tarea marcada como devuelta (TAREAS.devuelta, «📣 Publicar informes» del panel, publicarInformesTarea) o, para ese
 * alumno, un RETURNED de Classroom posterior a su entrega. «Retirar» vacía TAREAS.devuelta. La devolución en Classroom
 * (sin nota), el anuncio y la devolución automática, en DevolucionClassroom.gs.
 */

/** Medallas de cada lab con retos (las de MEDALLAS de su página en recursos/): [retos superados, icono, nombre]. */
var MEDALLAS_LABS = {
  linux: [[4, '🥉', 'Bronce'], [8, '🥈', 'Plata'], [12, '🥇', 'Oro'], [16, '💎🐧', 'Pingüino de diamante']],
  vonneumann: [[2, '🥉', 'Bronce'], [4, '🥈', 'Plata'], [6, '🥇', 'Oro'], [8, '💠', 'Platino'], [10, '💎', 'Diamante']],
  python: [[4, '🥉', 'Aprendiz'], [8, '🔀', 'Maestro del if'], [12, '🔁', 'Domador de bucles'], [16, '🏆', 'Pythonista'], [20, '🔄', 'Rey del while'], [24, '💎', 'Pythonista de diamante'], [26, '📒', 'Maestro de los diccionarios'], [31, '🧰', 'Artesano de funciones'], [36, '🚀', 'Programador de módulos']]
};
var AVISO_NOTA_ORIENTATIVA = 'Esta nota es orientativa: no entra en ninguna media. Tu nota se calcula por criterios y competencias, ' +
  'con la media de todos los retos de cada criterio a lo largo del curso.';
/* Explicación de las notas por criterio (la misma en el aula y en el PDF, InformePdf.gs) */
var EXPLICA_CRITERIOS_INFORME = 'Cada criterio es 10 × la media de sus retos: superado vale 1, con la pista 2 algo menos y sin superar 0. Todos los retos pesan lo mismo.';
/* Intentos a partir de los que se recomienda ir más despacio */
var INTENTOS_MUCHOS = 4;

/** La medalla del lab con n retos superados, o null (el lab no da medallas o aún no llega a la primera). */
function medallaLab_(rec, n) {
  var m = null;
  (MEDALLAS_LABS[rec] || []).forEach(function (x) { if (n >= x[0]) m = { icono: x[1], nombre: x[2], retos: x[0] }; });
  return m;
}

/** Apartados de la Teoría del lab en que se basan las preguntas del reto i (bancos de preguntas), sin repetir. */
function apartadosTeoria_(rec, i) {
  var bancos = {
    linux: typeof BANCO_PREGUNTAS_LINUX !== 'undefined' ? BANCO_PREGUNTAS_LINUX : null,
    python: typeof BANCO_PREGUNTAS_PYTHON !== 'undefined' ? BANCO_PREGUNTAS_PYTHON : null,
    vonneumann: typeof BANCO_PREGUNTAS_VONNEUMANN !== 'undefined' ? BANCO_PREGUNTAS_VONNEUMANN : null
  };
  var b = bancos[rec] && bancos[rec][i], l = [];
  if (!b || b.reto !== i) return l;
  (b.escrita || []).concat(b.oral || []).forEach(function (p) { if (p.apartado && l.indexOf(p.apartado) < 0) l.push(p.apartado); });
  return l;
}

function numNota_(t) { var x = Number(String(t).replace(',', '.')); return t === '' || t == null || isNaN(x) ? null : x; }
function listaTitulos_(l) {
  var t = l.map(function (x) { return '«' + x + '»'; });
  return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' y ' + t[t.length - 1];
}
function textoValor_(v) {
  if (v >= 1) return 'superado (1)';
  if (v > 0) return 'superado con la pista 2 (' + coma_(redondeoNota_(v, 2)) + ')';
  return 'sin superar (0)';
}

/**
 * Fecha desde la que el alumno puede ver el informe de una tarea ('' si aún no): la de la devolución de la tarea o la
 * de un RETURNED suyo de Classroom posterior a su entrega congelada.
 */
function devolucionInforme_(t, propias, entrega) {
  if (t.devuelta) return t.devuelta;
  /* La devolvió el aula y el docente retiró los informes: el RETURNED que puso el aula en Classroom ya no cuenta */
  if (t.devolucion) return '';
  var desde = new Date(entrega.fecha).getTime(), r = '';
  propias.forEach(function (f) {
    if (f.estado !== 'RETURNED') return;
    var ms = new Date(f.fecha).getTime();
    if (!isNaN(ms) && !(ms < desde) && (!r || ms > new Date(r).getTime())) r = f.fecha;
  });
  return r;
}

/**
 * Informes visibles de unas filas de ALUMNADO ({ alu_id, grupo_id }) del que entra, agrupados por grupo (materia):
 * [{ grupo_id, grupo, informes: [informe, …] (el más reciente primero) }]. Solo lee.
 */
function informesDe_(filas) {
  return conLecturaGuardada_(function () {
    var grupos = {}, tareas = leer_('TAREAS'), textos = {};
    leer_('GRUPOS').forEach(function (g) { grupos[g.grupo_id] = g; });
    leer_('CRITERIOS').forEach(function (c) { if (c.codigo && !textos[c.codigo]) textos[c.codigo] = c.texto; });
    var alus = {};
    filas.forEach(function (f) { alus[f.alu_id] = true; });
    var hist = leer_('HISTORIAL_ENTREGAS').filter(function (f) { return alus[f.alu_id]; });
    var notas = leer_('NOTAS').filter(function (n) { return alus[n.alu_id] && n.tarea_id && !n.def_id && n.nota !== ''; });
    var analisis = leer_('ANALISIS').filter(function (a) { return alus[a.alu_id] && a.estado && a.reto !== ''; });
    var prog = leer_('PROGRESO').filter(function (p) { return alus[p.alu_id]; });
    var entregas = leer_('ENTREGAS').filter(function (e) { return alus[e.alu_id]; });
    var pdfs = enlacesPdfInformes_(alus), r = [];
    filas.forEach(function (fila) {
      var lista = [];
      tareas.forEach(function (t) {
        if (!t.tarea_id || t.grupo_id !== fila.grupo_id || !CATALOGO[t.rec_id] || !CATALOGO[t.rec_id].retos) return;
        if (t.estado !== 'abierta' && t.estado !== 'cerrada') return;
        var propias = hist.filter(function (f) { return f.alu_id === fila.alu_id && f.tarea_id === t.tarea_id; });
        if (!propias.length) return;
        var e = estadoEntregaTarea_(t, propias);
        if (ENTREGAS_CONGELADAS.indexOf(e.estado) < 0) return;
        var devuelta = devolucionInforme_(t, propias, e);
        if (!devuelta) return;
        lista.push({ t: t, e: e, devuelta: devuelta });
      });
      lista.sort(function (a, b) { return new Date(a.e.fecha) - new Date(b.e.fecha); });
      var informes = lista.map(function (x, i) {
        var inf = informeTarea_(fila.alu_id, x, lista.slice(0, i), { notas: notas, analisis: analisis, prog: prog, textos: textos, entregas: entregas });
        inf.pdf = (pdfs[fila.alu_id] || {})[x.t.tarea_id] || '';
        return inf;
      }).reverse();
      if (informes.length) r.push({ grupo_id: fila.grupo_id, grupo: grupos[fila.grupo_id] ? grupos[fila.grupo_id].nombre : '', informes: informes });
    });
    return r;
  });
}

/** Notas por criterio (de NOTAS) de un alumno en una tarea: { criterio: { nota, retos: { clave: valor } } }. */
function notasTareaAlumno_(notas, alu, tareaId) {
  var m = {};
  notas.forEach(function (n) {
    if (n.alu_id !== alu || n.tarea_id !== tareaId) return;
    var d = json_(n.detalle, {}) || {};
    m[n.criterio] = { nota: n.nota, retos: d.retos && typeof d.retos === 'object' ? d.retos : {} };
  });
  return m;
}

/** El informe formativo de una tarea (x: { t, e, devuelta }); antes: las tareas anteriores ya devueltas del grupo. */
function informeTarea_(alu, x, antes, ctx) {
  var t = x.t, rec = t.rec_id, cfg = CATALOGO[rec], lab = json_(x.e.detalle, {}) || {};
  /* Binario: con la nota por capturas, cada reto vale lo mejor de las dos (como en NOTAS) */
  var det = detalleConCapturas_(lab, notaCapturasMedalla_(alu, rec, ctx.entregas || [])) || {};
  /* Solo pistas, intentos y teoría de ANALISIS: nada de indicios, rapidez, teclas ni pegado */
  var an = {};
  ctx.analisis.forEach(function (a) {
    if (a.alu_id !== alu || a.tarea_id !== t.tarea_id) return;
    var o = json_(a.indicadores, {}) || {};
    an[a.reto] = { pista1: !!o.pista1, pista2: !!o.pista2, intentos: o.sin_telemetria ? null : Number(o.intentos) || 0,
      teoria: o.sin_telemetria ? 0 : Number(o.teoria_veces) || 0 };
  });
  var retos = retosDeTarea_(t).map(function (i) {
    var k = claveDeIndice_(rec, i), v = Number(det[k]) || 0, a = an[String(i)] || {};
    return { reto: i, numero: i + 1, titulo: nombreReto_(rec, i), valor: redondeoNota_(v, 2), superado: v > 0,
      pista1: !!a.pista1, pista2: !!a.pista2 || (Number(lab[k]) > 0 && Number(lab[k]) < 1), intentos: a.intentos == null ? null : a.intentos, teoria: a.teoria || 0,
      apartados: apartadosTeoria_(rec, i) };
  });
  var porClave = {};
  retos.forEach(function (r) { porClave[claveDeIndice_(rec, r.reto)] = r; });

  /* Notas por criterio explicadas y su evolución en las tareas anteriores (ya devueltas) del mismo grupo */
  var mias = notasTareaAlumno_(ctx.notas, alu, t.tarea_id);
  var previas = antes.map(function (p) { return { titulo: p.t.titulo || tituloTareaPorDefecto_(p.t.rec_id, retosDeTarea_(p.t)), fecha: p.e.fecha, notas: notasTareaAlumno_(ctx.notas, alu, p.t.tarea_id) }; });
  var criterios = Object.keys(mias).sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); }).map(function (c) {
    var n = mias[c], rs = Object.keys(n.retos).map(function (k) { return porClave[k]; }).filter(Boolean).sort(function (a, b) { return a.reto - b.reto; });
    var suma = rs.reduce(function (s, r) { return s + r.valor; }, 0);
    var evol = previas.filter(function (p) { return p.notas[c]; }).map(function (p) { return { titulo: p.titulo, fecha: p.fecha, nota: p.notas[c].nota }; });
    var ahora = numNota_(n.nota), ult = evol.length ? numNota_(evol[evol.length - 1].nota) : null;
    return { criterio: c, texto: ctx.textos[c] || '', nota: n.nota,
      retos: rs.map(function (r) { return { numero: r.numero, titulo: r.titulo, valor: coma_(r.valor), texto: textoValor_(r.valor) }; }),
      calculo: rs.length ? '10 × (' + rs.map(function (r) { return coma_(r.valor); }).join(' + ') + ') / ' + rs.length + ' = ' + n.nota : '',
      evolucion: evol, tendencia: ult === null || ahora === null ? '' : ahora > ult ? 'sube' : ahora < ult ? 'baja' : 'igual' };
  });

  /* Lo que ha hecho bien */
  var bien = [], sup = retos.filter(function (r) { return r.superado; });
  if (retos.length && sup.length === retos.length) bien.push('Superaste todos los retos de la tarea (' + retos.length + ').');
  var limpios = sup.filter(function (r) { return r.valor >= 1 && !r.pista1 && !r.pista2; });
  if (limpios.length) bien.push('Sin ninguna pista: ' + listaTitulos_(limpios.map(function (r) { return r.titulo; })) + '.');
  var alPrimero = sup.filter(function (r) { return r.intentos === 1; });
  if (alPrimero.length) bien.push('A la primera: ' + listaTitulos_(alPrimero.map(function (r) { return r.titulo; })) + '.');
  var conTeoria = sup.filter(function (r) { return r.teoria > 0; });
  if (conTeoria.length) bien.push('Consultaste la teoría y lo sacaste: ' + listaTitulos_(conTeoria.map(function (r) { return r.titulo; })) + '. Buena costumbre.');
  criterios.forEach(function (c) {
    var v = numNota_(c.nota);
    if (v !== null && v >= 8) bien.push('Dominas el criterio ' + c.criterio + (c.texto ? ' («' + c.texto + '»)' : '') + ': ' + c.nota + '.');
    if (c.tendencia === 'sube') bien.push('Has mejorado en ' + c.criterio + ': de ' + c.evolucion[c.evolucion.length - 1].nota + ' a ' + c.nota + '.');
  });
  if (!bien.length && x.e.estado === 'entregada') bien.push('Entregaste la tarea en Classroom: es el primer paso.');

  /* Recomendaciones concretas, reto a reto */
  var reco = [], teoria = function (r) { return r.apartados.length ? ' Repasa en la Teoría del lab ' + listaTitulos_(r.apartados.slice(0, 2)) + '.' : ' Repasa su parte de la Teoría del lab.'; };
  retos.forEach(function (r) {
    var nombre = '«' + r.titulo + '» (reto ' + r.numero + ' del lab)';
    if (!r.superado) reco.push(nombre + ': sin superar.' + teoria(r) + ' Después vuelve a intentarlo: en modo práctica ya no cambia esta nota, pero te prepara para la defensa.');
    else if (r.pista2) reco.push(nombre + ': lo superaste con la pista 2. Vuelve a hacerlo sin pistas en modo práctica.' + teoria(r));
    else if (r.intentos !== null && r.intentos >= INTENTOS_MUCHOS) reco.push(nombre + ': te hicieron falta ' + r.intentos + ' intentos. Antes de pulsar «Comprobar», relee el enunciado y prueba paso a paso.');
  });
  criterios.forEach(function (c) {
    var v = numNota_(c.nota);
    if (v !== null && v < 5) reco.push('El criterio ' + c.criterio + (c.texto ? ' («' + c.texto + '»)' : '') + ' va por debajo de 5 en esta tarea: céntrate en ' +
      listaTitulos_(c.retos.filter(function (r) { return r.valor !== '1'; }).map(function (r) { return r.titulo; })) + '.');
    if (c.tendencia === 'baja') reco.push('En ' + c.criterio + ' has bajado (de ' + c.evolucion[c.evolucion.length - 1].nota + ' a ' + c.nota + '): repasa los retos de este criterio antes de la próxima tarea.');
  });
  if (!reco.length) reco.push('Sigue así. En la defensa te pueden preguntar por cualquiera de estos retos: repasa cómo los resolviste y por qué funciona.');

  /* Evolución de la tarea entera: retos superados frente a la anterior */
  var evolucion = '';
  if (antes.length) {
    var p = antes[antes.length - 1], pd = json_(p.e.detalle, {}) || {}, pr = retosDeTarea_(p.t);
    var ps = pr.filter(function (i) { return Number(pd[claveDeIndice_(p.t.rec_id, i)]) > 0; }).length;
    evolucion = 'Es tu informe n.º ' + (antes.length + 1) + ' en este grupo. Retos superados: ' + sup.length + ' de ' + retos.length +
      ' (en «' + (p.t.titulo || tituloTareaPorDefecto_(p.t.rec_id, pr)) + '», ' + ps + ' de ' + pr.length + ').';
  } else evolucion = 'Es tu primer informe en este grupo: a partir del siguiente verás cómo evolucionas.';

  var pg = ctx.prog.filter(function (q) { return q.alu_id === alu && q.rec_id === rec; })[0];
  return { tarea_id: t.tarea_id, titulo: t.titulo || tituloTareaPorDefecto_(rec, retosDeTarea_(t)), rec_id: rec, lab: cfg.titulo,
    entrega: x.e.estado, fecha_entrega: x.e.fecha, devuelta: x.devuelta,
    nota: x.e.nota || '', aviso_nota: AVISO_NOTA_ORIENTATIVA,
    explica_criterios: EXPLICA_CRITERIOS_INFORME, criterios: criterios,
    retos: retos.map(function (r) { return { numero: r.numero, titulo: r.titulo, valor: coma_(r.valor), texto: textoValor_(r.valor) }; }),
    bien: bien, recomendaciones: reco, evolucion: evolucion,
    medalla: medallaLab_(rec, pg ? Number(pg.retos) || 0 : 0) };
}

/** Informes del que entra (alumno con todos sus grupos, o el docente como alumno del Taller). */
function informesAlumno_(yo) {
  var filas = yo.docente ? [{ alu_id: yo.alu_id, grupo_id: yo.grupo_id }] : alumnosActuales_().map(function (a) { return { alu_id: a.alu_id, grupo_id: a.grupo_id }; });
  return filas.length ? informesDe_(filas) : [];
}

/** Alumnado: sus informes formativos ya devueltos, por grupo. No admite parámetros: solo los de su cuenta. */
function aulaInformesTareas() {
  var yo = exigirAlumno_();
  return informesAlumno_(yo);
}

/**
 * Docente: «📣 Devolver y publicar informes» de una tarea (devolverTarea_, DevolucionClassroom.gs): guarda la fecha en
 * TAREAS.devuelta, devuelve sin nota en Classroom las entregas de quien ve su informe, publica una vez el anuncio de
 * la clase y genera los PDF. Se puede repetir: completa lo que faltara sin duplicar nada.
 * Con publicar: false, retira los informes del aula (vacía TAREAS.devuelta y quita el acceso a los PDF); en Classroom
 * las entregas siguen devueltas (la API no lo deshace) y la tarea ya no se devuelve sola.
 * Devuelve { tarea_id, devuelta, pdf, devolucion? }.
 */
function publicarInformesTarea(d) {
  exigirDocente_();
  d = d && typeof d === 'object' ? d : {};
  var id = idSeguro_(d.tarea_id), publicar = d.publicar !== false;
  if (publicar) {
    var dev = devolverTarea_(id, { origen: 'docente' }), nombres = {};
    leer_('ALUMNADO').forEach(function (a) { nombres[a.alu_id] = a.nombre || a.alu_id; });
    var t = leer_('TAREAS').filter(function (x) { return x.tarea_id === id; })[0];
    return { tarea_id: id, devuelta: dev.devuelta, pdf: dev.pdf, devolucion: devolucionPanel_(t, nombres).devolucion };
  }
  var r = conBloqueo_(function () {
    var t = buscarFila_('TAREAS', ['tarea_id'], { tarea_id: id });
    if (!t) throw new Error('Tarea desconocida.');
    if (t.devuelta) guardarFila_('TAREAS', ['tarea_id'], { tarea_id: id, devuelta: '' });
    return { tarea_id: id, devuelta: '' };
  });
  /* Quita el acceso a los PDF (InformePdf.gs); un fallo de Drive no deshace la retirada */
  try { r.pdf = sincronizarPdfsTarea_(id); } catch (e) { r.pdf = { generados: 0, retirados: 0, errores: [{ alu_id: '', error: String(e && e.message || e) }], pendientes: 0 }; }
  return r;
}
