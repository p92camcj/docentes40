/**
 * InformePdf.gs — PDF del informe formativo de cada alumno y tarea, con permisos restringidos.
 *
 * - Mismo contenido y orden que la tarjeta «📝 Mis informes de tareas» del aula (los datos salen de informesDe_,
 *   InformeAlumno.gs): notas por criterio explicadas reto a reto, lo que ha hecho bien, recomendaciones, evolución,
 *   nota orientativa con su aviso y medalla. Sin indicios, rapidez, teclas ni texto pegado.
 * - Un archivo por alumno y tarea en la carpeta «Informes del alumnado (PDF)» (dentro de la del proyecto), anotado en
 *   la hoja INFORMES_PDF. Al regenerar se sustituye el contenido del MISMO archivo (Drive API, misma id y enlace).
 * - Permisos: el docente es el propietario y el alumno, lector; nadie más. Nunca el dominio ni «cualquiera con el
 *   enlace». Se fuerzan y se comprueban después de cada escritura; si la carpeta está compartida con alguien (sus
 *   permisos pasarían a los PDF), no se genera nada. Excepción: las cuentas que ya abren el libro de datos
 *   (cuentasConfianza_, p. ej. otra cuenta del docente con la carpeta del instituto compartida).
 * - Se sincroniza al devolver la tarea (DevolucionClassroom.gs: botón o disparador), al retirar los informes
 *   (publicarInformesTarea) y con «📄 Rehacer PDF»
 *   (pdfsInformesTarea): quien ve su informe tiene su PDF al día; a quien ya no lo ve se le quita el acceso (el
 *   archivo se queda, sin compartir, para reutilizarlo).
 */
var CARPETA_INFORMES_PDF = 'Informes del alumnado (PDF)';
/* Tiempo máximo generando PDF en una llamada (lo que quede, en la siguiente) */
var LIMITE_PDF_MS = 270000;

/** La carpeta de los PDF; la crea la primera vez. Comprueba que no está compartida con nadie (ni con el dominio). */
function carpetaInformesPdf_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ID_CARPETA_INFORMES_PDF'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) {
    f = DriveApp.getFolderById(CARPETA_DRIVE).createFolder(CARPETA_INFORMES_PDF);
    p.setProperty('ID_CARPETA_INFORMES_PDF', f.getId());
  }
  if (f.getSharingAccess() !== DriveApp.Access.PRIVATE) {
    try { f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { /* se comprueba abajo */ }
  }
  var otros = otrosPermisos_(f, f.getEditors()).concat(otrosPermisos_(f, f.getViewers()));
  if (f.getSharingAccess() !== DriveApp.Access.PRIVATE || otros.length) {
    throw new Error('La carpeta «' + CARPETA_INFORMES_PDF + '» de Drive está compartida' + (otros.length ? ' con ' + otros.length + ' cuenta(s)' : ' con el dominio o por enlace') +
      ': sus permisos pasarían a los informes. Déjala sin compartir y vuelve a intentarlo.');
  }
  return f;
}

/**
 * Cuentas de confianza: las que ya pueden abrir el libro de datos del aula (por ejemplo, porque la carpeta del instituto
 * está compartida con otra cuenta del docente). Ya ven todos los datos, así que un PDF que herede su permiso no enseña
 * nada nuevo. Se calcula una vez por ejecución.
 */
var CUENTAS_CONFIANZA_ = null;
function cuentasConfianza_() {
  if (CUENTAS_CONFIANZA_) return CUENTAS_CONFIANZA_;
  var l = [];
  try {
    var id = PropertiesService.getScriptProperties().getProperty(PROPIEDAD_LIBRO), f = id ? DriveApp.getFileById(id) : null;
    if (f && f.getEditors) l = f.getEditors().concat(f.getViewers()).map(function (u) { return String(u.getEmail() || '').toLowerCase(); }).filter(String);
  } catch (e) { l = []; }
  return (CUENTAS_CONFIANZA_ = l);
}

/**
 * Correos (en minúsculas) de una lista de usuarios de Drive, sin el propietario, la cuenta que ejecuta la app ni las
 * cuentas de confianza (cuentasConfianza_), salvo «mantener» (el alumno del PDF, que tiene que seguir en la lista).
 */
function otrosPermisos_(item, usuarios, mantener) {
  mantener = String(mantener || '').toLowerCase();
  var fuera = [Session.getEffectiveUser().getEmail()].concat(cuentasConfianza_().filter(function (c) { return c !== mantener; }));
  try { var o = item.getOwner(); if (o) fuera.push(o.getEmail()); } catch (e) { /* unidad compartida: sin propietario */ }
  fuera = fuera.map(function (c) { return String(c || '').toLowerCase(); });
  return (usuarios || []).map(function (u) { return String(u.getEmail() || '').toLowerCase(); })
    .filter(function (c) { return c && fuera.indexOf(c) < 0; });
}

/**
 * Deja el archivo privado: sin dominio ni enlace, sin más editores que el propietario y con `correo` como único lector
 * (o ninguno si correo es ''). Lo comprueba al final y, si no lo consigue, da error.
 */
function asegurarPermisosPdf_(file, correo) {
  correo = String(correo || '').toLowerCase();
  if (file.getSharingAccess() !== DriveApp.Access.PRIVATE) file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  file.setShareableByEditors(false);
  otrosPermisos_(file, file.getEditors()).forEach(function (c) { file.removeEditor(c); });
  otrosPermisos_(file, file.getViewers(), correo).forEach(function (c) { if (c !== correo) file.removeViewer(c); });
  /* Quien ya puede abrirlo (lector, o editor heredado de la carpeta si es una cuenta de confianza) no se vuelve a añadir */
  var accede = function () {
    return otrosPermisos_(file, file.getViewers(), correo).concat(otrosPermisos_(file, file.getEditors(), correo)).indexOf(correo) >= 0;
  };
  if (correo && !accede()) file.addViewer(correo);
  var sinEl = function (c) { return c !== correo; };
  var ed = otrosPermisos_(file, file.getEditors(), correo).filter(sinEl), vi = otrosPermisos_(file, file.getViewers(), correo).filter(sinEl);
  if (file.getSharingAccess() !== DriveApp.Access.PRIVATE || ed.length || vi.length || (correo && !accede())) {
    throw new Error('No se han podido dejar privados los permisos del PDF.');
  }
}

/** Sustituye el contenido de un archivo de Drive por el blob (misma id, mismo enlace y mismos permisos). */
function actualizarContenidoDrive_(id, blob) {
  var r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(id) + '?uploadType=media&supportsAllDrives=true', {
    method: 'patch', contentType: 'application/pdf', payload: blob.getBytes(), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
  });
  if (r.getResponseCode() >= 300) throw new Error('Drive no ha dejado actualizar el PDF (' + r.getResponseCode() + ').');
}

/** El archivo guardado en INFORMES_PDF si sigue existiendo (y no está en la papelera), o null. */
function archivoPdfGuardado_(id) {
  if (!id) return null;
  try { var f = DriveApp.getFileById(id); return f.isTrashed() ? null : f; } catch (e) { return null; }
}

function escHtml_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function fechaInforme_(iso) {
  var d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return String(iso || '');
  var t = Utilities.formatDate(d, zonaHoraria_(), 'yyyy-MM-dd HH:mm');
  return t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4) + ' ' + t.slice(11, 16);
}

/**
 * HTML del PDF con la plantilla de la tarjeta del aula (informeTareaAlumno de Interfaz.html): mismos apartados, textos
 * y orden. x: un informe de informesDe_; quien: { nombre, grupo }.
 */
function htmlInformePdf_(x, quien) {
  var e = escHtml_, h = [];
  var lista = function (titulo, l) {
    return '<div class="bloque"><b>' + e(titulo) + '</b><ul>' + l.map(function (s) { return '<li>' + e(s) + '</li>'; }).join('') + '</ul></div>';
  };
  h.push('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + e(x.titulo) + '</title><style>',
    'body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#1f2933;margin:24px}',
    'h1{font-size:18px;margin:0 0 2px}h2{font-size:14px;margin:0 0 10px;color:#52606d;font-weight:normal}',
    '.suave{color:#616e7c}.bloque{border-top:1px solid #d9e2ec;padding:8px 0;margin-top:6px}',
    '.crit{margin:8px 0}.fila{display:table;width:100%}.fila span{display:table-cell;vertical-align:top}',
    '.nota{text-align:right;font-size:18px;font-weight:bold;width:60px}ul{margin:4px 0 0;padding-left:20px}small{display:block}',
    '</style></head><body>');
  h.push('<h1>Informe de la tarea «' + e(x.titulo) + '»</h1>');
  h.push('<h2>' + e(quien.nombre) + (quien.grupo ? ' · ' + e(quien.grupo) : '') + ' · Lab: ' + e(x.lab) + ' · revisada el ' + e(fechaInforme_(x.devuelta)) + '</h2>');
  h.push('<p class="suave">Tu profesor ya ha revisado esta tarea. Este informe solo lo ves tú.</p>');
  if (x.medalla) h.push('<p>Tu medalla en el lab: <b>' + e(x.medalla.nombre) + '</b> <span class="suave">(' + e(x.medalla.retos) + ' retos superados o más)</span></p>');
  h.push('<div class="bloque"><b>Tus notas por criterio en esta tarea</b><p class="suave">' + e(x.explica_criterios) + '</p>');
  if (!x.criterios.length) h.push('<p class="suave">Los retos de esta tarea aún no están ligados a ningún criterio.</p>');
  x.criterios.forEach(function (c) {
    var ev = c.evolucion.length ? 'Antes: ' + c.evolucion.map(function (v) { return v.nota + ' («' + v.titulo + '»)'; }).join(' → ') + ' → ahora ' + c.nota +
      (c.tendencia ? ' ' + TENDENCIA_INFORME[c.tendencia] : '') : '';
    h.push('<div class="crit"><div class="fila"><span><b>' + e(c.criterio) + '</b>' + (c.texto ? '<small class="suave">' + e(c.texto) + '</small>' : '') +
      '</span><span class="nota">' + e(c.nota) + '</span></div><ul>' +
      c.retos.map(function (r) { return '<li>Reto ' + e(r.numero) + ' «' + e(r.titulo) + '»: ' + e(r.texto) + '</li>'; }).join('') + '</ul>' +
      (c.calculo ? '<small class="suave">Cálculo: ' + e(c.calculo) + '</small>' : '') + (ev ? '<small>' + e(ev) + '</small>' : '') + '</div>');
  });
  h.push('</div>');
  if (x.bien.length) h.push(lista('Lo que has hecho bien', x.bien));
  h.push(lista('Qué te recomiendo', x.recomendaciones));
  h.push('<div class="bloque"><b>Tu evolución</b><p>' + e(x.evolucion) + '</p></div>');
  h.push('<div class="bloque">Nota de la tarea: <b>' + e(x.nota || '—') + '</b> <span class="suave">(orientativa)</span><p class="suave">' + e(x.aviso_nota) + '</p></div>');
  h.push('</body></html>');
  return h.join('');
}
var TENDENCIA_INFORME = { sube: '↑ sube', baja: '↓ baja', igual: '= igual' };

/** Nombre del archivo: «Informe · <tarea> · <alumno>.pdf» (sin caracteres que Drive o Windows no admiten bien). */
function nombrePdfInforme_(x, nombre) {
  return ('Informe · ' + x.titulo + ' · ' + nombre).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 150) + '.pdf';
}

/**
 * Sincroniza los PDF de una tarea: a cada alumno activo del grupo que ya ve su informe (InformeAlumno.gs) le genera o
 * rehace su PDF (mismo archivo) y lo comparte solo con él; a quien tenía PDF compartido y ya no ve el informe le quita
 * el acceso. Devuelve { generados, retirados, errores, pendientes }. Las llamadas a Drive van fuera del bloqueo.
 * hasta (opcional): instante (ms) a partir del cual no se genera ninguno más (por defecto, LIMITE_PDF_MS desde ahora).
 */
function sincronizarPdfsTarea_(tareaId, hasta) {
  var limitePdf = hasta || Date.now() + LIMITE_PDF_MS, t = leer_('TAREAS').filter(function (x) { return x.tarea_id === tareaId; })[0];
  if (!t) throw new Error('Tarea desconocida.');
  var grupo = (leer_('GRUPOS').filter(function (g) { return g.grupo_id === t.grupo_id; })[0] || {}).nombre || '';
  var alumnos = leer_('ALUMNADO').filter(function (a) { return a.grupo_id === t.grupo_id && a.activo !== 'no' && a.correo; });
  var hechos = {};
  leer_('INFORMES_PDF').forEach(function (r) { if (r.tarea_id === tareaId) hechos[r.alu_id] = r; });
  var visibles = conLecturaGuardada_(function () {
    var m = {};
    alumnos.forEach(function (a) {
      var g = informesDe_([{ alu_id: a.alu_id, grupo_id: a.grupo_id }])[0];
      var x = g && g.informes.filter(function (i) { return i.tarea_id === tareaId; })[0];
      if (x) m[a.alu_id] = x;
    });
    return m;
  });
  var res = { generados: 0, retirados: 0, errores: [], pendientes: 0 }, filas = [];
  /* Si la carpeta está compartida, no se genera ninguno (error para el docente) */
  var carpeta = Object.keys(visibles).length ? carpetaInformesPdf_() : null;
  alumnos.forEach(function (a) {
    var previa = hechos[a.alu_id], x = visibles[a.alu_id];
    if (!x) {
      if (!previa || !previa.compartido) return;
      try {
        var f0 = archivoPdfGuardado_(previa.archivo_id);
        if (f0) asegurarPermisosPdf_(f0, '');
        filas.push({ alu_id: a.alu_id, tarea_id: tareaId, compartido: '' });
        res.retirados++;
      } catch (e) { res.errores.push({ alu_id: a.alu_id, error: String(e && e.message || e) }); }
      return;
    }
    if (Date.now() > limitePdf) { res.pendientes++; return; }
    try {
      var nombre = a.apellidos_nombre || a.nombre || a.correo;
      var pdf = Utilities.newBlob(htmlInformePdf_(x, { nombre: nombre, grupo: grupo }), 'text/html', 'informe.html')
        .getAs('application/pdf').setName(nombrePdfInforme_(x, nombre));
      var f = archivoPdfGuardado_(previa && previa.archivo_id);
      if (f) {
        /* Primero se cierran los permisos (por si alguien los cambió a mano) y luego se cambia el contenido */
        asegurarPermisosPdf_(f, '');
        actualizarContenidoDrive_(f.getId(), pdf);
        if (f.getName() !== pdf.getName()) f.setName(pdf.getName());
      } else {
        f = carpeta.createFile(pdf);
      }
      asegurarPermisosPdf_(f, a.correo);
      var ya = ahora_();
      filas.push({ alu_id: a.alu_id, tarea_id: tareaId, archivo_id: f.getId(), generado: ya, compartido: ya });
      res.generados++;
    } catch (e) { res.errores.push({ alu_id: a.alu_id, error: String(e && e.message || e) }); }
  });
  if (filas.length) conBloqueo_(function () { guardarFilas_('INFORMES_PDF', ['alu_id', 'tarea_id'], filas); });
  return res;
}

/** Docente: genera o rehace los PDF de los informes de una tarea (los que ya ve el alumnado). */
function pdfsInformesTarea(d) {
  exigirDocente_();
  d = d && typeof d === 'object' ? d : {};
  return sincronizarPdfsTarea_(idSeguro_(d.tarea_id));
}

/** Enlaces a los PDF compartidos de unos alumnos: { alu_id: { tarea_id: url } } (solo lee la hoja). */
function enlacesPdfInformes_(alus) {
  var m = {};
  leer_('INFORMES_PDF').forEach(function (r) {
    if (!alus[r.alu_id] || !r.archivo_id || !r.compartido) return;
    (m[r.alu_id] = m[r.alu_id] || {})[r.tarea_id] = 'https://drive.google.com/file/d/' + encodeURIComponent(r.archivo_id) + '/view';
  });
  return m;
}
