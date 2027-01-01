/**
 * TareasClassroom.gs — Crear desde el panel una tarea de Classroom sobre unos retos de un lab.
 *
 * El docente elige grupo, lab y retos; ve los criterios o saberes que se derivan (RETOS_CRITERIOS, sin pesos: cada
 * reto pesa lo mismo en la media de cada criterio) y una fecha de entrega por defecto (plazoPorDefecto_) que puede
 * cambiar. Al publicar se crea el courseWork (fecha en UTC, enlace al lab e instrucciones) y se guarda en TAREAS.
 * Un lab puede tener varias tareas en un grupo, pero un reto solo puede estar en una de ellas.
 * Los retos propios (RetosPropios.gs) no entran en las tareas: los evaluables cuentan en la nota de su sesión del lab.
 * Necesita el permiso classroom.coursework.students (appsscript.json).
 */

/** Retos de una fila de TAREAS (índices desde 0). [] = todos los retos del lab. */
function retosDeTarea_(t) {
  var r = json_(t.retos, []);
  if (!Array.isArray(r) || !r.length) {
    var n = CATALOGO[t.rec_id] ? CATALOGO[t.rec_id].retos : 0, todos = [];
    for (var i = 0; i < n; i++) todos.push(i);
    return todos;
  }
  return r.map(Number);
}

/** Tareas guardadas de un grupo (de cualquier estado menos «borrada», que deja libres sus retos): [{ tarea_id, rec_id, retos, titulo, vencimiento, … }]. */
function tareasDeGrupo_(grupoId) {
  return leer_('TAREAS').filter(function (t) { return t.tarea_id && t.grupo_id === grupoId && t.estado !== TAREA_BORRADA; }).map(function (t) {
    return { tarea_id: t.tarea_id, rec_id: t.rec_id, lab: tituloRecurso_(t.rec_id), retos: retosDeTarea_(t), titulo: t.titulo,
      coursework_id: t.coursework_id, enlace: t.enlace, apertura: t.apertura, vencimiento: t.vencimiento, estado: t.estado,
      devuelta: t.devuelta || '', borrada: t.en_classroom === TAREA_BORRADA };
  });
}

/** { reto: tarea_id } de los retos de un lab que ya están en alguna tarea del grupo. */
function retosOcupados_(grupoId, rec) {
  var m = {};
  tareasDeGrupo_(grupoId).forEach(function (t) {
    if (t.rec_id === rec) t.retos.forEach(function (r) { if (!m.hasOwnProperty(r)) m[r] = t.tarea_id; });
  });
  return m;
}

/** Nombre del reto i de un lab («Reto 3» si el catálogo no lo tiene). */
function nombreReto_(rec, i) { return (CATALOGO[rec].nombres || [])[i] || 'Reto ' + (i + 1); }

/**
 * Criterios o saberes que se derivan de unos retos: [{ codigo, texto, retos: [índices] }], en orden de aparición.
 * Cada reto cuenta una vez en cada uno de sus criterios (mismo peso siempre).
 */
function criteriosDeRetos_(rec, retos) {
  var m = criteriosRetosLab_(rec), textos = {}, lista = [], pos = {};
  opcionesCriteriosLab_(rec).forEach(function (o) { textos[o.codigo] = o.texto; });
  retos.forEach(function (r) {
    (m[r] || []).forEach(function (c) {
      if (!pos.hasOwnProperty(c)) { pos[c] = lista.length; lista.push({ codigo: c, texto: textos[c] || '', retos: [] }); }
      lista[pos[c]].retos.push(r);
    });
  });
  return lista;
}

/** «2026-12-20T23:59» (hora local, como el <input type="datetime-local">) de un instante ISO. */
function localInput_(iso) { return Utilities.formatDate(new Date(iso), zonaHoraria_(), 'yyyy-MM-dd HH:mm').replace(' ', 'T'); }

/** Título por defecto: «Linux: retos 1, 2 y 5». */
function tituloTareaPorDefecto_(rec, retos) {
  var n = retos.map(function (r) { return String(r + 1); });
  var lista = n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0];
  return tituloRecurso_(rec) + ': ' + (n.length > 1 ? 'retos ' : 'reto ') + lista;
}

/** Instrucciones por defecto: qué retos hacer y cómo entrar. */
function instruccionesPorDefecto_(rec, retos) {
  return ['Haz en el lab «' + tituloRecurso_(rec) + '» estos retos:']
    .concat(retos.map(function (r) { return (r + 1) + '. ' + nombreReto_(rec, r); }))
    .concat(['', 'Entra por el enlace de la tarea con tu cuenta educaand: tu progreso se guarda solo.']).join('\n');
}

/** Grupo con su curso de Classroom, o error. */
function grupoTarea_(grupoId) {
  grupoId = idSeguro_(grupoId);
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === grupoId; })[0];
  if (!g) throw new Error('Grupo desconocido.');
  if (!g.classroom_id) throw new Error('Ese grupo no tiene clase de Classroom.');
  return g;
}

/**
 * Lista de retos elegidos: enteros del lab, sin repetir, en orden. Al menos uno.
 */
function retosElegidos_(rec, retos) {
  if (!Array.isArray(retos) || !retos.length) throw new Error('Elige al menos un reto.');
  var n = CATALOGO[rec].retos, lista = [];
  retos.forEach(function (r) {
    var t = String(r == null ? '' : r).trim();
    if (!/^\d+$/.test(t) || Number(t) >= n) throw new Error('Reto no válido.');
    if (lista.indexOf(Number(t)) < 0) lista.push(Number(t));
  });
  return lista.sort(function (a, b) { return a - b; });
}

/**
 * Fecha de entrega: «AAAA-MM-DDTHH:MM» en hora local (o ISO con zona). Tiene que ser futura y como mucho a un año.
 * Devuelve el instante en ISO.
 */
function vencimientoTarea_(v) {
  var t = String(v == null ? '' : v).trim(), d;
  var m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})$/.exec(t);
  if (m) d = Utilities.parseDate(m[1] + ' ' + m[2], zonaHoraria_(), 'yyyy-MM-dd HH:mm');
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(t)) d = new Date(t);
  if (!d || isNaN(d.getTime())) throw new Error('Fecha de entrega no válida.');
  var ahora = ahoraMs_();
  if (d.getTime() <= ahora) throw new Error('La fecha de entrega ya ha pasado.');
  if (d.getTime() > ahora + 366 * 864e5) throw new Error('La fecha de entrega está a más de un año.');
  return d.toISOString();
}

/** Enlace al lab que va en la tarea (con el grupo, para quien está en varios). */
function enlaceLabTarea_(rec, grupoId) {
  return urlApp_() + '?r=' + encodeURIComponent(rec) + '&g=' + encodeURIComponent(grupoId);
}

/**
 * Panel docente: lo necesario para crear una tarea. Sin grupo o sin lab, el primero.
 * { grupos, labs, grupo_id, lab, retos: [{ reto, n, titulo, criterios, ocupado }], opciones, vencimiento (local),
 *   tareas (del grupo), propuestos: [{ titulo, sesion }] (retos propios evaluables del grupo en el lab, solo para avisar) }. «ocupado» es el tarea_id que ya tiene ese reto en el grupo ('' si está libre).
 */
function tareasPanel(grupoId, recId) {
  exigirDocente_();
  var grupos = leer_('GRUPOS').filter(function (g) { return g.classroom_id; }).map(function (g) {
    return { grupo_id: g.grupo_id, nombre: g.nombre, es_taller: g.es_taller === 'sí' };
  });
  var labs = labsTareas_().map(function (l) { return { id: l.id, titulo: l.titulo, retos: l.retos }; });
  var r = { grupos: grupos, labs: labs, grupo_id: '', lab: '', retos: [], opciones: [], tareas: [],
    vencimiento: localInput_(plazoPorDefecto_(ahoraMs_())), hora_cierre: ajuste_('hora_cierre') };
  if (!grupos.length) return r;
  var g = grupoId ? grupoTarea_(grupoId) : grupoTarea_(grupos[0].grupo_id);
  var rec = recId ? labTareaSeguro_(recId) : labs[0].id, m = criteriosRetosLab_(rec), ocupados = retosOcupados_(g.grupo_id, rec);
  r.grupo_id = g.grupo_id;
  r.lab = rec;
  for (var i = 0; i < CATALOGO[rec].retos; i++) {
    r.retos.push({ reto: i, n: i + 1, titulo: nombreReto_(rec, i), criterios: m[i] || [],
      ocupado: ocupados.hasOwnProperty(i) ? ocupados[i] : '' });
  }
  r.opciones = opcionesCriteriosLab_(rec).map(function (o) { return { codigo: o.codigo, texto: o.texto }; });
  r.tareas = tareasDeGrupo_(g.grupo_id);
  r.propuestos = evaluablesLab_(rec).filter(function (x) { return x.desde.hasOwnProperty(g.grupo_id); })
    .map(function (x) { return { titulo: x.titulo, sesion: x.sesion + 1 }; });
  /* Prórrogas de cada tarea y alumnado del grupo para darlas (TareasCierre.gs) */
  var hist = r.tareas.length ? leer_('HISTORIAL_ENTREGAS') : [], alumnado = leer_('ALUMNADO'), nombres = {}, filasT = {};
  alumnado.forEach(function (a) { nombres[a.alu_id] = a.nombre || a.alu_id; });
  leer_('TAREAS').forEach(function (x) { filasT[x.tarea_id] = x; });
  r.tareas.forEach(function (t) {
    /* Devolución en Classroom: resumen de la última y fecha de la automática (DevolucionClassroom.gs) */
    var dv = devolucionPanel_(filasT[t.tarea_id], nombres);
    t.devolucion = dv.devolucion; t.devolucion_auto = dv.devolucion_auto; t.anunciada = dv.anunciada;
    t.prorrogas = listaProrrogas_(t, hist, alumnado);
    var cerrados = {};
    hist.forEach(function (f) { if (f.tarea_id === t.tarea_id && f.estado === ESTADO_CERRADA_PLAZO) cerrados[f.alu_id] = true; });
    t.cerradas_plazo = Object.keys(cerrados).length;
  });
  r.alumnado = alumnado.filter(function (a) { return a.grupo_id === g.grupo_id && a.activo !== 'no'; })
    .map(function (a) { return { alu_id: a.alu_id, nombre: a.nombre || a.alu_id }; })
    .sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
  r.enlace = enlaceLabTarea_(rec, g.grupo_id);
  r.sincro = estadoSincronizacion_(leer_('TAREAS'));
  /* El alumnado solo entra por el enlace si el lab está abierto en alguna sesión del grupo */
  r.lab_abierto = recursoAbierto_(g.grupo_id, rec);
  return r;
}

/**
 * Publica una tarea en Classroom: { grupo_id, rec_id, retos: [índices], vencimiento («AAAA-MM-DDTHH:MM» local),
 * titulo?, instrucciones? }. Crea el courseWork (publicado, sin puntos —decisión de Julio: Classroom sin puntuación, la
 * nota es la de los criterios en el aula—, fecha de entrega en UTC, enlace al lab) y lo guarda en TAREAS (estado «abierta»). Ningún reto puede estar ya en otra tarea del mismo grupo y lab.
 * Devuelve la tarea guardada con sus criterios.
 */
function crearTareaClassroom(d) {
  exigirDocente_();
  d = d || {};
  var g = grupoTarea_(d.grupo_id), rec = labTareaSeguro_(d.rec_id), retos = retosElegidos_(rec, d.retos);
  var vence = vencimientoTarea_(d.vencimiento);
  var titulo = textoSeguro_(d.titulo, 200) || tituloTareaPorDefecto_(rec, retos);
  var instrucciones = String(d.instrucciones == null ? '' : d.instrucciones).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, 5000) ||
    instruccionesPorDefecto_(rec, retos);
  var enlace = enlaceLabTarea_(rec, g.grupo_id);
  return conBloqueo_(function () {
    /* Se vuelve a mirar dentro del bloqueo: dos pestañas a la vez no pueden repetir un reto */
    var ocupados = retosOcupados_(g.grupo_id, rec);
    var repetidos = retos.filter(function (r) { return ocupados.hasOwnProperty(r); });
    if (repetidos.length) {
      throw new Error('Ya hay una tarea de este grupo con ' + (repetidos.length > 1 ? 'los retos ' : 'el reto ') +
        repetidos.map(function (r) { return r + 1; }).join(', ') + '.');
    }
    var v = new Date(vence);
    var cw = Classroom.Courses.CourseWork.create({
      title: titulo, description: instrucciones, workType: 'ASSIGNMENT', state: 'PUBLISHED',
      materials: [{ link: { url: enlace } }],
      dueDate: { year: v.getUTCFullYear(), month: v.getUTCMonth() + 1, day: v.getUTCDate() },
      dueTime: { hours: v.getUTCHours(), minutes: v.getUTCMinutes(), seconds: 0, nanos: 0 }
    }, g.classroom_id);
    if (!cw || !cw.id) throw new Error('Classroom no ha devuelto la tarea.');
    var usados = leer_('TAREAS').map(function (t) { return t.tarea_id; }), id = '';
    while (!id || usados.indexOf(id) >= 0) id = 'T-' + aleatorio_(8);
    var fila = { tarea_id: id, grupo_id: g.grupo_id, rec_id: rec, retos: JSON.stringify(retos),
      coursework_id: String(cw.id), apertura: ahora_(), vencimiento: vence, estado: 'abierta', devuelta: '',
      titulo: titulo, enlace: String(cw.alternateLink || '') };
    guardarFila_('TAREAS', ['tarea_id'], fila);
    return { tarea_id: fila.tarea_id, coursework_id: fila.coursework_id, enlace: fila.enlace, titulo: titulo, retos: retos,
      vencimiento: vence, criterios: criteriosDeRetos_(rec, retos) };
  });
}
