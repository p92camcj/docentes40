#!/usr/bin/env node
/**
 * labs-propios-chromium.js — La página de los labs propios (src/LabPropio.html) en Chrome/Chromium sin interfaz, a tamaño
 * de móvil (360 × 740, táctil), de punta a punta.
 *
 *   node herramientas/labs-propios-chromium.js [ruta de chrome.exe] [carpeta para las capturas]
 *
 * Cada página es la que sirve doGet (?r=LP-…, con su puente) y google.script.run es falso: cada llamada va por DevTools a
 * node, que la ejecuta en el Apps Script simulado de probar.js. Enlace: instrucciones, abre la web en otra pestaña y
 * «Hecho» queda en PROGRESO al recargar. Tarea escrita: preguntas, mínimo de palabras, borrador que sigue en otro
 * dispositivo, envío a PROGRESO y ENTREGAS; el docente la lee en «Capturas y reflexiones» y pone la nota; la alumna la ve
 * corregida y ya no puede cambiarla. No despliega ni toca nada real. Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { entorno, DOCENTE } = require('./probar.js');

const CHROMES = [process.argv[2], process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const CAPTURAS = process.argv[3] || '';
const PUERTO_CDP = 9341;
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
  f('ACTIVIDADES', ['sda_id', 'act'], { sda_id: 'S', act: 'A1', titulo: 'Act', sesiones: '1', criterios: 'C.1.' });
  h.olvidarHoja_('ACTIVIDADES', true);
  const enlace = h.guardarLabPropio({ tipo: 'enlace', titulo: 'Simulador de redes', config: { url: 'https://example.org/una/direccion/bastante/larga/para/que/no/quepa/en/una/linea?x=1',
    instrucciones: 'Abre el simulador.\nMonta una red con <b>dos</b> equipos.' } }).lab.id;
  const escrita = h.guardarLabPropio({ tipo: 'escrita', titulo: 'Redes en casa', descripcion: 'Tarea escrita sobre tu red.', config: {
    enunciado: 'Piensa en la red de tu casa y contesta con tus palabras.', preguntas: ['¿Qué aparatos se conectan?', '¿Para qué sirve el router?'], min_palabras: 5 } }).lab.id;
  h.abrirSesion('G1', h.guardarSesion({ sda_id: 'S', act: 'A1', n: 1, titulo: 'Redes', recursos: [enlace, escrita] }));
  return { h, e, enlace, escrita };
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
  const { h, e, enlace, escrita } = preparar();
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
    let n = 0; const pend = {}, errores = [];
    const cdp = (method, params) => new Promise((ok, ko) => { const k = ++n; pend[k] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
      if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Runtime.bindingCalled' && m.params.name === '__srv') {
        const q = JSON.parse(m.params.payload); let bien = true, v;
        e.activo = quien;
        try { if (falla) { const x = falla; falla = ''; throw new Error(x); } v = h[q.fn].apply(null, q.args); } catch (er) { bien = false; v = er.message; }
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
    const cabe = () => js('(function () { var d = document.documentElement; window.scrollTo(0, d.scrollHeight); var c = Array.prototype.filter.call(document.querySelectorAll("#lab .boton, #lab textarea"), function (x) { return !x.hidden; });' +
      ' var u = c[c.length - 1].getBoundingClientRect(), fijo = document.getElementById("aula-avisar").getBoundingClientRect(); var r = { ancho: d.scrollWidth <= d.clientWidth, ventana: d.clientWidth, dedo: c.every(function (x) { return x.getBoundingClientRect().height >= 44; }), libre: u.bottom <= fijo.top }; window.scrollTo(0, 0); return r; })()');
    const progreso = id => { h.olvidarLecturas_(); return h.progresoDe_('A-AAAA1', id); };
    const entregas = () => { h.olvidarLecturas_(); return h.leer_('ENTREGAS'); };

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

    /* ---- La alumna, ya corregida ---- */
    quien = ANA;
    await movil(true);
    await abrir(escrita, '#r1');
    comprobar('corregida: se ve, no se puede cambiar y no enseña la nota en el lab', (await texto('#estado')).indexOf('✓ Corregida') === 0 && await js('document.getElementById("r0").readOnly && document.getElementById("enviar").getBoundingClientRect().height === 0 && document.documentElement.textContent.indexOf("8,5") < 0'));
    await foto('6-escrita-corregida');
    await abrir('', '#vista .tarjeta');
    comprobar('portada: «✓ Hecho» y «✓ Entregada» en sus labs', await js('(function (t) { return t.indexOf("✓ Hecho") >= 0 && t.indexOf("✓ Entregada") >= 0; })(document.getElementById("vista").textContent)'));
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
