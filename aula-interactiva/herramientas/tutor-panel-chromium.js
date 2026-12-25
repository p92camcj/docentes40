#!/usr/bin/env node
/**
 * tutor-panel-chromium.js — Pestaña «Profesor particular» del panel docente en Chrome/Chromium sin interfaz.
 *
 *   node herramientas/tutor-panel-chromium.js [ruta de chrome.exe] [--capturas=carpeta]
 *
 * Como tutor-chromium.js (la tarjeta del alumno): la página es la de doGet, cada google.script.run se ejecuta en el Apps Script
 * simulado de probar.js y la API de Claude es falsa. A tamaño móvil (360 px) y PC (1280 px): encender y apagar, preguntas, tope,
 * preguntas extra, tabla de gasto, conversaciones con filtros (los textos, solo al abrirlas) y enlace a «Alumnado beta tester».
 * Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { entorno, DOCENTE } = require('./probar.js');

const CAPTURAS = (process.argv.find(a => a.indexOf('--capturas=') === 0) || '').slice(11);
const CHROMES = [process.argv.slice(2).find(a => a.indexOf('--') !== 0), process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PUERTO_CDP = 9343;
const ANA = 'ana@g.educaand.es', BEA = 'bea@g.educaand.es';

const esperar = ms => new Promise(r => setTimeout(r, ms));
async function json(url, op) { const r = await fetch(url, op); return r.json(); }

/* El aula: Ana en TIC (Python) y en CDyPC (Linux), Bea en TIC; las dos con la función habilitada y con conversaciones hechas */
function preparar() {
  const { ctx: h, est: e } = entorno();
  h.doGet({ parameter: {} });
  e.alumnos['774'] = [ANA, BEA]; e.alumnos['775'] = [ANA];
  h.anadirGrupo('774', 'TIC I'); h.anadirGrupo('775', 'CDyPC I');
  [ANA, BEA].forEach(c => h.guardarBeta('tutor', c, true));
  const f = (hoja, claves, filas) => h.conBloqueo_(() => h.guardarFilas_(hoja, claves, filas));
  f('GRUPOS', ['grupo_id'], [{ grupo_id: 'G774', nombre: 'TIC I' }, { grupo_id: 'G775', nombre: 'CDyPC I' }]);
  f('SESIONES', ['ses_id'], [{ ses_id: 'S1', sda_id: 'S', act: 'A1', n: '1', titulo: 'Programar', recursos: 'python' }, { ses_id: 'C1', sda_id: 'C', act: 'A1', n: '1', titulo: 'Terminal', recursos: 'linux' }]);
  f('APERTURAS', ['grupo_id', 'ses_id'], [{ grupo_id: 'G774', ses_id: 'S1', estado: 'abierta' }, { grupo_id: 'G775', ses_id: 'C1', estado: 'abierta' }]);
  h.leer_('ALUMNADO').forEach(a => f('ALUMNADO', ['alu_id'], [{ alu_id: a.alu_id, apellidos_nombre: a.correo === ANA ? 'Pérez de la Fuente, Ana' : 'Gil Soto, Bea' }]));
  e.props.ANTHROPIC_API_KEY = 'CLAVE-INVENTADA';
  h.guardarAjuste_('tutor_activo', 'sí');
  e.claude = () => ({ http: 200, cuerpo: { id: 'msg_1', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Mira **qué tipo** devuelve `input()`.\n\n<img src=x onerror="window.__hackeado=1">\n\n```python\nedad = input()\n```' }], usage: { input_tokens: 3000, output_tokens: 800 } } });
  const duda = (c, d) => { h.olvidarLecturas_(); e.activo = c; try { return h.aulaTutorPreguntar(Object.assign({ lab: 'python', reto: 'doble', pregunta: '¿Por qué sale 55?' }, d)); } finally { e.activo = DOCENTE; h.olvidarLecturas_(); } };
  duda(ANA, { pegado: 'n = input()\nprint(n * 2)' }); duda(ANA, { pregunta: '¿Y <b>ahora</b>?' }); duda(BEA, { pregunta: 'La de Bea' });
  duda(ANA, { lab: 'linux', reto: '2', pregunta: 'De Linux' });
  h.guardarAjuste_('tutor_activo', 'no');
  return { h, e, duda };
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

const todos = [];

async function recorrido([tam, ancho, alto]) {
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + tam + ' · ' + nombre + (!ok && detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
  const { h, e, duda } = preparar();
  const servidor = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url !== '/aula') { res.end(''); return; }
    res.end(h.doGet({ parameter: {} }).html.replace(/<head[^>]*>/i, m => m + '<meta name="viewport" content="width=device-width, initial-scale=1"><script>' + FALSO + '</script>'));
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const t = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' });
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
      try { v = h[q.fn].apply(null, q.args); } catch (er) { bien = false; v = er.message; }
      if (v === undefined) v = null;
      setTimeout(() => js('window.__resp(' + q.id + ', ' + bien + ', ' + JSON.stringify(v) + ')').catch(() => {}), 10);
    }
  };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  await cdp('Runtime.addBinding', { name: '__srv' });
  await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: tam === 'movil' });
  const hasta = async (expr, ms) => { for (let i = 0; i < (ms || 5000) / 50; i++) { if (await js(expr).catch(() => false)) return true; await esperar(50); } return false; };
  const quieto = async () => { await esperar(60); await hasta('!PENDIENTES'); };
  const texto = s => js('(document.querySelector(' + JSON.stringify(s) + ') || {}).textContent || ""');
  const pulsar = async (t, dentro) => { await js('Array.prototype.filter.call(document.querySelectorAll(' + JSON.stringify((dentro || '#vista') + ' button') + '), function (b) { return b.textContent === ' + JSON.stringify(t) + '; })[0].click()'); await quieto(); };
  const poner = (etiqueta, v) => js('document.querySelector(' + JSON.stringify('#vista input[aria-label="' + etiqueta + '"]') + ').value = ' + JSON.stringify(String(v)));
  const filtrar = async (cual, v) => { await js('(function (s) { s.value = ' + JSON.stringify(v) + '; s.dispatchEvent(new Event("change")); })(document.querySelector(\'.conversaciones-tutor select[aria-label="' + cual + '"]\'))'); await quieto(); };
  const llamadas = fn => js('window.__llamadas.filter(function (x) { return x === "' + fn + '"; }).length');
  const conversaciones = () => js('Array.prototype.map.call(document.querySelectorAll(".conversacion summary"), function (x) { return x.textContent; })');
  const foto = async nombre => {
    const ancha = await js('[document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight]');
    comprobar(nombre + ': la página no se desborda a lo ancho', ancha[0] <= ancho, ancha);
    if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, 'panel-' + tam + '-' + nombre + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: ancho, height: ancha[2], scale: 1 } })).data, 'base64'));
  };

  try {
    await cdp('Page.navigate', { url: 'http://127.0.0.1:' + servidor.address().port + '/aula' });
    await hasta('!!document.querySelector("#menu button") && !PENDIENTES');
    await pulsar('Profesor particular', '#menu'); await hasta('!!document.querySelector(".uso-tutor table") && !!document.querySelector(".conversacion")');

    comprobar('empieza apagado, con 20 preguntas y 2 €', (await texto('.interruptor-tutor')).indexOf('○ Apagado') >= 0 && await js('Array.prototype.map.call(document.querySelectorAll(".ajustes-tutor input"), function (i) { return i.value; }).join("|")') === '20|2');
    const uso = () => texto('.uso-tutor');
    comprobar('gasto de la semana, del mes y por alumno: 4 preguntas, 0,0034 €', /^0,0034 € de 2,00 €/.test(await uso()) && (await texto('.gasto-mes')).indexOf('0,0034 €') === 0 && (await texto('.total-tutor')) === 'Total40,0034 €', await uso());
    comprobar('Ana, en dos grupos, sale una vez con 3 de 20', await js('document.querySelectorAll(".uso-tutor tr[data-alu]").length') === 2 && /Pérez de la Fuente, AnaTIC I · CDyPC I3 de 200,0025 €/.test(await uso()), await uso());
    await foto('inicio');

    /* Interruptor: no borra lo que se está escribiendo y vale para la siguiente pregunta */
    await poner('Preguntas por alumno y semana', 3);
    await pulsar('Encender');
    comprobar('encender: se ve, se guarda y no borra lo escrito', (await texto('.interruptor-tutor')).indexOf('● Encendido') >= 0 && h.ajustesTutor_().activo && await js('document.querySelector(".ajustes-tutor input").value') === '3');
    comprobar('las preguntas no cambian hasta «Guardar»', h.ajustesTutor_().preguntas === 20);
    await poner('Tope de gasto semanal en euros', 1.5); await pulsar('Guardar');
    comprobar('guardar: preguntas y tope, en los ajustes y en la tabla', JSON.stringify(h.ajustesTutor_()) === '{"activo":true,"preguntas":3,"tope":1.5}' && /de 1,50 €/.test(await uso()) && /3 de 3/.test(await uso()), await uso());
    let error = ''; try { duda(ANA); } catch (er) { error = er.message; }
    comprobar('la siguiente pregunta de Ana ya no pasa', /Ya has usado tus 3/.test(error), error);
    await poner('Tope de gasto semanal en euros', 99); await pulsar('Guardar');
    comprobar('un tope no válido: lo dice y no se guarda', (await texto('#aviso')).indexOf('Número no válido') >= 0 && h.ajustesTutor_().tope === 1.5, await texto('#aviso'));

    /* Extra */
    await poner('Preguntas extra de Pérez de la Fuente, Ana', 2);
    comprobar('la tabla cabe entera, con su botón, sin desplazarla', await js('(function (t) { return t.scrollWidth <= t.clientWidth; })(document.querySelector(".uso-tutor .tabla"))'));
    await pulsar('Guardar','.uso-tutor tr[data-alu="' + h.leer_('ALUMNADO').filter(a => a.correo === ANA)[0].alu_id + '"]');
    comprobar('extra: Ana, 3 de 5; Bea, igual', /3 de 5/.test(await uso()) && /1 de 3/.test(await uso()), await uso());
    comprobar('y le vale en la siguiente pregunta', duda(ANA, { pregunta: 'Con extra' }).quedan === 1);
    await pulsar('↻ Actualizar');
    comprobar('«↻ Actualizar» trae el gasto nuevo', /4 de 5/.test(await uso()) && (await texto('.total-tutor')) === 'Total50,0042 €', await uso());

    /* Conversaciones */
    await pulsar('↻ Actualizar', '.conversaciones-tutor');
    comprobar('conversaciones: una por alumno, semana y lab, sin pedir ningún texto', (await conversaciones()).length === 3 && await llamadas('tutorConversacion') === 0, await conversaciones());
    await filtrar('Grupo', 'G775');
    let c = await conversaciones();
    comprobar('filtro por grupo: en CDyPC, solo la de Linux', c.length === 1 && /Linux/.test(c[0]), c);
    await filtrar('Grupo', ''); await filtrar('Lab', 'python');
    c = await conversaciones();
    comprobar('filtro por lab: las dos de Python', c.length === 2 && c.every(x => /Python/.test(x)), c);
    await filtrar('Lab', '-');
    comprobar('sin resultados: lo dice', (await texto('.lista-conversaciones')).indexOf('ninguna conversación con ese filtro') >= 0);
    await filtrar('Lab', 'python');
    await js('document.querySelector(".conversacion").open = true'); await quieto();
    comprobar('al abrir una: 3 preguntas con su respuesta y lo pegado', await js('document.querySelectorAll(".conversacion .burbuja").length') === 6 && (await texto('.conversacion .burbuja.mia pre')) === 'n = input()\nprint(n * 2)' && await llamadas('tutorConversacion') === 1);
    comprobar('los textos, sin HTML', !(await js('!!window.__hackeado')) && await js('document.querySelectorAll(".conversacion .hilo img, .conversacion .hilo .mia b").length') === 0 && (await texto('.conversacion .hilo')).indexOf('<b>ahora</b>') >= 0);
    await js('document.querySelector(".conversacion").open = false'); await esperar(50); await js('document.querySelector(".conversacion").open = true'); await quieto();
    comprobar('volver a abrirla no la pide otra vez', await llamadas('tutorConversacion') === 1);
    await foto('conversacion');

    /* Tope alcanzado, sin clave y último fallo */
    delete e.props.ANTHROPIC_API_KEY; e.props.TUTOR_ULTIMO_FALLO = '2026-12-25T10:00:00.000Z · saldo · HTTP 402 · billing_error · req_1';
    h.guardarAjustesTutor({ tope: 0.001 });
    await pulsar('Grupos', '#menu'); await pulsar('Profesor particular', '#menu'); await hasta('!!document.querySelector(".uso-tutor table")');
    comprobar('avisos: tope alcanzado, falta la clave y último fallo', /Se ha llegado al tope/.test(await uso()) && /Falta la clave/.test(await texto('.ajustes-tutor')) && /saldo · HTTP 402/.test(await texto('.ajustes-tutor')));
    await foto('avisos');
    await pulsar('Elegir quién lo usa'); await quieto();
    comprobar('«Elegir quién lo usa» lleva a «Alumnado beta tester»', await js('PESTANA') === 'labs' && (await texto('#beta-tester')).indexOf('Mi profesor particular') >= 0 && await js('(function (r) { return r.top < innerHeight && r.bottom > 0; })(document.getElementById("beta-tester").getBoundingClientRect())'));
    comprobar('sin errores de JavaScript en la página', !errores.length, errores);
  } finally { try { ws.close(); } catch (er) { /* nada */ } servidor.close(); }
}

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tutor-panel-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/list'); } catch (er) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    await Promise.all([['movil', 360, 740], ['pc', 1280, 900]].map(recorrido));
    const bien = todos.filter(Boolean).length;
    console.log('\n' + bien + '/' + todos.length + ' comprobaciones correctas');
    process.exitCode = bien === todos.length ? 0 : 1;
  } finally {
    nav.kill();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (er) { /* Chrome aún lo tiene abierto */ }
  }
}

main().then(() => process.exit(process.exitCode || 0), er => { console.error(er); process.exit(1); });
