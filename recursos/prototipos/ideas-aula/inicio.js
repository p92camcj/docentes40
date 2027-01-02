/* Portada del alumno */
const PASOS_SESION = [['Lección: while', '8 minutos', '#leccion', 'leccion'], ['Retos 17 a 19', '3 retos', '#python', 'reto'], ['Lección: listas', '10 minutos', '', 'leccion'], ['Retos 20 a 25', '6 retos', '', 'reto'], ['Repaso de la sesión', '6 preguntas', '#repaso', 'reto'], ['Proyecto: agenda de teléfonos', 'Reto final', '', 'proyecto']];
const SEMANAS = [['16 nov', 'si'], ['23 nov', 'si'], ['30 nov', 'si'], ['7 dic', 'si'], ['14 dic', 'si'], ['Fiesta', 'libre'], ['11 ene', '']];
const avance = (n, total, texto) => h('div', { class: 'avance', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': n, 'aria-label': texto }, h('div', { style: 'width:' + Math.round(100 * n / total) + '%' }));
function vistaInicio(v) {
  const leccion = leer('leccion-fin', false), paso = leer('leccion-paso', 0), toca = leccion ? 1 : 0, fallos = pendientesRepaso();
  poner(v, h('h1', {}, 'Hola, Vega'), h('p', { class: 'suave' }, 'Así vería el aula un alumno al entrar. «Vega» y todos los datos son inventados.'),
    h('div', { class: 'dos' },
      h('div', { class: 'col' },
        h('section', { class: 'tarjeta seguir' }, h('p', { class: 'suave', style: 'margin:0' }, 'Python · Sesión 3'), h('h2', { style: 'font-size:1.4rem' }, leccion ? 'Reto 17: Contraseña' : 'Lección: while'), h('p', {}, leccion ? 'Ya has hecho la lección. Ahora, los retos.' : paso ? 'Te quedaste en la actividad ' + (paso + 1) + ' de ' + ACTIVIDADES.length + '.' : 'Repetir mientras se cumple algo. Unos 8 minutos.'), h('a', { class: 'boton', href: leccion ? '#python' : '#leccion' }, leccion ? 'Continuar: reto 17' : paso ? 'Continuar' : 'Empezar')),
        idea('continuar'),
        h('section', { class: 'tarjeta' }, h('h2', {}, 'Sesión 3: bucles y listas'), h('ol', { class: 'camino', style: 'margin-top:14px' }, PASOS_SESION.map((p, i) => h('li', { class: (i < toca ? 'hecho' : i === toca ? 'toca' : '') + (p[3] === 'proyecto' ? ' proyecto' : '') }, h('span', { class: 'nodo', 'aria-hidden': 'true' }, i < toca ? '✓' : p[3] === 'proyecto' ? '★' : i + 1), h('div', {}, h('b', {}, p[0]), h('div', { class: 'suave peq' }, p[1] + (i < toca ? ' · Hecho' : i === toca ? ' · Te toca' : ''))), p[2] ? h('a', { class: 'boton', href: p[2] }, i < toca ? 'Repetir' : 'Entrar') : null)))),
        idea('camino')),
      h('div', { class: 'col' },
        h('section', { class: 'tarjeta' }, h('h2', {}, 'Repaso de hoy'), h('p', {}, fallos.length ? 'Tienes ' + fallos.length + (fallos.length === 1 ? ' pregunta que se te resistió.' : ' preguntas que se te resistieron.') : 'Nada pendiente. Lo que falles volverá a salir aquí.'), fallos.length ? h('a', { class: 'boton', href: '#repaso' }, 'Repasar') : null),
        idea('repaso'),
        h('section', { class: 'tarjeta' }, h('h2', {}, '5 semanas seguidas'), h('div', { class: 'semanas' }, SEMANAS.map(s => h('div', { class: s[1] }, s[1] === 'si' ? '✓' : s[1] === 'libre' ? '–' : '·', h('br'), s[0]))), h('p', { class: 'suave peq' }, 'Haz un reto la semana del 11 de enero y serán 6. Las vacaciones no cuentan.')),
        idea('racha'),
        h('section', { class: 'tarjeta' }, h('h2', {}, 'Meta de la clase'), h('p', { style: 'margin:0' }, 'Entre todos lleváis 86 de 120 retos.'), avance(86, 120, 'Retos de la clase'), h('p', { class: 'suave peq' }, 'Si llegáis antes del viernes 15, la clase elige el tema del próximo proyecto.')),
        idea('meta'),
        h('section', { class: 'tarjeta' }, h('h2', {}, 'Otros labs con estas ideas'), h('p', { class: 'suave' }, 'Están en la pestaña «Labs».'), h('a', { class: 'boton', href: '#labs' }, 'Ver labs')))));
}
function vistaLabs(v) {
  const L = [['SQL', 'Consultas paso a paso y un caso que resolver.', '#sql'], ['Linux', 'El árbol de carpetas cambia con cada orden.', '#linux'], ['Redes', 'El viaje de un mensaje y averías que arreglar.', '#redes'], ['Hoja de cálculo', 'Una fórmula que se resuelve por partes.', '#formulas'], ['Python', 'Línea a línea, con las variables a la vista.', '#python'], ['Lección corta', 'Actividades de un minuto, y lo fallado vuelve.', '#leccion']];
  const otras = [['Python gráfico', 'El mismo paso a paso, con el dibujo creciendo al lado: se ve qué línea pinta cada trazo.'], ['3D', 'Deslizador de construcción: la pieza se monta forma a forma. Y «copia esta pieza» con la silueta encima.'], ['Inteligencia artificial', 'Ver por qué decide la máquina: los vecinos más cercanos, uno a uno, y el voto final.'], ['Binario y ASCII', 'Repaso de lo fallado: los números en los que te equivocas vuelven más.'], ['Von Neumann', 'Ya va paso a paso. Se le puede añadir el modo «Adivina»: ¿qué valdrá el acumulador?'], ['Criptografía', 'El cifrado César ya está como ejemplo en Python. Faltaría romperlo contando letras.']];
  poner(v, h('h1', {}, 'Las mismas ideas en cada lab'), h('p', { class: 'suave' }, 'Estos ya se pueden probar.'), h('div', { class: 'tres' }, L.map(l => h('section', { class: 'tarjeta col' }, h('h2', { style: 'margin:0' }, l[0]), h('p', { style: 'margin:0' }, l[1]), h('div', {}, h('a', { class: 'boton prim', href: l[2] }, 'Probar'))))),
    h('h2', { style: 'margin-top:28px' }, 'Cómo quedaría en los demás'), h('p', { class: 'suave' }, 'Solo están pensadas, sin hacer.'), h('div', { class: 'tres' }, otras.map(l => h('section', { class: 'tarjeta' }, h('h3', {}, l[0]), h('p', { style: 'margin:0' }, l[1])))));
}
