/**
 * Grupos.gs — Grupos y alumnado desde Classroom (incluido el Taller).
 * Del alumnado se guarda correo y nombre solo en ALUMNADO; el resto de hojas usa el seudónimo alu_id.
 */
function cursosClassroom() {
  exigirDocente_();
  var ya = leer_('GRUPOS').map(function (g) { return g.classroom_id; });
  var cursos = [], token;
  do {
    var r = Classroom.Courses.list({ teacherId: 'me', courseStates: ['ACTIVE'], pageSize: 100, pageToken: token });
    (r.courses || []).forEach(function (c) {
      cursos.push({ id: String(c.id), nombre: String(c.name || ''), seccion: String(c.section || ''),
        taller: String(c.id) === ID_TALLER, anadido: ya.indexOf(String(c.id)) >= 0 });
    });
    token = r.nextPageToken;
  } while (token);
  return cursos;
}

/** Añade un curso de Classroom como grupo (idempotente) y trae su alumnado. */
function anadirGrupo(classroomId, curso) {
  exigirDocente_();
  classroomId = idSeguro_(classroomId);
  var c = Classroom.Courses.get(classroomId);
  var gid = 'G' + classroomId;
  conBloqueo_(function () {
    var previo = leer_('GRUPOS').filter(function (g) { return g.grupo_id === gid; })[0];
    guardarFila_('GRUPOS', ['grupo_id'], {
      grupo_id: gid, nombre: textoSeguro_(c.name, 80), curso: textoSeguro_(curso, 40), classroom_id: classroomId,
      es_taller: classroomId === ID_TALLER ? 'sí' : 'no', nivel: previo ? previo.nivel : 'básico',
      alumnos_ven_notas: previo ? previo.alumnos_ven_notas : 'no', creado: previo ? previo.creado : ahora_()
    });
  });
  return sincronizarAlumnado(gid);
}

/* Con este alumnado activo o más, una clase que llega vacía de Classroom se toma por un fallo, no por bajas */
var MIN_ACTIVOS_SIN_LISTA = 3;

/** Vuelve a leer el alumnado del curso: altas nuevas con seudónimo, bajas marcadas como inactivas. */
function sincronizarAlumnado(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === grupoId; })[0];
  if (!g) throw new Error('Grupo desconocido.');
  var lista = [], sinCorreo = 0, token;
  do {
    var r = Classroom.Courses.Students.list(g.classroom_id, { pageSize: 100, pageToken: token });
    (r.students || []).forEach(function (s) {
      var correo = String((s.profile && s.profile.emailAddress) || '').toLowerCase();
      var n = (s.profile && s.profile.name) || {};
      var ap = [String(n.familyName || '').trim(), String(n.givenName || '').trim()].filter(String).join(', ');
      if (correo) lista.push({ correo: correo, nombre: String(n.fullName || ''), apellidos_nombre: ap }); else sinCorreo++;
    });
    token = r.nextPageToken;
  } while (token);
  /* Classroom a medias (sin permiso para los correos, o una clase que sale vacía de golpe): mejor no tocar nada que dar
     de baja a toda la clase y dejarla sin poder entrar */
  var activos = leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).length;
  if (sinCorreo && !lista.length) throw new Error('Classroom no da los correos del alumnado (falta el permiso): no se ha cambiado nada.');
  if (!lista.length && activos >= MIN_ACTIVOS_SIN_LISTA) throw new Error('Classroom dice que la clase está vacía y en el aula hay ' + activos + ' alumnos: no se ha dado de baja a nadie.');
  return conBloqueo_(function () {
    var todos = leer_('ALUMNADO'), previos = todos.filter(function (a) { return a.grupo_id === grupoId; });
    var usados = todos.map(function (a) { return a.alu_id; });
    var altas = 0, bajas = 0, filas = [];
    lista.forEach(function (s) {
      var p = previos.filter(function (a) { return a.correo === s.correo; })[0];
      var id = p ? p.alu_id : '';
      while (!id || usados.indexOf(id) >= 0 && !p) id = 'A-' + aleatorio_(5);
      if (!p) { usados.push(id); altas++; }
      filas.push({ alu_id: id, grupo_id: grupoId, correo: s.correo, nombre: textoSeguro_(s.nombre, 80), activo: 'sí', actualizado: ahora_(),
        apellidos_nombre: textoSeguro_(s.apellidos_nombre, 80) });
    });
    /* Si a alguien le falta el correo, no se sabe quién se ha ido de verdad */
    if (!sinCorreo) previos.forEach(function (a) {
      if (a.activo !== 'no' && !lista.some(function (s) { return s.correo === a.correo; })) {
        filas.push({ alu_id: a.alu_id, activo: 'no', actualizado: ahora_() });
        bajas++;
      }
    });
    guardarFilas_('ALUMNADO', ['alu_id'], filas);
    return { alumnos: lista.length, altas: altas, bajas: bajas, sin_correo: sinCorreo };
  });
}

/** Nivel (básico/ampliado) y si el alumnado ve sus notas. */
function cambiarGrupo(grupoId, cambios) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  cambios = cambios || {};
  var obj = { grupo_id: grupoId };
  if (cambios.nivel !== undefined) {
    if (['básico', 'ampliado'].indexOf(cambios.nivel) < 0) throw new Error('Nivel no válido.');
    obj.nivel = cambios.nivel;
  }
  if (cambios.alumnos_ven_notas !== undefined) obj.alumnos_ven_notas = cambios.alumnos_ven_notas ? 'sí' : 'no';
  conBloqueo_(function () {
    if (!leer_('GRUPOS').some(function (g) { return g.grupo_id === grupoId; })) throw new Error('Grupo desconocido.');
    guardarFila_('GRUPOS', ['grupo_id'], obj);
  });
  return true;
}

/**
 * Cada mañana (disparador diario a las 7:00) vuelve a leer el alumnado de todos los grupos:
 * altas nuevas con seudónimo y bajas marcadas como inactivas, sin que el docente tenga que pulsar nada.
 */
function actualizarAlumnadoDiario() {
  exigirDocente_();
  var res = leer_('GRUPOS').map(function (g) {
    try { var r = sincronizarAlumnado(g.grupo_id); r.grupo = g.nombre; return r; }
    catch (e) { return { grupo: g.nombre, error: String(e && e.message || e) }; }
  });
  var p = PropertiesService.getScriptProperties();
  p.setProperty('ULTIMA_SINCRONIZACION', ahora_());
  /* Los grupos que han fallado, para el panel */
  p.setProperty('ALUMNADO_ERRORES', JSON.stringify(res.filter(function (r) { return r.error; }).map(function (r) { return { grupo: r.grupo, error: r.error.slice(0, 200) }; })));
  return res;
}

/** Crea el disparador diario si no existe (se llama al abrir el docente la URL; idempotente). */
function asegurarDisparador_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('DISPARADOR_DIARIO') === 'sí') return;
  var hay = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'actualizarAlumnadoDiario'; });
  if (!hay) ScriptApp.newTrigger('actualizarAlumnadoDiario').timeBased().everyDays(1).atHour(7).create();
  p.setProperty('DISPARADOR_DIARIO', 'sí');
}
