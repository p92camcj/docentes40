/**
 * Panel.gs — Entrada de la webapp y lista blanca de funciones globales.
 * Toda la lógica interna acaba en «_». Cada global empieza con exigirDocente_() o exigirAlumno_().
 */
var FUNCIONES_GLOBALES = [
  'doGet', 'instalar',
  /* docente */
  'panelDatos', 'cursosClassroom', 'anadirGrupo', 'sincronizarAlumnado', 'cambiarGrupo', 'actualizarAlumnadoDiario', 'sincronizarAvisos',
  'listarSdA', 'importarSdA', 'guardarSesion', 'anadirSesion', 'quitarSesion', 'copiarLabsSesion', 'labsSesiones', 'asignarLabSesiones', 'impactoLabsSesiones', 'abrirSesion', 'cerrarSesion', 'guardarSesionLab', 'progresoGrupo', 'labsDelGrupo', 'tablaNotasGrupo', 'notasCompetenciasGrupo',
  /* alumnado (y docente en el Taller) */
  'avisosLista', 'cambiarAviso', 'responderAviso', 'entregasLista', 'entregaCaptura', 'completarEntrega', 'reabrirEntrega',
  'guardarFormula',
  'alumnoDatos', 'aulaRecurso', 'aulaGuardarLocal', 'aulaTareasLab','aulaEnviarAviso', 'aulaEnviarEntrega', 'aulaMisAvisos', 'aulaResponderAviso',
  'aulaNotificaciones', 'aulaNotificacionesVistas', 'aulaVersiones',
  'pistasDatos', 'guardarCostesPistas',
  /* «🧩 Crear un reto con IA»: el prompt para pedir un reto propio a una IA (alumnado y docente, RetosPropios.gs) */
  'aulaPromptReto',
  /* importar el JSON de la IA, comprobarlo y guardarlo en RETOS_PROPIOS; listar, ver y borrar los suyos (RetosPropios.gs) */
  'aulaComprobarRetoPropio', 'aulaGuardarRetoPropio', 'aulaMisRetosPropios', 'aulaRetoPropio', 'aulaBorrarRetoPropio',
  /* pestaña «Retos propios»: revisar los del alumnado, aprobarlos para grupos y una sesión y retirarlos (docente, RetosPropios.gs) */
  'retosPropiosPanel', 'aprobarRetoPropio', 'retirarRetoPropio',
  /* labs propios: leer uno para editarlo, crear (y asignar a una sesión), cambiar y borrar (docente, LabsPropios.gs) */
  'labPropio', 'guardarLabPropio', 'borrarLabPropio',
  /* pedir un lab a medida (issue de GitHub) y quitar el pedido de su sesión (docente, Github.gs) */
  'pedirLabAMedida', 'quitarPedidoLab',
  /* resultados de un test por pregunta y alumno, y dejar que un grupo vea cuáles tiene bien (docente, LabsPropios.gs) */
  'resultadosTest', 'autorizarAciertosTest',
  /* «Mi profesor particular»: las notas publicadas y los retos de quien está conectado, sin IA (alumnado, Tutor.gs) */
  'aulaMisNotasYRetos',
  /* preguntarle una duda: instrucciones, material del lab, cuota y API de Claude (alumnado, Tutor.gs) */
  'aulaTutorPreguntar',
  /* lo que pide su tarjeta al abrirse: cuota, labs abiertos con sus retos y la conversación de la semana (alumnado, Tutor.gs) */
  'aulaTutorDatos',
  /* alumnado beta tester: quién prueba cada función nueva (docente, Beta.gs) */
  'betaDatos', 'guardarBeta',
  /* defensas (docente) */
  'defensasDatos', 'guardarDefensa', 'defensaDetalle', 'guardarCitaDefensa', 'sortearRetosDefensa', 'guardarDefensaAlumno',
  'proponerRetosDefensa', 'proponerRetosDefensaTodos', 'guardarPropuestaDefensa',
  /* citas de las defensas: calendario, mover, de oficio y pizarra (docente); reservas (alumnado) */
  'citasDefensa', 'moverCitaDefensa', 'estadoCitaDefensa', 'asignarCitasDeOficio', 'proyeccionDefensa',
  'aulaDefensas', 'aulaReservarCita', 'aulaAnularCita',
  /* defensa en curso: apartado «Defensa» del alumno y resultados de los labs en modo defensa (DefensasEnCurso.gs) */
  'aulaDefensaEnCurso', 'aulaDefensaResultado',
  /* lab de la defensa en pantalla completa: cuenta cada salida (alumnado, DefensasPantalla.gs) */
  'aulaDefensaPantalla',
  /* cuestionario escrito de teoría al terminar los retos de la defensa (alumnado, DefensasEscrito.gs) */
  'aulaEscritoSalida', 'aulaEscritoEnviar',
  /* corrección del cuestionario escrito fuera del aula: exportar anónimos e importar propuestas (docente, DefensasEscrito.gs) */
  'exportarEscritosSinCorregir', 'importarCorreccionesEscrito',
  /* validar la nota del cuestionario escrito en «Defensas de hoy» (docente, DefensasEscrito.gs) */
  'escritosPorValidar', 'validarEscrito',
  /* panel «Defensas de hoy»: cola, puntuación en directo y terminar (docente, DefensasHoy.gs) */
  'defensasHoy', 'defensaEnDirecto', 'resultadosDefensaEnDirecto', 'terminarDefensa', 'cerrarDefensasEnCurso', 'iniciarCitasASuHora',
  /* cola del oral en «Defensas de hoy»: marca «🔎 Dudo» y cuántos al azar por franja (docente, DefensasHoy.gs) */
  'marcarDudaDefensa', 'cambiarOralPorFranja',
  /* nota por criterio y publicación de los resultados (DefensasNotas.gs): docente; el alumno, solo lo publicado */
  'resultadosDefensa', 'publicarResultadosDefensa', 'aulaResultadosDefensa', 'detalleDefensaAlumno',
  /* retos y criterios (docente) */
  'retosCriteriosDatos', 'guardarRetoCriterio', 'practicaCriterio',
  /* puntos fuertes y débiles por reto (docente) */
  'puntosFuertesDebiles', 'puntosFuertesDebilesGrupo',
  /* horas de cierre y de informes (docente, Tareas.gs) */
  'ajustesTareas', 'guardarAjustesTareas',
  /* criterios o saberes de cada reto en las tareas (docente, Tareas.gs) */
  'retosCriteriosTareas', 'guardarRetosCriteriosTareas',
  /* crear tareas de Classroom sobre retos de un lab (docente, TareasClassroom.gs) */
  'tareasPanel', 'crearTareaClassroom',
  /* estado de las entregas de las tareas de Classroom: disparador periódico (docente, EntregasClassroom.gs) */
  'sincronizarEntregas',
  /* quitar del aula una tarea borrada en Classroom (docente, TareasAlDia.gs) */
  'quitarTarea',
  /* cierre de las tareas al vencer: disparador cada hora y prórrogas individuales (docente, TareasCierre.gs) */
  'cerrarTareasVencidas', 'prorrogaTarea',
  /* telemetría de los retos: lotes desde los labs (alumnado) y lectura con el texto pegado (docente, Telemetria.gs) */
  'aulaTelemetria', 'telemetriaAlumno',
  /* indicadores objetivos al entregar e indicios con umbrales configurables (docente, Analisis.gs) */
  'analisisTarea', 'umbralesAnalisis', 'guardarUmbralesAnalisis',
  /* informe técnico de una tarea: pedir la validación oral de un alumno (docente, Validacion.gs) */
  'pedirValidacionOral',
  /* informe formativo de cada tarea: el alumno ve el suyo tras la devolución; el docente lo publica (InformeAlumno.gs) */
  'aulaInformesTareas', 'publicarInformesTarea',
  /* PDF del informe de cada alumno, compartido solo con él (docente, InformePdf.gs) */
  'pdfsInformesTarea',
  /* devolución en Classroom sin nota, anuncio y devolución automática cada hora (docente, DevolucionClassroom.gs) */
  'devolverInformesPendientes'
];

function doGet(e) {
  var p = (e && e.parameter) || {};
  var docente = esDocente_(), alumno = docente ? null : alumnoActual_();
  if (!docente && !alumno) {
    return ContentService.createTextOutput('No estás en ningún grupo del Aula interactiva. Entra con tu cuenta @' + DOMINIO +
      ' o pregunta a tu profesor.');
  }
  if (docente) { inicializar_(); try { asegurarDisparador_(); asegurarDisparadorAvisos_(); asegurarDisparadorEntregas_(); asegurarDisparadorCierre_(); asegurarDisparadorDevolucion_(); } catch (err) { /* sin permiso aún: se reintenta la próxima vez */ } }
  /* defensa=1: modo defensa libre, solo el docente (al alumnado le enseñaría los retos gemelos fuera de su cita);
     defensa=<def_id>: la defensa en curso del alumno */
  if (p.r) return paginaRecurso_(String(p.r), docente, alumno, p.g ? String(p.g) : '', p.defensa === '1' ? docente : p.defensa ? String(p.defensa) : false, p.probar ? String(p.probar) : '');
  var t = HtmlService.createTemplateFromFile('Interfaz');
  t.datos = jsonEnScript_({ docente: docente, url: urlApp_() });
  t.avisos = avisosJs_() + (docente ? '' : '\n' + notificacionesJs_());
  return t.evaluate().setTitle(NOMBRE_APP).setFaviconUrl(FAVICON_PANEL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * URL de la webapp, siempre con /a/macros/<dominio>/: así Google entra con la cuenta educaand
 * aunque en el navegador la cuenta predeterminada sea una de Gmail.
 */
function urlApp_() {
  var u = '';
  try { u = ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
  return u.replace(/^https:\/\/script\.google\.com\/(a\/[^\/]+\/)?macros\//, 'https:' + '/' + '/script.google.com/a/macros/' + DOMINIO + '/');
}

/**
 * Se ejecuta solo la primera vez que el docente abre la URL (Google le pide entonces los permisos,
 * Classroom incluido): crea el libro con todas las hojas. Nadie tiene que ejecutar nada en el editor.
 * Tras desplegar un esquema nuevo (firmaEsquema_ distinta), la primera visita migra el libro: crea las hojas que
 * falten y añade al final las columnas nuevas, sin tocar los datos.
 */
function inicializar_() {
  var p = PropertiesService.getScriptProperties(), firma = firmaEsquema_();
  if (p.getProperty('INICIADO') === 'sí' && p.getProperty(PROPIEDAD_LIBRO) && p.getProperty('ESQUEMA_FIRMA') === firma) return;
  conBloqueo_(function () { asegurarTodas_(); });
  p.setProperty('ESQUEMA_FIRMA', firma);
  var l = libro_();
  var sobra = l.getSheetByName('Hoja 1') || l.getSheetByName('Sheet1');
  if (sobra && l.getSheets().length > 1) l.deleteSheet(sobra);
  p.setProperty('INICIADO', 'sí');
}

/** Opcional, desde el editor: muestra el libro y la URL. */
function instalar() {
  exigirDocente_();
  inicializar_();
  Logger.log('Libro de datos: ' + libro_().getUrl());
  Logger.log('URL de la webapp: ' + urlApp_());
}

/** Todo lo que necesita el panel del docente de una vez. */
function panelDatos() {
  exigirDocente_();
  aplicarVersiones_();
  var alumnado = leer_('ALUMNADO'), cat = catalogo_();
  return {
    avisos_nuevos: leer_('AVISOS').filter(pendienteDocente_).length,
    versiones: versionesLista_(),
    entregas_pendientes: leer_('ENTREGAS').filter(function (a) { return (a.estado || 'pendiente') === 'pendiente'; }).length,
    ultima_sincronizacion: PropertiesService.getScriptProperties().getProperty('ULTIMA_SINCRONIZACION') || '',
    errores_alumnado: json_(PropertiesService.getScriptProperties().getProperty('ALUMNADO_ERRORES'), []),
    grupos: leer_('GRUPOS').map(function (g) {
      return { grupo_id: g.grupo_id, nombre: g.nombre, es_taller: g.es_taller === 'sí', nivel: g.nivel || 'básico',
        alumnos_ven_notas: g.alumnos_ven_notas === 'sí',
        alumnos: alumnado.filter(function (a) { return a.grupo_id === g.grupo_id && a.activo !== 'no'; }).length };
    }),
    sdas: leer_('SDA').map(function (s) { return { sda_id: s.sda_id, titulo: s.titulo, curso: s.curso }; }),
    actividades: leer_('ACTIVIDADES').map(function (a) {
      return { sda_id: a.sda_id, act: a.act, titulo: a.titulo, sesiones: a.sesiones, criterios: a.criterios };
    }),
    sesiones_lab: sesionesLabPanel_(),
    sesiones: leer_('SESIONES').map(function (s) {
      return { ses_id: s.ses_id, sda_id: s.sda_id, act: s.act, n: s.n, titulo: s.titulo, recursos: s.recursos.split(',').filter(String), pedidos: pedidosSesion_(s) };
    }),
    aperturas: leer_('APERTURAS').map(function (a) { return { grupo_id: a.grupo_id, ses_id: a.ses_id, estado: a.estado }; }),
    catalogo: Object.keys(cat).map(function (k) { return fichaCatalogo_(k, cat[k]); })
  };
}
