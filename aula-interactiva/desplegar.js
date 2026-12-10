#!/usr/bin/env node
/**
 * desplegar.js — Publica el Aula interactiva con la cuenta educaand (una sola URL).
 *
 *   cd aula-interactiva && node desplegar.js
 *
 * 1. Copia las páginas de los recursos a src/R_*.html (las mismas que las webapps sueltas).
 * 2. Si no hay .clasp.json, crea el proyecto en la carpeta de Drive del Aula interactiva.
 * 3. Sube el código y despliega siempre sobre el mismo ID (la URL no cambia). El ID va en despliegue.local.json.
 */
'use strict';
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const USUARIO_CLASP = 'educaand';
const DOMINIO = 'g.educaand.es';
const CARPETA_DRIVE = '1iXZYHahZd7banR57wTarpnU_kbVPWMMD';
const RAIZ = __dirname;
const ESTADO = path.join(RAIZ, 'despliegue.local.json');
const RECURSOS = {
  R_linux: '../recursos/linux-terminal/index.html',
  R_vonneumann: '../recursos/von-neumann/index.html',
  R_binario: '../recursos/binario-ascii/index.html',
  R_python: '../recursos/python-basico/apps-script/Index.html',
  R_talentland: '../recursos/talent-land/index.html'
};

function clasp(args) {
  const cmd = 'clasp --user ' + USUARIO_CLASP + ' ' + args;
  console.log('> ' + cmd);
  const salida = execSync(cmd, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  process.stdout.write(salida);
  return salida;
}

function main() {
  Object.keys(RECURSOS).forEach(function (nombre) {
    fs.copyFileSync(path.join(RAIZ, RECURSOS[nombre]), path.join(RAIZ, 'src', nombre + '.html'));
  });
  if (!fs.existsSync(path.join(RAIZ, '.clasp.json'))) {
    const manifiesto = fs.readFileSync(path.join(RAIZ, 'src', 'appsscript.json'));
    clasp('create --type standalone --title "Aula interactiva" --parentId ' + CARPETA_DRIVE + ' --rootDir src');
    fs.writeFileSync(path.join(RAIZ, 'src', 'appsscript.json'), manifiesto); /* clasp create lo sobrescribe */
  }
  const estado = fs.existsSync(ESTADO) ? JSON.parse(fs.readFileSync(ESTADO, 'utf8')) : {};
  clasp('push --force');
  const salida = clasp('deploy ' + (estado.id ? '-i ' + estado.id + ' ' : '') + '-d "Aula interactiva ' + new Date().toISOString() + '"');
  if (!estado.id) {
    const m = salida.match(/(AKfy[\w-]+)/);
    if (!m) throw new Error('No se pudo leer el ID del despliegue');
    estado.id = m[1];
    fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 2) + '\n');
  }
  console.log('\nURL única (docente y alumnado): https://script.google.com/a/macros/' + DOMINIO + '/s/' + estado.id + '/exec');
  console.log('La primera vez: el docente abre la URL, acepta los permisos y la app crea sola su libro de datos.');
}

main();
