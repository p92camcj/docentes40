/* Panel del profesor con una clase simulada. Alumnado inventado; un minuto de clase dura un segundo y medio */
const ALUMNOS = ['Altair', 'Cosmo', 'Deneb', 'Lira', 'Luna', 'Nova', 'Orión', 'Polar', 'Rigel', 'Sirio', 'Sol', 'Vega'];
const RETOS_CLASE = [[17, 'Contraseña'], [18, 'Adivina el número'], [19, 'Suma los positivos'], [20, 'Lista de la compra'], [21, 'Mayor, menor y media'], [22, 'Frase al revés']];
const FALLOS = { bucle: 'El bucle no termina', dentro: 'Pone el total a 0 dentro del bucle', puntos: 'Faltan los dos puntos', tipo: 'Falta int() en el input' };
/* Fuerza de cada uno: probabilidad de superar un intento. Quien tiene un número de reto en «tope» se atasca ahí con ese fallo */
const PERFIL = { Altair: [.6], Cosmo: [.45, 2, 'dentro'], Deneb: [.5], Lira: [.7], Luna: [.4, 1, 'bucle'], Nova: [.55, 2, 'dentro'], 'Orión': [.35, 0, 'tipo'], Polar: [.6], Rigel: [.5, 2, 'dentro'], Sirio: [.5, -1], Sol: [.75], Vega: [.55] };
const INTENTOS_EJEMPLO = [
  ['9:12', 'n = int(input())\nwhile n != 0\n    total = total + n\nprint(total)', [0, 0, 0]], ['9:14', 'n = int(input())\nwhile n != 0:\n    total = 0\n    total = total + n\nprint(total)', [0, 0, 0]],
  ['9:17', 'n = int(input())\nwhile n != 0:\n    total = 0\n    if n > 0:\n        total = total + n\n    n = int(input())\nprint(total)', [0, 0, 1]]
];
function verIntentos(nombre) {
  const d = h('dialog', { 'aria-label': 'Intentos de ' + nombre }), c = h('div'), tabla = h('div'), dice = h('div', { class: 'dice' }), P = [['4, -2, 3, 0', '7'], ['10, 5, 0', '15'], ['6, 0', '6']];
  const R = reproductor(INTENTOS_EJEMPLO.length, i => { const x = INTENTOS_EJEMPLO[i], previo = i ? INTENTOS_EJEMPLO[i - 1][1].split('\n') : null, b = bloqueCodigo(x[1]); if (previo) x[1].split('\n').forEach((l, j) => { if (!previo.includes(l)) b.children[j].classList.add('ahora'); }); poner(c, b); poner(dice, h('b', {}, 'Intento ' + (i + 1) + ', a las ' + x[0] + '. '), ['Faltan los dos puntos y total no existe al empezar.', 'Ya tiene los dos puntos. Crea total, pero dentro del bucle. Además, el bucle no termina.', 'Ya lee más datos y descarta los negativos. Le queda sacar total = 0 del bucle.'][i]); poner(tabla, tablaDatos(['Datos', 'Esperado', ''], P.map((p, j) => [p[0], p[1], x[2][j] ? '✓' : '✗']))); });
  poner(d, h('div', { class: 'fila' }, h('h2', { class: 'crece' }, 'Intentos de ' + nombre), boton('Cerrar', () => d.close())), h('p', { class: 'suave' }, 'Son de ejemplo, del reto «Suma los positivos». Resaltado, lo que cambia respecto al anterior.'), R.el, dice, c, tabla, h('div', { class: 'fila' }, boton('Ver su programa paso a paso', () => { guardar('abrir-codigo', { codigo: INTENTOS_EJEMPLO[2][1], datos: ['4', '-2', '3', '0'] }); d.close(); location.hash = 'python'; }, 'prim')), idea('intentos'));
  d.addEventListener('close', () => { R.parar(); d.remove(); }); alSalir(() => d.remove()); document.body.append(d); d.showModal(); R.ir(INTENTOS_EJEMPLO.length - 1);
}
function vistaProfesor(v) {
  let minuto, E, reloj = null, semilla; const azar = () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280, avisos = h('div', { class: 'col', 'aria-live': 'polite' }), cifras = h('div', { class: 'cifras' }), calor = h('div', { class: 'tabla' }), hora = h('b');
  const play = boton('Pausa', () => reloj ? parar() : seguir());
  function parar() { clearInterval(reloj); reloj = null; play.textContent = minuto >= 40 ? 'Clase terminada' : 'Seguir'; } function seguir() { play.textContent = 'Pausa'; reloj = setInterval(() => { if (!document.contains(play)) return parar(); tic(); pintar(); if (minuto >= 40) parar(); }, 1500); }
  function empezar() { parar(); semilla = 77; minuto = 0; E = {}; ALUMNOS.forEach(a => { E[a] = { r: 0, f: 0, total: {}, ult: 0, ayuda: null, error: '' }; }); play.disabled = false; for (let i = 0; i < 14; i++) tic(); pintar(); seguir(); }
  function tic() {
    minuto++;
    ALUMNOS.forEach(a => {
      const x = E[a], [fuerza, tope, fallo] = PERFIL[a]; if (x.r >= RETOS_CLASE.length) return;
      if (tope === -1 && minuto > 8 && !x.libre) return;
      if (azar() > .55 && !x.libre) return; x.ult = minuto; const trabado = tope === x.r && !x.libre;
      if (x.libre || (!trabado && azar() < fuerza)) { x.r++; x.f = 0; x.error = ''; x.ayuda = null; x.libre = false; if (tope === -1) x.ult = minuto + 99; } else { x.f++; x.error = trabado ? fallo : Object.keys(FALLOS)[Math.floor(azar() * 4)]; x.total[x.r] = (x.total[x.r] || 0) + 1; }
    });
  }
  const atender = (l, t) => { l.forEach(a => { E[a].ayuda = t; E[a].libre = true; }); pintar(); };
  function pintar() {
    hora.textContent = 'Minuto ' + minuto + ' de 55'; const activos = ALUMNOS.filter(a => E[a].r < RETOS_CLASE.length && !E[a].ayuda), atasco = activos.filter(a => E[a].f >= 3), parados = activos.filter(a => E[a].f < 3 && minuto - E[a].ult >= 6), hechos = ALUMNOS.reduce((s, a) => s + E[a].r, 0);
    const grupos = {}; atasco.forEach(a => { const k = E[a].r + '|' + E[a].error; (grupos[k] = grupos[k] || []).push(a); }); const comunes = Object.entries(grupos).filter(([, l]) => l.length >= 2), enGrupo = new Set(comunes.flatMap(([, l]) => l));
    poner(cifras, [[atasco.length + parados.length, 'te necesitan'], [hechos, 'retos hechos hoy'], [ALUMNOS.filter(a => minuto - E[a].ult < 5).length, 'trabajando ahora']].map(c => h('div', { class: 'tarjeta' }, h('b', {}, c[0]), c[1])));
    poner(avisos, comunes.map(([k, l]) => { const [r, f] = k.split('|'); return h('section', { class: 'tarjeta ayuda todos' }, h('h3', {}, l.length + ' fallan en lo mismo: reto ' + RETOS_CLASE[r][0]), h('p', {}, FALLOS[f] + '. Son ' + l.join(', ') + '. Quizá merece la pena explicarlo en la pizarra.'), h('div', { class: 'fila' }, boton('Explicado', () => atender(l, 'Explicado en la pizarra')), boton('Ver un intento', () => verIntentos(l[0])))); }),
      atasco.filter(a => !enGrupo.has(a)).sort((a, b) => E[b].f - E[a].f).map(a => h('section', { class: 'tarjeta ayuda' }, h('h3', {}, a + ' · reto ' + RETOS_CLASE[E[a].r][0]), h('p', {}, E[a].f + ' fallos seguidos. ' + FALLOS[E[a].error] + '.'), h('div', { class: 'fila' }, boton('Voy yo', () => atender([a], 'Has ido a su sitio')), boton('Mandar pista', () => atender([a], 'Pista enviada')), boton('Ver intentos', () => verIntentos(a))))),
      parados.map(a => h('section', { class: 'tarjeta ayuda parado' }, h('h3', {}, a + ' · reto ' + RETOS_CLASE[E[a].r][0]), h('p', {}, 'Lleva ' + (minuto - E[a].ult) + ' minutos sin hacer nada.'), h('div', { class: 'fila' }, boton('Voy yo', () => atender([a], 'Has ido a su sitio'))))),
      !atasco.length && !parados.length ? h('section', { class: 'tarjeta' }, h('p', { style: 'margin:0' }, 'Ahora mismo nadie te necesita.')) : null);
    poner(calor, h('table', { class: 'calor' }, h('tr', {}, h('th', {}, 'Alumno'), RETOS_CLASE.map(r => h('th', { title: r[1] }, r[0]))), ALUMNOS.map(a => h('tr', {}, h('td', {}, a, E[a].ayuda ? h('span', { class: 'suave' }, ' · ' + E[a].ayuda) : null), RETOS_CLASE.map((_, i) => { const f = E[a].total[i] || 0; return i < E[a].r ? h('td', { class: 'ok' }, '✓') : i === E[a].r ? h('td', { class: E[a].f >= 3 ? 'mal2' : 'va' }, f ? f + ' ✗' : '…') : h('td', {}, ''); })))));
  }
  function proyectar() {
    const d = h('dialog', { class: 'grande', 'aria-label': 'Meta de la clase' }), c = h('div'), ver = () => { const n = ALUMNOS.reduce((s, a) => s + E[a].r, 0), t = ALUMNOS.length * RETOS_CLASE.length; poner(c, h('div', { class: 'num' }, n + ' de ' + t), avance(n, t, 'Retos de la clase'), h('p', {}, n < t / 2 ? 'Vamos a por la mitad.' : 'Ya hemos pasado la mitad.')); };
    poner(d, h('h2', {}, 'Lo que lleva la clase hoy'), c, boton('Cerrar', () => d.close())); const t = setInterval(ver, 1500); d.addEventListener('close', () => { clearInterval(t); d.remove(); }); alSalir(() => { clearInterval(t); d.remove(); }); document.body.append(d); d.showModal(); ver();
  }
  alSalir(parar);
  poner(v, h('h1', {}, 'Te necesitan ahora'), h('p', { class: 'suave' }, 'Una clase simulada, con alumnado inventado. Cada minuto de clase dura segundo y medio.'), idea('atascados'), h('div', { class: 'fila' }, hora, play, boton('Empezar otra vez', empezar), boton('Proyectar la meta', proyectar)), cifras, h('div', { class: 'dos' }, avisos, h('section', { class: 'tarjeta' }, h('h2', {}, 'La clase, reto a reto'), calor, h('p', { class: 'suave peq' }, '✓ superado. El número son los fallos. En rojo, tres o más seguidos.'))), idea('intentos'), idea('pizarra')); empezar();
}
