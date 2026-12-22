#!/usr/bin/env node
/**
 * pantalla-defensa-chromium.js — El lab de una defensa en curso en Chrome/Chromium sin interfaz.
 *
 *   node herramientas/pantalla-defensa-chromium.js [ruta de chrome.exe]
 *
 * La página es la del lab de Linux tal como la sirve doGet (?r=linux&defensa=<def_id>) a una alumna con la cita en curso,
 * y su google.script.run es falso: cada llamada viaja por el protocolo DevTools a node, que la ejecuta en el Apps Script
 * simulado de probar.js. Recorre: velo que pide la pantalla completa → clic real → pantalla completa → sale (Escape
 * o exitFullscreen) → vuelve el velo, cuenta 1 salida y la anota en DEF_CITAS → vuelve a entrar; marco verde y «Quedan»;
 * con menos de 30 s, marco y reloj rojos parpadeando; a 0, rojo fijo y «Tiempo terminado». Guarda capturas en la carpeta
 * temporal. No despliega ni toca nada real. Sale con código 0 si todo cuadra.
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
const PUERTO_CDP = 9335;
const ANA = 'ana@g.educaand.es';

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }
async function json(url, op) { const r = await fetch(url, op); return r.json(); }

/* Defensa de Linux de 10 min con Ana en curso; «quedan» = ms que le quedan al abrir el lab */
function preparar() {
  const { ctx: h, est: e } = entorno();
  h.doGet({ parameter: {} });
  const f = (hoja, claves, o) => h.guardarFila_(hoja, claves, o);
  h.ahoraMs_ = () => Date.now();
  f('GRUPOS', ['grupo_id'], { grupo_id: 'G1', nombre: 'TIC', es_taller: 'no' });
  f('ALUMNADO', ['alu_id'], { alu_id: 'A-AAAA1', grupo_id: 'G1', correo: ANA, nombre: 'Ana', activo: 'sí' });
  const hoy = new Date().toISOString().slice(0, 10);
  const id = h.guardarDefensa({ nombre: 'Defensa de prueba', grupos: ['G1'], retos_lab: { linux: 1 }, publicada: true, duracion: 10, margen: 60,
    franjas: [{ fecha: hoy, inicio: '00:00', fin: '23:59' }] }).def_id;
  const inicio = new Date(Date.now() - 60000); inicio.setSeconds(0, 0);
  h.guardarCitaDefensa({ def_id: id, alu_id: 'A-AAAA1', inicio: inicio.toISOString() });
  h.guardarPropuestaDefensa({ def_id: id, alu_id: 'A-AAAA1', retos: [{ reto: 'linux:0', preguntas: ['¿Qué hace ls?'] }] });
  h.estadoCitaDefensa(id, 'A-AAAA1', 'en_curso');
  const quedan = ms => f('DEF_CITAS', ['def_id', 'alu_id'], { def_id: id, alu_id: 'A-AAAA1', empezada: new Date(Date.now() - 10 * 60000 + ms).toISOString() });
  quedan(5 * 60000);
  e.activo = ANA;
  return { h, e, id, quedan };
}

const FALSO = [
  'window.__llamadas = []; window.__pend = {}; window.__n = 0;',
  'function corredorFalso(ok, ko) { return new Proxy({}, { get: function (_, p) {',
  '  if (p === "withSuccessHandler") return function (f) { return corredorFalso(f, ko); };',
  '  if (p === "withFailureHandler") return function (f) { return corredorFalso(ok, f); };',
  '  if (p === "withUserObject") return function () { return corredorFalso(ok, ko); };',
  '  return function () { var id = ++window.__n; window.__pend[id] = { ok: ok, ko: ko }; window.__llamadas.push(p);',
  '    window.__srv(JSON.stringify({ id: id, fn: p, args: Array.prototype.slice.call(arguments) })); }; } }); }',
  'window.__resp = function (id, bien, v) { var x = window.__pend[id]; delete window.__pend[id];',
  '  if (bien) { if (x.ok) x.ok(v); } else if (x.ko) x.ko(new Error(v)); };',
  'window.google = { script: { run: corredorFalso() } };'
].join('\n');

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  const { h, e, id, quedan } = preparar();
  /* La página real del lab de Linux (el simulador de probar.js solo devuelve el nombre del archivo) */
  const real = fs.readFileSync(path.join(__dirname, '..', '..', 'recursos', 'linux-terminal', 'index.html'), 'utf8');
  const crear = h.HtmlService.createHtmlOutputFromFile;
  h.HtmlService.createHtmlOutputFromFile = nombre => nombre === 'R_linux' ? h.HtmlService.createHtmlOutput(real) : crear(nombre);
  const pagina = () => {
    const r = h.doGet({ parameter: { r: 'linux', defensa: id } });
    if (!r.html) throw new Error('El lab no se sirve: ' + r.texto);
    return r.html.replace(/<head[^>]*>/i, m => m + '<script>' + FALSO + '</script>');
  };
  let html = pagina();
  const servidor = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(req.url === '/lab' ? html : ''); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/lab';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pantalla-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/list'); } catch (er) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    const t = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' });
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    let n = 0; const pend = {}, errores = [];
    const cdp = (method, params) => new Promise((ok, ko) => { const k = ++n; pend[k] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: false });
      if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
      if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Runtime.bindingCalled' && m.params.name === '__srv') {
        const q = JSON.parse(m.params.payload); let bien = true, v;
        e.activo = ANA;
        try { v = h[q.fn].apply(null, q.args); } catch (er) { bien = false; v = er.message; }
        if (v === undefined) v = null;
        setTimeout(() => js('window.__resp(' + q.id + ', ' + bien + ', ' + JSON.stringify(v) + ')').catch(() => {}), 10);
      }
    };
    await cdp('Runtime.enable'); await cdp('Page.enable');
    await cdp('Runtime.addBinding', { name: '__srv' });
    const hasta = async (expr, ms) => { for (let i = 0; i < (ms || 5000) / 100; i++) { if (await js(expr).catch(() => false)) return true; await esperar(100); } return false; };
    const captura = async nombre => {
      const r = await cdp('Page.captureScreenshot', { format: 'png' });
      const f = path.join(os.tmpdir(), 'pantalla-defensa-' + nombre + '.png'); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); return f;
    };
    const clicEn = async sel => {
      const p = await js('(function () { var r = document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
      await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
      await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    };
    const estilo = (sel, prop) => js('getComputedStyle(document.querySelector(' + JSON.stringify(sel) + '))[' + JSON.stringify(prop) + ']');
    /* Sin la pestaña al frente, Chrome rechaza la pantalla completa (sale el «Seguir sin pantalla completa») */
    await cdp('Page.bringToFront');
    await cdp('Page.navigate', { url });
    await hasta('!!document.getElementById("aula-reloj")');

    /* 1. Al abrir: marco verde, temporizador y el velo que pide la pantalla completa */
    comprobar('marco verde alrededor', (await estilo('#aula-marco', 'borderTopColor')) === 'rgb(30, 142, 62)', await estilo('#aula-marco', 'borderTopColor'));
    const texto = await js('document.getElementById("aula-reloj").textContent');
    comprobar('temporizador con lo que falta (unos 5 min)', /^⏱ Quedan [45]:\d\d$/.test(texto), texto);
    comprobar('el navegador tiene pantalla completa', await js('window.__aulaPantalla.hay'));
    comprobar('velo que pide la pantalla completa', await js('!!document.getElementById("aula-velo") && document.getElementById("aula-velo").textContent.indexOf("Pantalla completa") >= 0'));
    console.log('  captura: ' + await captura('1-velo'));

    /* 2. Clic real en «⛶ Pantalla completa» */
    await clicEn('#aula-velo button');
    const dentro = await hasta('!!document.fullscreenElement');
    comprobar('con el clic entra en pantalla completa', dentro, dentro ? undefined : await js('location.href + " | " + (document.getElementById("aula-velo") || {}).textContent'));
    comprobar('y se quita el velo', await hasta('!document.getElementById("aula-velo")'));

    /* 3. Sale de la pantalla completa: vuelve el velo, cuenta 1 y se anota en la cita */
    await js('document.exitFullscreen()');
    await hasta('window.__llamadas.indexOf("aulaDefensaPantalla") >= 0');
    await esperar(300);
    const cita = () => h.leer_('DEF_CITAS').filter(c => c.alu_id === 'A-AAAA1')[0];
    comprobar('la salida se anota en DEF_CITAS', cita().salidas_pantalla === '1', cita().salidas_pantalla);
    comprobar('vuelve el velo con «1 salida» y que el profesor lo ve', await js('(function (v) { return !!v && v.textContent.indexOf("Llevas 1 salida") >= 0 && v.textContent.indexOf("Tu profesor lo ve") >= 0; })(document.getElementById("aula-velo"))'));
    console.log('  captura: ' + await captura('2-salida'));
    await clicEn('#aula-velo button');
    comprobar('«Volver a pantalla completa» vuelve a entrar', await hasta('!!document.fullscreenElement && !document.getElementById("aula-velo")'));
    e.activo = DOCENTE;
    comprobar('el docente lo ve en «Defensas de hoy»', h.defensasHoy().citas[0].salidas_pantalla === 1 && h.resultadosDefensaEnDirecto(id, 'A-AAAA1').salidas_pantalla === 1);
    e.activo = ANA;

    /* 4. Con «← Aula» no cuenta como salida */
    const antes = await js('window.__llamadas.filter(function (x) { return x === "aulaDefensaPantalla"; }).length');
    await js('(function () { var a = Array.prototype.filter.call(document.querySelectorAll("a[target=_top]"), function (x) { return x.textContent === "← Aula"; })[0]; a.addEventListener("click", function (ev) { ev.preventDefault(); }); a.click(); document.exitFullscreen(); })()');
    await esperar(500);
    comprobar('salir con «← Aula» no cuenta', await js('window.__llamadas.filter(function (x) { return x === "aulaDefensaPantalla"; }).length') === antes);

    /* 5. Quedan 20 s: marco y reloj rojos parpadeando */
    quedan(20000); html = pagina();
    await cdp('Page.navigate', { url }); await hasta('!!document.getElementById("aula-reloj")');
    await js('(function (v) { if (v) v.parentNode.removeChild(v); })(document.getElementById("aula-velo"))');
    await esperar(300);
    comprobar('menos de 30 s: marco y reloj parpadean', (await js('document.getElementById("aula-marco").className')) === 'aviso' && (await estilo('#aula-marco', 'animationName')) === 'aulaParpadeo' && (await estilo('#aula-reloj', 'animationName')) === 'aulaParpadeoR');
    comprobar('el reloj sigue contando', /^⏱ Quedan 0:[12]\d$/.test(await js('document.getElementById("aula-reloj").textContent')), await js('document.getElementById("aula-reloj").textContent'));
    console.log('  captura: ' + await captura('3-aviso'));

    /* 6. Tiempo acabado: rojo fijo, «Tiempo terminado» y el lab sigue usable */
    quedan(-5000); html = pagina();
    await cdp('Page.navigate', { url }); await hasta('!!document.getElementById("aula-reloj")');
    await js('(function (v) { if (v) v.parentNode.removeChild(v); })(document.getElementById("aula-velo"))');
    await esperar(300);
    comprobar('a 0: «Tiempo terminado»', (await js('document.getElementById("aula-reloj").textContent')) === '⏰ Tiempo terminado');
    comprobar('a 0: marco rojo fijo (sin parpadeo)', (await estilo('#aula-marco', 'borderTopColor')) === 'rgb(217, 48, 37)' && (await estilo('#aula-marco', 'animationName')) === 'none');
    comprobar('el marco no tapa los clics', (await estilo('#aula-marco', 'pointerEvents')) === 'none' && (await estilo('#aula-reloj', 'pointerEvents')) === 'none');
    console.log('  captura: ' + await captura('4-fin'));
    comprobar('sin errores de JavaScript', !errores.length, errores);
  } finally {
    nav.kill(); servidor.close();
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (er) {}
  }
  const ok = todos.every(Boolean);
  console.log(ok ? '\nTodo correcto (' + todos.length + ').' : '\nHay fallos.');
  process.exit(ok ? 0 : 1);
}
main().catch(er => { console.error(er); process.exit(1); });
