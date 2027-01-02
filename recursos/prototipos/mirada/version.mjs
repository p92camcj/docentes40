/* Sube la versión X.Y.Z.C de los juegos de mirada (la C sube siempre): node version.mjs [mayor|menor] ; sin nada, corrección */
import { readFileSync, writeFileSync } from 'node:fs';
const d = new URL('.', import.meta.url), lee = f => readFileSync(new URL(f, d), 'utf8'), n = JSON.parse(lee('version.json')).version.split('.').map(Number), q = process.argv[2];
if (q === 'mayor') { n[0]++; n[1] = n[2] = 0; } else if (q === 'menor') { n[1]++; n[2] = 0; } else n[2]++;
n[3]++; const v = n.join('.');
writeFileSync(new URL('version.json', d), JSON.stringify({ version: v }) + '\n');
for (const f of ['index.html', 'mente.html', 'duelo.html', 'escribir.html', 'terror.html', 'parpadeo.html', 'telequinesis.html', 'espejo.html', 'futuro.html', 'varita.html', 'anuncio.html'])
  writeFileSync(new URL(f, d), lee(f).replace(/<html lang="es"[^>]*>/, `<html lang="es" data-v="${v}">`).replace(/(src|href)="((?:mirada|aprende|version)\.(?:js|css))[^"]*"/g, `$1="$2?v=${v}"`));
console.log('Versión ' + v);
