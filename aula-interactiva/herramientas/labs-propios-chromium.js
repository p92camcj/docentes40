#!/usr/bin/env node
/**
 * labs-propios-chromium.js — La página de los labs propios (src/LabPropio.html) en Chrome/Chromium sin interfaz, a tamaño
 * de móvil (360 × 740, táctil), de punta a punta.
 *
 *   node herramientas/labs-propios-chromium.js [ruta de chrome.exe] [carpeta para las capturas] [--parte=labs|recorrido]
 *
 * Sin --parte hace las dos seguidas; cada una vale sola y usa su puerto, así que se pueden lanzar a la vez.
 *
 * Cada página es la que sirve doGet (?r=LP-…, con su puente) y google.script.run es falso: cada llamada va por DevTools a
 * node, que la ejecuta en el Apps Script simulado de probar.js. Enlace: instrucciones, abre la web en otra pestaña y
 * «Hecho» queda en PROGRESO al recargar. Tarea escrita: preguntas, mínimo de palabras, borrador que sigue en otro
 * dispositivo, envío a PROGRESO y ENTREGAS; el docente la lee en «Capturas y reflexiones» y pone la nota; la alumna la ve
 * corregida y ya no puede cambiarla. Test: los tres tipos de pregunta, sin soluciones en la página, borrador, dos intentos,
 * cuáles tiene bien solo al terminar y cuando el docente lo autoriza, y los resultados por pregunta del docente. Al final, el
 * docente crea uno de cada tipo con «✚ Crear lab nuevo», los ve en el cuadro «Labs», los asigna a otra sesión, los edita y borra, y pide un lab a medida (GitHub simulado).
 * Y el recorrido completo seguido: añadir y quitar sesión, crear los tres, asignarlos a varias, reordenar, quitar con aviso,
 * copiar y pedir uno a medida; la alumna los ve en ese orden, hace el test y entrega la tarea escrita. No despliega ni toca nada real. Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { entorno, DOCENTE } = require('./probar.js');

const PARTE = (process.argv.find(a => a.indexOf('--parte=') === 0) || '').slice(8); /* labs | recorrido | vacío: las dos */
if (PARTE && ['labs', 'recorrido'].indexOf(PARTE) < 0) throw new Error('--parte=labs o --parte=recorrido');
const ARGS = process.argv.slice(2).filter(a => a.indexOf('--') !== 0);
const CHROMES = [ARGS[0], process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const CAPTURAS = ARGS[1] || '';
const PUERTO_CDP = PARTE === 'recorrido' ? 9342 : 9341;
const ANA = 'ana@g.educaand.es';
const esperar = ms => new Promise(r => setTimeout(r, ms));
const json = async (url, op) => (await fetch(url, op)).json();

function preparar() {
  const { ctx: h, est: e } = entorno();
  h.doGet({ parameter: {} });
  const f = (hoja, claves, o) => h.guardarFila_(hoja, claves, o);
  f('GRUPOS', ['grupo_id'], { grupo_id: 'G1', nombre: 'TIC', es_taller: 'no' });
  f('ALUMNADO', ['alu_id'], { alu_id: 'A-AAAA1', grupo_id: 'G1', correo: ANA, nombre: 'Ana', activo: 'sí' });
  f('SDA', ['sda_id'], { sda_id: 'S', titulo: 'SdA', criterios: '' });
  f('ACTIVIDADES', ['sda_id', 'act'], { sda_id: 'S', act: 'A1', titulo: 'Act', sesiones: '2', criterios: 'C.1.' });
  h.olvidarHoja_('ACTIVIDADES', true);
  const enlace = h.guardarLabPropio({ tipo: 'enlace', titulo: 'Simulador de redes', config: { url: 'https://example.org/una/direccion/bastante/larga/para/que/no/quepa/en/una/linea?x=1',
    instrucciones: 'Abre el simulador.\nMonta una red con <b>dos</b> equipos.' } }).lab.id;
  const escrita = h.guardarLabPropio({ tipo: 'escrita', titulo: 'Redes en casa', descripcion: 'Tarea escrita sobre tu red.', config: {
    enunciado: 'Piensa en la red de tu casa y contesta con tus palabras.', preguntas: ['¿Qué aparatos se conectan?', '¿Para qué sirve el router?'], min_palabras: 5 } }).lab.id;
  const test = h.guardarLabPropio({ tipo: 'test', titulo: 'Test de redes', config: { instrucciones: 'Lee bien cada pregunta.', preguntas: [
    { tipo: 'unica', enunciado: '¿Qué etiqueta pone <b>negrita</b>?', opciones: ['<b>', '<i>', 'Una opción larguísima que no cabe en una sola línea de un móvil pequeño y tiene que partirse'], correcta: 0, explicacion: 'SECRETO' },
    { tipo: 'varias', enunciado: '¿Cuáles son navegadores?', opciones: ['Firefox', 'Word', 'Chrome'], correctas: [0, 2], explicacion: 'SECRETO' },
    { tipo: 'vf', enunciado: 'Un router une redes.', correcta: true, explicacion: 'SECRETO' }] } }).lab.id;
  h.abrirSesion('G1', h.guardarSesion({ sda_id: 'S', act: 'A1', n: 1, titulo: 'Redes', recursos: [enlace, escrita, test] }));
  return { h, e, enlace, escrita, test };
}

const FALSO = [
  'window.__llamadas = []; window.__pend = {}; window.__n = 0;',
  'function corredorFalso(ok, ko) { return new Proxy({}, { get: function (_, p) {',
  '  if (p === "withSuccessHandler") return function (f) { return corredorFalso(f, ko); };',
  '  if (p === "withFailureHandler") return function (f) { return corredorFalso(ok, f); };',
  '  return function () { var id = ++window.__n; window.__pend[id] = { ok: ok, ko: ko }; window.__llamadas.push(p);',
  '    window.__srv(JSON.stringify({ id: id, fn: p, args: Array.prototype.slice.call(arguments) })); }; } }); }',
  'window.__resp = function (id, bien, v) { var x = window.__pend[id]; delete window.__pend[id];',
  '  if (bien) { if (x.ok) x.ok(v); } else if (x.ko) x.ko(new Error(v)); };',
  'window.google = { script: { run: corredorFalso() } };'
].join('\n');

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  const { h, e, enlace, escrita, test } = preparar();
  let quien = ANA, falla = '';
  const servidor = http.createServer((req, res) => {
    const r = new URL(req.url, 'http://x').searchParams.get('r');
    e.activo = quien;
    const p = req.url.indexOf('/aula') === 0 ? h.doGet({ parameter: r ? { r } : {} }) : { texto: '' };
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    /* Apps Script añade el viewport con addMetaTag */
    res.end(p.html ? p.html.replace(/<head[^>]*>/i, m => m + '<meta name="viewport" content="width=device-width, initial-scale=1"><script>' + FALSO + '</script>') : p.texto);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/aula';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'labs-propios-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (!ok && detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
  try {
    const cdpUrl = 'http://127.0.0.1:' + PUERTO_CDP + '/json/';
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json(cdpUrl + 'list'); } catch (er) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    const t = await json(cdpUrl + 'new?about:blank', { method: 'PUT' });
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    let n = 0, responder = true; /* a los confirm() */ const pend = {}, errores = [], dialogos = [];
    const cdp = (method, params) => new Promise((ok, ko) => { const k = ++n; pend[k] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
      if (m.method === 'Page.javascriptDialogOpening') { dialogos.push(m.params.message); cdp('Page.handleJavaScriptDialog', { accept: responder }); }
      if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Runtime.bindingCalled' && m.params.name === '__srv') {
        const q = JSON.parse(m.params.payload); let bien = true, v;
        e.activo = quien;
        try { /* solo en los guardados del lab: que no se lo lleve otra llamada del puente */ if (falla && q.fn === 'aulaRecurso') { const x = falla; falla = ''; throw new Error(x); } v = h[q.fn].apply(null, q.args); } catch (er) { bien = false; v = er.message; }
        if (v === undefined) v = null;
        setTimeout(() => js('window.__resp(' + q.id + ', ' + bien + ', ' + JSON.stringify(v) + ')').catch(() => {}), 10);
      }
    };
    await cdp('Runtime.enable'); await cdp('Page.enable');
    await cdp('Runtime.addBinding', { name: '__srv' });
    const movil = async si => {
      await cdp('Emulation.setDeviceMetricsOverride', si ? { width: 360, height: 740, deviceScaleFactor: 2, mobile: true } : { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      await cdp('Emulation.setTouchEmulationEnabled', { enabled: si });
    };
    const hasta = async (expr, ms) => { for (let i = 0; i < (ms || 5000) / 100; i++) { if (await js(expr).catch(() => false)) return true; await esperar(100); } return false; };
    let visita = 0;
    const abrir = async (r, listo) => { const v = ++visita; await cdp('Page.navigate', { url: url + '?v=' + v + (r ? '&r=' + r : '') }); return hasta('location.search.indexOf("?v=' + v + '") === 0 && !!document.querySelector(' + JSON.stringify(listo) + ')'); };
    const foto = async nombre => { if (!CAPTURAS) return; const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(CAPTURAS, { recursive: true }); fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), Buffer.from(r.data, 'base64')); };
    /* Toque real en el centro del elemento, tras llevarlo a la vista */
    const tocar = async sel => {
      const p = await js('(function () { var e = document.querySelector(' + JSON.stringify(sel) + '); e.scrollIntoView({ block: "center" }); var r = e.getBoundingClientRect(); var x = r.left + r.width / 2, y = r.top + r.height / 2; return { x: x, y: y, libre: e.contains(document.elementFromPoint(x, y)) }; })()');
      if (!p.libre) throw new Error(sel + ' está tapado');
      await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
      await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const escribir = async (i, txt) => { await js('(function (a) { a.focus(); a.select(); })(document.getElementById("r' + i + '"))'); await cdp('Input.insertText', { text: txt }); };
    const texto = sel => js('(document.querySelector(' + JSON.stringify(sel) + ') || {}).textContent');
    /* Nada se sale por los lados, los controles tienen tamaño de dedo y el último no queda bajo los botones fijos del puente */
    const cabe = () => js('(function () { var d = document.documentElement; window.scrollTo(0, d.scrollHeight); var c = Array.prototype.filter.call(document.querySelectorAll("#lab .boton, #lab textarea, #lab .opcion"), function (x) { return !x.hidden; });' +
      ' var u = c[c.length - 1].getBoundingClientRect(), fijo = document.getElementById("aula-avisar").getBoundingClientRect(); var r = { ancho: d.scrollWidth <= d.clientWidth, ventana: d.clientWidth, dedo: c.every(function (x) { return x.getBoundingClientRect().height >= 44; }), libre: u.bottom <= fijo.top }; window.scrollTo(0, 0); return r; })()');
    const progreso = id => { h.olvidarLecturas_(); return h.progresoDe_('A-AAAA1', id); };
    const entregas = () => { h.olvidarLecturas_(); return h.leer_('ENTREGAS'); };

    /* Ayudas del panel docente */
    const irASda = async k => { await abrir('', '#menu button'); await js('PESTANA = "sda"; recargar()'); return hasta('document.querySelectorAll(".sesion").length === ' + (k || 2) + ' &&!!document.querySelector(".tarjeta-labs .lab-usos")'); };
    const pulsar = sel => js('document.querySelector(' + JSON.stringify(sel) + ').click()');
    const poner = async (sel, txt) => { await js('(function (a) { a.focus(); a.select(); })(document.querySelector(' + JSON.stringify(sel) + '))'); await cdp('Input.insertText', { text: txt }); };
    const sinVentana = '!document.querySelector(".modal-fondo")';
    const recursosDe = k => { h.olvidarLecturas_(); const s = h.leer_('SESIONES').filter(x => x.n === String(k))[0]; return s ? s.recursos.split(',').filter(Boolean) : []; };
    const propios = () => { h.olvidarLecturas_(); return h.leer_('LABS_PROPIOS'); };
    const porTitulo = tit => (propios().filter(x => x.titulo === tit)[0] || {}).id;
    const fichasDe = i => js('Array.prototype.map.call(document.querySelectorAll(".sesion")[' + i + '].querySelectorAll(".ficha"), function (x) { return x.dataset.lab; })');
    const abrirCrear = async (i, tipo) => { await js('document.querySelectorAll(".sesion")[' + i + '].querySelector(".anadir-lab").click()'); await pulsar('.crear-lab-nuevo'); await pulsar('[data-tipo=' + tipo + ']'); };
    const crear = async () => { await pulsar('.guardar-lab'); return hasta(sinVentana); };
    const deP = (i, sel) => 'document.querySelectorAll(".pregunta-test")[' + i + '].querySelectorAll(' + JSON.stringify(sel) + ')';
    const escribirEn = async (expr, txt) => { await js('(function (a) { a.focus(); a.select(); })(' + expr + ')'); await cdp('Input.insertText', { text: txt }); };
    const tipoP = (i, v) => js('(function (s) { s.value = "' + v + '"; s.dispatchEvent(new Event("change")); })(' + deP(i, 'select') + '[0])');
    const enVista = id => '.tarjeta-labs .lab-usos[data-lab=' + id + ']';
    const abrirPedir = async i => { await js('document.querySelectorAll(".sesion")[' + i + '].querySelector(".anadir-lab").click()'); await pulsar('.pedir-lab'); };

    if (PARTE !== 'recorrido') {
    /* ---- Enlace ---- */
    await movil(true);
    await abrir(enlace, '#hecho');
    await foto('1-enlace');
    comprobar('enlace: título e instrucciones tal cual, sin interpretar el HTML', await texto('h1') === 'Simulador de redes' && (await texto('.texto')).indexOf('red con <b>dos</b> equipos') > 0);
    let c = await cabe();
    comprobar('enlace: cabe en 360 px, botones de 44 px o más y nada tapado', c.ancho && c.ventana === 360 && c.dedo && c.libre, c);
    await tocar('#abrir');
    let otra = null;
    for (let i = 0; i < 30 && !otra; i++) { otra = (await json(cdpUrl + 'list')).filter(x => x.type === 'page' && x.id !== t.id && x.url.indexOf('example.org/una/') >= 0)[0]; if (!otra) await esperar(100); }
    comprobar('enlace: abre la web en otra pestaña y el lab se queda', !!otra && await js('!!document.getElementById("hecho")'));
    if (otra) await fetch(cdpUrl + 'close/' + otra.id);
    await fetch(cdpUrl + 'activate/' + t.id);
    comprobar('enlace: abrirla no la marca como hecha', !progreso(enlace));
    falla = 'El aula está muy ocupada';
    await tocar('#hecho');
    await hasta('document.getElementById("mensaje").className === "error"');
    comprobar('enlace: si el guardado falla, lo dice y deja repetir', (await texto('#mensaje')).indexOf('muy ocupada') >= 0 && await js('!document.getElementById("hecho").disabled') && !progreso(enlace));
    await tocar('#hecho');
    await hasta('document.getElementById("hecho").hidden');
    comprobar('enlace: «Hecho» queda en PROGRESO', !!JSON.parse(progreso(enlace).datos_json).hecho && (await texto('#estado')).indexOf('✓ Hecho') === 0);
    await abrir(enlace, '#hecho');
    comprobar('enlace: al volver a entrar sigue hecho, sin el botón y con el enlace', await js('document.getElementById("hecho").getBoundingClientRect().height === 0 && !!document.getElementById("abrir").href') && (await texto('#estado')).indexOf('✓ Hecho') === 0);
    await foto('2-enlace-hecho');

    /* ---- Tarea escrita ---- */
    await abrir(escrita, '#r1');
    comprobar('escrita: enunciado, las dos preguntas y el mínimo', (await texto('#lab')).indexOf('Piensa en la red de tu casa') > 0 && (await texto('label[for=r1]')) === '2. ¿Para qué sirve el router?' && (await texto('#c0')) === '0 palabras de 5 como mínimo');
    c = await cabe();
    comprobar('escrita: cabe en 360 px, controles de 44 px o más y nada tapado', c.ancho && c.dedo && c.libre, c);
    const R0 = 'El móvil, la tele y dos portátiles.', R1 = 'Conecta mi casa con Internet.\n<i>Y reparte el wifi.</i>';
    await escribir(0, R0); await escribir(1, 'Da internet');
    await foto('3-escrita');
    comprobar('escrita: cuenta las palabras de cada respuesta', (await texto('#c0')) === '7 palabras de 5 como mínimo ✓' && (await texto('#c1')) === '2 palabras de 5 como mínimo');
    await tocar('#enviar');
    comprobar('escrita: por debajo del mínimo no se envía y lleva a la que falta', (await texto('#mensaje')) === 'Escribe al menos 5 palabras en cada respuesta.' && await js('document.activeElement.id === "r1"') && !entregas().length);
    await hasta('window.__llamadas.indexOf("aulaGuardarLocal") >= 0', 6000);
    await js('localStorage.clear()');
    await abrir(escrita, '#r1');
    comprobar('escrita: el borrador sigue en otro dispositivo (navegador vacío)', await js('document.getElementById("r0").value') === R0 && await js('document.getElementById("r1").value') === 'Da internet');
    await escribir(1, R1);
    await tocar('#enviar');
    await hasta('document.getElementById("estado").textContent.indexOf("Entregada") === 0');
    let ent = entregas()[0] || {};
    comprobar('escrita: en PROGRESO y una entrega pendiente en ENTREGAS', JSON.stringify(JSON.parse(progreso(escrita).datos_json).escrita.respuestas) === JSON.stringify([R0, R1]) && entregas().length === 1 && ent.estado === 'pendiente' && ent.grupo_id === 'G1', ent);
    await foto('4-escrita-entregada');
    await hasta('window.__llamadas.indexOf("aulaGuardarLocal") >= 0', 6000);
    comprobar('escrita: al enviar se borra el borrador, también en el servidor', progreso(escrita).local_json === '{}', progreso(escrita).local_json);
    await abrir(escrita, '#r1');
    comprobar('escrita: al volver, lo enviado y «Volver a enviar»', await js('document.getElementById("r1").value') === R1 && (await texto('#enviar')) === 'Volver a enviar');

    /* ---- Test ---- */
    const marcadas = () => js('Array.prototype.filter.call(document.querySelectorAll("#lab input"), function (x) { return x.checked; }).map(function (x) { return x.id; }).join()');
    const nadaFiltrado = async () => { const t = await js('document.documentElement.outerHTML + JSON.stringify(window.__aulaLab)'); return !/SECRETO|"correctas?"|"explicacion"/.test(t); };
    await abrir(test, '#p2o1');
    await foto('7-test');
    comprobar('test: instrucciones, enunciado tal cual y verdadero/falso', (await texto('#lab')).indexOf('Lee bien cada pregunta.') > 0 && (await texto('#p0 legend')) === '1. ¿Qué etiqueta pone <b>negrita</b>?' && (await texto('#p2')).indexOf('VerdaderoFalso') > 0 && (await texto('#intento')) === 'Intento 1 de 2. Cuenta el mejor.');
    comprobar('test: ni soluciones ni explicaciones en la página', await nadaFiltrado());
    c = await cabe();
    comprobar('test: cabe en 360 px, opciones de 44 px o más y nada tapado', c.ancho && c.dedo && c.libre, c);
    await tocar('label:has(#p0o1)'); await tocar('label:has(#p0o0)'); await tocar('label:has(#p1o0)');
    comprobar('test: una sola en la de opción única', (await marcadas()) === 'p0o0,p1o0', await marcadas());
    await tocar('#enviar');
    comprobar('test: sin contestarlas todas no se envía y lleva a la que falta', (await texto('#mensaje')) === 'Te falta una pregunta por contestar.' && await js('document.activeElement.id') === 'p2o0' && !(progreso(test) || {}).nota);
    await hasta('window.__llamadas.indexOf("aulaGuardarLocal") >= 0', 6000);
    await js('localStorage.clear()');
    await abrir(test, '#p2o1');
    comprobar('test: el borrador sigue en otro dispositivo', (await marcadas()) === 'p0o0,p1o0', await marcadas());
    await tocar('label:has(#p2o0)');
    falla = 'El aula está muy ocupada';
    await tocar('#enviar');
    await hasta('document.getElementById("mensaje").className === "error"');
    comprobar('test: si el envío falla, lo dice, conserva las respuestas y no gasta intento', (await marcadas()) === 'p0o0,p1o0,p2o0' && await js('!document.getElementById("enviar").disabled && !document.getElementById("p0o0").disabled') && !progreso(test).nota);
    await tocar('#enviar');
    await hasta('document.getElementById("estado").textContent.indexOf("Has tenido") === 0');
    await foto('8-test-intento');
    comprobar('test: tras el primer intento dice cuántas, no cuáles', (await texto('#estado')).indexOf('Has tenido 2 de 3 aciertosTe queda 1 intento') === 0 && await js('Array.prototype.every.call(document.querySelectorAll(".resultado"), function (x) { return x.hidden; })') && progreso(test).nota === '6,7' && progreso(test).retos === '2', await texto('#estado'));
    await tocar('#enviar');
    comprobar('test: sin cambiar nada no gasta el segundo intento', (await texto('#mensaje')).indexOf('No has cambiado nada') === 0 && JSON.parse(progreso(test).datos_json).test.usados === 1);
    await tocar('label:has(#p2o1)');
    await tocar('#enviar');
    await hasta('document.getElementById("estado").textContent.indexOf("✓ Test terminado") === 0');
    comprobar('test: al terminar, su mejor intento, sin decir cuáles hasta que el docente lo autorice', (await texto('#estado')).indexOf('✓ Test terminado: 2 de 3 aciertos') === 0 && (await marcadas()) === 'p0o0,p1o0,p2o0' &&
      (await texto('#estado')).indexOf('Cuando tu profesor lo autorice') > 0 && await js('Array.prototype.every.call(document.querySelectorAll(".resultado"), function (x) { return x.hidden && !x.textContent; }) && window.__aulaLab.test.detalle === null') && progreso(test).nota === '6,7');
    await abrir(test, '#p2o1');
    await foto('9-test-terminado');
    comprobar('test: al volver sigue terminado, sin botón y sin filtrar nada', await js('document.getElementById("enviar").getBoundingClientRect().height === 0 && document.getElementById("p0o0").disabled') && (await nadaFiltrado()) && (await texto('#estado')).indexOf('✓ Test terminado') === 0 && await js('window.__aulaLab.test.detalle.bien === null'));

    /* ---- El docente: la lee en «Capturas y reflexiones» y pone la nota ---- */
    quien = DOCENTE;
    await movil(false);
    await abrir('', '#menu button');
    await js('PESTANA = "capturas"; recargar()');
    await hasta('!!document.querySelector(".tipo-capturas input[type=number]")');
    const tarjeta = await js('document.querySelector(".tipo-capturas").textContent');
    comprobar('docente: sale como tarea escrita, con preguntas y respuestas', ['📝 Tarea escrita · Redes en casa', '1 pendiente', 'Ana', '1. ¿Qué aparatos se conectan?', R0, R1].every(x => tarjeta.indexOf(x) >= 0), tarjeta);
    await foto('5-docente');
    await js('document.querySelector(".tipo-capturas input[type=number]").focus()');
    await cdp('Input.insertText', { text: '8.5' });
    await js('document.querySelector(".tipo-capturas .boton.principal").click()');
    await hasta('document.querySelector(".tipo-capturas").textContent.indexOf("Completado · nota 8,5") >= 0');
    ent = entregas()[0];
    comprobar('docente: la nota queda en ENTREGAS y PROGRESO', ent.estado === 'completado' && ent.nota === '8,5' && progreso(escrita).nota === '8,5', ent);
    await js('PESTANA = "progreso"; GRUPO_SEL = "G1"; recargar()');
    const enProgreso = await hasta('(function (t) { return t.indexOf("✓ hecho") >= 0 && t.indexOf("nota 8,5") >= 0; })(document.getElementById("vista").textContent)');
    comprobar('docente: en Progreso, «✓ hecho» en el enlace y la nota en la escrita', enProgreso);

    await js('document.querySelector(".resultados-test summary").click()');
    await hasta('!!document.querySelector(".resultados-test table")');
    const res = await texto('.resultados-test');
    comprobar('docente: resultados del test por pregunta y por alumno', ['Lo han hecho 1 de 1', '2 intentos, cuenta el mejor', '2. ¿Cuáles son navegadores?0 de 1 bien (0 %)', '✓ Firefox — 1 vez', '✓ Chrome — 0 veces', 'Explicación: SECRETO', 'Ana6,72✓✗✓'].every(x => res.indexOf(x) >= 0), res);
    comprobar('docente: de entrada, el grupo solo ve cuántas acierta', res.indexOf('🔒 Este grupo solo ve cuántas acierta') >= 0);
    await js('document.querySelector(".ver-aciertos button").click()');
    await hasta('document.querySelector(".ver-aciertos").textContent.indexOf("👁") === 0');
    comprobar('docente: lo autoriza y puede dejar de mostrarlo', (await texto('.ver-aciertos button')) === 'Dejar de mostrarlo');
    await js('document.querySelector(".resultados-test").scrollIntoView()');
    await foto('10-docente-test');

    /* ---- La alumna, ya corregida ---- */
    quien = ANA;
    await movil(true);
    await abrir(escrita, '#r1');
    comprobar('corregida: se ve, no se puede cambiar y no enseña la nota en el lab', (await texto('#estado')).indexOf('✓ Corregida') === 0 && await js('document.getElementById("r0").readOnly && document.getElementById("enviar").getBoundingClientRect().height === 0 && document.documentElement.textContent.indexOf("8,5") < 0'));
    await foto('6-escrita-corregida');
    await abrir(test, '#p2o1');
    comprobar('test: autorizado, ve cuáles tiene bien y mal, sin la correcta', await js('Array.prototype.map.call(document.querySelectorAll(".resultado"), function (x) { return x.textContent; }).join()') === '✓ Bien,✗ Mal,✓ Bien' && (await nadaFiltrado()));
    await foto('11-test-autorizado');
    await abrir('', '#vista .tarjeta');
    comprobar('portada: «✓ Hecho», «✓ Entregada» y los aciertos del test en sus labs', await js('(function (t) { return t.indexOf("✓ Hecho") >= 0 && t.indexOf("✓ Entregada") >= 0 && t.indexOf("Test de redes  · 2 de 3 aciertos✓ Enviado") >= 0; })(document.getElementById("vista").textContent)'));

    /* ---- El docente crea un lab de cada tipo desde una sesión, los asigna a otra, los edita y los borra ---- */
    quien = DOCENTE;
    await movil(false);
    comprobar('crear: el panel tiene dos sesiones', await irASda());
    await abrirCrear(1, 'enlace');
    comprobar('crear: la segunda sesión no está abierta: sin aviso', !(await js('!!document.querySelector(".aviso-sesion-abierta")')));
    await poner('[data-campo=titulo]', 'Mapa de cables');
    await poner('[data-campo=url]', 'example.org');
    const antesDeCrear = propios().length;
    await pulsar('.guardar-lab');
    await hasta('!!document.querySelector(".errores-lab li")');
    comprobar('crear: con un dato mal no crea nada, dice qué es y no se pierde lo escrito', (await texto('.errores-lab')).indexOf('Enlace: ') > 0 && propios().length === antesDeCrear && await js('document.querySelector("[data-campo=titulo]").value') === 'Mapa de cables', await texto('.errores-lab'));
    dialogos.length = 0; responder = false;
    await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    comprobar('crear: cerrar con algo escrito pregunta antes, y se puede seguir', dialogos.length === 1 && !(await js(sinVentana)), dialogos);
    responder = true;
    await poner('[data-campo=url]', 'https://example.org/cables');
    await foto('12-crear-enlace');
    comprobar('crear enlace: se guarda y se cierra', await crear());
    const L1 = porTitulo('Mapa de cables');
    comprobar('crear enlace: asignado a esa sesión, en el servidor y en su fila', !!L1 && recursosDe(2).join() === L1 && (await fichasDe(1)).join() === L1, [L1, recursosDe(2)]);

    await abrirCrear(1, 'escrita');
    await poner('[data-campo=titulo]', 'Diario de red');
    await poner('[data-campo=enunciado]', 'Cuenta qué has hecho.');
    await pulsar('.mas-pregunta'); await cdp('Input.insertText', { text: '¿Qué ha fallado?' });
    await foto('13-crear-escrita');
    await crear();
    const L2 = porTitulo('Diario de red');
    comprobar('crear tarea escrita: con su pregunta y detrás del enlace', recursosDe(2).join() === [L1, L2].join() && h.configLabPropio_(L2).preguntas.join() === '¿Qué ha fallado?', recursosDe(2));

    /* El test, en la sesión que está abierta: una pregunta de cada tipo */
    await abrirCrear(0, 'test');
    comprobar('crear test: avisa de que la sesión está abierta', (await texto('.aviso-sesion-abierta')).indexOf('abierta en TIC') > 0);
    await poner('[data-campo=titulo]', 'Test de cables');
    await escribirEn(deP(0, 'textarea') + '[0]', '¿Cuál lleva <b>luz</b>?');
    for (const [j, t] of [[0, 'Cobre'], [1, 'Fibra'], [2, 'Coaxial']]) await escribirEn(deP(0, '.opcion-test input[type=text]') + '[' + j + ']', t);
    await js(deP(0, 'input[type=radio]') + '[1].click()');
    await pulsar('.mas-pregunta');
    await tipoP(1, 'varias');
    await escribirEn(deP(1, 'textarea') + '[0]', '¿Cuáles son de par trenzado?');
    await js(deP(1, '.mas-opcion') + '[0].click()');
    for (const [j, t] of [[0, 'UTP'], [1, 'Fibra'], [2, 'STP'], [3, 'Sobra']]) await escribirEn(deP(1, '.opcion-test input[type=text]') + '[' + j + ']', t);
    await js(deP(1, 'input[type=checkbox]') + '[0].click(); ' + deP(1, 'input[type=checkbox]') + '[2].click(); ' + deP(1, '.opcion-test button') + '[3].click()');
    await pulsar('.mas-pregunta');
    await tipoP(2, 'vf');
    await escribirEn(deP(2, 'textarea') + '[0]', 'El wifi usa cable.');
    await pulsar('.guardar-lab');
    await hasta('!!document.querySelector(".errores-lab li")');
    comprobar('crear test: sin marcar la correcta lo dice', (await texto('.errores-lab')).indexOf('Pregunta 3 › correcta: marca si es verdadero o falso') > 0, await texto('.errores-lab'));
    await js(deP(2, 'input[type=radio]') + '[1].click()');
    await js('document.querySelector(".formulario-lab").scrollTop = 250');
    await foto('14-crear-test');
    await crear();
    const L3 = porTitulo('Test de cables');
    comprobar('crear test: preguntas, opciones y correctas tal como se han marcado', JSON.stringify(h.configLabPropio_(L3).preguntas.map(q => [q.tipo, q.opciones, q.tipo === 'varias' ? q.correctas : q.correcta])) ===
      JSON.stringify([['unica', ['Cobre', 'Fibra', 'Coaxial'], 1], ['varias', ['UTP', 'Fibra', 'STP'], [0, 2]], ['vf', undefined, false]]), h.configLabPropio_(L3));
    comprobar('crear test: al final de la sesión abierta, sin tocar los demás', recursosDe(1).join() === [enlace, escrita, test, L3].join() && (await fichasDe(0)).join() === recursosDe(1).join());
    comprobar('crear test: la fila dice qué criterio hereda y sale en «Criterios o saberes de cada reto»', (await js('document.querySelectorAll(".sesion")[0].textContent')).indexOf('Test de cables hereda C.1.') > 0 && await hasta('!!document.querySelector("select[aria-label=Lab] option[value=' + L3 + ']")'));

    /* Vista por lab: los tres, con su sesión; asignar el test a la otra */
    comprobar('vista por lab: los tres con su tipo y su sesión', await hasta(JSON.stringify([L1, L2, L3]) + '.every(function (id) { return document.querySelectorAll(".tarjeta-labs .lab-usos[data-lab=" + id + "] .uso-lab").length === 1; })') &&
      (await texto(enVista(L1))).indexOf('🔗 Enlace') > 0 && (await texto(enVista(L2))).indexOf('📝 Tarea escrita') > 0 && (await texto(enVista(L3))).indexOf('✅ Test') > 0);
    comprobar('vista por lab: los del código no se editan ni se borran; uno asignado no se puede borrar', await js('!document.querySelector(".lab-usos[data-lab=linux] .editar-lab, .lab-usos[data-lab=linux] .borrar-lab") && document.querySelector("' + enVista(L1) + ' .borrar-lab").disabled'));
    await js('document.querySelector("' + enVista(L1) + '").scrollIntoView()');
    await foto('15-vista-por-lab');
    for (const [id, k] of [[L1, 1], [L2, 1], [L3, 2]]) {
      await pulsar(enVista(id) + ' .asignar-lab');
      await pulsar('.modal input[data-n="' + k + '"]');
      await hasta('!!document.querySelector(".modal .cambiar-igualmente") || document.querySelector(".modal .estado-asignar").textContent === "✓ Guardado"');
      if (k === 1) await pulsar('.modal .cambiar-igualmente');
      await hasta('document.querySelector(".modal .estado-asignar").textContent === "✓ Guardado"');
      await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    }
    comprobar('vista por lab: cada uno, asignado también a la otra sesión', recursosDe(1).join() === [enlace, escrita, test, L3, L1, L2].join() && recursosDe(2).join() === [L1, L2, L3].join() &&
      (await fichasDe(1)).join() === [L1, L2, L3].join(), [recursosDe(1), recursosDe(2)]);

    /* Editar: el test con respuestas avisa antes y no deja cambiar su estructura */
    await pulsar(enVista(test) + ' .editar-lab');
    comprobar('editar un test con respuestas: avisa antes de abrirlo', await hasta('!!document.querySelector(".aviso-editar")') && (await texto('.aviso-editar')).indexOf('Un alumno ya ha hecho este test.') === 0 && await js(sinVentana));
    await foto('16-aviso-editar');
    await pulsar('.editar-igualmente');
    comprobar('editar un test con respuestas: sin añadir ni quitar, con lo guardado', await hasta('document.querySelectorAll(".pregunta-test").length === 3') && !(await js('!!document.querySelector(".mas-pregunta, .mas-opcion, .quitar-pregunta, .opcion-test button, .pregunta-test select:not(:disabled)")')) &&
      await js(deP(1, 'input[type=checkbox]') + '[2].checked && ' + deP(2, 'input[type=radio]') + '[0].checked'));
    /* Ahora solo vale Firefox, lo que marcó ella: su mejor intento pasa a estar todo bien */
    await js(deP(1, 'input[type=checkbox]') + '[2].click()');
    const notaAntes = progreso(test).nota;
    await crear();
    comprobar('editar un test con respuestas: al guardar se vuelve a corregir', notaAntes === '6,7' && progreso(test).nota === '10', [notaAntes, progreso(test).nota]);
    await hasta('!!document.querySelector("' + enVista(L3) + '")');
    await pulsar(enVista(L3) + ' .editar-lab');
    comprobar('editar un test sin respuestas: se abre directo y se puede cambiar', await hasta('!!document.querySelector(".formulario-lab .mas-pregunta")') && !(await js('!!document.querySelector(".aviso-editar")')));
    await poner('[data-campo=titulo]', 'Test de cableado');
    await js(deP(2, '.quitar-pregunta') + '[0].click()');
    await crear();
    comprobar('editar: el título nuevo llega a las fichas y al cuadro', h.configLabPropio_(L3).preguntas.length === 2 && await hasta('document.querySelector("' + enVista(L3) + '").textContent.indexOf("Test de cableado") === 0') &&
      await js('Array.prototype.every.call(document.querySelectorAll(".ficha[data-lab=' + L3 + ']"), function (x) { return x.textContent.indexOf("Test de cableado") === 0; })'));

    /* Borrar: solo sin sesiones, y pregunta antes */
    h.asignarLabSesiones({ lab: L1, sesiones: [], confirmar: true });
    await irASda();
    dialogos.length = 0;
    await pulsar(enVista(L1) + ' .borrar-lab');
    comprobar('borrar: sin sesiones, pregunta y lo borra del servidor y de la vista', await hasta('!document.querySelector("' + enVista(L1) + '")') && dialogos.length === 1 && !porTitulo('Mapa de cables') && await js('!D.catalogo.some(function (c) { return c.id === "' + L1 + '"; })'), dialogos);

    /* Pedir un lab a medida, con el GitHub simulado de probar.js */
    await abrirPedir(1);
    comprobar('pedir: dice para qué sesión es y avisa de que es público', (await texto('.destino-pedido')) === 'Para: SdA · A1 · sesión 2' && (await texto('.formulario-pedido')).indexOf('no escribas nombres de alumnos') > 0, await texto('.destino-pedido'));
    await poner('[data-campo=practicar]', 'Montar una red con <b>dos</b> routers');
    await poner('[data-campo=curso]', 'TIC I');
    await poner('[data-campo=retos]', 'Dos equipos en la misma red');
    await js('document.querySelector("[data-campo=fecha]").value = "2099-01-15"');
    await foto('17-pedir');
    await pulsar('.enviar-pedido');
    comprobar('pedir: si falla, lo dice y no se pierde lo escrito', await hasta('!!document.querySelector(".formulario-pedido .errores-lab .aviso-def")') && (await texto('.formulario-pedido .errores-lab')).indexOf('GITHUB_TOKEN') > 0 &&
      await js('document.querySelector("[data-campo=practicar]").value') === 'Montar una red con <b>dos</b> routers' && !e.gh.issues.length);
    e.props.GITHUB_TOKEN = 'x';
    await pulsar('.enviar-pedido');
    const enlacePedido = '.pedido-lab[data-issue="1"] a';
    comprobar('pedir: crea la issue y la sesión lo enseña como pedido, con su enlace y sin tocar sus labs', await hasta(sinVentana) && e.gh.issues.length === 1 && e.gh.issues[0].labels[0].name === 'lab a medida' &&
      (await texto(enlacePedido)) === 'Montar una red con <b>dos</b> routers (#1)' && await js('document.querySelector(\'' + enlacePedido + '\').href') === 'https://github.com/p92camcj/docentes40/issues/1' && (await fichasDe(1)).join() === recursosDe(2).join());
    await irASda();
    comprobar('pedir: al recargar sigue ahí, solo en su sesión', await js('document.querySelectorAll(".pedido-lab").length === 1 && !!document.querySelectorAll(".sesion")[1].querySelector(".pedido-lab")'));
    await js('document.querySelectorAll(".sesion")[1].scrollIntoView({ block: "center" })');
    await foto('18-pedido');
    dialogos.length = 0;
    await pulsar('.quitar-pedido');
    comprobar('pedir: ✕ pregunta y lo quita; la issue sigue abierta', await hasta('!document.querySelector(".pedido-lab")') && dialogos.length === 1 && e.gh.issues[0].state === 'open');

    /* La alumna abre el test recién creado */
    quien = ANA;
    await movil(true);
    await abrir(L3, '#p1o2');
    comprobar('el alumnado abre el test creado desde el panel, sin soluciones', (await texto('#p0 legend')) === '1. ¿Cuál lleva <b>luz</b>?' && await nadaFiltrado());

    /* ---- Recorrido completo, seguido: el docente prepara las sesiones y la alumna las hace ---- */
    }
    if (PARTE !== 'labs') {
    if (!progreso(escrita)) { e.activo = ANA; h.aulaRecurso(escrita, 'guardarEscrita', [{ respuestas: ['Lo que ya había contestado antes.', 'Reparte la conexión entre todos los aparatos.'] }]); }
    e.props.GITHUB_TOKEN = 'x';
    const issuesAntes = e.gh.issues.length;
    quien = DOCENTE;
    await movil(false);
    await irASda();
    const enFila = (i, sel) => js('document.querySelectorAll(".sesion")[' + i + '].querySelector(' + JSON.stringify(sel) + ').click()');
    const haySesiones = k => hasta('document.querySelectorAll(".sesion").length === ' + k);
    const hastaQue = async f => { for (let i = 0; i < 50; i++) { if (f()) return true; await esperar(100); } return false; };
    const filasSes = () => { h.olvidarLecturas_(); return h.leer_('SESIONES').map(x => x.n).sort().join(); };
    await pulsar('.anadir-sesion'); await haySesiones(3);
    await pulsar('.anadir-sesion');
    const cuatro = await haySesiones(4) && /3,4$/.test(filasSes()); /* la 2, del Generador, no tiene fila hasta que se usa */
    await pulsar('.quitar-sesion');
    comprobar('recorrido: «+ Sesión» dos veces y «Quitar sesión 4», también en el servidor', cuatro && await haySesiones(3) && /3$/.test(filasSes()), filasSes());

    await abrirCrear(2, 'enlace');
    await poner('[data-campo=titulo]', 'Visita al router'); await poner('[data-campo=url]', 'https://example.org/router');
    await crear();
    await abrirCrear(2, 'escrita');
    await poner('[data-campo=titulo]', 'Cuaderno de red'); await poner('[data-campo=enunciado]', 'Explica cómo es tu red.');
    await crear();
    await abrirCrear(2, 'test');
    await poner('[data-campo=titulo]', 'Test del wifi');
    await tipoP(0, 'vf');
    await escribirEn(deP(0, 'textarea') + '[0]', 'El wifi usa cable.');
    await js(deP(0, 'input[type=radio]') + '[1].click()');
    await crear();
    const RE = porTitulo('Visita al router'), RW = porTitulo('Cuaderno de red'), RT = porTitulo('Test del wifi');
    comprobar('recorrido: enlace, tarea escrita y test creados en la sesión nueva', !!(RE && RW && RT) && recursosDe(3).join() === [RE, RW, RT].join(), recursosDe(3));

    for (const id of [RE, RW, RT]) {
      await hasta('!!document.querySelector("' + enVista(id) + ' .asignar-lab")');
      await pulsar(enVista(id) + ' .asignar-lab');
      await pulsar('.modal input[data-n="1"]'); await pulsar('.modal input[data-n="2"]');
      await hasta('!!document.querySelector(".modal .cambiar-igualmente")');
      await pulsar('.modal .cambiar-igualmente');
      await hasta('document.querySelector(".modal .estado-asignar").textContent === "✓ Guardado"');
      await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    }
    comprobar('recorrido: los tres asignados a la vez a las otras dos sesiones', [1, 2].every(k => recursosDe(k).slice(-3).join() === [RE, RW, RT].join()) && recursosDe(3).length === 3, [recursosDe(1), recursosDe(2)]);

    /* Reordenar con ↑ y ↓, sin esperar entre clics: enlace, escrita, test → test, escrita, enlace */
    const NUEVO = [RT, RW, RE];
    await enFila(2, '.ficha[data-lab=' + RE + '] .bajar'); await enFila(2, '.ficha[data-lab=' + RE + '] .bajar'); await enFila(2, '.ficha[data-lab=' + RT + '] .subir');
    comprobar('recorrido: ↑ y ↓ cambian el orden en la fila y en el servidor', (await fichasDe(2)).join() === NUEVO.join() && await hastaQue(() => recursosDe(3).join() === NUEVO.join()), recursosDe(3));
    comprobar('recorrido: el primero no sube y el último no baja', await js('document.querySelectorAll(".sesion")[2].querySelector(".ficha .subir").disabled && document.querySelectorAll(".sesion")[2].querySelector(".ficha:nth-of-type(3) .bajar").disabled'));
    await irASda(3);
    comprobar('recorrido: al recargar sigue el orden nuevo', (await fichasDe(2)).join() === NUEVO.join(), await fichasDe(2));

    /* Quitar un lab con progreso de una sesión abierta */
    const quitarEscrita = '.ficha[data-lab=' + escrita + '] .quitar:not(.subir):not(.bajar)', antesDeQuitar = recursosDe(1).join(), guardado = progreso(escrita).datos_json;
    await enFila(0, quitarEscrita);
    await hasta('!!document.querySelector(".aviso-quitar")');
    const avisoQ = await texto('.aviso-quitar');
    await foto('19-quitar-aviso');
    comprobar('recorrido: quitar un lab usado avisa de quién deja de verlo y de su progreso, sin quitarlo', /Deja de verlo el alumnado de TIC/.test(avisoQ) && /1 alumno tiene progreso/.test(avisoQ) && recursosDe(1).join() === antesDeQuitar, avisoQ);
    await pulsar('.no-quitar');
    comprobar('recorrido: «No quitar» lo deja como estaba', recursosDe(1).join() === antesDeQuitar && (await fichasDe(0)).join() === antesDeQuitar);
    await enFila(0, quitarEscrita);
    await hasta('!!document.querySelector(".quitar-igualmente")');
    await pulsar('.quitar-igualmente');
    comprobar('recorrido: «Quitar igualmente» lo quita y no borra el progreso', await hastaQue(() => recursosDe(1).indexOf(escrita) < 0) && progreso(escrita).datos_json === guardado);

    /* Copiar la sesión 3 a la 1, que está abierta */
    await hasta('document.querySelectorAll(".sesion")[0].textContent.indexOf("✓ Guardado") >= 0');
    const antesDeCopiar = recursosDe(1).join();
    await enFila(2, '.copiar-labs');
    await pulsar('.modal input[data-act=A1][data-n="1"]');
    await pulsar('.modal .copiar-elegidas');
    comprobar('recorrido: copiar a una sesión abierta avisa antes', await hasta('!!document.querySelector(".modal .copiar-igualmente")') && recursosDe(1).join() === antesDeCopiar);
    await foto('20-copiar-aviso');
    await pulsar('.modal .copiar-igualmente');
    comprobar('recorrido: copia los labs en el mismo orden y no toca el título', await hasta(sinVentana) && recursosDe(1).join() === NUEVO.join() && (await fichasDe(0)).join() === NUEVO.join() &&
      await js('document.querySelector(".sesion input[type=text]").value') === 'Redes', recursosDe(1));

    await abrirPedir(0);
    await poner('[data-campo=practicar]', 'Configurar un cortafuegos'); await poner('[data-campo=curso]', 'TIC I');
    await pulsar('.enviar-pedido');
    comprobar('recorrido: lab a medida pedido en la sesión abierta', await hasta(sinVentana) && e.gh.issues.length === issuesAntes + 1 && await js('document.querySelectorAll(".sesion")[0].querySelectorAll(".pedido-lab").length === 1'));
    await js('document.querySelector(".sesion").scrollIntoView({ block: "center" })');
    await foto('21-recorrido-docente');

    /* La alumna: los labs en ese orden, sin el pedido; hace los tres */
    quien = ANA;
    await movil(true);
    await abrir('', '#vista .tarjeta');
    const enPortada = await js('Array.prototype.map.call(document.querySelectorAll("#vista a.boton.principal"), function (a) { return (/[?&]r=([^&]+)/.exec(a.getAttribute("href")) || [])[1]; }).filter(Boolean)');
    comprobar('recorrido: la alumna ve la sesión con los labs en ese orden y no ve el pedido', enPortada.join() === NUEVO.join() && !/Pedido|cortafuegos/.test(await texto('#vista')), enPortada);
    await foto('22-portada-orden');
    await abrir(RT, '#p0o1');
    await tocar('label:has(#p0o1)');
    await tocar('#enviar');
    comprobar('recorrido: hace el test y queda corregido', await hasta('document.getElementById("estado").textContent.indexOf("1 de 1") >= 0') && progreso(RT).nota === '10', await texto('#estado'));
    await abrir(RW, '#r0');
    await escribir(0, 'Un router y tres aparatos conectados por wifi.');
    await tocar('#enviar');
    comprobar('recorrido: entrega la tarea escrita y queda pendiente de corregir', await hasta('document.getElementById("estado").textContent.indexOf("Entregada") === 0') &&
      entregas().filter(x => x.rec_id === RW && x.estado === 'pendiente' && x.grupo_id === 'G1').length === 1, await texto('#estado'));
    await abrir(RE, '#hecho');
    await tocar('#hecho');
    await hasta('document.getElementById("hecho").hidden');
    await abrir('', '#vista .tarjeta');
    const portada = await texto('#vista');
    comprobar('recorrido: la portada los da por hechos', ['✓ Enviado', '✓ Entregada', '✓ Hecho'].every((x, i, l) => portada.indexOf(x) >= 0 && (!i || portada.indexOf(l[i - 1]) < portada.indexOf(x))), portada);

    /* Y al docente le llega */
    quien = DOCENTE;
    await movil(false);
    await abrir('', '#menu button');
    await js('PESTANA = "capturas"; recargar()');
    comprobar('recorrido: el docente tiene la tarea escrita para corregir', await hasta('document.getElementById("vista").textContent.indexOf("Un router y tres aparatos conectados por wifi.") >= 0'));
    }
    comprobar('sin errores de JavaScript', !errores.length, errores);
    try { ws.close(); } catch (er) { /* nada */ }
    const bien = todos.filter(Boolean).length;
    console.log('\n' + bien + '/' + todos.length + ' comprobaciones correctas');
    process.exitCode = bien === todos.length ? 0 : 1;
  } finally {
    nav.kill(); servidor.close();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (er) { /* Chrome aún lo tiene abierto */ }
  }
}

main().catch(er => { console.error(er); process.exit(1); });
