/**
 * Panel.gs — Entrada de la webapp y lista blanca de funciones globales.
 * Toda la lógica interna acaba en «_». Cada global empieza con exigirDocente_() o exigirAlumno_().
 */
var FUNCIONES_GLOBALES = [
  'doGet', 'instalar',
  /* docente */
  'panelDatos', 'cursosClassroom', 'anadirGrupo', 'sincronizarAlumnado', 'cambiarGrupo',
  'listarSdA', 'importarSdA', 'guardarSesion', 'abrirSesion', 'cerrarSesion', 'progresoGrupo',
  /* alumnado (y docente en el Taller) */
  'alumnoDatos', 'aulaRecurso', 'aulaGuardarLocal'
];

function doGet(e) {
  var p = (e && e.parameter) || {};
  var docente = esDocente_(), alumno = docente ? null : alumnoActual_();
  if (!docente && !alumno) {
    return ContentService.createTextOutput('No estás en ningún grupo del Aula interactiva. Entra con tu cuenta @' + DOMINIO +
      ' o pregunta a tu profesor.');
  }
  if (p.r) return paginaRecurso_(String(p.r), docente, alumno);
  var t = HtmlService.createTemplateFromFile('Interfaz');
  t.datos = jsonEnScript_({ docente: docente, url: urlApp_() });
  return t.evaluate().setTitle(NOMBRE_APP)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function urlApp_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/** El propietario la ejecuta una vez desde el editor: da permisos y crea el libro con todas las hojas. */
function instalar() {
  exigirDocente_();
  conBloqueo_(function () { asegurarTodas_(); });
  var l = libro_();
  var sobra = l.getSheetByName('Hoja 1') || l.getSheetByName('Sheet1');
  if (sobra && l.getSheets().length > 1) l.deleteSheet(sobra);
  Logger.log('Libro de datos: ' + l.getUrl());
  Logger.log('URL de la webapp: ' + urlApp_());
}

/** Todo lo que necesita el panel del docente de una vez. */
function panelDatos() {
  exigirDocente_();
  var alumnado = leer_('ALUMNADO');
  return {
    grupos: leer_('GRUPOS').map(function (g) {
      return { grupo_id: g.grupo_id, nombre: g.nombre, es_taller: g.es_taller === 'sí', nivel: g.nivel || 'básico',
        alumnos_ven_notas: g.alumnos_ven_notas === 'sí',
        alumnos: alumnado.filter(function (a) { return a.grupo_id === g.grupo_id && a.activo !== 'no'; }).length };
    }),
    sdas: leer_('SDA').map(function (s) { return { sda_id: s.sda_id, titulo: s.titulo, curso: s.curso }; }),
    actividades: leer_('ACTIVIDADES').map(function (a) {
      return { sda_id: a.sda_id, act: a.act, titulo: a.titulo, sesiones: a.sesiones, criterios: a.criterios };
    }),
    sesiones: leer_('SESIONES').map(function (s) {
      return { ses_id: s.ses_id, sda_id: s.sda_id, act: s.act, n: s.n, titulo: s.titulo, recursos: s.recursos.split(',').filter(String) };
    }),
    aperturas: leer_('APERTURAS').map(function (a) { return { grupo_id: a.grupo_id, ses_id: a.ses_id, estado: a.estado }; }),
    catalogo: Object.keys(CATALOGO).map(function (k) { return { id: k, titulo: CATALOGO[k].titulo }; })
  };
}
