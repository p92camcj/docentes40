/* Python básico · Creación Digital. Webapp: el alumnado entra con su cuenta educaand
   y sus retos superados se guardan en la hoja «Python básico · retos (datos)». */

const CARPETA_ = '1iXZYHahZd7banR57wTarpnU_kbVPWMMD';
const DOMINIO_ = 'g.educaand.es';
const RETOS_ = ['hola', 'saludo', 'doble', 'rect', 'par', 'mayor', 'nota', 'cine',
  'contar', 'tabla', 'suma', 'despegue', 'media', 'vocales', 'triangulo', 'fizz'];
const CAB_ = ['correo', 'nombre', 'grupo', 'retos', 'nota', 'sesion1', 'sesion2', 'ultima', 'hechos', 'codigos'];

function doGet() {
  if (!correo_()) return ContentService.createTextOutput('Entra con tu cuenta @' + DOMINIO_ + '.');
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Python básico · Creación Digital')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function correo_() {
  const c = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return c.endsWith('@' + DOMINIO_) ? c : '';
}
function exigirCorreo_() { const c = correo_(); if (!c) throw new Error('Entra con tu cuenta @' + DOMINIO_ + '.'); return c; }

function hoja_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('ID_LIBRO'), libro = null;
  if (id) { try { libro = SpreadsheetApp.openById(id); } catch (e) { libro = null; } }
  if (!libro) {
    libro = SpreadsheetApp.create('Python básico · retos (datos)');
    DriveApp.getFileById(libro.getId()).moveTo(DriveApp.getFolderById(CARPETA_));
    props.setProperty('ID_LIBRO', libro.getId());
  }
  let h = libro.getSheetByName('ALUMNADO');
  if (!h) {
    h = libro.getSheets()[0].setName('ALUMNADO');
    h.getRange(1, 1, 1, CAB_.length).setValues([CAB_]).setFontWeight('bold');
    h.setFrozenRows(1);
    h.getRange('A:J').setNumberFormat('@');
  }
  return h;
}
function fila_(h, correo) {
  const n = h.getLastRow();
  if (n < 2) return 0;
  const col = h.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < col.length; i++) if (col[i][0] === correo) return i + 2;
  return 0;
}
function leerFila_(h, f) {
  if (!f) return { nombre: '', grupo: '', hechos: {}, codigos: {} };
  const v = h.getRange(f, 1, 1, CAB_.length).getValues()[0];
  const json = (x) => { try { return JSON.parse(x) || {}; } catch (e) { return {}; } };
  return { nombre: v[1], grupo: v[2], hechos: json(v[8]), codigos: json(v[9]) };
}
function texto_(x, max) {
  let t = String(x == null ? '' : x).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}
function escribir_(h, f, correo, d) {
  const n = Object.keys(d.hechos).length;
  const s1 = RETOS_.slice(0, 8).filter(id => d.hechos[id]).length;
  const nota = Math.round(n / RETOS_.length * 100) / 10;
  const fila = [correo, d.nombre, d.grupo, String(n), String(nota).replace('.', ','), String(s1), String(n - s1),
    new Date().toISOString(), JSON.stringify(d.hechos), JSON.stringify(d.codigos).slice(0, 45000)];
  if (f) h.getRange(f, 1, 1, fila.length).setValues([fila]);
  else h.appendRow(fila);
}
function conBloqueo_(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(20000);
  try { const r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); }
}

/* ---- Llamadas desde la página ---- */
function estadoPython() {
  const c = exigirCorreo_(), h = hoja_(), d = leerFila_(h, fila_(h, c));
  return { correo: c, alumno: d.nombre ? { nombre: d.nombre, grupo: d.grupo } : null, hechos: d.hechos, codigos: d.codigos };
}
function guardarAlumnoPython(nombre, grupo) {
  const c = exigirCorreo_();
  nombre = texto_(nombre, 50).trim(); grupo = texto_(grupo, 12).trim();
  if (!nombre || !grupo) throw new Error('Faltan el nombre o el grupo.');
  return conBloqueo_(() => {
    const h = hoja_(), f = fila_(h, c), d = leerFila_(h, f);
    d.nombre = nombre; d.grupo = grupo; escribir_(h, f, c, d); return true;
  });
}
function guardarRetoPython(id, codigo) {
  const c = exigirCorreo_();
  id = String(id);
  if (RETOS_.indexOf(id) < 0) throw new Error('Reto desconocido.');
  codigo = String(codigo == null ? '' : codigo).slice(0, 3000);
  return conBloqueo_(() => {
    const h = hoja_(), f = fila_(h, c), d = leerFila_(h, f);
    if (!d.hechos[id]) d.hechos[id] = new Date().toISOString();
    d.codigos[id] = codigo;
    escribir_(h, f, c, d); return true;
  });
}

/* El propietario la ejecuta una vez desde el editor para dar permisos y crear la hoja. */
function instalar() { const h = hoja_(); Logger.log(h.getParent().getUrl()); }
