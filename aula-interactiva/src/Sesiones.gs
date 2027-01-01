/**
 * Sesiones.gs — Sesiones de cada actividad y su apertura por grupo.
 * Cada grupo va a su ritmo: una sesión se abre y se cierra para un grupo concreto.
 */
function guardarSesion(s) {
  exigirDocente_();
  s = s || {};
  var sdaId = idSeguro_(s.sda_id), act = idSeguro_(s.act), n = enteroEn_(s.n, 1, 50);
  var sesId = sdaId + '-' + act + '-S' + n;
  conBloqueo_(function () {
    /* Dentro del bloqueo: un lab propio recién borrado ya no entra */
    var recursos = (Array.isArray(s.recursos) ? s.recursos : []).map(String).filter(labDe_);
    if (!leer_('ACTIVIDADES').some(function (a) { return a.sda_id === sdaId && a.act === act; })) throw new Error('Actividad desconocida.');
    guardarFila_('SESIONES', ['ses_id'], { ses_id: sesId, sda_id: sdaId, act: act, n: String(n),
      titulo: textoSeguro_(s.titulo, 120) || act + ' · sesión ' + n, recursos: recursos.join(','),
      notas_docente: textoSeguro_(s.notas_docente, 1000), creada: ahora_() });
  });
  return sesId;
}

/**
 * Cuántas sesiones tiene una actividad en el aula: las de ACTIVIDADES.sesiones (del Generador) o las guardadas en
 * SESIONES (la n más alta), las que sean más. Volver a importar la SdA solo reescribe ACTIVIDADES, así que las
 * sesiones añadidas desde el aula no se pierden. (Interfaz.html, `pintarSesionesAct`, cuenta igual.)
 */
function sesionesVisibles_(a, sesiones) {
  var max = Number(a.sesiones) || 1;
  sesiones.forEach(function (s) { if (s.sda_id === a.sda_id && s.act === a.act) max = Math.max(max, Number(s.n) || 0); });
  return max;
}

/** «+ Sesión»: añade una sesión vacía al final de la actividad. { ses_id, n, titulo } */
function anadirSesion(sdaId, act) {
  exigirDocente_();
  sdaId = idSeguro_(sdaId); act = idSeguro_(act);
  return conBloqueo_(function () {
    var a = leer_('ACTIVIDADES').filter(function (x) { return x.sda_id === sdaId && x.act === act; })[0];
    if (!a) throw new Error('Actividad desconocida.');
    var n = sesionesVisibles_(a, leer_('SESIONES')) + 1;
    if (n > 50) throw new Error('Como mucho 50 sesiones por actividad.');
    var fila = { ses_id: sdaId + '-' + act + '-S' + n, sda_id: sdaId, act: act, n: String(n), titulo: act + ' · sesión ' + n,
      recursos: '', notas_docente: '', creada: ahora_() };
    guardarFila_('SESIONES', ['ses_id'], fila);
    return { ses_id: fila.ses_id, n: n, titulo: fila.titulo };
  });
}

/**
 * «Quitar sesión»: solo la última de la actividad, solo si se añadió desde el aula (más allá de las del Generador) y
 * solo si nunca se ha abierto en ningún grupo (sin fila en APERTURAS), así no se pierde progreso, nota ni criterio de
 * nadie. Sus labs dejan de dar criterios automáticos a sus retos (RetosCriterios.gs); lo marcado a mano se queda.
 */
function quitarSesion(sesId) {
  exigirDocente_();
  sesId = idSeguro_(sesId);
  return conBloqueo_(function () {
    var sesiones = leer_('SESIONES'), s = sesiones.filter(function (x) { return x.ses_id === sesId; })[0];
    if (!s) throw new Error('Sesión desconocida.');
    if (leer_('APERTURAS').some(function (x) { return x.ses_id === sesId; })) throw new Error('Esta sesión ya se ha abierto en algún grupo: no se puede quitar.');
    var a = leer_('ACTIVIDADES').filter(function (x) { return x.sda_id === s.sda_id && x.act === s.act; })[0] || { sda_id: s.sda_id, act: s.act, sesiones: '0' };
    var delGenerador = Number(a.sesiones) || 1, n = Number(s.n) || 0;
    if (n <= delGenerador) throw new Error('Las ' + delGenerador + ' primeras sesiones vienen de la SdA del Generador: solo se pueden quitar las añadidas en el aula.');
    if (n < sesionesVisibles_(a, sesiones)) throw new Error('Quita antes las sesiones que van detrás de esta.');
    borrarFila_('SESIONES', ['ses_id'], { ses_id: sesId });
    return true;
  });
}

/**
 * «Copiar labs a…» (fila de sesión): los labs de una sesión pasan, en el mismo orden, a otras sesiones de la misma SdA
 * (la siguiente, todas las de la actividad o las elegidas). Sustituye los labs de cada destino y no toca su título.
 * o = { sda_id, act, n, destinos: [{ act, n }], confirmar }. Los labs del origen son los guardados en SESIONES.
 * Si hay que confirmar (un destino que cambia está abierto en un grupo, o se quita un lab con alumnado con progreso) y
 * no llega `confirmar`, no guarda nada y devuelve { confirmar: true, abiertas: [...], impacto } para avisar antes.
 * Si no, { copiadas, sin_cambios, sesiones: [{ ses_id, act, n, titulo, recursos }], impacto }.
 */
function copiarLabsSesion(o) {
  exigirDocente_();
  o = o || {};
  var sdaId = idSeguro_(o.sda_id), act = idSeguro_(o.act), n = enteroEn_(o.n, 1, 50);
  var destinos = (Array.isArray(o.destinos) ? o.destinos : []).slice(0, 200).map(function (d) {
    d = d || {}; return { sda_id: sdaId, act: idSeguro_(d.act), n: enteroEn_(d.n, 1, 50) };
  });
  return conBloqueo_(function () {
    var origen = leer_('SESIONES').filter(function (s) { return s.sda_id === sdaId && s.act === act && Number(s.n) === n; })[0];
    if (!origen) throw new Error('La sesión de origen aún no tiene labs guardados.');
    var recursos = listaCodigos_(origen.recursos).filter(labDe_);
    destinos = destinos.filter(function (d) { return !(d.act === act && d.n === n); });
    if (!destinos.length) throw new Error('Elige al menos otra sesión de la SdA.');
    return guardarLabsSesiones_(destinos.map(function (d) { return { sda_id: d.sda_id, act: d.act, n: d.n, recursos: recursos }; }), !!o.confirmar);
  });
}

/**
 * Pone los labs de varias sesiones de una vez, con una sola escritura (guardarFilas_). Llamar dentro de conBloqueo_.
 * cambios = [{ sda_id, act, n, recursos: [...] }]: cada sesión tiene que existir en la actividad (n hasta
 * sesionesVisibles_); las que aún no tienen fila se crean con el título por defecto. Las que no cambian no se escriben.
 * Si hay que confirmar (impactoLabs_: una que cambia está abierta en algún grupo, o se quita un lab con progreso del
 * alumnado) y no se confirma, no guarda nada: { confirmar: true, abiertas: [...], impacto } (cada abierta con sus grupos
 * y los labs que se quitan y se añaden). Guardado: { copiadas, sin_cambios, sesiones, impacto } (el impacto dice, entre
 * otras cosas, los criterios que heredan los retos de los labs añadidos). Sirve para copiar labs y la asignación múltiple.
 */
function guardarLabsSesiones_(cambios, confirmado) {
  var p = prepararLabsSesiones_(cambios), imp = impactoLabs_(p.difs, p.sesiones, !confirmado);
  if (imp.confirmar && !confirmado) {
    var abiertas = imp.sesiones.filter(function (s) { return s.abierta_en.length; }).map(function (s) {
      return { ses_id: s.ses_id, titulo: s.titulo, grupos: s.abierta_en, quita: s.quita, anade: s.anade };
    });
    return { confirmar: true, abiertas: abiertas, impacto: imp };
  }
  guardarFilas_('SESIONES', ['ses_id'], p.filas);
  return { copiadas: p.filas.length, sin_cambios: p.sinCambios, sesiones: p.salida, impacto: imp };
}

/**
 * Valida los cambios de labs de unas sesiones sin guardar nada (lo usan guardarLabsSesiones_ e impactoLabsSesiones).
 * { sesiones (SESIONES leída), filas (para guardarFilas_), salida, sinCambios, difs: [{ ses_id, sda_id, act, n, titulo, antes, despues }] }
 */
function prepararLabsSesiones_(cambios) {
  var acts = leer_('ACTIVIDADES'), sesiones = leer_('SESIONES');
  var filas = [], salida = [], difs = [], vistas = {}, sinCambios = 0;
  cambios.forEach(function (c) {
    var a = acts.filter(function (x) { return x.sda_id === c.sda_id && x.act === c.act; })[0];
    if (!a) throw new Error('Actividad desconocida: ' + c.act + '.');
    if (c.n > sesionesVisibles_(a, sesiones)) throw new Error(c.act + ' no tiene sesión ' + c.n + '.');
    var sesId = c.sda_id + '-' + c.act + '-S' + c.n;
    if (vistas[sesId]) return;
    vistas[sesId] = true;
    var s = sesiones.filter(function (x) { return x.ses_id === sesId; })[0];
    var antes = s ? listaCodigos_(s.recursos) : [], nuevos = c.recursos.filter(function (r, i) { return labDe_(r) && c.recursos.indexOf(r) === i; });
    var titulo = s ? s.titulo : c.act + ' · sesión ' + c.n;
    salida.push({ ses_id: sesId, sda_id: c.sda_id, act: c.act, n: String(c.n), titulo: titulo, recursos: nuevos });
    if (s && antes.join(',') === nuevos.join(',')) { sinCambios++; return; }
    filas.push(s ? { ses_id: sesId, recursos: nuevos.join(',') } : { ses_id: sesId, sda_id: c.sda_id, act: c.act, n: String(c.n), titulo: titulo,
      recursos: nuevos.join(','), notas_docente: '', creada: ahora_() });
    difs.push({ ses_id: sesId, sda_id: c.sda_id, act: c.act, n: String(c.n), titulo: titulo, antes: antes, despues: nuevos });
  });
  return { sesiones: sesiones, filas: filas, salida: salida, sinCambios: sinCambios, difs: difs };
}

/**
 * Qué pasaría al cambiar los labs de unas sesiones, antes de guardar (solo lee). difs = [{ ses_id, sda_id, act, n,
 * titulo, antes, despues }] (solo las que cambian); sesiones = SESIONES ya leída. Con `contarProgreso`, cuenta también
 * el alumnado con progreso (lee PROGRESO solo si se quita algún lab). Devuelve:
 *   sesiones: [{ ses_id, titulo, abierta_en: [grupos], quita: [labs], anade: [labs] }]
 *   labs: por cada lab que se quita o se añade, { lab, titulo, quita_de / anade_a: [títulos de sesión],
 *     deja_de_verlo / empieza_a_verlo: [grupos] (los que lo tenían o lo tendrán en alguna sesión abierta; si sigue en
 *     otra abierta del grupo, no lo pierde), alumnos_con_progreso (alumnado activo de los grupos donde se ha abierto
 *     alguna sesión de la que se quita, con progreso en el lab; no se borra; null sin contar), pierde / gana:
 *     [{ codigo, texto, retos }] (criterios que sus retos dejan de heredar o heredan: los finales de
 *     criteriosFinalesLab_, así que lo marcado a mano no cambia; retos = cuántos; en un lab sin retos, 0) }
 *   confirmar: true si una sesión que cambia está abierta en algún grupo o se quita un lab con alumnado con progreso.
 * No cambia ningún cálculo de notas: solo compara los criterios de antes y de después.
 */
function impactoLabs_(difs, sesiones, contarProgreso) {
  var vacio = { sesiones: [], labs: [], confirmar: false };
  if (!difs.length) return vacio;
  var aperturas = leer_('APERTURAS'), nombreGrupo = {}, textoCrit = {};
  leer_('GRUPOS').forEach(function (g) { nombreGrupo[g.grupo_id] = g.nombre; });
  var porId = {};
  difs.forEach(function (d) { porId[d.ses_id] = d; });
  var despues = sesiones.map(function (s) {
    return porId[s.ses_id] ? Object.assign({}, s, { recursos: porId[s.ses_id].despues.join(',') }) : s;
  });
  difs.forEach(function (d) {
    if (!sesiones.some(function (s) { return s.ses_id === d.ses_id; })) despues.push({ ses_id: d.ses_id, sda_id: d.sda_id, act: d.act, n: d.n, titulo: d.titulo, recursos: d.despues.join(',') });
  });
  var abiertaEn = function (sesId) {
    return aperturas.filter(function (ap) { return ap.ses_id === sesId && ap.estado === 'abierta'; }).map(function (ap) { return ap.grupo_id; });
  };
  var gruposQueVen = function (lab, lista) {
    var ids = [];
    lista.forEach(function (s) {
      if (listaCodigos_(s.recursos).indexOf(lab) < 0) return;
      abiertaEn(s.ses_id).forEach(function (g) { if (ids.indexOf(g) < 0) ids.push(g); });
    });
    return ids;
  };
  var nombres = function (ids) { return ids.map(function (g) { return nombreGrupo[g] || g; }); };
  var salidaSes = difs.map(function (d) {
    return { ses_id: d.ses_id, titulo: d.titulo, abierta_en: nombres(abiertaEn(d.ses_id)),
      quita: d.antes.filter(function (r) { return d.despues.indexOf(r) < 0; }), anade: d.despues.filter(function (r) { return d.antes.indexOf(r) < 0; }) };
  });
  var labs = [];
  salidaSes.forEach(function (s) { s.quita.concat(s.anade).forEach(function (r) { if (labs.indexOf(r) < 0) labs.push(r); }); });
  if (!labs.length) return { sesiones: salidaSes, labs: [], confirmar: salidaSes.some(function (s) { return s.abierta_en.length; }) };
  /* Criterios de antes y de después: reto a reto con los finales (lo marcado a mano manda); labs sin retos, los de sus sesiones */
  leer_('CRITERIOS').forEach(function (c) { if (!textoCrit.hasOwnProperty(c.codigo)) textoCrit[c.codigo] = c.texto; });
  var conRetos = labsConRetos_(), mapaAntes = mapaRetosCriterios_(sesiones), mapaDespues = mapaRetosCriterios_(despues);
  var autoAntes = criteriosAutoLabs_(sesiones, true), autoDespues = criteriosAutoLabs_(despues, true);
  var diferencia = function (lab) {
    var cuenta = { pierde: {}, gana: {} }, orden = { pierde: [], gana: [] };
    var anotar = function (tipo, c, n) { if (!cuenta[tipo].hasOwnProperty(c)) { cuenta[tipo][c] = 0; orden[tipo].push(c); } cuenta[tipo][c] += n; };
    var comparar = function (a, b, n) {
      a.forEach(function (c) { if (b.indexOf(c) < 0) anotar('pierde', c, n); });
      b.forEach(function (c) { if (a.indexOf(c) < 0) anotar('gana', c, n); });
    };
    if (conRetos.indexOf(lab) >= 0) {
      var fa = criteriosFinalesLab_(lab, mapaAntes), fd = criteriosFinalesLab_(lab, mapaDespues);
      Object.keys(fa).forEach(function (i) { comparar(fa[i].criterios, fd[i].criterios, 1); });
    } else comparar(autoAntes[lab] || [], autoDespues[lab] || [], 0);
    var lista = function (tipo) { return orden[tipo].map(function (c) { return { codigo: c, texto: textoCrit[c] || '', retos: cuenta[tipo][c] }; }); };
    return { pierde: lista('pierde'), gana: lista('gana') };
  };
  /* Alumnado con progreso: solo si se quita algún lab */
  var progreso = null, alumnado = null;
  if (contarProgreso && salidaSes.some(function (s) { return s.quita.length; })) {
    progreso = leer_('PROGRESO');
    alumnado = leer_('ALUMNADO').filter(function (a) { return a.activo !== 'no'; });
  }
  var salidaLabs = labs.map(function (lab) {
    var quitaDe = difs.filter(function (d) { return d.antes.indexOf(lab) >= 0 && d.despues.indexOf(lab) < 0; });
    var anadeA = difs.filter(function (d) { return d.despues.indexOf(lab) >= 0 && d.antes.indexOf(lab) < 0; });
    var verAntes = gruposQueVen(lab, sesiones), verDespues = gruposQueVen(lab, despues), alumnos = null;
    if (progreso && quitaDe.length) {
      var gruposUsados = [];
      quitaDe.forEach(function (d) { aperturas.forEach(function (ap) { if (ap.ses_id === d.ses_id && gruposUsados.indexOf(ap.grupo_id) < 0) gruposUsados.push(ap.grupo_id); }); });
      var ids = {};
      alumnado.forEach(function (a) { if (gruposUsados.indexOf(a.grupo_id) >= 0) ids[a.alu_id] = true; });
      var conProgreso = {};
      progreso.forEach(function (p) { if (p.rec_id === lab && ids[p.alu_id]) conProgreso[p.alu_id] = true; });
      alumnos = Object.keys(conProgreso).length;
    }
    var dif = diferencia(lab);
    return { lab: lab, titulo: tituloRecurso_(lab),
      quita_de: quitaDe.map(function (d) { return d.titulo; }), anade_a: anadeA.map(function (d) { return d.titulo; }),
      deja_de_verlo: nombres(verAntes.filter(function (g) { return verDespues.indexOf(g) < 0; })),
      empieza_a_verlo: nombres(verDespues.filter(function (g) { return verAntes.indexOf(g) < 0; })),
      alumnos_con_progreso: alumnos, pierde: dif.pierde, gana: dif.gana };
  });
  var confirmar = salidaSes.some(function (s) { return s.abierta_en.length; }) ||
    salidaLabs.some(function (l) { return l.quita_de.length && l.alumnos_con_progreso > 0; });
  return { sesiones: salidaSes, labs: salidaLabs, confirmar: confirmar };
}

/**
 * Para el panel (solo lee): qué pasaría al dejar unas sesiones con estos labs, antes de guardar. La fila de una sesión
 * lo pide antes de quitar o añadir un lab («✕», «+ Añadir lab») para avisar y pedir confirmación.
 * o = { sesiones: [{ sda_id, act, n, recursos: [...] }] } → lo de impactoLabs_ (con el alumnado con progreso).
 */
function impactoLabsSesiones(o) {
  exigirDocente_();
  o = o || {};
  var cambios = (Array.isArray(o.sesiones) ? o.sesiones : []).slice(0, 500).map(function (d) {
    d = d || {};
    return { sda_id: idSeguro_(d.sda_id), act: idSeguro_(d.act), n: enteroEn_(d.n, 1, 50), recursos: (Array.isArray(d.recursos) ? d.recursos : []).map(String) };
  });
  var p = prepararLabsSesiones_(cambios);
  return impactoLabs_(p.difs, p.sesiones, true);
}

/**
 * Cuadro «Labs» de «SdA y sesiones»: por cada lab del catálogo, en qué SdA, actividad y sesión se usa (en el orden de
 * las SdA, sus actividades y el número de sesión) y en qué grupos está abierta cada una. Las sesiones de una actividad
 * que ya no está en ACTIVIDADES no salen (no se ven en el panel). { labs: [{ id, titulo, retos, propio, usos: [...], abierto }] }
 */
function labsSesiones() {
  exigirDocente_();
  return { labs: resumenLabs_() };
}

function resumenLabs_() {
  var sdas = leer_('SDA'), acts = leer_('ACTIVIDADES'), aperturas = leer_('APERTURAS'), grupos = leer_('GRUPOS');
  var ordenSda = {}, ordenAct = {}, tituloSda = {}, tituloAct = {}, nombreGrupo = {};
  sdas.forEach(function (s, i) { ordenSda[s.sda_id] = i; tituloSda[s.sda_id] = s.titulo; });
  acts.forEach(function (a, i) { ordenAct[a.sda_id + '|' + a.act] = i; tituloAct[a.sda_id + '|' + a.act] = a.titulo; });
  grupos.forEach(function (g) { nombreGrupo[g.grupo_id] = g.nombre; });
  var orden = function (s) { return ordenSda.hasOwnProperty(s.sda_id) ? ordenSda[s.sda_id] : sdas.length; };
  var sesiones = leer_('SESIONES').filter(function (s) { return ordenAct.hasOwnProperty(s.sda_id + '|' + s.act); }).sort(function (x, y) {
    return orden(x) - orden(y) || ordenAct[x.sda_id + '|' + x.act] - ordenAct[y.sda_id + '|' + y.act] || (Number(x.n) || 0) - (Number(y.n) || 0);
  });
  var cat = catalogo_();
  return Object.keys(cat).map(function (id) {
    var usos = sesiones.filter(function (s) { return listaCodigos_(s.recursos).indexOf(id) >= 0; }).map(function (s) {
      var abiertaEn = aperturas.filter(function (ap) { return ap.ses_id === s.ses_id && ap.estado === 'abierta'; })
        .map(function (ap) { return nombreGrupo[ap.grupo_id] || ap.grupo_id; });
      return { ses_id: s.ses_id, sda_id: s.sda_id, sda: tituloSda[s.sda_id] || s.sda_id, act: s.act, act_titulo: tituloAct[s.sda_id + '|' + s.act] || '',
        n: String(s.n), titulo: s.titulo, abierta_en: abiertaEn };
    });
    return { id: id, titulo: cat[id].titulo, retos: cat[id].retos || 0, propio: cat[id].propio ? cat[id].tipo : '', usos: usos,
      abierto: usos.some(function (u) { return u.abierta_en.length > 0; }) };
  });
}

/**
 * «Asignar a sesiones…» del cuadro «Labs»: el lab queda exactamente en las sesiones marcadas, de cualquier SdA.
 * o = { lab, sesiones: [{ sda_id, act, n }], confirmar }. En las marcadas que no lo tenían se añade al final de sus
 * labs; de las demás que lo tenían se quita; el resto de labs y el título no cambian. Todo en un bloqueo y una sola
 * escritura (guardarLabsSesiones_). Si hay que confirmar (una que cambia está abierta en un grupo, o se quita de una
 * sesión con alumnado con progreso en el lab) y no llega `confirmar`, no guarda nada: { confirmar: true, abiertas, impacto }.
 * Si no, { cambiadas, sesiones: [las que cambian], labs: resumen al día, impacto }.
 */
function asignarLabSesiones(o) {
  exigirDocente_();
  o = o || {};
  var lab = String(o.lab || '');
  if (!labDe_(lab)) throw new Error('Lab desconocido.');
  var marcadas = (Array.isArray(o.sesiones) ? o.sesiones : []).slice(0, 500).map(function (d) {
    d = d || {}; return { sda_id: idSeguro_(d.sda_id), act: idSeguro_(d.act), n: enteroEn_(d.n, 1, 50) };
  });
  return conBloqueo_(function () {
    var acts = leer_('ACTIVIDADES'), sesiones = leer_('SESIONES'), cambios = [], vistas = {};
    marcadas.forEach(function (d) {
      var sesId = d.sda_id + '-' + d.act + '-S' + d.n;
      if (vistas[sesId]) return;
      vistas[sesId] = true;
      var s = sesiones.filter(function (x) { return x.ses_id === sesId; })[0], labs = s ? listaCodigos_(s.recursos) : [];
      if (labs.indexOf(lab) < 0) cambios.push({ sda_id: d.sda_id, act: d.act, n: d.n, recursos: labs.concat([lab]) });
    });
    sesiones.forEach(function (s) {
      var labs = listaCodigos_(s.recursos);
      if (vistas[s.ses_id] || labs.indexOf(lab) < 0) return;
      if (!acts.some(function (a) { return a.sda_id === s.sda_id && a.act === s.act; })) return;
      cambios.push({ sda_id: s.sda_id, act: s.act, n: Number(s.n), recursos: labs.filter(function (r) { return r !== lab; }) });
    });
    if (!cambios.length) return { cambiadas: 0, sesiones: [], labs: resumenLabs_() };
    var r = guardarLabsSesiones_(cambios, !!o.confirmar);
    if (r.confirmar) return r;
    return { cambiadas: r.copiadas, sesiones: r.sesiones, labs: resumenLabs_(), impacto: r.impacto };
  });
}

function abrirSesion(grupoId, sesId) {
  exigirDocente_();
  return cambiarApertura_(grupoId, sesId, 'abierta');
}
function cerrarSesion(grupoId, sesId) {
  exigirDocente_();
  return cambiarApertura_(grupoId, sesId, 'cerrada');
}

function cambiarApertura_(grupoId, sesId, estado) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId); sesId = idSeguro_(sesId);
  conBloqueo_(function () {
    if (!leer_('GRUPOS').some(function (g) { return g.grupo_id === grupoId; })) throw new Error('Grupo desconocido.');
    if (!leer_('SESIONES').some(function (s) { return s.ses_id === sesId; })) throw new Error('Sesión desconocida.');
    var o = { grupo_id: grupoId, ses_id: sesId, estado: estado };
    o[estado] = ahora_();
    guardarFila_('APERTURAS', ['grupo_id', 'ses_id'], o);
  });
  return true;
}

/** Sesiones abiertas en un grupo, con sus recursos. */
function sesionesAbiertas_(grupoId) {
  var abiertas = leer_('APERTURAS').filter(function (a) { return a.grupo_id === grupoId && a.estado === 'abierta'; })
    .map(function (a) { return a.ses_id; });
  return leer_('SESIONES').filter(function (s) { return abiertas.indexOf(s.ses_id) >= 0; });
}

/** Lo que ve el alumno: sus sesiones abiertas y cuánto lleva de cada recurso. */
function alumnoDatos() {
  var yo = exigirAlumno_();
  /* Un alumno puede estar en varios grupos (TIC y Creación Digital): se juntan las sesiones abiertas de todos */
  var filas = yo.docente ? [yo] : alumnosActuales_();
  var todo = leer_('PROGRESO'), grupos = leer_('GRUPOS'), sesiones = [];
  filas.forEach(function (f) {
    var g = grupos.filter(function (x) { return x.grupo_id === f.grupo_id; })[0];
    var prog = todo.filter(function (p) { return p.alu_id === f.alu_id; });
    sesionesAbiertas_(f.grupo_id).forEach(function (s) {
      sesiones.push({ ses_id: s.ses_id, titulo: s.titulo, grupo_id: f.grupo_id, grupo: g ? g.nombre : '',
        recursos: s.recursos.split(',').filter(String).map(function (r) {
          var p = prog.filter(function (x) { return x.rec_id === r; })[0], cfg = labDe_(r);
          return { id: r, titulo: cfg ? cfg.titulo : r, retos: p ? Number(p.retos) || 0 : 0,
            total: cfg ? cfg.retos : 0, sesiones_lab: numSesionesLab_(r), hasta: yo.docente ? numSesionesLab_(r) : hastaSesionLab_(f.grupo_id, r), version: cfg ? versionDe_(r) : '', entrega: tipoEntrega_(r), telemetria: labsTelemetria_().indexOf(r) >= 0, propio: cfg && cfg.propio ? cfg.tipo : '',
            hecho: cfg && cfg.propio && p ? hechoEnLabPropio_(json_(p.datos_json, {})) : '' };
        }) });
    });
  });
  var nombres = filas.map(function (f) { var g = grupos.filter(function (x) { return x.grupo_id === f.grupo_id; })[0]; return g ? g.nombre : ''; }).filter(String);
  aplicarVersiones_();
  var avisos = novedadesAvisos_(filas.map(function (f) { return f.alu_id; }));
  return { nombre: yo.nombre, docente: yo.docente, grupo: nombres.join(' · '), varios: filas.length > 1, sesiones: sesiones,
    avisos_novedades: avisos, version_aula: versionDe_('aula'), defensas: defensasAlumno_(yo), defensa_en_curso: aulaDefensaEnCursoDe_(yo),
    resultados_defensa: resultadosDefensaAlumno_(yo), informes: informesAlumno_(yo), notas: notasAlumno_(yo), beta: betaDe_() };
}

/**
 * Labs de un grupo en Progreso y los criterios que evalúa cada uno: solo los labs de las sesiones que ese grupo tiene
 * (o ha tenido) abiertas y de sus tareas, así no se mezclan materias; los criterios, los de la actividad (o la SdA) de
 * esas sesiones, con las excepciones reto a reto en los labs con retos. { labs: ['linux', …], criterios: { linux: [...] } }.
 * Un grupo sin sesiones ni tareas: todos los labs, sin criterios.
 */
function labsDelGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  var sesiones = leer_('SESIONES'), acts = leer_('ACTIVIDADES'), sdas = leer_('SDA'), mapa = mapaRetosCriterios_();
  var abiertas = leer_('APERTURAS').filter(function (x) { return x.grupo_id === grupoId; }).map(function (x) { return x.ses_id; });
  var crit = {}, labs = [], cat = catalogo_();
  var anota = function (rec) { if (cat.hasOwnProperty(rec) && labs.indexOf(rec) < 0) { labs.push(rec); crit[rec] = []; } return crit[rec]; };
  sesiones.filter(function (s) { return abiertas.indexOf(s.ses_id) >= 0; }).forEach(function (s) {
    var a = acts.filter(function (x) { return x.sda_id === s.sda_id && x.act === s.act; })[0];
    var cods = listaCodigos_(a && a.criterios);
    if (!cods.length) { var sda = sdas.filter(function (x) { return x.sda_id === s.sda_id; })[0]; cods = listaCodigos_(sda && sda.criterios); }
    listaCodigos_(s.recursos).forEach(function (rec) {
      var l = anota(rec);
      if (l) cods.forEach(function (c) { if (l.indexOf(c) < 0) l.push(c); });
    });
  });
  leer_('TAREAS').forEach(function (t) { if (t.grupo_id === grupoId) anota(t.rec_id); });
  labs.forEach(function (rec) {
    if (!(cat[rec].retos > 0 && cat[rec].servidor)) return;
    retosDeLab_(rec).forEach(function (k) {
      var m = mapa[k]; if (!m) return;
      Object.keys(m.manual).forEach(function (c) {
        var i = crit[rec].indexOf(c);
        if (m.manual[c] && i < 0) crit[rec].push(c);
      });
    });
  });
  if (!labs.length) labs = Object.keys(cat);
  return { labs: Object.keys(cat).filter(function (k) { return labs.indexOf(k) >= 0; }), criterios: crit };
}

/** Avance de cada alumno del grupo en cada recurso (para el dashboard del docente). */
function progresoGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  var prog = leer_('PROGRESO'), vals = leer_('VALIDACIONES'), evals = leer_('EVALUACIONES'), costes = costesPistas_(), labs = labsConPistas_(), entregas = leer_('ENTREGAS');
  return leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).map(function (a) {
    var fila = { nombre: a.nombre, apellidos_nombre: a.apellidos_nombre || a.nombre, recursos: {}, validadas: validadasDe_(vals, evals, a.alu_id) };
    prog.filter(function (p) { return p.alu_id === a.alu_id; }).forEach(function (p) {
      /* La nota de los labs con retos se calcula aquí con lo guardado (por sesiones, al día), sin esperar a que el alumno vuelva a guardar */
      var d = json_(p.datos_json, {}) || {};
      var propios = propiosQueCuentan_(a.alu_id, p.rec_id, d), ids = idsPropiosSesion_(propios);
      fila.recursos[p.rec_id] = { retos: Number(p.retos) || 0, nota: labs.indexOf(p.rec_id) >= 0 ? notaRetos_(d, p.rec_id, costes, propios) : (p.nota || ''),
        actualizado: p.actualizado, pistas: pistasPenalizadas_(d, p.rec_id) };
      /* Retos propios evaluables que le cuentan (RetosPropios.gs) */
      if (ids.length) fila.recursos[p.rec_id].propuestos = { hechos: ids.filter(function (id) { return superado_(d, CATALOGO[p.rec_id], id); }).length, total: ids.length };
      if (esIdLabPropio_(p.rec_id)) fila.recursos[p.rec_id].hecho = hechoEnLabPropio_(d);
    });
    /* Labs con medallas (binario): la nota de la entrega con capturas va aparte (en los criterios cuenta la mejor) */
    entregas.forEach(function (e) {
      if (e.alu_id !== a.alu_id || e.estado !== 'completado' || !CATALOGO[e.rec_id] || !CATALOGO[e.rec_id].medallas || e.nota === '') return;
      (fila.recursos[e.rec_id] = fila.recursos[e.rec_id] || { retos: 0, nota: '', actualizado: e.revisada || e.fecha, pistas: 0 }).captura = e.nota;
    });
    return fila;
  }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
}
