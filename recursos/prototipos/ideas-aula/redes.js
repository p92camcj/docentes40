/* Redes: el viaje de un mensaje y averías que diagnosticar. Direcciones públicas de documentación (RFC 5737) */
const NODOS = { pc: [45, 150, '💻', 'Tu PC', '192.168.1.20'], sw: [130, 150, '🔀', 'Switch', ''], ro: [215, 150, '📡', 'Router', '192.168.1.1'], dns: [325, 55, '📒', 'DNS', '192.0.2.53'], web: [325, 205, '🗄️', 'Web', '203.0.113.10'] };
const CABLES = [['pc', 'sw'], ['sw', 'ro'], ['ro', 'dns'], ['ro', 'web']];
const PC = '192.168.1.20', PUB = '198.51.100.7', DNSIP = '192.0.2.53', WEB = '203.0.113.10';
const VIAJE = [
  ['pc', 'Escribes www.instituto.example. Tu PC no sabe ir a un nombre: necesita una dirección IP. Se la va a pedir al DNS.', null],
  ['sw', 'El DNS no está en tu red, así que el mensaje sale hacia el router, que es la puerta de enlace. El switch lo lleva por el cable correcto.', [PC, DNSIP, '¿Qué IP tiene www.instituto.example?']],
  ['ro', 'El router cambia tu dirección privada por la pública del instituto. Las que empiezan por 192.168 no circulan por Internet.', [PUB, DNSIP, '¿Qué IP tiene www.instituto.example?']],
  ['dns', 'El DNS es la agenda de Internet: busca el nombre y encuentra su número.', [PUB, DNSIP, '¿Qué IP tiene www.instituto.example?']],
  ['ro', 'La respuesta vuelve al router, que recuerda quién preguntó y pone otra vez tu dirección privada.', [DNSIP, PC, 'Es ' + WEB]],
  ['pc', 'Ya tienes la IP. Ahora sí puedes llamar a la web.', [DNSIP, PC, 'Es ' + WEB]],
  ['ro', 'Tu PC pide la página. Va por el puerto 443, el de las webs seguras (HTTPS).', [PUB, WEB + ' : 443', 'Quiero la página de inicio']],
  ['web', 'El servidor recibe la petición y prepara la página.', [PUB, WEB + ' : 443', 'Quiero la página de inicio']],
  ['ro', 'La página vuelve partida en muchos paquetes pequeños. Si uno se pierde, se pide otra vez.', [WEB + ' : 443', PC, 'Trozos de la página']],
  ['pc', 'El navegador junta los trozos y la pinta. Todo esto, en menos de un segundo.', [WEB + ' : 443', PC, 'La página completa']]
];
const AVERIAS = { cable: ['El cable está suelto', 'Sin luz en la tarjeta de red no hay conexión: ni siquiera llegas al router.'], ip: ['La IP del PC es de otra red', 'Tu PC es 192.168.7.20 y el router 192.168.1.1: con esa máscara no están en la misma red.'], puerta: ['La puerta de enlace está mal', 'Llegas al router, pero tu PC manda lo de fuera a 192.168.1.99, que no existe.'], dns: ['El DNS está mal', 'Internet funciona con números, pero nadie traduce los nombres.'], web: ['La web está caída', 'Todo lo tuyo funciona: el problema está en el servidor.'] };
const PRUEBAS_RED = {
  luz: ['Mirar la luz del cable', a => a === 'cable' ? 'La luz está apagada.' : 'La luz parpadea.'],
  config: ['Ver la configuración (ipconfig)', a => 'IP: ' + (a === 'ip' ? '192.168.7.20' : PC) + '\nMáscara: 255.255.255.0\nPuerta de enlace: ' + (a === 'puerta' ? '192.168.1.99' : '192.168.1.1') + '\nDNS: ' + (a === 'dns' ? '192.0.2.99' : DNSIP)],
  router: ['ping 192.168.1.1 (el router)', a => a === 'cable' || a === 'ip' ? 'Sin respuesta.' : 'Responde en 1 ms.'],
  fuera: ['ping 198.51.100.1 (Internet)', a => ['cable', 'ip', 'puerta'].includes(a) ? 'Sin respuesta.' : 'Responde en 18 ms.'],
  nombre: ['nslookup www.instituto.example', a => a === 'web' ? 'Dirección: ' + WEB : 'El servidor DNS no contesta.'],
  abrir: ['Abrir la web', () => 'No se puede abrir la página.']
};
const svg = (t, a, ...hijos) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); Object.entries(a || {}).forEach(([k, x]) => e.setAttribute(k, x)); e.append(...hijos); return e; };
function vistaRedes(v) {
  const cables = {}, nodos = {}, sobre = svg('text', { class: 'sobre' }, '✉️'), datos = h('div'), dice = h('div', { class: 'dice', 'aria-live': 'polite' });
  const dibujo = svg('svg', { class: 'red', viewBox: '0 0 370 255', role: 'img', 'aria-label': 'Tu PC, un switch, el router, el servidor DNS y el servidor web, unidos por cables' }, ...CABLES.map(([a, b]) => cables[a + b] = svg('line', { x1: NODOS[a][0], y1: NODOS[a][1], x2: NODOS[b][0], y2: NODOS[b][1] })), ...Object.entries(NODOS).map(([k, n]) => nodos[k] = svg('g', {}, svg('rect', { x: n[0] - 32, y: n[1] - 22, width: 64, height: 44, rx: 10 }), svg('text', { class: 'ico', x: n[0], y: n[1] + 7 }, n[2]), svg('text', { x: n[0], y: n[1] + 35 }, n[3]), svg('text', { class: 'sub', x: n[0], y: n[1] + 47 }, n[4]))), sobre);
  const R = reproductor(VIAJE.length, i => { const [d, t, s] = VIAJE[i], n = NODOS[d], de = i ? VIAJE[i - 1][0] : d; Object.keys(nodos).forEach(k => nodos[k].classList.toggle('activo', k === d)); const camino = []; if (de !== d) { const red = ['pc', 'sw', 'ro'], f = red.indexOf(de), g = red.indexOf(d); if (f >= 0 && g >= 0) { for (let j = Math.min(f, g); j < Math.max(f, g); j++) camino.push(red[j] + red[j + 1]); } else camino.push('ro' + (f < 0 ? de : d)); } Object.entries(cables).forEach(([k, e]) => e.classList.toggle('viva', camino.includes(k))); sobre.style.transform = 'translate(' + n[0] + 'px,' + (n[1] - 28) + 'px)'; sobre.style.opacity = s ? 1 : 0; poner(dice, t); poner(datos, s ? h('dl', { class: 'sobre-datos' }, ['De', 'Para', 'Dentro'].flatMap((x, j) => [h('dt', {}, x), h('dd', {}, s[j])])) : h('p', { class: 'suave' }, 'Todavía no ha salido ningún mensaje.')); });
  const caja = h('section', { class: 'tarjeta' }); let bolsa = [], resueltas = 0;
  function nueva() {
    if (!bolsa.length) bolsa = barajar(Object.keys(AVERIAS), Date.now() % 9999); const a = bolsa.pop(); let pruebas = 0; const registro = h('pre', { class: 'pantalla', 'aria-live': 'polite' }, 'Haz una prueba para empezar.'), res = h('div', { 'aria-live': 'polite' });
    const ops = h('div', { class: 'opciones' }, barajar(Object.keys(AVERIAS), 11).map(k => boton(AVERIAS[k][0], e => { if (k !== a) { e.currentTarget.classList.add('mala'); e.currentTarget.disabled = true; return poner(res, h('p', { class: 'mal' }, 'No cuadra con las pruebas. Haz otra y vuelve a pensarlo.')); } ops.querySelectorAll('button').forEach(b => { b.disabled = true; }); e.currentTarget.classList.add('buena'); resueltas++; poner(res, h('p', { class: 'bien' }, 'Arreglado con ' + pruebas + (pruebas === 1 ? ' prueba. ' : ' pruebas. ') + AVERIAS[a][1]), boton('Otra avería', nueva, 'prim')); })));
    poner(caja, h('h2', {}, 'Un PC no abre la web. ¿Qué le pasa?'), h('p', {}, 'Haz las pruebas que necesites. Cuantas menos, mejor.' + (resueltas ? ' Llevas ' + resueltas + '.' : '')), h('div', { class: 'chips' }, Object.values(PRUEBAS_RED).map(p => boton(p[0], e => { pruebas++; registro.textContent = (pruebas === 1 ? '' : registro.textContent + '\n') + '> ' + p[0] + '\n' + p[1](a); registro.scrollTop = registro.scrollHeight; e.currentTarget.disabled = true; }))), registro, h('h3', {}, '¿Cuál es la avería?'), ops, res);
  }
  poner(v, h('h1', {}, 'Redes: el viaje de un mensaje'), h('p', { class: 'suave' }, 'Qué pasa desde que escribes una dirección hasta que ves la página.'), h('div', { class: 'dos' }, h('div', {}, h('section', { class: 'tarjeta' }, dibujo, R.el, dice, h('h3', {}, 'Lo que pone en el sobre'), datos), idea('redes')), h('div', {}, caja, idea('averias')))); R.ir(0); nueva();
}
