/* Python básico · Creación Digital. Webapp: el alumnado entra con su cuenta educaand
   y sus retos superados se guardan en la hoja «Python básico · retos (datos)». */

const CARPETA_ = '1iXZYHahZd7banR57wTarpnU_kbVPWMMD';
const DOMINIO_ = 'g.educaand.es';
const RETOS_ = ['hola', 'saludo', 'doble', 'rect', 'par', 'mayor', 'nota', 'cine',
  'contar', 'tabla', 'suma', 'despegue', 'media', 'vocales', 'triangulo', 'fizz',
  'clave', 'adivina', 'positivos', 'compra', 'maximo', 'reves', 'frecuencia', 'magico', 'palindromo', 'agenda'];
const CAB_ = ['correo', 'nombre', 'grupo', 'retos', 'nota', 'sesion1', 'sesion2', 'ultima', 'hechos', 'codigos', 'pistas'];
/* Un reto superado con la pista 2 vale 1 - PENALIZACION_ */
const PENALIZACION_ = 0.25;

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
    h.getRange('A:K').setNumberFormat('@');
  }
  if (h.getRange(1, CAB_.length).getValue() !== 'pistas') h.getRange(1, CAB_.length).setValue('pistas').setFontWeight('bold').offset(0, 0, h.getMaxRows(), 1).setNumberFormat('@');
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
  if (!f) return { nombre: '', grupo: '', hechos: {}, codigos: {}, pistas: {} };
  const v = h.getRange(f, 1, 1, CAB_.length).getValues()[0];
  const json = (x) => { try { return JSON.parse(x) || {}; } catch (e) { return {}; } };
  return { nombre: v[1], grupo: v[2], hechos: json(v[8]), codigos: json(v[9]), pistas: json(v[10]) };
}
function texto_(x, max) {
  let t = String(x == null ? '' : x).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}
function escribir_(h, f, correo, d) {
  const n = Object.keys(d.hechos).length;
  const s1 = RETOS_.slice(0, 8).filter(id => d.hechos[id]).length, s2 = RETOS_.slice(8, 16).filter(id => d.hechos[id]).length;
  const puntos = Object.keys(d.hechos).reduce((t, id) => t + (d.pistas && d.pistas[id] && d.pistas[id].pen ? 1 - PENALIZACION_ : 1), 0);
  const nota = Math.round(puntos / RETOS_.length * 100) / 10;
  const fila = [correo, d.nombre, d.grupo, String(n), String(nota).replace('.', ','), String(s1), String(s2),
    new Date().toISOString(), JSON.stringify(d.hechos), JSON.stringify(d.codigos).slice(0, 45000), JSON.stringify(d.pistas || {})];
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
  return { correo: c, alumno: d.nombre ? { nombre: d.nombre, grupo: d.grupo } : null, hechos: d.hechos, codigos: d.codigos, pistas: d.pistas };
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

/* Pista abierta: n = 1 (no resta) o 2 (resta si el reto aún no estaba superado). */
function usarPistaPython(id, n) {
  const c = exigirCorreo_();
  id = String(id); n = Number(n);
  if (RETOS_.indexOf(id) < 0 || (n !== 1 && n !== 2)) throw new Error('Pista no válida.');
  return conBloqueo_(() => {
    const h = hoja_(), f = fila_(h, c), d = leerFila_(h, f), a = d.pistas[id] || { n: 0, pen: false };
    if (n > a.n) d.pistas[id] = { n: n, pen: !!a.pen || (n === 2 && !d.hechos[id]), fecha: new Date().toISOString() };
    escribir_(h, f, c, d); return true;
  });
}

/* El propietario la ejecuta una vez desde el editor para dar permisos y crear la hoja. */
function instalar() { const h = hoja_(); Logger.log(h.getParent().getUrl()); }
