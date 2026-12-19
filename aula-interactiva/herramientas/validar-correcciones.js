#!/usr/bin/env node
/**
 * validar-correcciones.js — Comprueba el JSON de correcciones de los cuestionarios escritos ANTES de importarlo en el aula.
 *   node herramientas/validar-correcciones.js <escritos-sin-corregir-AAAA-MM-DD.json> <correcciones-AAAA-MM-DD.json>
 * Sale con 0 si no hay errores (los avisos no paran) y con 1 si hay alguno. Procedimiento completo: corregir-escritos.md.
 *
 * Es más estricto que importarCorreccionesEscrito (DefensasEscrito.gs): lo que pasa aquí se importa sin rechazos, salvo
 * que entre la exportación y la importación el docente haya validado alguno de esos escritos. Reglas:
 *   - el archivo es { formato: 'aula-escritos-1', correcciones: [...] }, con una corrección por cada escrito exportado
 *     (mismo código, sin repetidos ni códigos de más);
 *   - cada corrección trae una entrada por pregunta, n = 1..N en orden, con puntos (número de 0 a 10, de medio en medio
 *     punto) y motivo (una frase, de 1 a MOTIVO_MAX caracteres);
 *   - una respuesta en blanco vale 0;
 *   - nota_propuesta = media aritmética de los puntos de sus preguntas, con dos decimales como mucho.
 */
'use strict';
const fs = require('fs');

const FORMATO = 'aula-escritos-1';
const PUNTOS_MAX = 10;
const MOTIVO_MAX = 200;

/** Media aritmética redondeada a dos decimales (la que debe llevar nota_propuesta). */
function media2(l) { return Math.round(l.reduce((s, x) => s + x, 0) / l.length * 100) / 100; }
/** Un motivo es «una frase» si no hay un punto, ! o ? seguido de espacio y más texto (fuera de «..», que es código). */
function variasFrases(m) { return /[^.][.!?]\s+\S/.test(m.replace(/\.\.+/g, '')); }

/**
 * Valida las correcciones frente al archivo exportado. exportado y correcciones: objetos (JSON ya leído).
 * Devuelve { errores: [texto], avisos: [texto], n: correcciones revisadas }.
 */
function validar(exportado, correcciones) {
  const errores = [], avisos = [];
  const err = (donde, t) => errores.push((donde ? donde + ': ' : '') + t);
  if (!exportado || exportado.formato !== FORMATO || !Array.isArray(exportado.escritos)) {
    err('exportado', 'no es un archivo «' + FORMATO + '» con la lista «escritos» (¿es el que descarga «⬇ Exportar escritos sin corregir»?)');
    return { errores, avisos, n: 0 };
  }
  if (!correcciones || typeof correcciones !== 'object' || Array.isArray(correcciones)) {
    err('correcciones', 'debe ser un objeto { "formato": "' + FORMATO + '", "correcciones": [...] }');
    return { errores, avisos, n: 0 };
  }
  if (correcciones.formato !== FORMATO) err('correcciones', 'falta "formato": "' + FORMATO + '"');
  const lista = correcciones.correcciones;
  if (!Array.isArray(lista)) { err('correcciones', 'falta la lista «correcciones»'); return { errores, avisos, n: 0 }; }
  const extra = Object.keys(correcciones).filter(k => k !== 'formato' && k !== 'correcciones');
  if (extra.length) err('correcciones', 'claves de más: ' + extra.join(', ') + ' (solo «formato» y «correcciones»)');

  const porCodigo = {};
  exportado.escritos.forEach(e => { porCodigo[e.codigo] = e; });
  const vistos = {};
  lista.forEach((c, i) => {
    const donde0 = 'corrección ' + (i + 1);
    if (!c || typeof c !== 'object') { err(donde0, 'no es un objeto'); return; }
    const cod = c.codigo;
    if (typeof cod !== 'string' || !cod) { err(donde0, 'falta el código'); return; }
    const donde = cod;
    if (vistos[cod]) { err(donde, 'código repetido'); return; }
    vistos[cod] = 1;
    const e = porCodigo[cod];
    if (!e) { err(donde, 'no está en el archivo exportado (copia el código tal cual, con mayúsculas)'); return; }
    const extraC = Object.keys(c).filter(k => ['codigo', 'preguntas', 'nota_propuesta'].indexOf(k) < 0);
    if (extraC.length) err(donde, 'claves de más: ' + extraC.join(', '));
    const qs = c.preguntas;
    if (!Array.isArray(qs)) { err(donde, 'falta la lista «preguntas»'); return; }
    if (qs.length !== e.preguntas.length) { err(donde, 'trae ' + qs.length + ' preguntas y el escrito tiene ' + e.preguntas.length); return; }
    const puntos = [];
    qs.forEach((q, j) => {
      const dq = donde + ' pregunta ' + (j + 1);
      if (!q || typeof q !== 'object') { err(dq, 'no es un objeto'); return; }
      if (q.n !== j + 1) err(dq, 'n debe ser ' + (j + 1) + ' (en orden) y es ' + JSON.stringify(q.n));
      const extraQ = Object.keys(q).filter(k => ['n', 'puntos', 'motivo'].indexOf(k) < 0);
      if (extraQ.length) err(dq, 'claves de más: ' + extraQ.join(', '));
      const p = q.puntos;
      if (typeof p !== 'number' || !isFinite(p) || p < 0 || p > PUNTOS_MAX) err(dq, 'los puntos deben ser un número de 0 a ' + PUNTOS_MAX + ' (sin comillas) y son ' + JSON.stringify(p));
      else if (Math.round(p * 2) !== p * 2) err(dq, 'los puntos van de medio en medio punto (0, 0.5, 1… 10) y son ' + p);
      else puntos.push(p);
      const m = q.motivo;
      if (typeof m !== 'string' || !m.trim()) err(dq, 'falta el motivo');
      else {
        if (m.length > MOTIVO_MAX) err(dq, 'el motivo pasa de ' + MOTIVO_MAX + ' caracteres (' + m.length + '): una sola frase');
        if (m !== m.trim() || /[\u0000-\u001F]/.test(m)) err(dq, 'el motivo lleva espacios al principio o al final, o saltos de línea');
        if (variasFrases(m)) avisos.push(dq + ': el motivo parece tener más de una frase');
      }
      const resp = e.preguntas[j] ? String(e.preguntas[j].respuesta_alumno || '').trim() : '';
      if (!resp && typeof p === 'number' && p !== 0) err(dq, 'la respuesta está en blanco: vale 0');
    });
    const nota = c.nota_propuesta;
    if (typeof nota !== 'number' || !isFinite(nota) || nota < 0 || nota > PUNTOS_MAX) err(donde, 'nota_propuesta debe ser un número de 0 a ' + PUNTOS_MAX + ' (sin comillas) y es ' + JSON.stringify(nota));
    else if (puntos.length === qs.length && Math.abs(nota - media2(puntos)) > 0.001) err(donde, 'nota_propuesta debe ser la media de los puntos, ' + media2(puntos) + ', y es ' + nota);
  });
  exportado.escritos.forEach(e => { if (!vistos[e.codigo]) err(e.codigo, 'falta su corrección'); });
  return { errores, avisos, n: lista.length };
}

if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (!a || !b) {
    console.error('Uso: node herramientas/validar-correcciones.js <escritos-sin-corregir.json> <correcciones.json>');
    process.exit(2);
  }
  const leer = f => {
    try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (e) { console.error('✘ ' + f + ': no es un JSON válido (' + e.message + ')'); process.exit(1); }
  };
  const r = validar(leer(a), leer(b));
  r.avisos.forEach(t => console.log('⚠ ' + t));
  r.errores.forEach(t => console.log('✘ ' + t));
  if (r.errores.length) { console.log('\n' + r.errores.length + ' errores: corrígelos antes de importar.'); process.exit(1); }
  console.log('✔ ' + r.n + ' correcciones correctas' + (r.avisos.length ? ' (' + r.avisos.length + ' avisos)' : '') + ': se pueden importar.');
}

module.exports = { validar, media2, FORMATO };
