#!/usr/bin/env node
/**
 * telemetria-chromium.js — Sesión real de los labs con retos (Python, Linux, von Neumann) en Chrome/Chromium sin
 * interfaz, con el puente y el recolector de telemetría del aula, para comprobar los recuentos y textos que se
 * enviarían al servidor.
 *
 *   node herramientas/telemetria-chromium.js [python|linux|vonneumann|todos] [ruta de chrome.exe]
 *
 * Sin lab, prueba los tres. No despliega ni toca el libro: google.script.run es falso y apunta cada llamada. Necesita
 * Chrome (o Edge/Chromium) instalado; Python necesita además red para cargar Pyodide (si no carga, se salta su
 * «Comprobar»). Usa el protocolo DevTools con el WebSocket de node (versión 22 o posterior). Sale con código 0 si todo
 * cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const RECURSOS = path.join(RAIZ, '..', 'recursos');
const LABS = ['python', 'linux', 'vonneumann'];
const arg2 = process.argv[2], arg3 = process.argv[3];
const ELEGIDO = LABS.indexOf(arg2) >= 0 || arg2 === 'todos' ? arg2 : 'todos';
const CHROME_ARG = LABS.indexOf(arg2) >= 0 || arg2 === 'todos' ? arg3 : arg2;
const CHROMES = [CHROME_ARG, process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PUERTO_CDP = 9333;

const ESTADO = { correo: 'prueba@x', nombre: 'Prueba', grupo: 'Taller', hechos: [], pistas: {} };
const CONF = {
  python: { archivo: path.join(RECURSOS, 'python-basico', 'apps-script', 'Index.html'), prefijo: 'python-basico-', titulo: 'Python básico',
    respuestas: { estadoPython: { correo: 'prueba@x', alumno: { nombre: 'Prueba', grupo: 'Taller' }, codigos: {}, pistas: {}, hechos: {} } } },
  linux: { archivo: path.join(RECURSOS, 'linux-terminal', 'index.html'), prefijo: 'linux-terminal-', titulo: 'Terminal Linux', respuestas: { aulaEstado: ESTADO, aulaGuardar: { hechos: [] } } },
  vonneumann: { archivo: path.join(RECURSOS, 'von-neumann', 'index.html'), prefijo: 'von-neumann-', titulo: 'Máquina de von Neumann', respuestas: { aulaEstado: ESTADO, aulaGuardar: { hechos: [] } } }
};

/* Página como la sirve el aula: el lab con el puente y el recolector delante, y un google.script.run falso */
let ctxGs = null;
function gs() {
  if (ctxGs) return ctxGs;
  ctxGs = { console };
  vm.createContext(ctxGs);
  fs.readdirSync(path.join(RAIZ, 'src')).filter(f => f.endsWith('.gs')).forEach(f => vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8'), ctxGs, { filename: f }));
  return ctxGs;
}
function pagina(lab) {
  const ctx = gs(), c = CONF[lab];
  const puente = ctx.puenteJs_({ rec: lab, prefijo: c.prefijo, url: 'http://localhost/aula', local: {}, grupo: 'GPRUEBA',
    version: c.titulo + ' · v' + ctx.versionDe_(lab), entrega: null, costes: {}, defensa: false, cita: null, tareas: null });
  const falso = [
    'window.__llamadas = [];',
    'var RESPUESTAS = ' + JSON.stringify(c.respuestas) + ';',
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
  const html = fs.readFileSync(c.archivo, 'utf8');
  const m = html.match(/<head[^>]*>/i);
  const extra = '<script>' + falso + '\n' + puente + '\n' + ctx.telemetriaJs_() + '</script>';
  return m ? html.replace(m[0], m[0] + extra) : extra + html;
}

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }
async function json(url) { const r = await fetch(url); return r.json(); }

/* Abre una pestaña nueva con la página y devuelve las utilidades para manejarla */
async function abrir(url) {
  const t = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let id = 0; const pend = {}; const avisos = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') avisos.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
  const cdp = (method, params) => new Promise((ok, ko) => { const n = ++id; pend[n] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
  const VK = { Tab: 9, Enter: 13, z: 90, y: 89, v: 86, End: 35, ' ': 32, '"': 222, ',': 188, '@': 50, '+': 187, '-': 189 };
  async function tecla(key, mod) {
    const p = { key, modifiers: mod || 0, windowsVirtualKeyCode: VK[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0) };
    if (key.length === 1 && !mod) p.text = key;
    if (key === 'Enter') p.text = '\r';
    if (mod === 2 && key === 'v') p.commands = ['paste'];
    if (mod === 2 && key === 'End') p.commands = ['moveToEndOfDocument'];
    await cdp('Input.dispatchKeyEvent', Object.assign({ type: p.text ? 'keyDown' : 'rawKeyDown' }, p));
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, modifiers: mod || 0, windowsVirtualKeyCode: p.windowsVirtualKeyCode });
  }
  async function escribir(txt) { for (const ch of txt) await tecla(ch === '\n' ? 'Enter' : ch); }
  const clic = sel => js('document.querySelector(' + JSON.stringify(sel) + ').click()');
  const valor = sel => js('document.querySelector(' + JSON.stringify(sel) + ').value');
  /* Pegar al final del campo con el foco (portapapeles real; si no se puede, un evento de pegar sintético con su texto) */
  async function pegar(sel, texto) {
    const antes = await js('(() => { const t = document.querySelector(' + JSON.stringify(sel) + '); t.focus(); t.selectionStart = t.selectionEnd = t.value.length; return t.value; })()');
    let real = await js('navigator.clipboard.writeText(' + JSON.stringify(texto) + ').then(() => true, () => false)');
    if (real) { await tecla('v', 2); await esperar(200); real = (await valor(sel)) === antes + texto; }
    if (!real) {
      await js('(() => { const t = document.querySelector(' + JSON.stringify(sel) + '), d = new DataTransfer(); d.setData("text/plain", ' + JSON.stringify(texto) + ');' +
        ' const e = new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }); t.dispatchEvent(e); if (!e.defaultPrevented) t.setRangeText(' + JSON.stringify(texto) + ', t.value.length, t.value.length, "end"); t.dispatchEvent(new Event("input")); })()');
    }
    return { real, bien: (await valor(sel)) === antes + texto, antes };
  }
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Browser.grantPermissions', { origin: url.replace(/\/$/, ''), permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
  await cdp('Page.navigate', { url });
  for (let i = 0; i < 50 && !(await js('!!(window.__aulaTel && document.readyState === "complete")').catch(() => false)); i++) await esperar(200);
  return { ws, cdp, js, tecla, escribir, clic, valor, pegar, avisos };
}

/* Suma lo enviado con aulaTelemetria(lab, …, "GPRUEBA"): por reto y los intentos */
async function recoger(p, lab) {
  await p.js('window.__aulaTel.enviar()'); await esperar(500);
  await p.js('window.__aulaTel.enviar()'); await esperar(500);
  const llamadas = await p.js('window.__llamadas');
  const tel = llamadas.filter(l => l.fn === 'aulaTelemetria');
  const lotes = tel.map(l => l.args[1]);
  const retos = {}, intentos = [];
  lotes.forEach(l => { Object.keys(l.retos).forEach(c => { const x = l.retos[c], s = retos[c] = retos[c] || { teclas: 0, pegados: 0, pegado_car: 0, teoria_veces: 0, teoria_seg: 0, activo: 0, textos: [] };
    ['teclas', 'pegados', 'pegado_car', 'teoria_veces', 'teoria_seg', 'activo'].forEach(k => { s[k] += x[k]; }); s.textos.push(...x.textos); });
    intentos.push(...l.intentos); });
  return { llamadas, lotes, retos, intentos, bienDirigidos: tel.length >= 1 && tel.every(l => l.args[0] === lab && l.args[2] === 'GPRUEBA') };
}

/* ---------------------------------------------------------------- Python */
async function python(p, comprobar) {
  const { js, tecla, escribir, clic, valor } = p;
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
  const PEGADO = '  # copiado de internet';
  const pg = await p.pegar('#ed-reto', PEGADO);
  comprobar('pegar en el editor (' + (pg.real ? 'portapapeles real' : 'evento sintético') + ')', pg.bien);
  if (pg.real) { await tecla('z', 2); comprobar('Ctrl+Z deshace el pegado', (await valor('#ed-reto')) === escrito); await tecla('y', 2); }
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

  const r = await recoger(p, 'python');
  const s = r.retos[reto] || {}, otros = Object.keys(r.retos).filter(c => c !== reto);
  comprobar('lotes enviados con aulaTelemetria("python", …, "GPRUEBA") y solo del reto abierto', r.bienDirigidos && !otros.length, [r.lotes.length, otros]);
  comprobar('teclas = 15 (sin Tab, Ctrl+…, espacio en la teoría ni lo de la práctica libre)', s.teclas === 15, s.teclas);
  comprobar('1 pegado de ' + PEGADO.length + ' caracteres con su texto', s.pegados === 1 && s.pegado_car === PEGADO.length && s.textos.length === 1 && s.textos[0] === PEGADO, s.textos);
  comprobar('teoría abierta 1 vez con el reto y con segundos', s.teoria_veces === 1 && s.teoria_seg >= 5, [s.teoria_veces, s.teoria_seg]);
  comprobar('tiempo activo', s.activo >= 5, s.activo);
  if (pyOk) comprobar('1 intento superado con puntos 1 y el código', r.intentos.length === 1 && r.intentos[0].reto === reto && r.intentos[0].ok === true && r.intentos[0].puntos === 1 && r.intentos[0].respuesta.indexOf('print("Hola, mundo")') >= 0, r.intentos);
  comprobar('la pista 1 va al servidor (la anota aulaRecurso)', r.llamadas.some(l => l.fn === 'aulaRecurso' && l.args[0] === 'python' && l.args[1] === 'usarPistaPython' && l.args[2][0] === reto && l.args[2][1] === 1));
}

/* ---------------------------------------------------------------- Linux */
async function linux(p, comprobar) {
  const { js, tecla, escribir, clic, valor } = p;
  comprobar('aviso de telemetría en el lab', await js('!!document.getElementById("aula-telemetria")'));
  await esperar(300);
  /* Reto 1 («¿Dónde estoy?»: pwd, ls, cd Documentos) en la pestaña «Retos» */
  await clic('.pestana[data-vista="retos"]'); await esperar(200);
  await js('abrirReto(0); irA("retos")'); await esperar(200);
  const IN = '#term-reto input';
  await js('document.querySelector(' + JSON.stringify(IN) + ').focus()');
  /* «pw» + Tab (autocompleta a pwd) + Intro: 3 teclas; Tab no cuenta ni como tecla ni como pegado */
  await escribir('pw'); await tecla('Tab');
  const completado = await valor(IN);
  comprobar('completar con Tab sigue funcionando (pw → pwd)', /^pwd\s*$/.test(completado), completado);
  await tecla('Enter');
  /* Pegar «ls» + Intro: 1 pegado de 2 caracteres y 1 tecla */
  const pg = await p.pegar(IN, 'ls');
  comprobar('pegar en la terminal (' + (pg.real ? 'portapapeles real' : 'evento sintético') + ')', pg.bien);
  await tecla('Enter');
  /* Ctrl+L limpia la pantalla y no cuenta */
  await tecla('l', 2);
  /* Primer «Comprobar»: aún no está en Documentos → intento fallido (0) */
  await clic('#btn-comprobar'); await esperar(100);
  /* «cd Documentos» + Intro: 14 teclas; segundo «Comprobar»: superado (1) */
  await js('document.querySelector(' + JSON.stringify(IN) + ').focus()');
  await escribir('cd Documentos\n');
  await clic('#btn-comprobar'); await esperar(100);
  comprobar('el reto se supera', /superado/.test(await js('document.getElementById("reto-estado").textContent')), await js('document.getElementById("reto-estado").textContent'));
  /* Pista 1 → su teoría (con el reto abierto); el espacio para pasar diapositiva no cuenta; luego la chuleta */
  await clic('#btn-pista'); await esperar(200);
  await clic('#pistas-reto .fila button'); await esperar(200);
  await js('document.activeElement && document.activeElement.blur(); document.body.focus()');
  await tecla(' ');
  await esperar(6000);
  await clic('.pestana[data-vista="aprende"]'); await esperar(200);
  /* Práctica libre: no hay reto abierto, lo que se escribe ahí no cuenta */
  await clic('.pestana[data-vista="practica"]'); await esperar(200);
  await js('document.querySelector("#term-practica input").focus()'); await escribir('abc\n');

  const r = await recoger(p, 'linux');
  const s = r.retos['0'] || {}, otros = Object.keys(r.retos).filter(c => c !== '0');
  comprobar('lotes enviados con aulaTelemetria("linux", …, "GPRUEBA") y solo del reto abierto', r.bienDirigidos && !otros.length, [r.lotes.length, otros]);
  comprobar('teclas = 18 (sin Tab, Ctrl+L, espacio en la teoría ni lo de la práctica libre)', s.teclas === 18, s.teclas);
  comprobar('1 pegado de 2 caracteres con su texto (completar con Tab no es pegar)', s.pegados === 1 && s.pegado_car === 2 && s.textos.length === 1 && s.textos[0] === 'ls', [s.pegados, s.textos]);
  comprobar('teoría abierta 1 vez con el reto (teoría y chuleta) y con segundos', s.teoria_veces === 1 && s.teoria_seg >= 5, [s.teoria_veces, s.teoria_seg]);
  comprobar('tiempo activo', s.activo >= 5, s.activo);
  const it = r.intentos;
  comprobar('2 intentos: fallido (0) y superado (1), con las órdenes', it.length === 2 && it.every(x => x.reto === '0') && it[0].ok === false && it[0].puntos === 0 &&
    it[1].ok === true && it[1].puntos === 1 && /^pwd\s*\nls\ncd Documentos$/.test(it[1].respuesta), it);
  comprobar('la pista 1 va al servidor (la anota aulaRecurso)', r.llamadas.some(l => l.fn === 'aulaRecurso' && l.args[0] === 'linux' && l.args[1] === 'aulaPista' && l.args[2][0] === 0 && l.args[2][1] === 1));
}

/* ---------------------------------------------------------------- von Neumann */
async function vonneumann(p, comprobar) {
  const { js, escribir, clic, valor } = p;
  comprobar('aviso de telemetría en el lab', await js('!!document.getElementById("aula-telemetria")'));
  await esperar(300);
  /* Reto 1 («Sumar») elegido en «Retos»: pista 1 → su teoría */
  await clic('.pestana[data-vista="v-retos"]'); await esperar(200);
  await clic('#enunciado .btn:not(.primario)'); await esperar(200);
  await clic('#enunciado .pista .fila-p button'); await esperar(200);
  await js('document.activeElement && document.activeElement.blur(); document.body.focus()');
  await esperar(6000);
  await clic('#volver-reto'); await esperar(200);
  /* «Resolver en el simulador»: el programa se escribe en «✎ Texto» */
  await clic('#enunciado .btn.primario'); await esperar(200);
  const TX = '#texto-prog';
  const limpiar = () => js('(() => { abrirTexto(); const t = document.querySelector("#texto-prog"); t.value = ""; t.focus(); })()');
  /* Primer intento: solo copia a en @14 → falla con los 3 juegos de datos (0). Teclas: 5 + 1 + 5 + 1 + 3 = 15 */
  await limpiar();
  await escribir('+ @12\nM @14\nfin');
  comprobar('escribir el programa en el cuadro de texto', (await valor(TX)) === '+ @12\nM @14\nfin', await valor(TX));
  await js('cargarTexto(); comprobarReto()'); await esperar(100);
  const t1 = await js('document.getElementById("res-titulo").textContent');
  await js('cerrarModal("m-resultado")');
  /* Segundo intento: el programa entero pegado → superado (1) */
  const PROG = '+ @12\n+ @13\nM @14\nfin';
  await limpiar();
  const pg = await p.pegar(TX, PROG);
  comprobar('pegar el programa (' + (pg.real ? 'portapapeles real' : 'evento sintético') + ')', pg.bien);
  await js('cargarTexto(); comprobarReto()'); await esperar(100);
  const t2 = await js('document.getElementById("res-titulo").textContent');
  comprobar('primero «Todavía no» y después superado', t1 === 'Todavía no' && /superado/.test(t2), [t1, t2]);
  await js('cerrarModal("m-resultado")');
  /* Salir del reto: en el simulador libre no hay reto abierto, lo que se escribe no cuenta */
  await js('salirDeReto()'); await esperar(100);
  await limpiar(); await escribir('abc'); await js('cerrarModal("m-texto")');

  const r = await recoger(p, 'vonneumann');
  const s = r.retos['0'] || {}, otros = Object.keys(r.retos).filter(c => c !== '0');
  comprobar('lotes enviados con aulaTelemetria("vonneumann", …, "GPRUEBA") y solo del reto abierto', r.bienDirigidos && !otros.length, [r.lotes.length, otros]);
  comprobar('teclas = 15 (sin lo escrito en el simulador libre)', s.teclas === 15, s.teclas);
  /* El portapapeles de Windows guarda los saltos de línea como \r\n: se cuentan tal cual llegan */
  const pegado = (s.textos || [])[0] || '';
  comprobar('1 pegado del programa con su texto', s.pegados === 1 && s.textos.length === 1 && pegado.replace(/\r\n/g, '\n') === PROG && s.pegado_car === pegado.length, s.textos);
  comprobar('teoría abierta 1 vez desde la pista y con segundos', s.teoria_veces === 1 && s.teoria_seg >= 5, [s.teoria_veces, s.teoria_seg]);
  comprobar('tiempo activo', s.activo >= 5, s.activo);
  const it = r.intentos;
  comprobar('2 intentos: fallido (0) y superado (1), con el programa', it.length === 2 && it.every(x => x.reto === '0') && it[0].ok === false && it[0].puntos === 0 &&
    it[1].ok === true && it[1].puntos === 1 && it[1].respuesta.indexOf('@1 + @13') >= 0, it);
  comprobar('la pista 1 va al servidor (la anota aulaRecurso)', r.llamadas.some(l => l.fn === 'aulaRecurso' && l.args[0] === 'vonneumann' && l.args[1] === 'aulaPista' && l.args[2][0] === 0 && l.args[2][1] === 1));
}

const ESCENAS = { python, linux, vonneumann };

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  const labs = ELEGIDO === 'todos' ? LABS : [ELEGIDO];
  const paginas = {}; labs.forEach(l => { paginas['/' + l] = pagina(l); });
  const servidor = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(paginas[req.url] || ''); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tel-labs-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/list'); } catch (e) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    for (const lab of labs) {
      console.log('\n== ' + lab + ' ==');
      const p = await abrir(base + '/' + lab);
      const comprobar = (nombre, ok, detalle) => { todos.push({ lab, nombre, ok: !!ok }); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
      try { await ESCENAS[lab](p, comprobar); }
      catch (e) { comprobar('la sesión llega al final', false, String(e && e.message || e)); }
      comprobar('sin errores de JavaScript en la página', !p.avisos.length, p.avisos);
      try { p.ws.close(); } catch (e) { /* nada */ }
    }
    const bien = todos.filter(x => x.ok).length;
    console.log('\n' + bien + '/' + todos.length + ' comprobaciones correctas');
    process.exitCode = bien === todos.length ? 0 : 1;
  } finally {
    nav.kill(); servidor.close();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) { /* Chrome aún lo tiene abierto */ }
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { main };
