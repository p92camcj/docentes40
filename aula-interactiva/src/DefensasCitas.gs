/**
 * DefensasCitas.gs — Huecos de cita de las defensas, reservas del alumnado, citas de oficio, calendario del docente
 * y vista para proyectar (seudónimo y hora).
 *
 * Los huecos salen de huecosDefensa_ (duración, margen y franjas con pausas, en hora local del script). Cada hueco
 * se identifica por «AAAA-MM-DDTHH:MM» (hora local de inicio). La cita se guarda en DEF_CITAS como siempre
 * (una fila por alumno y defensa, inicio y fin en ISO), así que «una cita por alumno» la da la propia hoja.
 * Toda reserva, cambio o anulación vuelve a leer DEF_CITAS dentro del bloqueo: ningún hueco con dos alumnos
 * aunque reserven a la vez.
 *
 * Alumnado: solo ve las defensas publicadas («Abrir reservas») de sus grupos, los huecos libres que aún no han
 * empezado y su propia cita (nunca la de otros). Puede reservar, cambiar y anular mientras su cita no haya empezado.
 */

function zonaHoraria_() { try { return Session.getScriptTimeZone() || 'Europe/Madrid'; } catch (e) { return 'Europe/Madrid'; } }
/** Ahora en milisegundos (las pruebas lo sustituyen). */
function ahoraMs_() { return new Date().getTime(); }
/** Fecha «AAAA-MM-DD» y hora «HH:MM» locales → milisegundos. */
function msLocal_(fecha, hora) { return Utilities.parseDate(fecha + ' ' + hora, zonaHoraria_(), 'yyyy-MM-dd HH:mm').getTime(); }
/** ISO → { fecha, hora } locales. */
function localDe_(iso) {
  var t = Utilities.formatDate(new Date(iso), zonaHoraria_(), 'yyyy-MM-dd HH:mm');
  return { fecha: t.slice(0, 10), hora: t.slice(11, 16) };
}
function idHueco_(fecha, inicio) { return fecha + 'T' + inicio; }

/** Citas que cuentan (todas menos las anuladas) de la defensa, leídas ahora. */
function citasActivas_(d) {
  return leer_('DEF_CITAS').filter(function (c) { return c.def_id === d.def_id && c.estado !== 'anulada'; });
}

/**
 * Si [ini, fin) ya está completo (contando el margen): ya hay tantas citas de otros alumnos que lo pisan como
 * plazas tiene la defensa. Devuelve la primera de ellas, o null si aún cabe.
 */
function chocaCita_(d, citas, aluId, ini, fin) {
  var m = d.margen * 60000;
  var pisan = citas.filter(function (x) {
    if (x.def_id !== d.def_id || x.alu_id === aluId || x.estado === 'anulada') return false;
    return ini < new Date(x.fin).getTime() + m && new Date(x.inicio).getTime() < fin + m;
  });
  return pisan.length >= (d.plazas || 1) ? pisan[0] : null;
}

/**
 * Huecos de la defensa con su estado: { hueco, fecha, inicio, fin, ini_ms, fin_ms, iso_inicio, iso_fin, pasado,
 * citas (las que empiezan en ese hueco), cita (la primera), lleno (no cabe nadie más), libres (plazas que quedan),
 * choca (otra cita que lo pisa sin empezar en él y lo deja lleno) }.
 */
function huecosEstado_(d, citas) {
  var ahora = ahoraMs_();
  return huecosDefensa_(d).map(function (h) {
    var ini = msLocal_(h.fecha, h.inicio), fin = msLocal_(h.fecha, h.fin);
    var aqui = citas.filter(function (c) { return new Date(c.inicio).getTime() === ini; });
    var lleno = !!chocaCita_(d, citas, '', ini, fin);
    return { hueco: idHueco_(h.fecha, h.inicio), fecha: h.fecha, inicio: h.inicio, fin: h.fin, ini_ms: ini, fin_ms: fin,
      iso_inicio: new Date(ini).toISOString(), iso_fin: new Date(fin).toISOString(), pasado: ini <= ahora,
      citas: aqui, cita: aqui[0] || null, lleno: lleno, libres: lleno ? 0 : Math.max(0, d.plazas - aqui.length),
      choca: !aqui.length && lleno ? chocaCita_(d, citas, '', ini, fin) : null };
  });
}

function huecoDe_(huecos, id) {
  id = idSeguro_(id);
  var h = huecos.filter(function (x) { return x.hueco === id; })[0];
  if (!h) throw new Error('Ese hueco no existe en esta defensa.');
  return h;
}

/** Escribe la cita de un alumno en un hueco (dentro de conBloqueo_). */
function escribirCita_(d, aluId, h, deOficio) {
  guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], filaCita_(d, aluId, h, deOficio));
}
function filaCita_(d, aluId, h, deOficio) {
  return { def_id: d.def_id, alu_id: aluId, inicio: h.iso_inicio, fin: h.iso_fin, estado: 'reservada', de_oficio: deOficio ? 'sí' : 'no', actualizado: ahora_() };
}

/* ---------- Alumnado (y el docente en el Taller) ---------- */

/** Defensas publicadas de los grupos del alumno, cada una con la fila de ALUMNADO con la que entra. */
function defensasDelAlumno_(yo) {
  var filas = yo.docente ? [{ alu_id: 'DOCENTE', grupo_id: yo.grupo_id }] : alumnosActuales_();
  var r = [];
  leer_('DEFENSAS').map(defensaObjeto_).forEach(function (d) {
    if (!d.publicada || !d.franjas.length) return;
    var f = filas.filter(function (x) { return x.grupo_id && d.grupos.indexOf(x.grupo_id) >= 0; })[0];
    if (f) r.push({ d: d, alu_id: f.alu_id });
  });
  return r;
}

/** Lo que ve el alumno de una defensa: sus huecos libres (aún no empezados) y su cita. */
function vistaAlumnoDefensa_(d, aluId, citas) {
  var huecos = huecosEstado_(d, citas), ahora = ahoraMs_();
  var mia = citas.filter(function (c) { return c.alu_id === aluId; })[0] || null, cita = null;
  if (mia) {
    var l = localDe_(mia.inicio), lf = localDe_(mia.fin), ini = new Date(mia.inicio).getTime();
    cita = { fecha: l.fecha, inicio: l.hora, fin: lf.hora, estado: mia.estado, de_oficio: mia.de_oficio === 'sí',
      se_puede_cambiar: mia.estado === 'reservada' && ini > ahora };
  }
  return {
    def_id: d.def_id, nombre: d.titulo, duracion: d.duracion, seudonimo: aluId, cita: cita,
    libres: huecos.filter(function (h) { return !h.pasado && !h.lleno && !h.citas.some(function (c) { return c.alu_id === aluId; }); })
      .map(function (h) { return { hueco: h.hueco, fecha: h.fecha, inicio: h.inicio, fin: h.fin }; })
  };
}

function defensasAlumno_(yo) {
  var lista = defensasDelAlumno_(yo);
  if (!lista.length) return [];
  var citas = leer_('DEF_CITAS').filter(function (c) { return c.estado !== 'anulada'; });
  return lista.map(function (x) {
    return vistaAlumnoDefensa_(x.d, x.alu_id, citas.filter(function (c) { return c.def_id === x.d.def_id; }));
  });
}

/** Defensas con reservas abiertas del alumno: huecos libres y su cita. */
function aulaDefensas() {
  var yo = exigirAlumno_();
  return defensasAlumno_(yo);
}

function defensaDelAlumno_(yo, defId) {
  defId = idSeguro_(defId);
  var x = defensasDelAlumno_(yo).filter(function (y) { return y.d.def_id === defId; })[0];
  if (!x) throw new Error('Esta defensa no tiene las reservas abiertas en tu grupo.');
  return x;
}

/**
 * Reserva el hueco (o cambia a él la cita que ya tenía). Dentro del bloqueo: el hueco no ha empezado, nadie lo tiene
 * y la cita actual del alumno, si la hay, aún se puede cambiar.
 */
function aulaReservarCita(defId, hueco) {
  var yo = exigirAlumno_();
  var x = defensaDelAlumno_(yo, defId), d = x.d;
  conBloqueo_(function () {
    var citas = citasActivas_(d), h = huecoDe_(huecosEstado_(d, citas), hueco);
    if (h.pasado) throw new Error('Ese hueco ya ha empezado: elige otro.');
    var mia = citas.filter(function (c) { return c.alu_id === x.alu_id; })[0];
    if (citaEnCurso_(mia)) throw new Error('Tu defensa ya ha empezado.');
    if (mia && mia.estado !== 'reservada') throw new Error('Tu cita ya está cerrada; habla con tu profesor.');
    if (mia && new Date(mia.inicio).getTime() <= ahoraMs_()) throw new Error('Tu cita ya ha empezado; no se puede cambiar.');
    if (chocaCita_(d, citas, x.alu_id, h.ini_ms, h.fin_ms)) throw new Error('Ese hueco ya está ocupado: elige otro.');
    escribirCita_(d, x.alu_id, h, false);
  });
  return defensasAlumno_(yo);
}

/** Anula la cita del alumno (solo si aún no ha empezado). */
function aulaAnularCita(defId) {
  var yo = exigirAlumno_();
  var x = defensaDelAlumno_(yo, defId), d = x.d;
  conBloqueo_(function () {
    var mia = citasActivas_(d).filter(function (c) { return c.alu_id === x.alu_id; })[0];
    if (!mia) throw new Error('No tienes cita en esta defensa.');
    if (mia.estado !== 'reservada') throw new Error('Tu cita ya está cerrada; habla con tu profesor.');
    if (new Date(mia.inicio).getTime() <= ahoraMs_()) throw new Error('Tu cita ya ha empezado; no se puede anular.');
    guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: x.alu_id, estado: 'anulada', actualizado: ahora_() });
  });
  return defensasAlumno_(yo);
}

/* ---------- Docente ---------- */

/**
 * Calendario de citas: cada hueco con quién lo tiene, citas que no caen en ningún hueco (puestas a mano a otra hora)
 * y alumnado sin cita.
 */
function citasDefensa(defId) {
  exigirDocente_();
  var d = defensa_(defId), citas = citasActivas_(d), alumnado = alumnadoDefensa_(d);
  var nombre = {}; alumnado.forEach(function (a) { nombre[a.alu_id] = a.nombre; });
  var quien = function (c) {
    return { alu_id: c.alu_id, nombre: nombre[c.alu_id] || c.alu_id, estado: c.estado, de_oficio: c.de_oficio === 'sí' };
  };
  var huecos = huecosEstado_(d, citas), enHueco = {};
  var lista = huecos.map(function (h) {
    h.citas.forEach(function (c) { enHueco[c.alu_id] = true; });
    return { hueco: h.hueco, fecha: h.fecha, inicio: h.inicio, fin: h.fin, pasado: h.pasado, citas: h.citas.map(quien),
      cita: h.cita ? quien(h.cita) : null, libres: h.libres, choca: h.choca ? quien(h.choca) : null };
  });
  var fuera = citas.filter(function (c) { return !enHueco[c.alu_id]; }).map(function (c) {
    var l = localDe_(c.inicio), q = quien(c); q.fecha = l.fecha; q.inicio = l.hora; q.fin = localDe_(c.fin).hora; return q;
  });
  var conCita = {}; citas.forEach(function (c) { conCita[c.alu_id] = true; });
  return {
    defensa: { def_id: d.def_id, nombre: d.titulo, duracion: d.duracion, margen: d.margen, plazas: d.plazas, publicada: d.publicada },
    huecos: lista, fuera: fuera,
    sin_cita: alumnado.filter(function (a) { return !conCita[a.alu_id]; }).map(function (a) { return { alu_id: a.alu_id, nombre: a.nombre }; })
  };
}

/**
 * Mueve la cita de un alumno a un hueco. Si el hueco tiene sitio, entra. Con una plaza por hueco y otro alumno en él, se
 * intercambian: el otro pasa a la hora que tenía el primero (si el primero no tenía cita, no se puede: hay que elegir
 * un hueco libre). Con varias plazas y el hueco completo, no se mueve.
 * Las citas movidas por el docente quedan «de oficio».
 */
function moverCitaDefensa(defId, aluId, hueco) {
  exigirDocente_();
  var d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  return conBloqueo_(function () {
    var citas = citasActivas_(d), huecos = huecosEstado_(d, citas), h = huecoDe_(huecos, hueco);
    var mia = citas.filter(function (c) { return c.alu_id === a.alu_id; })[0];
    if (h.citas.some(function (c) { return c.alu_id === a.alu_id; })) return { movida: false };
    var otro = d.plazas === 1 && h.lleno ? h.cita : null;
    var resto = citas.filter(function (c) { return c.alu_id !== a.alu_id && (!otro || c.alu_id !== otro.alu_id); });
    if (chocaCita_(d, resto, a.alu_id, h.ini_ms, h.fin_ms)) throw new Error(d.plazas > 1 ? 'Ese hueco está completo.' : 'Ese hueco se solapa con otra cita.');
    if (otro) {
      if (!mia) throw new Error('Ese hueco ya lo tiene otro alumno. Elige un hueco libre.');
      var ini = new Date(mia.inicio).getTime(), fin = new Date(mia.fin).getTime();
      if (chocaCita_(d, resto, otro.alu_id, ini, fin)) throw new Error('No se pueden intercambiar: la hora de origen se solapa con otra cita.');
      guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: otro.alu_id, inicio: mia.inicio, fin: mia.fin,
        estado: 'reservada', de_oficio: 'sí', actualizado: ahora_() });
    }
    escribirCita_(d, a.alu_id, h, true);
    return { movida: true, intercambio: otro ? otro.alu_id : '' };
  });
}

/**
 * Cambia el estado de la cita de un alumno: reservada, en_curso (empieza la defensa; apunta la hora en «empezada»),
 * retos_hechos (lo pone solo aulaDefensaResultado al terminar los retos; falta el oral), hecha, ausente (no se presentó: su defensa vale 0) o anulada. Una cita hecha no pasa a ausente.
 */
function estadoCitaDefensa(defId, aluId, estado) {
  exigirDocente_();
  var d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  estado = String(estado || '');
  if (ESTADOS_CITA.indexOf(estado) < 0) throw new Error('Estado de la cita no válido.');
  var cero = null;
  if (estado === 'ausente') {
    var f = formulas_().filter(function (x) { return x.formula_id === d.formula_id; })[0];
    if (!f) throw new Error('Fórmula desconocida.');
    cero = { practica: practicaDefensa_(d, a.alu_id), suelo: f.suelo };
  }
  conBloqueo_(function () {
    var c = buscarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id });
    if (!c) throw new Error('Ese alumno no tiene cita.');
    if (c.estado === 'anulada' && estado !== 'anulada') {
      if (chocaCita_(d, citasActivas_(d), a.alu_id, new Date(c.inicio).getTime(), new Date(c.fin).getTime())) {
        throw new Error('Su antigua hora ya la tiene otro alumno: muévelo a un hueco libre.');
      }
    }
    if (estado === 'ausente' && c.estado === 'hecha') throw new Error('Esa defensa ya está hecha y puntuada: no se puede marcar como no presentada.');
    var cambio = { def_id: d.def_id, alu_id: a.alu_id, estado: estado, actualizado: ahora_() };
    if (estado === 'en_curso' && !citaEnCurso_(c)) { cambio.empezada = new Date(ahoraMs_()).toISOString(); cambio.retos_hechos = ''; }
    if (estado === 'retos_hechos' && !c.retos_hechos) cambio.retos_hechos = new Date(ahoraMs_()).toISOString();
    guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], cambio);
    if (cero && c.estado !== 'ausente') defensaCero_(d, a.alu_id, cero.practica, cero.suelo);
  });
  /* No presentado: cada criterio queda con práctica × suelo (antigua) o con la mitad de la práctica («confirma»; DefensasNotas.gs) */
  if (estado === 'ausente') recalcularNotasDefensa_(d, [a.alu_id]);
  /* «Confirma»: la cita cerrada a mano ya da nota (la práctica, confirmada o rebajada por el oral y el escrito); reabierta, la pierde */
  if (estado !== 'ausente' && d.calculo === CALCULO_CONFIRMA) recalcularNotasDefensa_(d, [a.alu_id]);
  /* Al empezar la cita, el alumno necesita sus retos: si aún no tiene propuesta, se hace ahora */
  var aviso = '';
  if (estado === 'en_curso' && !retosDefensaAlumno_(d, a.alu_id).retos.length) {
    try { proponerRetosDefensa(d.def_id, a.alu_id); } catch (e) { aviso = e.message; }
    if (!aviso && !retosDefensaAlumno_(d, a.alu_id).retos.length) aviso = 'No tiene retos que defender en los labs: añádeselos en su propuesta.';
  }
  return { estado: estado, aviso: aviso };
}

/**
 * Asignar de oficio: quien no tiene cita (o la anuló) pasa, por orden alfabético, a los huecos libres que aún no han
 * empezado, del primero al último. Si no hay huecos para todos, devuelve quién se queda sin cita.
 */
function asignarCitasDeOficio(defId) {
  exigirDocente_();
  var d = defensa_(defId), alumnado = alumnadoDefensa_(d);
  return conBloqueo_(function () {
    var citas = citasActivas_(d), conCita = {};
    citas.forEach(function (c) { conCita[c.alu_id] = true; });
    var libres = huecosEstado_(d, citas).filter(function (h) { return !h.pasado && !h.lleno; });
    var asignadas = [], sinHueco = [], filas = [];
    alumnado.filter(function (a) { return !conCita[a.alu_id]; }).forEach(function (a) {
      /* El primer hueco en que aún cabe (con varias plazas, se llena antes de pasar al siguiente) */
      var h = libres.filter(function (x) { return !chocaCita_(d, citas, a.alu_id, x.ini_ms, x.fin_ms); })[0];
      if (!h) { sinHueco.push(a.alu_id); return; }
      var f = filaCita_(d, a.alu_id, h, true);
      citas.push(f);
      filas.push(f);
      asignadas.push({ alu_id: a.alu_id, hueco: h.hueco });
    });
    guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], filas);
    return { asignadas: asignadas, sin_hueco: sinHueco };
  });
}

/** Para proyectar en la pizarra: solo seudónimo y hora de cada cita, por días. Sin nombres. */
function proyeccionDefensa(defId) {
  exigirDocente_();
  var d = defensa_(defId), dias = {}, ahora = ahoraMs_();
  citasActivas_(d).forEach(function (c) {
    var l = localDe_(c.inicio), ini = new Date(c.inicio).getTime(), fin = new Date(c.fin).getTime();
    (dias[l.fecha] = dias[l.fecha] || []).push({ inicio: l.hora, fin: localDe_(c.fin).hora, seudonimo: c.alu_id, estado: c.estado,
      ini_ms: ini, fin_ms: fin, pasada: fin <= ahora, ahora: ini <= ahora && ahora < fin });
  });
  return { nombre: d.titulo, ahora_ms: ahora, dias: Object.keys(dias).sort().map(function (f) {
    return { fecha: f, citas: dias[f].sort(function (x, y) { return x.ini_ms - y.ini_ms; }) };
  }) };
}

/**
 * Tras cambiar los huecos de una defensa (dentro de conBloqueo_): cada cita reservada que aún no ha empezado y ya no
 * cae en un hueco (o no cabe en él) pasa, por su orden de antes, al primer hueco nuevo libre que no ha empezado, como
 * «de oficio». Las que no caben quedan anuladas (el alumno vuelve a elegir o se le pone de oficio). Las citas en curso,
 * hechas o ausentes no se tocan. Devuelve { recolocadas, sin_hueco }.
 */
function recolocarCitas_(d) {
  var ahora = ahoraMs_(), ms = function (iso) { return new Date(iso).getTime(); };
  var todas = citasActivas_(d);
  var mover = todas.filter(function (c) { return c.estado === 'reservada' && ms(c.inicio) > ahora; })
    .sort(function (a, b) { return ms(a.inicio) - ms(b.inicio) || (a.alu_id < b.alu_id ? -1 : 1); });
  var fijas = todas.filter(function (c) { return mover.indexOf(c) < 0; });
  var huecos = huecosDefensa_(d).map(function (h) { var i = msLocal_(h.fecha, h.inicio), f = msLocal_(h.fecha, h.fin); return { ini: i, fin: f, h: h }; })
    .filter(function (x) { return x.ini > ahora; });
  var puestas = fijas.slice(), filas = [], recolocadas = 0, sinHueco = [];
  /* Primero se quedan las que ya caen bien en un hueco nuevo; después, el resto por orden */
  var pendientes = mover.filter(function (c) {
    var h = huecos.filter(function (x) { return x.ini === ms(c.inicio) && x.fin === ms(c.fin); })[0];
    if (h && !chocaCita_(d, puestas, c.alu_id, h.ini, h.fin)) { puestas.push(c); return false; }
    return true;
  });
  pendientes.forEach(function (c) {
    var h = huecos.filter(function (x) { return !chocaCita_(d, puestas, c.alu_id, x.ini, x.fin); })[0];
    if (!h) {
      filas.push({ def_id: d.def_id, alu_id: c.alu_id, estado: 'anulada', actualizado: ahora_() });
      sinHueco.push(c.alu_id);
      return;
    }
    var f = { def_id: d.def_id, alu_id: c.alu_id, inicio: new Date(h.ini).toISOString(), fin: new Date(h.fin).toISOString(),
      estado: 'reservada', de_oficio: 'sí', actualizado: ahora_() };
    puestas.push(f); filas.push(f); recolocadas++;
  });
  guardarFilas_('DEF_CITAS', ['def_id', 'alu_id'], filas);
  return { recolocadas: recolocadas, sin_hueco: sinHueco };
}
