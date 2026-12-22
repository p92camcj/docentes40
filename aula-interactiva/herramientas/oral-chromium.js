#!/usr/bin/env node
/**
 * oral-chromium.js — «Defensas de hoy» → «🎤 Cola del oral» en Chrome/Chromium sin interfaz, contra el servidor simulado.
 *
 *   node herramientas/oral-chromium.js [ruta de chrome.exe] [--captura archivo.png]
 *
 * La página es la del panel del docente tal como la sirve doGet (Interfaz.html) y su google.script.run es falso: cada
 * llamada va por el protocolo DevTools a node, que la ejecuta en el Apps Script simulado de probar.js (libro en memoria).
 * Hoy, una defensa con 5 alumnos en la misma franja: 4 han terminado sus retos (uno en 1 minuto, otro salió de la pestaña
 * en el escrito) y uno sigue con ellos. Comprueba: 2 sorteados, los propuestos con «🔎 Dudo», la cola por orden de llegada,
 * marcar «🔎 Dudo» a mano, la ficha compacta (2 preguntas con estrellas y la guía plegada) y «Terminar y guardar».
 * No despliega ni toca nada real. Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { entorno, DOCENTE } = require('./probar.js');

const args = process.argv.slice(2);
const iCaptura = args.indexOf('--captura');
const CAPTURA = iCaptura >= 0 ? args.splice(iCaptura, 2)[1] : '';
const CHROMES = [args[0], process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PUERTO_CDP = 9336;

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }
async function json(url, op) { const r = await fetch(url, op); return r.json(); }
const AL = ['A-ORA01', 'A-ORA02', 'A-ORA03', 'A-ORA04', 'A-ORA05'];

/* El aula simulada: hoy, una defensa de Linux con 5 citas en la misma franja */
function preparar() {
  const { ctx: h, est: e } = entorno();
  h.doGet({ parameter: {} });
  const f = (hoja, claves, o) => h.guardarFila_(hoja, claves, o);
  h.ahoraMs_ = () => Date.now();
  const hoy = h.localDe_(new Date().toISOString()).fecha;
  f('GRUPOS', ['grupo_id'], { grupo_id: 'GO', nombre: 'Grupo Omega', es_taller: 'no' });
  AL.forEach((a, i) => f('ALUMNADO', ['alu_id'], { alu_id: a, grupo_id: 'GO', correo: 'o' + i + '@g.educaand.es', nombre: 'Omega ' + (i + 1), activo: 'sí' }));
  const id = h.guardarDefensa({ nombre: 'Defensa Omega', grupos: ['GO'], retos_lab: { linux: 2 }, plazas: 10, duracion: 120,
    franjas: [{ fecha: hoy, inicio: '00:00', fin: '23:59' }] }).def_id;
  const q0 = h.oralesBanco_('linux', 0)[0].pregunta, q1 = h.oralesBanco_('linux', 1)[0].pregunta;
  AL.forEach(a => h.guardarPropuestaDefensa({ def_id: id, alu_id: a, retos: [{ reto: 'linux:0', preguntas: [q0] }, { reto: 'linux:1', preguntas: [q1] }] }));
  const hace = min => new Date(Date.now() - min * 60000).toISOString();
  /* [empezó, terminó los retos] hace tantos minutos; el 3.º en 1 minuto (muy rápido); el 5.º sigue con los retos */
  const tiempos = [[50, 38], [50, 40], [31, 30], [50, 25], [50, null]];
  AL.forEach((a, i) => f('DEF_CITAS', ['def_id', 'alu_id'], { def_id: id, alu_id: a, inicio: hace(50), fin: hace(-70), estado: tiempos[i][1] === null ? 'en_curso' : 'retos_hechos',
    empezada: hace(tiempos[i][0]), retos_hechos: tiempos[i][1] === null ? '' : hace(tiempos[i][1]) }));
  f('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: id, alu_id: AL[0], resultado_lab: JSON.stringify({ 'linux:0': { superado: true, intentos: 1 }, 'linux:1': { superado: true, intentos: 2 } }) });
  f('DEF_ESCRITO', ['def_id', 'alu_id'], { def_id: id, alu_id: AL[3], salidas: '2', enviado: hace(20) });
  return { h, e, id, q0, q1 };
}

/* google.script.run falso: cada llamada va a node por la «binding» __srv y vuelve con __resp */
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
  const { h, e, id, q0, q1 } = preparar();
  e.activo = DOCENTE;
  let html = h.doGet({ parameter: {} }).html;
  html = html.replace(/<head[^>]*>/i, m => m + '<script>' + FALSO + '</script>');
  const servidor = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(req.url === '/aula' ? html : ''); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/aula';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'oral-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,1400', 'about:blank'], { stdio: 'ignore' });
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
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
      if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Page.javascriptDialogOpening') cdp('Page.handleJavaScriptDialog', { accept: true });
      if (m.method === 'Runtime.bindingCalled' && m.params.name === '__srv') {
        const q = JSON.parse(m.params.payload); let bien = true, v;
        e.activo = DOCENTE;
        try { v = h[q.fn].apply(null, q.args); } catch (er) { bien = false; v = er.message; }
        if (v === undefined) v = null;
        setTimeout(() => js('window.__resp(' + q.id + ', ' + bien + ', ' + JSON.stringify(v) + ')').catch(() => {}), 10);
      }
    };
    await cdp('Runtime.enable'); await cdp('Page.enable');
    await cdp('Runtime.addBinding', { name: '__srv' });
    await cdp('Page.navigate', { url });
    const hasta = async (expr, ms) => { for (let i = 0; i < (ms || 5000) / 100; i++) { if (await js(expr).catch(() => false)) return true; await esperar(100); } return false; };
    await hasta('!!document.querySelector("#vista .tarjeta")');
    await js('PESTANA = "hoy"; recargar()');
    await hasta('!!document.querySelector("#cola-oral .ficha-oral .pregunta-oral")', 8000);

    /* 1. La cola: los sorteados y los dudosos, por orden de llegada, igual que el servidor */
    const H = h.defensasHoy();
    const enPantalla = await js('Array.prototype.map.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.getAttribute("data-alu"); })');
    comprobar('la cola de la pantalla es la del servidor (orden de llegada)', JSON.stringify(enPantalla) === JSON.stringify(H.cola.map(x => x.alu_id)), enPantalla);
    const sorteo = H.citas.filter(c => c.sorteo).map(c => c.alu_id);
    /* Con uno aún sin llegar, el sorteo puede guardarle plaza: como mucho 2 (exactamente 2 cuando lleguen todos, abajo) */
    comprobar('como mucho 2 sorteados en la franja, guardados en DEF_CITAS.oral', sorteo.length <= 2 && h.leer_('DEF_CITAS').filter(c => c.oral === 'sorteo').length === sorteo.length &&
      h.leer_('DEF_CITAS').filter(c => c.oral !== '').length === 4, sorteo);
    comprobar('cada sorteado lleva «🎲 Sorteo» en la cola', await js('Array.prototype.filter.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.textContent.indexOf("🎲 Sorteo") >= 0; }).length') === sorteo.length);
    const llegadas = H.cola.map(x => H.citas.filter(c => c.alu_id === x.alu_id)[0].llegada_ms || Infinity);
    comprobar('por orden de llegada', llegadas.every((x, i) => !i || llegadas[i - 1] <= x), llegadas);
    /* 2. Propuestos por indicios: el muy rápido y el que salió de la pestaña, con su «🔎 Dudo (propuesto)» pulsado */
    const texto = await js('document.getElementById("vista").textContent');
    comprobar('se ven los indicios', texto.indexOf('⚡ Retos muy rápidos') >= 0 && texto.indexOf('🚪 Salió 2 veces de la pestaña en el escrito') >= 0);
    const pulsados = await js('Array.prototype.filter.call(document.querySelectorAll(".boton-dudo"), function (b) { return b.getAttribute("aria-pressed") === "true"; }).map(function (b) { return b.textContent; })');
    comprobar('los 2 propuestos salen con «🔎 Dudo (propuesto)» pulsado', pulsados.length === 2 && pulsados.every(x => x === '🔎 Dudo (propuesto)'), pulsados);
    comprobar('los propuestos están en la cola', [AL[2], AL[3]].every(a => enPantalla.indexOf(a) >= 0));
    /* 3. Marcar «🔎 Dudo» a mano a quien no está en la cola */
    const fuera = AL.filter(a => enPantalla.indexOf(a) < 0)[0];
    const iFuera = H.citas.map(c => c.alu_id).indexOf(fuera);
    await js('document.querySelectorAll(".boton-dudo")[' + iFuera + '].click()');
    await hasta('Array.prototype.some.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.getAttribute("data-alu") === ' + JSON.stringify(fuera) + '; })');
    comprobar('«🔎 Dudo» lo guarda y entra en la cola', h.leer_('DEF_CITAS').filter(c => c.alu_id === fuera)[0].dudo === 'sí' &&
      await js('Array.prototype.some.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.getAttribute("data-alu") === ' + JSON.stringify(fuera) + ' && f.textContent.indexOf("🔎 Dudo") >= 0; })'), fuera);
    await hasta('!!document.querySelector("#cola-oral .ficha-oral .pregunta-oral")');

    /* 4. Ficha compacta del primero que espera: 2 preguntas con estrellas y la guía plegada */
    /* La ficha es la del que se está examinando: si entra otro delante (como el marcado a mano), no cambia */
    const primero = await js('document.querySelector("#cola-oral .ficha-oral").previousSibling.getAttribute("data-alu")');
    comprobar('la ficha abierta es la del primero que esperaba al cargar', primero === H.cola.map(x => x.alu_id).filter(a => H.citas.filter(c => c.alu_id === a)[0].estado === 'retos_hechos')[0], primero);
    const ficha = await js('(function (f) { return { n: f.querySelectorAll(".pregunta-oral").length, estrellas: f.querySelectorAll(".pregunta-oral button.chip").length,' +
      ' guias: f.querySelectorAll("details.guia-oral").length, abiertas: f.querySelectorAll("details.guia-oral[open]").length, texto: f.textContent }; })(document.querySelector("#cola-oral .ficha-oral"))');
    comprobar('la ficha del primero que espera tiene 2 preguntas con 0-5 estrellas', ficha.n === 2 && ficha.estrellas === 12, [ficha.n, ficha.estrellas]);
    comprobar('las preguntas son las de su propuesta', ficha.texto.indexOf(q0) >= 0 && ficha.texto.indexOf(q1) >= 0);
    comprobar('la guía para puntuar va plegada', ficha.guias === 2 && ficha.abiertas === 0, [ficha.guias, ficha.abiertas]);
    await js('document.querySelector("#cola-oral details.guia-oral").open = true');
    comprobar('al desplegarla se ve la guía', await js('document.querySelector("#cola-oral details.guia-oral").textContent.indexOf("💡") >= 0'));
    if (CAPTURA) { const c = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync(CAPTURA, Buffer.from(c.data, 'base64')); console.log('Captura: ' + CAPTURA); }
    /* 5. Terminar sin estrellas no manda nada; con 4 y 5 estrellas guarda y la cita queda hecha */
    const boton = 'Array.prototype.filter.call(document.querySelectorAll("#cola-oral .ficha-oral button"), function (b) { return b.textContent === "■ Terminar y guardar"; })[0]';
    await js(boton + '.click()');
    await esperar(200);
    comprobar('sin estrellas no se termina', (await js('window.__llamadas.indexOf("terminarDefensa")')) < 0);
    await js('document.querySelectorAll("#cola-oral .pregunta-oral")[0].querySelector("button[aria-label^=\\"4 estrellas\\"]").click()');
    await js('document.querySelectorAll("#cola-oral .pregunta-oral")[1].querySelector("button[aria-label^=\\"5 estrellas\\"]").click()');
    await js(boton + '.click()');
    await hasta('window.__llamadas.indexOf("terminarDefensa") >= 0 && !Object.keys(window.__pend).length');
    await hasta('document.querySelector("#cola-oral .ficha-oral") && document.querySelector("#cola-oral .ficha-oral").textContent.indexOf("Omega") >= 0 && ' +
      'Array.prototype.some.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.getAttribute("data-alu") === ' + JSON.stringify(primero) + ' && f.textContent.indexOf("Hecha ✓") >= 0; })');
    const fila = h.leer_('DEF_ALUMNO').filter(x => x.alu_id === primero)[0], cita = h.leer_('DEF_CITAS').filter(x => x.alu_id === primero)[0];
    comprobar('«Terminar y guardar» guarda las estrellas y deja la cita hecha', fila.estrellas === '[4,5]' && cita.estado === 'hecha' && fila.nota_defensa !== '', [fila.estrellas, cita.estado, fila.nota_defensa]);
    const siguiente = await js('(function () { var f = document.querySelector("#cola-oral .ficha-oral"); var p = f.previousSibling; return p.getAttribute("data-alu"); })()');
    const ahora = h.defensasHoy();
    const espera = ahora.cola.map(x => x.alu_id).filter(a => ahora.citas.filter(c => c.alu_id === a)[0].estado === 'retos_hechos');
    comprobar('la ficha pasa al siguiente que espera (cola actual, con el marcado a mano)', siguiente !== primero && siguiente === espera[0], [siguiente, espera]);
    /* 6. Llega el 5.º y se actualiza: exactamente 2 sorteados en la franja y los de antes no cambian */
    h.guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: id, alu_id: AL[4], estado: 'retos_hechos', retos_hechos: new Date().toISOString() });
    await js('Array.prototype.filter.call(document.querySelectorAll("#vista button"), function (b) { return b.textContent === "↻ Actualizar"; })[0].click()');
    await hasta('window.__llamadas.filter(function (x) { return x === "defensasHoy"; }).length >= 4 && !Object.keys(window.__pend).length');
    await esperar(300);
    const tras = h.leer_('DEF_CITAS').filter(c => c.oral === 'sorteo').map(c => c.alu_id);
    comprobar('al llegar el último: exactamente 2 sorteados y los de antes siguen', tras.length === 2 && sorteo.every(a => tras.indexOf(a) >= 0), tras);
    comprobar('la cola de la pantalla muestra los 2 «🎲 Sorteo»', await js('Array.prototype.filter.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.textContent.indexOf("🎲 Sorteo") >= 0; }).length') === 2);
    /* 7. El docente elige cuántos al azar por franja: por defecto 2; «+» mete a uno que espera y «−» lo vuelve a sacar */
    const nPantalla = () => js('document.querySelector("#cola-oral .oral-azar .oral-n").textContent');
    const pastillas = () => js('Array.prototype.filter.call(document.querySelectorAll("#cola-oral .oral-fila"), function (f) { return f.textContent.indexOf("🎲 Sorteo") >= 0; }).length');
    const enSorteo = () => h.leer_('DEF_CITAS').filter(c => c.oral === 'sorteo').map(c => c.alu_id).sort();
    comprobar('«🎲 Al azar por franja» sale con 2 por defecto', await nPantalla() === '2');
    const llamadas = () => js('window.__llamadas.filter(function (x) { return x === "defensasHoy"; }).length');
    let antes = await llamadas();
    await js('document.querySelector("#cola-oral .oral-azar button[aria-label=\\"Uno más al azar por franja\\"]").click()');
    await hasta('window.__llamadas.filter(function (x) { return x === "defensasHoy"; }).length > ' + antes + ' && !Object.keys(window.__pend).length');
    await hasta('document.querySelector("#cola-oral .oral-azar .oral-n").textContent === "3"');
    const tres = enSorteo();
    comprobar('«+» lo sube a 3: se guarda y entra uno más que esperaba, sin sacar a los de antes', await nPantalla() === '3' && tres.length === 3 && tras.every(a => tres.indexOf(a) >= 0) &&
      h.leer_('DEFENSAS')[0].oral_por_franja === '3' && await pastillas() === 3, tres);
    antes = await llamadas();
    await js('document.querySelector("#cola-oral .oral-azar button[aria-label=\\"Uno menos al azar por franja\\"]").click()');
    await hasta('window.__llamadas.filter(function (x) { return x === "defensasHoy"; }).length > ' + antes + ' && !Object.keys(window.__pend).length');
    await hasta('document.querySelector("#cola-oral .oral-azar .oral-n").textContent === "2"');
    comprobar('«−» lo baja a 2 y vuelve a haber 2 en la cola', await nPantalla() === '2' && enSorteo().length === 2 && await pastillas() === 2, enSorteo());
    comprobar('sin errores de JavaScript en la página', !errores.length, errores);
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
