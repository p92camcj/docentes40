/* Piezas comunes: crear elementos (siempre con texto, nunca HTML), guardar en el navegador, votar ideas y reproductor de pasos */
const $ = id => document.getElementById(id);
function h(etiqueta, atributos, ...hijos) {
  const e = document.createElement(etiqueta);
  Object.entries(atributos || {}).forEach(([k, v]) => {
    if (v === null || v === undefined || v === false) return;
    if (k === 'on') Object.entries(v).forEach(([n, f]) => e.addEventListener(n, f));
    else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  });
  hijos.flat(Infinity).forEach(x => { if (x !== null && x !== undefined && x !== false) e.append(x instanceof Node ? x : String(x)); });
  return e;
}
const boton = (texto, alPulsar, clase, mas) => h('button', Object.assign({ type: 'button', class: clase, on: { click: alPulsar } }, mas), texto);
const poner = (caja, ...hijos) => { caja.replaceChildren(...hijos.flat(Infinity).filter(x => x)); return caja; };
const leer = (k, d) => { try { const v = localStorage.getItem('ideas-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
const guardar = (k, v) => { try { localStorage.setItem('ideas-' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento, se pierde al cerrar */ } };

/* Lo que hay que parar al cambiar de sección (reproducciones, relojes) */
let PARAR = [];
const alSalir = f => PARAR.push(f);

const IDEAS = {
  continuar: ['Botón «Continuar»', 'Al entrar, el alumno ve una sola cosa grande: seguir justo donde lo dejó.', 'Portada del alumno'],
  camino: ['Camino de la sesión', 'Lección, retos, repaso y proyecto en orden, con lo hecho en verde. Sustituye a la lista de labs con «Entrar».', 'Portada del alumno, todos los labs'],
  racha: ['Racha por semanas', 'Cuenta las semanas con algún reto. Las vacaciones y las semanas sin sesión abierta no la rompen, así que no castiga a quien no tiene ordenador en casa.', 'Portada del alumno'],
  meta: ['Meta de la clase', 'Un objetivo común en vez de una clasificación: nadie sale el último.', 'Portada del alumno y pizarra'],
  repaso: ['Repaso de lo fallado', 'Las preguntas falladas vuelven al día siguiente, a los 3 días y a los 7. Sirve para preparar la defensa.', 'Todos los labs'],
  leccion: ['Lecciones cortas con actividades', 'Una idea, una actividad: adivinar la salida, ordenar líneas, rellenar un hueco y cazar el error. Lo fallado vuelve al final.', 'Python, SQL, hoja de cálculo y teoría en general'],
  entiende: ['«Demuestra que lo entiendes»', 'Al superar un reto, el lab ejecuta el código del alumno y le pregunta por él. Permite usar IA, pero hay que entender lo que se entrega. Serviría como ensayo de la defensa.', 'Python, SQL, hoja de cálculo'],
  pasos: ['Python paso a paso', 'Qué línea toca, qué vale cada variable y qué cambia. Con el código de los ejemplos o con el suyo.', 'Python, Python gráfico y criptografía'],
  adivina: ['Modo «Adivina»', 'Antes de cada paso, el alumno dice qué va a pasar. Convierte mirar en pensar.', 'Todo lo que va paso a paso'],
  sqlpasos: ['SQL paso a paso', 'La consulta se parte en el orden en que trabaja la base de datos, y se ve qué filas quedan en cada paso.', 'Lab de SQL (TIC 1)'],
  sqlcaso: ['Un caso que resolver con consultas', 'Una historia con pistas: cada consulta acerca al culpable. Sería el proyecto final de la sesión.', 'Lab de SQL; también Linux, con archivos'],
  arbol: ['Árbol de carpetas en directo', 'Cada orden se ve en el dibujo: dónde estás y qué acaba de cambiar.', 'Lab de Linux'],
  redes: ['El viaje de un mensaje', 'Qué pasa al abrir una web, equipo a equipo, con los datos del sobre en cada tramo.', 'Lab de redes (TIC 1)'],
  averias: ['Arregla la red', 'Se hacen pruebas y se descarta hasta dar con la avería. Cada caso es un reto que se corrige solo.', 'Lab de redes (TIC 1)'],
  formulas: ['Fórmulas paso a paso', 'La fórmula se va resolviendo de dentro afuera. Ayuda con los SI anidados.', 'Hoja de cálculo y Wordle (TIC 1)'],
  atascados: ['«Te necesitan ahora»', 'Quién lleva varios fallos seguidos o mucho rato parado, y si varios fallan en lo mismo.', 'Panel del profesor'],
  intentos: ['Ver sus intentos', 'Cómo fue cambiando el código hasta atascarse, con las pruebas que pasaba cada vez.', 'Panel del profesor y defensas'],
  pizarra: ['Meta en la pizarra', 'Una pantalla para proyectar, sin nombres, con lo que lleva la clase.', 'Panel del profesor']
};
const VOTOS = [['si', 'Me la quedo'], ['cambiar', 'Con cambios'], ['no', 'No']];
const votos = leer('votos', {}), comentarios = leer('comentarios', {});
function contarVotos() { const n = Object.keys(IDEAS).filter(k => votos[k]).length; $('ir-seleccion').textContent = 'Mi selección ' + n + '/' + Object.keys(IDEAS).length; }
function votar(id, alCambiar) {
  const caja = h('div', { class: 'voto', role: 'group', 'aria-label': 'Qué hacer con ' + IDEAS[id][0] });
  const pintar = () => poner(caja, VOTOS.map(([v, t]) => boton(t, () => { votos[id] === v ? delete votos[id] : votos[id] = v; guardar('votos', votos); contarVotos(); pintar(); if (alCambiar) alCambiar(); }, '', { 'aria-pressed': String(votos[id] === v) })));
  pintar(); return caja;
}
function idea(id) {
  const marca = h('span', { class: 'marcada' }), ver = () => { const v = VOTOS.find(x => x[0] === votos[id]); marca.textContent = v ? v[1] : ''; };
  ver();
  return h('details', { class: 'idea' }, h('summary', {}, h('b', {}, IDEAS[id][0]), marca), h('p', {}, IDEAS[id][1]), h('p', { class: 'suave' }, 'Dónde iría: ' + IDEAS[id][2] + '.'), votar(id, ver));
}

/* Reproductor: n pasos, pintar(i) en cada uno. antes(i) puede devolver true para frenar el avance (modo «Adivina») */
function reproductor(n, pintar, antes) {
  let i = 0, reloj = null;
  const cuenta = h('span', { class: 'cuenta', 'aria-live': 'off' });
  const barra = h('input', { type: 'range', min: 0, max: Math.max(0, n - 1), value: 0, 'aria-label': 'Paso', on: { input: () => { parar(); ir(Number(barra.value)); } } });
  const atras = boton('◀', () => { parar(); ir(i - 1); }, '', { 'aria-label': 'Paso anterior' }), play = boton('Reproducir', () => { if (reloj) return parar(); if (i >= n - 1) ir(0); play.textContent = 'Pausa'; reloj = setInterval(() => { if (!document.contains(barra) || i >= n - 1) return parar(); if (antes && antes(i)) return parar(); ir(i + 1); }, 1100); });
  const sigue = boton('Siguiente ▶', () => { parar(); if (!(antes && antes(i))) ir(i + 1); }, 'prim');
  function parar() { clearInterval(reloj); reloj = null; play.textContent = 'Reproducir'; }
  function ir(x) { i = Math.max(0, Math.min(n - 1, x)); barra.value = i; cuenta.textContent = (i + 1) + ' de ' + n; atras.disabled = i === 0; sigue.disabled = i === n - 1; pintar(i); }
  alSalir(parar);
  const el = h('div', { class: 'repro' }, atras, play, cuenta, sigue, barra);
  return { el, ir, parar, paso: () => i };
}
function tablaDatos(cols, filas, clase) {
  return h('div', { class: 'datos', tabindex: 0 }, h('table', {}, h('thead', {}, h('tr', {}, cols.map(c => h('th', { scope: 'col' }, c)))), h('tbody', {}, filas.length ? filas.map((f, i) => h('tr', { class: clase ? clase(f, i) : null }, f.map(v => h('td', {}, v === null ? 'NULL' : v)))) : h('tr', {}, h('td', { colspan: cols.length || 1, class: 'suave' }, 'Ninguna fila')))));
}
/* Carga un script de fuera una sola vez */
const CARGAS = {};
const cargarScript = url => CARGAS[url] = CARGAS[url] || new Promise((ok, ko) => document.head.append(h('script', { src: url, on: { load: ok, error: () => { delete CARGAS[url]; ko(new Error('No se ha podido descargar. Comprueba la conexión y vuelve a probar.')); } } })));
