/* Selección final, menú y rutas */
function vistaSeleccion(v) {
  const aviso = h('p', { role: 'status', class: 'bien' }), lista = h('div', { class: 'tres' }), texto = () => { const g = (k, t) => { const l = Object.keys(IDEAS).filter(x => (votos[x] || '') === k); return l.length ? t + ':\n' + l.map(x => '- ' + IDEAS[x][0] + (comentarios[x] ? ': ' + comentarios[x] : '')).join('\n') + '\n' : ''; }; return 'Mi selección de ideas para el aula\n\n' + [g('si', 'Me las quedo'), g('cambiar', 'Con cambios'), g('no', 'No'), g('', 'Sin decidir')].filter(Boolean).join('\n'); };
  Object.keys(IDEAS).forEach(k => lista.append(h('section', { class: 'tarjeta' }, h('h3', {}, IDEAS[k][0]), h('p', { class: 'peq' }, IDEAS[k][1]), h('p', { class: 'peq suave' }, IDEAS[k][2] + '.'), votar(k), h('input', { type: 'text', style: 'width:100%;margin-top:8px;font-family:inherit;font-weight:400', placeholder: 'Comentario', 'aria-label': 'Comentario sobre ' + IDEAS[k][0], value: comentarios[k] || '', on: { input: e => { comentarios[k] = e.target.value; guardar('comentarios', comentarios); } } }))));
  poner(v, h('h1', {}, 'Mi selección'), h('p', { class: 'suave' }, 'Marca cada idea aquí o donde la pruebes. Después copia la lista y pégala en el chat. Se guarda en este navegador.'), h('div', { class: 'fila' }, boton('Copiar mi selección', async () => { const t = texto(); try { await navigator.clipboard.writeText(t); aviso.textContent = 'Copiada.'; } catch (e) { const a = h('textarea', { class: 'corto', readonly: true, value: t, 'aria-label': 'Tu selección' }); aviso.replaceChildren('Cópiala de aquí:', a); a.select(); } }, 'prim'), aviso), lista);
}
const RUTAS = { inicio: [vistaInicio, 'inicio'], leccion: [vistaLeccion, 'inicio'], repaso: [vistaRepaso, 'inicio'], python: [vistaPython, 'python'], sql: [vistaSQL, 'sql'], labs: [vistaLabs, 'labs'], linux: [vistaLinux, 'labs'], redes: [vistaRedes, 'labs'], formulas: [vistaFormulas, 'labs'], profesor: [vistaProfesor, 'profesor'], seleccion: [vistaSeleccion, ''] };
const MENU = [['inicio', '🏠', 'Inicio'], ['python', '🐍', 'Python'], ['sql', '🗃️', 'SQL'], ['labs', '🧪', 'Labs'], ['profesor', '👩‍🏫', 'Profesor']];
function ir() {
  PARAR.forEach(f => f()); PARAR = []; const r = RUTAS[location.hash.slice(1)] || RUTAS.inicio, v = $('vista');
  poner($('menu'), MENU.map(m => h('a', { href: '#' + m[0], 'aria-current': m[0] === r[1] ? 'page' : null }, h('span', { 'aria-hidden': 'true' }, m[1]), m[2])));
  v.replaceChildren(); r[0](v); contarVotos(); window.scrollTo(0, 0);
}
$('tema').addEventListener('click', () => { const s = document.documentElement.style, oscuro = s.colorScheme ? s.colorScheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; s.colorScheme = oscuro ? 'light' : 'dark'; try { localStorage.setItem('ideas-tema', s.colorScheme); } catch (e) { /* solo dura esta visita */ } });
window.addEventListener('hashchange', () => { ir(); $('vista').focus({ preventScroll: true }); }); ir();
