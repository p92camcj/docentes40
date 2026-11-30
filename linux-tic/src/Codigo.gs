/**
 * Terminal Linux (TIC I) con cuenta educaand.
 * Sirve la misma página que GitHub Pages (Terminal.html, copiada por desplegar.js)
 * y guarda en una hoja del profesor: correo, nombre, grupo y retos superados.
 * Las comprobaciones de los retos se hacen en el navegador; aquí solo se guarda el resultado.
 */
var CARPETA_DRIVE = '1iXZYHahZd7banR57wTarpnU_kbVPWMMD';
var DOMINIO = 'g.educaand.es';
var RETOS_SESION_1 = 8, TOTAL_RETOS = 16;
var CABECERA = ['Correo', 'Nombre', 'Grupo', 'Sesión 1 (de 8)', 'Sesión 2 (de 8)', 'Nota (de 10)', 'Retos superados', 'Primera vez', 'Última vez'];

function doGet() {
  var correo = correo_();
  if (!correo) return ContentService.createTextOutput('Entra con tu cuenta @' + DOMINIO + ' para usar la terminal.');
  return HtmlService.createHtmlOutputFromFile('Terminal')
    .setTitle('Terminal Linux — TIC')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Lo que hay guardado del alumno que entra. */
function aulaEstado() {
  var correo = correo_();
  if (!correo) throw new Error('Sin cuenta del dominio');
  var h = hoja_(), fila = buscar_(h, correo);
  if (!fila) return { correo: correo, nombre: '', grupo: '', hechos: [] };
  var v = h.getRange(fila, 1, 1, CABECERA.length).getValues()[0];
  return { correo: correo, nombre: String(v[1]), grupo: String(v[2]), hechos: aHechos_(v[6]) };
}

/** Guarda nombre, grupo y retos (se suman a los ya guardados: nunca se pierden). */
function aulaGuardar(d) {
  var correo = correo_();
  if (!correo) throw new Error('Sin cuenta del dominio');
  d = d || {};
  var nombre = texto_(d.nombre, 40), grupo = texto_(d.grupo, 12);
  var nuevos = (Array.isArray(d.hechos) ? d.hechos : []).map(Number)
    .filter(function (n) { return n === Math.floor(n) && n >= 0 && n < TOTAL_RETOS; });
  var cerrojo = LockService.getScriptLock();
  cerrojo.waitLock(20000);
  try {
    var h = hoja_(), fila = buscar_(h, correo), ahora = new Date().toISOString(), primera = ahora, hechos = [];
    if (fila) {
      var v = h.getRange(fila, 1, 1, CABECERA.length).getValues()[0];
      hechos = aHechos_(v[6]); primera = v[7] || ahora;
      if (!nombre) nombre = String(v[1]);
      if (!grupo) grupo = String(v[2]);
    } else fila = h.getLastRow() + 1;
    nuevos.forEach(function (n) { if (hechos.indexOf(n) < 0) hechos.push(n); });
    hechos.sort(function (a, b) { return a - b; });
    var s1 = hechos.filter(function (n) { return n < RETOS_SESION_1; }).length, s2 = hechos.length - s1;
    var nota = Math.round(hechos.length / TOTAL_RETOS * 100) / 10;
    var celdas = h.getRange(fila, 1, 1, CABECERA.length);
    celdas.setNumberFormat('@');
    celdas.setValues([[correo, nombre, grupo, String(s1), String(s2), String(nota).replace('.', ','),
      hechos.map(function (n) { return n + 1; }).join(' '), primera, ahora]]);
    SpreadsheetApp.flush();
    return { hechos: hechos };
  } finally {
    cerrojo.releaseLock();
  }
}

function correo_() {
  var c = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return c.slice(-(DOMINIO.length + 1)) === '@' + DOMINIO ? c : '';
}
/** Texto plano, corto y que no empiece como una fórmula. */
function texto_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max).replace(/^[=+\-@]+/, '');
}
function aHechos_(celda) {
  return String(celda || '').split(/\s+/).filter(String).map(function (x) { return Number(x) - 1; })
    .filter(function (n) { return n >= 0 && n < TOTAL_RETOS; });
}
function buscar_(h, correo) {
  var n = h.getLastRow() - 1;
  if (n < 1) return 0;
  var col = h.getRange(2, 1, n, 1).getValues();
  for (var i = 0; i < col.length; i++) if (String(col[i][0]).toLowerCase() === correo) return i + 2;
  return 0;
}
/** La hoja de notas; se crea la primera vez en la carpeta del proyecto. */
function hoja_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ID_HOJA'), libro = null;
  if (id) { try { libro = SpreadsheetApp.openById(id); } catch (e) { libro = null; } }
  if (!libro) {
    var c = LockService.getScriptLock(); c.waitLock(20000);
    try {
      id = p.getProperty('ID_HOJA');
      if (id) libro = SpreadsheetApp.openById(id);
      else {
        libro = SpreadsheetApp.create('Terminal Linux TIC I — notas de los retos');
        DriveApp.getFileById(libro.getId()).moveTo(DriveApp.getFolderById(CARPETA_DRIVE));
        var h0 = libro.getSheets()[0]; h0.setName('Retos');
        h0.getRange(1, 1, 1, CABECERA.length).setValues([CABECERA]).setFontWeight('bold');
        h0.setFrozenRows(1);
        p.setProperty('ID_HOJA', libro.getId());
      }
    } finally { c.releaseLock(); }
  }
  return libro.getSheetByName('Retos') || libro.getSheets()[0];
}

/** Para el propietario: ejecútala una vez desde el editor si quieres autorizar y ver la URL de la hoja. */
function instalar() {
  Logger.log('Hoja de notas: ' + hoja_().getParent().getUrl());
}
