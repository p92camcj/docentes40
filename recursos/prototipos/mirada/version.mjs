/* Sube la versión de los juegos de mirada: node version.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
const d = new URL('.', import.meta.url), lee = f => readFileSync(new URL(f, d), 'utf8'), v = JSON.parse(lee('version.json')).version + 1;
writeFileSync(new URL('version.json', d), JSON.stringify({ version: v }) + '\n');
for (const f of ['index.html', 'mente.html', 'duelo.html', 'escribir.html', 'terror.html'])
  writeFileSync(new URL(f, d), lee(f).replace(/<html lang="es"[^>]*>/, `<html lang="es" data-v="${v}">`).replace(/(src|href)="((?:mirada|aprende|version)\.(?:js|css))[^"]*"/g, `$1="$2?v=${v}"`));
console.log('Versión ' + v);
