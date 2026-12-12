#!/usr/bin/env node
/**
 * telemetria-python-chromium.js — Sesión real del lab de Python en Chrome/Chromium (sin interfaz) con el puente y el
 * recolector de telemetría del aula, para comprobar los recuentos y textos que se enviarían al servidor.
 *
 *   node herramientas/telemetria-python-chromium.js [ruta de chrome.exe]
 *
 * No despliega ni toca el libro: google.script.run es falso y apunta cada llamada. Necesita Chrome (o Edge/Chromium)
 * instalado y red para cargar Pyodide (si no carga, se salta el «Comprobar»). Usa el protocolo DevTools con el
 * WebSocket de node (versión 22 o posterior). Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const LAB = path.join(RAIZ, '..', 'recursos', 'python-basico', 'apps-script', 'Index.html');
const CHROMES = [process.argv[2], process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PUERTO_CDP = 9333;

/* Página como la sirve el aula: el lab con el puente y el recolector delante, y un google.script.run falso */
function pagina() {
  const ctx = { console };
  vm.createContext(ctx);
  fs.readdirSync(path.join(RAIZ, 'src')).filter(f => f.endsWith('.gs')).forEach(f => vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8'), ctx, { filename: f }));
  const puente = ctx.puenteJs_({ rec: 'python', prefijo: 'python-basico-', url: 'http://localhost/aula', local: {}, grupo: 'GPRUEBA',
    version: 'Python básico · v' + ctx.versionDe_('python'), entrega: null, costes: {}, defensa: false, cita: null, tareas: null });
  const falso = [
    'window.__llamadas = [];',
    'var RESPUESTAS = { estadoPython: { correo: "prueba@x", alumno: { nombre: "Prueba", grupo: "Taller" }, codigos: {}, pistas: {}, hechos: {} } };',
    'function corredorFalso(ok, ko) { return new Proxy({}, { get: function (_, p) {',
    '  if (p === "withSuccessHandler") return function (f) { return corredorFalso(f, ko); };',
    '  if (p === "withFailureHandler") return function (f) { return corredorFalso(ok, f); };',
    '  if (p === "withUserObject") return function () { return corredorFalso(ok, ko); };',
    '  return function () { var args = JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments))); window.__llamadas.push({ fn: p, args: args });',
    /* El puente manda las llamadas del lab como aulaRecurso(rec, función, args, grupo) */
    '    var q = p === "aulaRecurso" ? args[1] : p;',
    '    setTimeout(function () { if (ok) ok(RESPUESTAS[q] === undefined ? { ok: true } : RESPUESTAS[q]); }, 20); }; } }); }',
    'window.google = { script: { run: corredorFalso() } };'
  ].join('\n');
  const html = fs.readFileSync(LAB, 'utf8');
  const m = html.match(/<head[^>]*>/i);
  const extra = '<script>' + falso + '\n' + puente + '\n' + ctx.telemetriaJs_() + '</script>';
  return m ? html.replace(m[0], m[0] + extra) : extra + html;
}

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }

async function json(url) { const r = await fetch(url); return r.json(); }

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  const html = pagina();
  const servidor = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tel-python-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/list'); } catch (e) { await esperar(200); } }
    const pestana = lista.find(t => t.type === 'page');
    ws = new WebSocket(pestana.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    let id = 0; const pend = {}; const avisos = [];
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
      if (m.method === 'Runtime.exceptionThrown') avisos.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
    const cdp = (method, params) => new Promise((ok, ko) => { const n = ++id; pend[n] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
    const VK = { Tab: 9, Enter: 13, z: 90, y: 89, v: 86, End: 35, ' ': 32, '"': 222, ',': 188 };
    async function tecla(key, mod) {
      const p = { key, modifiers: mod || 0, windowsVirtualKeyCode: VK[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0) };
      if (key.length === 1 && !mod) p.text = key;
      if (key === 'Enter') p.text = '\r';
      if (mod === 2 && key === 'v') p.commands = ['paste'];
      if (mod === 2 && key === 'End') p.commands = ['moveToEndOfDocument'];
      await cdp('Input.dispatchKeyEvent', Object.assign({ type: p.text ? 'keyDown' : 'rawKeyDown' }, p));
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, modifiers: mod || 0, windowsVirtualKeyCode: p.windowsVirtualKeyCode });
    }
    async function escribir(t) { for (const c of t) await tecla(c); }
    const clic = sel => js('document.querySelector(' + JSON.stringify(sel) + ').click()');
    const valor = sel => js('document.querySelector(' + JSON.stringify(sel) + ').value');

    await cdp('Runtime.enable'); await cdp('Page.enable');
    await cdp('Browser.grantPermissions', { origin: url.replace(/\/$/, ''), permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
    await cdp('Page.navigate', { url });
    for (let i = 0; i < 50 && !(await js('!!(window.__aulaTel && document.readyState === "complete")').catch(() => false)); i++) await esperar(200);
    const r = [];
    const comprobar = (nombre, ok, detalle) => { r.push({ nombre, ok: !!ok, detalle }); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
    comprobar('aviso de telemetría en el lab', await js('!!document.getElementById("aula-telemetria")'));

    /* Reto 1 («hola») en la pestaña de la sesión 1 */
    await clic('nav button[data-vista="s1"]'); await esperar(300);
    await js('(() => { const r = RETOS.find(x => x.s === 1); actual = r.id; pintarRetos(1); telVista(); return actual; })()');
    const reto = await js('actual');
    await js('(() => { const t = document.getElementById("ed-reto"); t.focus(); t.selectionStart = t.selectionEnd = t.value.length; })()');
    const inicial = await valor('#ed-reto');
    /* «pri» + Tab (autocompletar) + comilla (cierre automático) + texto: 3 + 1 + 11 = 15 teclas; Tab no cuenta */
    await escribir('pri'); await tecla('Tab'); await escribir('"'); await escribir('Hola, mundo');
    const escrito = await valor('#ed-reto');
    comprobar('autocompletar con Tab y cierre de comillas siguen funcionando', escrito === inicial + 'print("Hola, mundo")', escrito.slice(inicial.length));
    /* Deshacer y rehacer con Ctrl+Z / Ctrl+Y (no cuentan como teclas) */
    await esperar(1100); await tecla('z', 2);
    const deshecho = await valor('#ed-reto');
    await tecla('y', 2);
    comprobar('Ctrl+Z deshace y Ctrl+Y rehace', deshecho !== escrito && (await valor('#ed-reto')) === escrito, deshecho.slice(inicial.length));
    /* Pegar al final (portapapeles real; si no se puede, un evento de pegar sintético con su texto) */
    const PEGADO = '  # copiado de internet';
    await js('(() => { const t = document.getElementById("ed-reto"); t.focus(); t.selectionStart = t.selectionEnd = t.value.length; })()');
    let real = await js('navigator.clipboard.writeText(' + JSON.stringify(PEGADO) + ').then(() => true, () => false)');
    if (real) { await tecla('v', 2); await esperar(200); real = (await valor('#ed-reto')) === escrito + PEGADO; }
    if (!real) {
      await js('(() => { const t = document.getElementById("ed-reto"), d = new DataTransfer(); d.setData("text/plain", ' + JSON.stringify(PEGADO) + ');' +
        ' const e = new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }); t.dispatchEvent(e); if (!e.defaultPrevented) t.setRangeText(' + JSON.stringify(PEGADO) + ', t.value.length, t.value.length, "end"); t.dispatchEvent(new Event("input")); })()');
    }
    comprobar('pegar en el editor (' + (real ? 'portapapeles real' : 'evento sintético') + ')', (await valor('#ed-reto')) === escrito + PEGADO);
    if (real) { await tecla('z', 2); comprobar('Ctrl+Z deshace el pegado', (await valor('#ed-reto')) === escrito); await tecla('y', 2); }
    /* Una tecla con Ctrl no cuenta */
    await tecla('End', 2);
    /* «Comprobar» (con Pyodide cargado) */
    let pyOk = false;
    for (let i = 0; i < 150 && !pyOk; i++) { pyOk = await js('!document.getElementById("comprobar-reto").disabled'); if (!pyOk) await esperar(200); }
    if (pyOk) { await clic('#comprobar-reto'); await esperar(500); }
    else console.log('· Pyodide no ha cargado (¿sin red?): se salta «Comprobar»');
    /* Pista 1 → teoría (abre la teoría con el reto abierto); el espacio para pasar diapositiva no cuenta */
    await clic('#ver-pista'); await esperar(200);
    const hayTeoria = await js('!!document.querySelector("#pista .acciones button")');
    if (hayTeoria) await clic('#pista .acciones button'); else await clic('nav button[data-vista="teoria"]');
    await esperar(200);
    await js('document.activeElement && document.activeElement.blur(); document.body.focus()');
    await tecla(' ');
    await esperar(6000);
    /* Práctica libre: no hay reto abierto, lo que se escribe ahí no cuenta */
    await clic('nav button[data-vista="practica"]'); await esperar(200);
    await js('document.getElementById("ed-practica").focus()'); await escribir('abc');
    await js('window.__aulaTel.enviar()'); await esperar(500);
    await js('window.__aulaTel.enviar()'); await esperar(500);

    const llamadas = await js('window.__llamadas');
    const lotes = llamadas.filter(l => l.fn === 'aulaTelemetria').map(l => l.args[1]);
    const suma = { teclas: 0, pegados: 0, pegado_car: 0, teoria_veces: 0, teoria_seg: 0, activo: 0, textos: [] }, intentos = [];
    lotes.forEach(l => { Object.keys(l.retos).forEach(c => { if (c !== reto) throw new Error('reto inesperado en el lote: ' + c); const x = l.retos[c];
      ['teclas', 'pegados', 'pegado_car', 'teoria_veces', 'teoria_seg', 'activo'].forEach(k => { suma[k] += x[k]; }); suma.textos.push(...x.textos); });
      intentos.push(...l.intentos); });
    comprobar('lotes enviados con aulaTelemetria("python", …, "GPRUEBA")', lotes.length >= 1 && llamadas.filter(l => l.fn === 'aulaTelemetria').every(l => l.args[0] === 'python' && l.args[2] === 'GPRUEBA'), lotes.length);
    comprobar('teclas = 15 (sin Tab, Ctrl+…, espacio en la teoría ni lo de la práctica libre)', suma.teclas === 15, suma.teclas);
    comprobar('1 pegado de ' + PEGADO.length + ' caracteres con su texto', suma.pegados === 1 && suma.pegado_car === PEGADO.length && suma.textos.length === 1 && suma.textos[0] === PEGADO, suma.textos);
    comprobar('teoría abierta 1 vez con el reto y con segundos', suma.teoria_veces === 1 && suma.teoria_seg >= 5, [suma.teoria_veces, suma.teoria_seg]);
    comprobar('tiempo activo', suma.activo >= 5, suma.activo);
    if (pyOk) comprobar('1 intento superado con puntos 1 y el código', intentos.length === 1 && intentos[0].reto === reto && intentos[0].ok === true && intentos[0].puntos === 1 && intentos[0].respuesta.indexOf('print("Hola, mundo")') >= 0, intentos);
    comprobar('la pista 1 va al servidor (la anota aulaRecurso)', llamadas.some(l => l.fn === 'aulaRecurso' && l.args[0] === 'python' && l.args[1] === 'usarPistaPython' && l.args[2][0] === reto && l.args[2][1] === 1));
    comprobar('sin errores de JavaScript en la página', !avisos.length, avisos);
    const bien = r.filter(x => x.ok).length;
    console.log('\n' + bien + '/' + r.length + ' comprobaciones correctas');
    process.exitCode = bien === r.length ? 0 : 1;
  } finally {
    try { if (ws) ws.close(); } catch (e) { /* nada */ }
    nav.kill(); servidor.close();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) { /* Chrome aún lo tiene abierto */ }
  }
}

main().catch(e => { console.error(e); process.exit(1); });
