#!/usr/bin/env node
/**
 * escrito-chromium.js — Cuestionario escrito de la defensa en Chrome/Chromium sin interfaz, de punta a punta.
 *
 *   node herramientas/escrito-chromium.js [ruta de chrome.exe]
 *
 * La página es la del aula tal como la sirve doGet a una alumna (Interfaz.html) y su google.script.run es falso: cada
 * llamada viaja por el protocolo DevTools a node, que la ejecuta en el Apps Script simulado de probar.js (mismo código
 * del servidor, libro en memoria). Recorre: retos sin terminar (sin cuestionario) → termina → aparece con «sin apuntes»
 * → escribe → sale de la pestaña (cuenta una vez) → el aula se repinta y el borrador sigue → envía (confirmación) →
 * queda bloqueado y las salidas ya no cuentan. Después, como docente, la tarjeta «Cuestionarios escritos»: exportar
 * (descarga real del JSON, sin datos personales) e importar un archivo de correcciones (subida real con el selector);
 * y la pestaña «Defensas de hoy» → «Escritos por validar»: ve preguntas, respuestas, propuesta con motivo y salidas,
 * escribe la nota (7,5), «✓ Validar» y «Cambiar la nota»; solo cuenta la validada.
 * No despliega ni toca nada real. Sale con código 0 si todo cuadra.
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
const PUERTO_CDP = 9334;
const ANA = 'ana@g.educaand.es';

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }
async function json(url, op) { const r = await fetch(url, op); return r.json(); }

/* El aula simulada: una defensa de Linux con dos retos y Ana en curso con uno superado */
function preparar() {
  const { ctx: h, est: e } = entorno();
  h.doGet({ parameter: {} });
  const f = (hoja, claves, o) => h.guardarFila_(hoja, claves, o);
  h.ahoraMs_ = () => Date.now();
  f('GRUPOS', ['grupo_id'], { grupo_id: 'G1', nombre: 'TIC', es_taller: 'no' });
  f('ALUMNADO', ['alu_id'], { alu_id: 'A-AAAA1', grupo_id: 'G1', correo: ANA, nombre: 'Ana', activo: 'sí' });
  const hoy = new Date().toISOString().slice(0, 10);
  const id = h.guardarDefensa({ nombre: 'Defensa de prueba', grupos: ['G1'], retos_lab: { linux: 2 }, publicada: true, duracion: 120,
    franjas: [{ fecha: hoy, inicio: '00:00', fin: '23:59' }] }).def_id;
  const inicio = new Date(Date.now() - 60000); inicio.setSeconds(0, 0);
  h.guardarCitaDefensa({ def_id: id, alu_id: 'A-AAAA1', inicio: inicio.toISOString() });
  h.guardarPropuestaDefensa({ def_id: id, alu_id: 'A-AAAA1', retos: [{ reto: 'linux:0', preguntas: ['¿Qué hace ls?'] }, { reto: 'linux:1', preguntas: ['¿Qué hace mkdir?'] }] });
  h.estadoCitaDefensa(id, 'A-AAAA1', 'en_curso');
  e.activo = ANA;
  h.aulaDefensaResultado(id, 'linux', 0, { superado: true, respuesta: 'ls' });
  return { h, e, id };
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
  const { h, e, id } = preparar();
  const fila = () => h.leer_('DEF_ESCRITO').filter(x => x.alu_id === 'A-AAAA1')[0];
  let html = h.doGet({ parameter: {} }).html;
  html = html.replace(/<head[^>]*>/i, m => m + '<script>' + FALSO + '</script>');
  const servidor = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(req.url === '/aula' ? html : ''); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/aula';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'escrito-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/list'); } catch (er) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    const t = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' });
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    let n = 0, quien = ANA; const pend = {}, errores = [], dialogos = [];
    const cdp = (method, params) => new Promise((ok, ko) => { const k = ++n; pend[k] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
    const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
      if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Page.javascriptDialogOpening') { dialogos.push(m.params.message); cdp('Page.handleJavaScriptDialog', { accept: true }); }
      /* Llamada de la página al servidor simulado, como Ana */
      if (m.method === 'Runtime.bindingCalled' && m.params.name === '__srv') {
        const q = JSON.parse(m.params.payload); let bien = true, v;
        e.activo = quien;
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

    /* 1. Con un reto sin terminar: la defensa sin cuestionario */
    comprobar('la defensa en curso se ve', await js('document.body.textContent.indexOf("Defensa · Defensa de prueba") >= 0'));
    comprobar('sin retos terminados no hay cuestionario', await js('!document.querySelector(".escrito")'));

    /* 2. Termina el otro reto (desde el lab) y el aula se repinta: aparece el cuestionario con «sin apuntes» */
    h.aulaDefensaResultado(id, 'linux', 1, { superado: true, respuesta: 'mkdir tic' });
    await js('srv("alumnoDatos").then(pintarAlumno)');
    await hasta('!!document.querySelector(".escrito textarea")');
    const preguntas = await js('Array.prototype.map.call(document.querySelectorAll(".escrito textarea"), function (a) { return a.parentNode.querySelector("b").textContent; })');
    comprobar('3 preguntas escritas con su cuadro de respuesta', preguntas.length === 3, preguntas);
    comprobar('aviso «Sin apuntes» y que se envía una vez', await js('(function (t) { return t.indexOf("Sin apuntes") >= 0 && t.indexOf("Solo puedes enviarlo una vez") >= 0; })(document.querySelector(".escrito").textContent)'));
    comprobar('guardado en DEF_ESCRITO con 3 preguntas y sin enviar', !!fila() && JSON.parse(fila().preguntas).length === 3 && fila().enviado === '', fila());

    /* 3. Escribe en las dos primeras (teclado real) */
    const escribirEn = async (i, txt) => { await js('document.querySelectorAll(".escrito textarea")[' + i + '].focus()'); await cdp('Input.insertText', { text: txt }); };
    await escribirEn(0, 'Muestra la carpeta en la que estoy.');
    await escribirEn(1, 'Crea una carpeta nueva.');
    comprobar('el borrador se guarda en el navegador', await js('JSON.parse(sessionStorage.getItem("aula_escrito_' + id + '")).r[1] === "Crea una carpeta nueva."'));

    /* 4. Sale de la pestaña: abre otra y vuelve (si el navegador sin interfaz no cambia la visibilidad, eventos sintéticos) */
    const otra = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' });
    await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/activate/' + otra.id);
    await esperar(400);
    const real = await js('document.visibilityState === "hidden"');
    if (!real) await js('window.dispatchEvent(new Event("blur")); document.dispatchEvent(new Event("visibilitychange"))');
    await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/activate/' + t.id);
    await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/close/' + otra.id);
    await esperar(400);
    if (!real) await js('window.dispatchEvent(new Event("focus"))');
    await hasta('window.__llamadas.indexOf("aulaEscritoSalida") >= 0');
    await esperar(300);
    comprobar('salir de la pestaña (' + (real ? 'cambio real de pestaña' : 'eventos sintéticos') + ') cuenta 1 salida aunque lleguen blur y visibilitychange', fila().salidas === '1', fila().salidas);
    comprobar('la alumna ve el aviso de que ha salido', await js('document.querySelector(".salidas-escrito").textContent.indexOf("1 vez") >= 0'));
    /* Una segunda salida (sintética) */
    await js('window.dispatchEvent(new Event("blur"))'); await esperar(300); await js('window.dispatchEvent(new Event("focus"))');
    await esperar(300);
    comprobar('una segunda salida suma 2', fila().salidas === '2', fila().salidas);

    /* 5. El aula se repinta (como el sondeo de cada 30 s): lo escrito sigue ahí */
    await js('srv("alumnoDatos").then(pintarAlumno)');
    await hasta('!!document.querySelector(".escrito textarea")');
    comprobar('tras repintar, el borrador vuelve a los cuadros', await js('document.querySelectorAll(".escrito textarea")[0].value === "Muestra la carpeta en la que estoy." && document.querySelectorAll(".escrito textarea")[1].value === "Crea una carpeta nueva."'));

    /* 6. Envía: pide confirmación (avisa de la que falta), se guarda y queda bloqueado */
    await js('Array.prototype.filter.call(document.querySelectorAll(".escrito button"), function (b) { return b.textContent === "Enviar el cuestionario"; })[0].click()');
    await hasta('!document.querySelector(".escrito textarea")');
    comprobar('pide confirmación y avisa de la pregunta sin contestar', dialogos.length === 1 && dialogos[0].indexOf('Te queda 1 pregunta sin contestar') >= 0, dialogos);
    comprobar('el diálogo de confirmar no cuenta como salida', fila().salidas === '2', fila().salidas);
    const f = fila();
    comprobar('enviado: respuestas y hora en DEF_ESCRITO', !!f.enviado && JSON.stringify(JSON.parse(f.respuestas)) === JSON.stringify(['Muestra la carpeta en la que estoy.', 'Crea una carpeta nueva.', '']), [f.enviado, f.respuestas]);
    comprobar('se ve «Enviado» con sus respuestas y sin cuadros para escribir', await js('document.querySelector(".escrito").textContent.indexOf("Ya no se puede cambiar") >= 0 && document.querySelector(".escrito").textContent.indexOf("Crea una carpeta nueva.") >= 0 && !document.querySelector(".escrito button")'));
    comprobar('el borrador se borra del navegador', await js('sessionStorage.getItem("aula_escrito_' + id + '") === null'));

    /* 7. Bloqueado: salir ya no cuenta y volver a enviar da error */
    await js('window.dispatchEvent(new Event("blur"))'); await esperar(300); await js('window.dispatchEvent(new Event("focus"))');
    comprobar('tras enviar, salir de la pestaña ya no cuenta', fila().salidas === '2' && (await js('window.__llamadas.filter(function (x) { return x === "aulaEscritoSalida"; }).length')) === 2);
    const otraVez = await js('new Promise(function (ok) { google.script.run.withSuccessHandler(function () { ok("sin error"); }).withFailureHandler(function (er) { ok(er.message); }).aulaEscritoEnviar(' + JSON.stringify(id) + ', { respuestas: ["otra"] }); })');
    comprobar('volver a enviar da error', otraVez.indexOf('Ya enviaste') >= 0, otraVez);

    /* 8. El docente: tarjeta «Cuestionarios escritos» (la de la pestaña Defensas), exportar (descarga real) e importar (archivo real) */
    quien = DOCENTE;
    const descargas = path.join(perfil, 'descargas');
    fs.mkdirSync(descargas, { recursive: true });
    await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: descargas });
    await js('document.body.appendChild(tarjetaEscritos()).id = "t-escritos"');
    const boton = txt => 'Array.prototype.filter.call(document.querySelectorAll("#t-escritos button"), function (b) { return b.textContent === ' + JSON.stringify(txt) + '; })[0]';
    await js(boton('⬇ Exportar escritos sin corregir') + '.click()');
    let archivo = null;
    for (let i = 0; i < 50 && !archivo; i++) { archivo = fs.readdirSync(descargas).filter(x => /^escritos-sin-corregir-.*\.json$/.test(x))[0]; if (!archivo) await esperar(100); }
    comprobar('«Exportar» descarga el JSON', !!archivo, archivo);
    const J = archivo ? JSON.parse(fs.readFileSync(path.join(descargas, archivo), 'utf8')) : { escritos: [] };
    const texto = JSON.stringify(J);
    comprobar('un escrito con su código, sin seudónimo, nombre ni defensa', J.escritos.length === 1 && J.escritos[0].codigo === fila().codigo &&
      ['A-AAAA1', 'ana@', 'Defensa de prueba', id].every(t => texto.indexOf(t) < 0) && !/\bAna\b/.test(texto) /* «Anatomía de una orden» es un apartado del banco */,
      J.escritos.map(x => x.codigo));
    const cor = J.plantilla_correccion;
    cor.correcciones[0].preguntas.forEach((q, i) => { q.puntos = [10, 8, 0][i]; q.motivo = 'Motivo ' + (i + 1); });
    cor.correcciones[0].nota_propuesta = 6;
    cor.correcciones.push({ codigo: 'ESC-NOEXIS', preguntas: [], nota_propuesta: 1 });
    const subir = path.join(perfil, 'correcciones.json');
    fs.writeFileSync(subir, JSON.stringify(cor));
    const doc = await cdp('DOM.getDocument', {});
    const nodo = await cdp('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#t-escritos input[type=file]' });
    await cdp('DOM.setFileInputFiles', { nodeId: nodo.nodeId, files: [subir] });
    await hasta('document.querySelector("#t-escritos").textContent.indexOf("Guardadas 1") >= 0');
    comprobar('«Importar» sube el archivo: guarda 1 y rechaza el código desconocido', await js('(function (t) { return t.indexOf("Guardadas 1") >= 0 && t.indexOf("rechazadas 1") >= 0 && t.indexOf("ESC-NOEXIS: código desconocido") >= 0; })(document.querySelector("#t-escritos").textContent)'));
    const prop = JSON.parse(fila().propuesta || '{}');
    comprobar('la propuesta queda en DEF_ESCRITO', prop.nota === 6 && (prop.preguntas || []).map(q => q.puntos).join() === '10,8,0', prop);

    /* 9. El docente: «Defensas de hoy» → «Escritos por validar»: ve todo, edita la nota y valida; solo cuenta la validada */
    await js('PESTANA = "hoy"; vigilarPlegables(); recargar()');
    await hasta('!!document.querySelector("#menu .activa") && document.querySelector("#menu .activa").textContent === "Defensas de hoy"');
    await hasta('!!document.querySelector("#escritos-validar .escrito-validar")');
    const cuadro = () => js('document.querySelector("#escritos-validar").textContent');
    let tv = await cuadro();
    comprobar('el cuadro sale en «Defensas de hoy» con 1 por validar', tv.indexOf('Escritos por validar (1)') >= 0, tv.slice(0, 80));
    comprobar('por alumno: nombre, preguntas, sus respuestas, la propuesta con su motivo y las salidas',
      ['Ana', 'A-AAAA1', 'Defensa de prueba', preguntas[0], 'Muestra la carpeta en la que estoy.', '(en blanco)', 'Propuesta: 10 / 10 · Motivo 1', 'Propuesta: 8 / 10 · Motivo 2', 'Salió de la pestaña 2 veces', 'No cuenta hasta que la valides']
        .every(t => tv.indexOf(t) >= 0), tv.slice(0, 400));
    comprobar('la nota editable viene con la propuesta (6)', await js('document.querySelector("#escritos-validar .escrito-validar input").value') === '6');
    comprobar('sin validar, no cuenta ninguna nota', h.notaEscritoValidada_(fila()) === null && fila().nota_validada === '');
    const botonV = txt => 'Array.prototype.filter.call(document.querySelectorAll("#escritos-validar button"), function (b) { return b.textContent === ' + JSON.stringify(txt) + '; })[0]';
    /* Una nota fuera de rango no se manda */
    await js('(function (i) { i.value = "12"; })(document.querySelector("#escritos-validar .escrito-validar input"))');
    await js(botonV('✓ Validar') + '.click()');
    await esperar(300);
    comprobar('una nota de 12 no se manda', fila().nota_validada === '' && (await js('window.__llamadas.indexOf("validarEscrito")')) < 0);
    /* Escribe 7,5 con el teclado y valida */
    await js('(function (i) { i.value = ""; i.focus(); })(document.querySelector("#escritos-validar .escrito-validar input"))');
    await cdp('Input.insertText', { text: '7,5' });
    await js(botonV('✓ Validar') + '.click()');
    await hasta('document.querySelector("#escritos-validar").textContent.indexOf("Escritos por validar (0)") >= 0');
    comprobar('«✓ Validar» guarda la nota editada en DEF_ESCRITO y la propuesta sigue aparte', fila().nota_validada === '7.5' && JSON.parse(fila().propuesta).nota === 6, [fila().nota_validada]);
    comprobar('solo cuenta la validada: 7,5', h.notaEscritoValidada_(fila()) === 7.5);
    tv = await cuadro();
    comprobar('pasa a «Ya validados» con su nota', tv.indexOf('No hay escritos por validar.') >= 0 && tv.indexOf('Ya validados (1)') >= 0 && tv.indexOf('Validada: 7,5 (la propuesta era 6)') >= 0, tv.slice(0, 300));
    /* Cambiar la nota ya validada */
    await js('document.querySelector("#escritos-validar details").open = true');
    await js('(function (i) { i.value = "8"; })(document.querySelector("#escritos-validar details .escrito-validar input"))');
    await js(botonV('💾 Cambiar la nota') + '.click()');
    await hasta('document.querySelector("#escritos-validar").textContent.indexOf("Validada: 8 ") >= 0');
    comprobar('«Cambiar la nota» la cambia', fila().nota_validada === '8' && h.notaEscritoValidada_(fila()) === 8, fila().nota_validada);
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
