#!/usr/bin/env node
/**
 * generar-curriculo.js — Crea src/Curriculo.gs con los criterios y competencias
 * del currículo del departamento (texto literal del BOJA, del repo programaciones-departamento).
 *
 *   node herramientas/generar-curriculo.js ../../programaciones-departamento/curriculo/curriculo-departamento.json
 */
'use strict';
const fs = require('fs');
const path = require('path');

const origen = process.argv[2];
if (!origen) { console.error('Uso: node herramientas/generar-curriculo.js <curriculo-departamento.json>'); process.exit(1); }
const todo = JSON.parse(fs.readFileSync(origen, 'utf8'));
const salida = {};
Object.keys(todo).forEach(function (clave) {
  const m = todo[clave];
  const ce = {};
  (m.competencias_especificas || []).forEach(function (c) { ce[c.numero] = c.titulo; });
  const criterios = {};
  Object.keys(m.criterios_evaluacion || {}).forEach(function (curso) {
    criterios[curso] = m.criterios_evaluacion[curso].map(function (c) {
      return { codigo: c.codigo_seneca, ce: c.ce, texto: c.texto };
    });
  });
  salida[clave] = { materia: m.materia, ce: ce, criterios: criterios };
});
const js = '/* Generado por herramientas/generar-curriculo.js: no editar a mano.\n' +
  '   Criterios y competencias específicas literales de las Órdenes de 30 de mayo de 2023 (BOJA nº 104). */\n' +
  'var CURRICULO = ' + JSON.stringify(salida) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'src', 'Curriculo.gs'), js);
console.log('src/Curriculo.gs: ' + Object.keys(salida).length + ' materias, ' + js.length + ' caracteres');
