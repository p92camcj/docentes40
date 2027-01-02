/* Motor común de los prototipos: retos por niveles, teoría, pistas, nota por sesión, defensa y retos nuevos con IA.
   Habla con el aula como los demás labs: google.script.run (aulaEstado, aulaGuardar, aulaPista) y window.__aula….
   Cada lab da su «tipo» (cómo se monta, corrige y valida un reto) y sus retos, escritos en el mismo formato que los de la IA.
   Sin dobles barras en el código: Apps Script las toma por comentarios. */
const FORMATO_RETO = 'aula-reto-1', NIVELES = { 1: 'Inicial', 2: 'Medio', 3: 'Difícil' };
const el = (t, c, ...h) => { const e = document.createElement(t); if (c) e.className = c; e.append(...h.filter(x => x !== null && x !== undefined)); return e; };
const boton = (txt, f, c) => { const b = el('button', c || '', txt); b.type = 'button'; b.onclick = f; return b; };

/* ---------- Validación común (las mismas reglas que RetosPropios.gs) ---------- */
const LIM = { json: 20000, titulo: 80, enunciado: 1500, pista: 400, errores: 5, error: 200 };
const esObjeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
function campos(o, si, campo, mal) { Object.keys(o).forEach(k => { if (!si.includes(k)) mal(campo, 'campo no permitido «' + String(k).slice(0, 40) + '»'); }); }
function listaV(v, campo, min, max, mal) {
  if (v === undefined || v === null) { if (min) mal(campo, 'falta (lista de ' + min + ' a ' + max + ')'); return []; }
  if (!Array.isArray(v)) { mal(campo, 'debe ser una lista [ … ]'); return []; }
  if (v.length < min || v.length > max) { mal(campo, 'de ' + min + ' a ' + max + ' elementos y tiene ' + v.length); return []; } return v;
}
function numeroV(v, campo, min, max, mal) { if (typeof v !== 'number' || !isFinite(v) || v < min || v > max) { mal(campo, 'debe ser un número de ' + min + ' a ' + max); return min; } return v; }
function textoV(v, campo, op, mal) {
  if (v === undefined || v === null || v === '') { if (!op.opcional) mal(campo, 'falta'); return ''; }
  if (typeof v !== 'string') { mal(campo, 'debe ser texto entre comillas'); return ''; }
  let t = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, ''); if (!op.codigo) t = t.trim();
  if (op.unaLinea && /[\n\t]/.test(t)) { mal(campo, 'debe ir en una sola línea'); return ''; }
  if (t.length > op.max) { mal(campo, 'más de ' + op.max + ' caracteres (tiene ' + t.length + ')'); return ''; }
  if (op.min && t.length < op.min) { mal(campo, 'demasiado corto (al menos ' + op.min + ' caracteres)'); return ''; }
  if (!op.codigo) { const p = mdMal(t, !!op.md); if (p) { mal(campo, p); return ''; } } return t;
}
function mdMal(t, md) {
  if (/<\s*\/?\s*[A-Za-z!?]/.test(t)) return 'sin HTML (si es una comparación, deja un espacio después de «<»)';
  if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(t)) return 'sin entidades HTML: escribe el carácter tal cual';
  if (/\b(javascript|vbscript|data)\s*:/i.test(t)) return 'sin «javascript:», «data:» ni parecidos';
  if (/\]\s*\(|!\[/.test(t)) return 'sin enlaces ni imágenes'; if (/```|~~~/.test(t)) return 'sin bloques de código (usa `código` en línea)';
  if (!md && /`|\*\*/.test(t)) return 'sin formato (ni ` ni **)'; if ((t.match(/`/g) || []).length % 2) return 'hay un ` sin cerrar';
  if ((t.replace(/`[^`]*`/g, '').match(/\*\*/g) || []).length % 2) return 'hay un ** sin cerrar'; return '';
}
/* Valida un reto (texto JSON u objeto). Nunca ejecuta nada de lo que llega */
function validaReto(entrada, lab, tipo) {
  const errores = [], mal = (c, m) => { if (errores.length < 30) errores.push(c + ': ' + m); }; let o = entrada;
  if (typeof entrada === 'string') {
    if (entrada.length > LIM.json) return { errores: ['reto: el JSON tiene más de ' + LIM.json + ' caracteres'] };
    const a = entrada.indexOf('{'), b = entrada.lastIndexOf('}'); if (a < 0 || b < a) return { errores: ['reto: no encuentro el JSON. Copia la respuesta entera de la IA, de { a }'] };
    try { o = JSON.parse(entrada.slice(a, b + 1)); } catch (e) { return { errores: ['reto: no es un JSON válido (' + String(e.message).slice(0, 120) + ')'] }; }
  }
  if (!esObjeto(o)) return { errores: ['reto: debe ser un objeto { … }'] };
  campos(o, ['formato', 'id', 'lab', 'nivel', 'titulo', 'enunciado', 'pista', 'errores_tipicos', ...tipo.campos], 'reto', mal);
  if (o.formato !== FORMATO_RETO) mal('formato', 'debe ser "' + FORMATO_RETO + '"'); if (o.lab !== lab) mal('lab', 'debe ser "' + lab + '"');
  if (typeof o.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(o.id)) mal('id', 'de 3 a 40 caracteres: minúsculas sin tildes, cifras y guiones');
  if (![1, 2, 3].includes(o.nivel)) mal('nivel', 'debe ser 1, 2 o 3');
  const r = { formato: FORMATO_RETO, id: String(o.id), lab, nivel: o.nivel, titulo: textoV(o.titulo, 'titulo', { max: LIM.titulo, min: 3, unaLinea: true }, mal), enunciado: textoV(o.enunciado, 'enunciado', { max: LIM.enunciado, min: 10, md: true }, mal),
    pista: textoV(o.pista, 'pista', { max: LIM.pista, min: 3, md: true }, mal), errores_tipicos: listaV(o.errores_tipicos, 'errores_tipicos', 1, LIM.errores, mal).map((t, i) => textoV(t, 'errores_tipicos[' + i + ']', { max: LIM.error, min: 3, md: true }, mal)) };
  try { Object.assign(r, tipo.valida(o, mal)); } catch (e) { mal('reto', 'no tiene la forma esperada'); }
  return errores.length ? { errores } : { errores, reto: r };
}
/* Markdown limitado → nodos (nunca innerHTML) */
function mdLinea(t) { return t.split(/(`[^`]*`|\*\*[^*]+\*\*)/).filter(Boolean).map(x => x[0] === '`' ? el('code', '', x.slice(1, -1)) : x.slice(0, 2) === '**' ? el('b', '', x.slice(2, -2)) : x); }
function md(t) {
  return t.split(/\n{2,}/).flatMap(b => { const s = [], l = b.split('\n'); let ul = null;
    for (const x of l) { if (x.slice(0, 2) === '- ') { if (!ul) s.push(ul = el('ul')); ul.append(el('li', '', ...mdLinea(x.slice(2)))); } else { ul = null; s.push(el('p', '', ...mdLinea(x))); } } return s; });
}

/* ---------- Predecir, responder y explicar ----------
   Cualquier tipo de reto puede llevar cuatro campos más: «prediccion» (se pregunta antes de verlo), «pregunta» (se contesta después),
   «explicar» (hay que contar con palabras lo que se ha hecho) y «predecir» (el trabajo ya está hecho: solo se predice, se mira y se contesta).
   conPreguntas envuelve el tipo del lab. El banco de peces trae los suyos y no pasa por aquí */
const sinMd = t => t.replace(/[`*]/g, ''), PREGUNTAS = ['prediccion', 'pregunta', 'explicar', 'predecir'];
let serieOps = 0;
function opciones(texto, ops, puesta, f) { const n = 'opc' + ++serieOps, c = el('fieldset', 'opciones', el('legend', '', ...mdLinea(texto))); ops.forEach((o, i) => { const q = el('input'); q.type = 'radio'; q.name = n; q.checked = puesta === i; q.onchange = () => f(i); c.append(el('label', '', q, el('span', '', ...mdLinea(o)))); }); return c; }
async function copiaTexto(t, aviso, bien) { try { await navigator.clipboard.writeText(t); aviso.textContent = bien; } catch (e) { const m = el('textarea', 'corto'); m.value = t; m.readOnly = true; aviso.replaceChildren('Cópialo a mano:', m); m.select(); } }
function conPreguntas(B) {
  const tiene = r => PREGUNTAS.some(k => r[k]), dentro = v => esObjeto(v) && 'dentro' in v ? v.dentro : v, hecho = r => B.mira ? B.inicial(r) : B.resuelto ? B.resuelto(r) : r.sol || r.solucion;
  const vacio = r => ({ dentro: r.predecir ? hecho(r) : B.inicial(r), p: -1, w: '', ok: false, q: -1, t: '' }), entera = (r, v) => esObjeto(v) && 'dentro' in v ? Object.assign(vacio(r), v, r.predecir && !v.ok ? { dentro: hecho(r) } : {}) : Object.assign(vacio(r), v === undefined || r.predecir ? {} : { dentro: v });
  return Object.assign({}, B, {
    base: B, dentro, prueba: r => B.prueba(r), campos: [...B.campos, ...PREGUNTAS], inicial: r => tiene(r) ? vacio(r) : B.inicial(r), resuelto: r => tiene(r) ? { dentro: hecho(r), p: 0, w: 'porque sí, de prueba', ok: true, q: r.pregunta ? r.pregunta.correcta : -1, t: 'x'.repeat(60) } : hecho(r),
    resumen: v => esObjeto(v) && 'dentro' in v ? [v.w ? 'Predicción ' + (v.p + 1) + ': ' + v.w : '', v.t ? 'Explicación: ' + v.t : '', v.q >= 0 ? 'Respuesta: ' + (v.q + 1) : '', B.resumen(v.dentro)].filter(Boolean).join('\n') : B.resumen(v),
    valida(o, mal) {
      const r = B.valida(o, mal), ops = (q, k, si) => { if (!esObjeto(q)) { mal(k, 'un objeto'); return null; } campos(q, si, k, mal); return { texto: textoV(q.texto, k + '.texto', { max: 300, min: 5, md: true }, mal), opciones: listaV(q.opciones, k + '.opciones', 2, 4, mal).map((t, i) => textoV(t, k + '.opciones[' + i + ']', { max: 200, min: 1, md: true }, mal)) }; };
      for (const k of ['explicar', 'predecir']) { if (o[k] !== undefined && typeof o[k] !== 'boolean') mal(k, 'true o false'); if (o[k] === true) r[k] = true; }
      if (o.prediccion !== undefined) r.prediccion = ops(o.prediccion, 'prediccion', ['texto', 'opciones']);
      if (o.pregunta !== undefined) { const q = r.pregunta = ops(o.pregunta, 'pregunta', ['texto', 'opciones', 'correcta', 'explica']); if (q) { q.correcta = numeroV(o.pregunta.correcta, 'pregunta.correcta', 0, Math.max(0, q.opciones.length - 1), mal); if (!Number.isInteger(q.correcta)) mal('pregunta.correcta', 'un número entero, contando desde 0'); q.explica = textoV(o.pregunta.explica, 'pregunta.explica', { max: 400, min: 5, md: true }, mal); } }
      if (r.predecir && !(r.prediccion && r.pregunta)) mal('predecir', 'hacen falta también prediccion y pregunta'); return r;
    },
    async corrige(r, v0, puesto) {
      const suyo = puesto && puesto.dentro ? puesto.dentro() : puesto; if (!tiene(r)) return B.corrige(r, dentro(v0), suyo); const v = entera(r, v0);
      if (r.prediccion && !(v.ok && r.prediccion.opciones[v.p])) return { ok: false, msg: 'Primero haz tu predicción.' };
      const x = r.predecir ? { ok: true, msg: '¡Bien!' } : await B.corrige(r, v.dentro, suyo); if (!x.ok) return x; const falta = m => Object.assign({}, x, { ok: false, msg: (r.predecir ? '' : 'Lo que has hecho está bien. ') + m });
      if (r.explicar && String(v.t).trim().length < 60) return falta('Falta explicarlo, con al menos 60 letras.'); if (r.pregunta && !r.pregunta.opciones[v.q]) return falta('Falta contestar a la pregunta.'); if (r.pregunta && v.q !== r.pregunta.correcta) return falta('La respuesta a la pregunta no es esa. Vuelve a mirarlo y piénsalo otra vez.');
      return Object.assign({}, x, { msg: [x.msg + (r.pregunta ? ' ' + sinMd(r.pregunta.explica) : ''), r.explicar ? 'Prepárate para explicarlo y cambiarlo en la defensa.' : '', r.prediccion ? 'Habías predicho: «' + sinMd(r.prediccion.opciones[v.p]) + '». Acertar no cuenta para la nota; entender la diferencia, sí.' : ''].filter(Boolean).join('\n') });
    },
    monta(caja, r, v0, cambio) {
      if (!tiene(r)) return B.monta(caja, r, dentro(v0), cambio); const v = entera(r, v0), pre = el('div'), zona = el('div'), fin = el('div'); let p = null, viva = true;
      const prueba = async () => { if (!p) return; const x = await B.corrige(r, p.valor(), p); if (viva && p.muestra) p.muestra(x); };
      const pon = () => { zona.replaceChildren(); if (r.predecir && B.mira) { B.mira(zona, r); return; } try { p = B.monta(zona, r, v.dentro, cambio); } catch (e) { zona.replaceChildren(); p = B.monta(zona, r, r.predecir ? hecho(r) : B.inicial(r), cambio); } if (r.predecir) { zona.append(el('div', 'fila', boton('Probar cambios', prueba))); prueba(); } };
      const pinta = () => {
        const abierto = !r.prediccion || v.ok; fin.hidden = !abierto; if (abierto) pon(); else if (r.predecir) zona.replaceChildren(B.fijo(r)); if (!r.prediccion) return;
        if (v.ok) { pre.replaceChildren(el('div', 'hecha', el('b', '', 'Tu predicción: '), ...mdLinea(r.prediccion.opciones[v.p] || ''), el('p', 'peq suave', v.w))); return; }
        const w = el('textarea', 'corto'), av = el('p', 'mal'); w.value = v.w; w.maxLength = 400; w.oninput = () => { v.w = w.value; cambio(); }; av.setAttribute('role', 'status');
        pre.replaceChildren(el('div', 'hecha', opciones(r.prediccion.texto, r.prediccion.opciones, v.p, i => { v.p = i; cambio(); }), el('label', 'rotulo', '¿Por qué lo crees?', w), el('div', 'fila', boton(r.predecir ? 'Guardar mi predicción y verlo' : 'Guardar mi predicción y empezar', () => { if (v.p < 0 || v.w.trim().length < 10) { av.textContent = v.p < 0 ? 'Elige una opción.' : 'Escribe por qué, aunque no estés seguro.'; return; } v.ok = true; pinta(); cambio(); }, 'prim')), av));
      };
      if (r.explicar) { const x = el('textarea', 'corto'), d = el('div', 'peq'); x.value = v.t; x.maxLength = 800; x.oninput = () => { v.t = x.value; cambio(); }; d.setAttribute('role', 'status'); fin.append(el('label', 'rotulo', 'Explica con tus palabras qué has hecho y por qué, y qué le pediste a la IA si la usaste', x), el('div', 'fila', boton('Copiar un encargo para la IA', () => copiaTexto(['Soy alumno de bachillerato y estoy con este reto: ' + sinMd(r.enunciado), '', '[ESCRIBE AQUÍ QUÉ QUIERES HACER TÚ]', '', ...B.paraIA(r, p ? p.valor() : v.dentro), '', 'Después, explícamelo paso a paso con palabras sencillas y hazme dos preguntas para comprobar que lo he entendido. No me des las respuestas hasta que conteste.'].join('\n'), d, 'Copiado. Cambia la línea entre corchetes por tu idea.'))), d); }
      if (r.pregunta) fin.append(el('div', 'hecha', opciones(r.pregunta.texto, r.pregunta.opciones, v.q, i => { v.q = i; cambio(); })));
      caja.append(...(r.predecir ? [zona, pre, fin] : [pre, zona, fin])); pinta();
      return { valor: () => ({ dentro: p ? p.valor() : v.dentro, p: v.p, w: v.w, ok: v.ok, q: v.q, t: v.t }), quita: () => { viva = false; if (p && p.quita) p.quita(); }, muestra: x => { if (p && p.muestra && !r.predecir) p.muestra(x); }, dentro: () => p };
    },
    encargo: [...B.encargo, '- Opcionales, en cualquier reto. "prediccion" {"texto", "opciones"}: se pregunta antes de empezar. "pregunta" {"texto", "opciones", "correcta", "explica"}: se contesta al final; "correcta" cuenta desde 0. De 2 a 4 opciones, sin repetir la misma posición de la correcta. "explicar": true si tiene que contar con sus palabras lo que ha hecho.', '- "predecir": true para un reto solo de predecir: se enseña la "solucion" ya hecha, se pregunta qué pasará, se ve y se contesta. Lleva "prediccion" y "pregunta". El enunciado no dice qué va a pasar.']
  });
}

/* ---------- Ensayo de la defensa: un reto superado, un cambio en directo, una pregunta y en qué fijarse ---------- */
function ensayoDefensa(L, T, RET, leeResp, superado) {
  const B = T.base || T, nodo = el('section', 'tarjeta ensayo'), sel = el('select'), hoja = el('div'), ids = Object.keys(L.defensa), i = {}; let p = null; sel.setAttribute('aria-label', 'Reto que se defiende');
  async function pon(k, c) {
    if (p && p.quita) p.quita(); p = null; const n = RET.findIndex(r => r.id === k), r = Object.assign({}, RET[n], { libre: true }), g = leeResp(n), zona = el('div'), sal = el('p', 'suave'), b = boton('Probar el cambio', async () => { const x = await B.corrige(r, p.valor(), p); if (p.muestra) p.muestra(x); sal.className = x.ok || B.medida ? 'suave' : 'mal'; sal.textContent = x.msg.replace(/^¡Bien! /, ''); }, 'prim'); sal.setAttribute('role', 'status'); sal.style.whiteSpace = 'pre-wrap';
    const v = g === undefined ? B.inicial(r) : T.dentro ? T.dentro(g) : g; hoja.replaceChildren(el('div', 'hecha', el('p', '', el('b', '', 'Cambia: '), ...mdLinea(c.cambia)), el('p', '', el('b', '', 'Contesta: '), ...mdLinea(c.pregunta)), el('details', '', el('summary', '', 'Para el docente: en qué fijarse'), el('p', '', ...mdLinea(c.fijate)))), zona, el('div', 'fila', b), sal);
    b.disabled = true; try { await B.listo(r); } catch (e) { sal.textContent = 'No se ha podido cargar. Revisa la conexión.'; return; } try { p = B.monta(zona, r, v, () => {}); } catch (e) { zona.replaceChildren(); p = B.monta(zona, r, B.inicial(r), () => {}); } b.disabled = false;
  }
  nodo.append(el('h2', '', 'Ensayar la defensa'), el('p', '', 'Elige un reto que hayas superado. Te sale un cambio para hacerlo en directo y una pregunta. Explícalo en voz alta mientras lo haces. Lo que cambies aquí no toca tu reto ni tu nota.'), el('div', 'fila', sel, boton('Sacar una tarjeta', () => { const k = sel.value; if (!k) return; i[k] = ((i[k] ?? -1) + 1) % L.defensa[k].length; pon(k, L.defensa[k][i[k]]); }, 'prim')), hoja);
  return { id: 'defensa', titulo: 'Ensayar la defensa', nodo, abre: () => { const a = sel.value, h = ids.filter(k => superado(RET.findIndex(r => r.id === k))); sel.replaceChildren(...(h.length ? h : ['']).map(k => { const o = el('option', '', k ? RET.find(r => r.id === k).titulo : 'Aún no has superado ninguno'); o.value = k; return o; })); if (h.includes(a)) sel.value = a; } };
}

/* ---------- El lab ---------- */
function Lab(L) {
  const T = L.tipo.campos.includes('pregunta') ? L.tipo : conPreguntas(L.tipo), W = window, DEF = !!W.__aulaDefensa || /^#defensa/.test(location.hash), GAS = typeof google !== 'undefined' && google.script && google.script.run ? google.script.run : null;
  const leer = (k, d) => { if (DEF) return d; try { const v = JSON.parse(localStorage.getItem(L.prefijo + k)); return v === null ? d : v; } catch (e) { return d; } };
  /* El aula guarda hasta 45 000 caracteres por lab y alumno (MAX_LOCAL) */
  const ocupa = () => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const c = localStorage.key(i); if (c.startsWith(L.prefijo)) n += c.length + localStorage.getItem(c).length * 1.1; } return n; };
  const guardar = (k, v) => { if (DEF) return; try { localStorage.setItem(L.prefijo + k, JSON.stringify(v)); if (ocupa() > 42000) avisa('Llevas mucho guardado y el aula admite un máximo. Borra algún reto creado con IA.'); } catch (e) { avisa('No queda sitio para guardar en este navegador.'); } };
  const RET = L.retos.map((r, i) => { const o = Object.assign({ formato: FORMATO_RETO, lab: L.id }, r), v = validaReto(o, L.id, T); return Object.assign(o, v.reto, { n: i }); }), SES = L.sesiones || [RET.length];
  const CITA = DEF && Array.isArray(W.__aulaDefensaRetos) ? W.__aulaDefensaRetos.map(Number).filter(i => RET[i]) : null, MIOS = CITA || RET.map((_, i) => i);
  let pr = leer('progreso', {}); pr = { hechos: (Array.isArray(pr.hechos) ? pr.hechos : []).filter(i => RET[i]), pistas: esObjeto(pr.pistas) ? pr.pistas : {} };
  let resp = leer('resp', {}); if (!esObjeto(resp)) resp = {};
  let propios = leer('propios', []); propios = (Array.isArray(propios) ? propios : []).filter(p => p && p.reto && !validaReto(p.reto, L.id, T).errores.length);
  let act = null, puesto = null, vista = 'retos', turno = 0;
  const esP = k => typeof k === 'string', retoDe = k => esP(k) ? (propios.find(p => 'P' + p.reto.id === k) || {}).reto : RET[k], hecho = k => esP(k) ? !!(propios.find(p => 'P' + p.reto.id === k) || {}).h : pr.hechos.includes(k);
  const coste = i => { const c = W.__aulaCostePista ? Number(W.__aulaCostePista(i)) : .25; return isNaN(c) ? .25 : Math.min(1, Math.max(0, c)); }, bloq = i => !DEF && !esP(i) && typeof W.__aulaBloqueado === 'function' && W.__aulaBloqueado(i);
  const tel = () => DEF ? null : W.__aulaTel || null, num = x => String(Math.round(x * 100) / 100).replace('.', ',');
  const valor = i => pr.hechos.includes(i) ? 1 - (pr.pistas[i] && pr.pistas[i].pen ? coste(i) : 0) : 0;
  function notas() { let a = 0; return SES.map((n, s) => { let t = 0; for (let i = a; i < a + n; i++) t += valor(i); a += n; return { s: s + 1, nota: t / n * 10, hechos: pr.hechos.filter(i => i >= a - n && i < a).length, n }; }); }

  /* Página */
  const raiz = document.getElementById('lab'), cab = el('header', ''), nav = el('nav', 'fila pestanas'), zona = el('div'), avisoP = el('p', 'mal');
  avisoP.setAttribute('role', 'status'); const avisa = t => { avisoP.textContent = t; };
  const marcador = el('p', 'peq suave'); cab.append(el('h1', '', L.titulo), el('p', 'suave', DEF ? 'Defensa: solo tus retos. No hay teoría ni pistas.' : L.sub), marcador);
  const V = { retos: { t: 'Retos', n: el('div') } }; if (!DEF) { V.teoria = { t: 'Teoría', n: el('div', 'tarjeta teoria') }; (L.extras || []).concat(L.defensa ? [ensayoDefensa(L, T, RET, n => resp[n], n => pr.hechos.includes(n))] : []).forEach(x => V[x.id] = { t: x.titulo, n: x.nodo, abre: x.abre }); V.ia = { t: 'Crear un reto con IA', n: el('div') }; }
  nav.setAttribute('aria-label', 'Partes'); for (const k in V) { V[k].b = boton(V[k].t, () => ir(k)); nav.append(V[k].b); zona.append(V[k].n); } if (DEF) nav.hidden = true; raiz.append(cab, nav, avisoP, zona);
  function ir(k) { vista = k; for (const q in V) { V[q].n.hidden = q !== k; V[q].b.setAttribute('aria-pressed', q === k); } if (V[k].abre) V[k].abre(); const t = tel(); if (t) { if (k === 'retos') { t.teoria(false); t.reto(esP(act) ? null : act); } else if (k === 'teoria') t.teoria(true); else { t.teoria(false); t.reto(null); } } }

  /* Retos */
  const mapa = el('nav', 'mapa'), caja = el('div', 'reto'), enun = el('section', 'tarjeta'), trab = el('section', 'tarjeta trabajo'), hueco = el('div'), res = el('div', 'res'), bot = boton('Comprobar', comprueba, 'prim'), vuelve = boton('Empezar de cero', () => { if (puesto && !(JSON.stringify(puesto.valor()) === JSON.stringify(T.inicial(retoDe(act))))) { if (vuelve.dataset.ok !== '1') { vuelve.dataset.ok = '1'; vuelve.textContent = '¿Seguro? Se borra lo que llevas'; return; } } delete resp[act]; guardar('resp', resp); abre(act); }), pie = el('div', 'fila', bot, vuelve);
  res.setAttribute('aria-live', 'polite'); mapa.setAttribute('aria-label', 'Lista de retos'); trab.append(hueco, pie, res); caja.append(enun, trab); V.retos.n.append(mapa, caja);
  const bReto = (k, r, txt) => { const b = boton('', () => abre(k), 'n' + r.nivel + (hecho(k) ? ' hecho' : '')); b.append(el('b', '', (hecho(k) ? '✓ ' : '') + txt), el('small', '', NIVELES[r.nivel])); b.setAttribute('aria-pressed', k === act); b.setAttribute('aria-label', txt + ', ' + r.titulo + ', nivel ' + NIVELES[r.nivel].toLowerCase() + (hecho(k) ? ', superado' : '')); b.title = r.titulo; return b; };
  function pintaMapa() {
    mapa.replaceChildren(...MIOS.map((i, j) => bReto(i, RET[i], String(j + 1))), ...(DEF ? [] : propios.map(p => bReto('P' + p.reto.id, p.reto, 'IA: ' + p.reto.titulo))));
    marcador.textContent = DEF ? '' : notas().map(x => (SES.length > 1 ? 'Sesión ' + x.s + ': ' : '') + x.hechos + ' de ' + x.n + ' retos · nota provisional ' + num(x.nota)).join(' | ');
  }
  async function abre(k) {
    const r = retoDe(k), yo = ++turno; if (!r) return; act = k; if (puesto && puesto.quita) puesto.quita(); puesto = null; res.replaceChildren(); vuelve.dataset.ok = ''; vuelve.textContent = 'Empezar de cero'; pintaMapa(); guardar('vista', k);
    const i = MIOS.indexOf(k); enun.replaceChildren(el('p', 'nivel n' + r.nivel, 'Nivel ' + NIVELES[r.nivel].toLowerCase() + (esP(k) ? ' · reto de práctica, no cuenta para la nota' : bloq(k) ? ' · tarea entregada: modo práctica' : '')), el('h2', '', (esP(k) ? '' : (i + 1) + '. ') + r.titulo), ...md(r.enunciado)); if (!DEF) pintaPistas(k, r);
    if (esP(k)) enun.append(el('div', 'fila', boton('Borrar este reto', () => { propios = propios.filter(p => 'P' + p.reto.id !== k); delete resp[k]; guardar('propios', propios); guardar('resp', resp); abre(MIOS[0]); })));
    hueco.replaceChildren(); bot.disabled = true; bot.textContent = 'Cargando…'; const t = tel(); if (t && vista === 'retos') t.reto(esP(k) ? null : k);
    try { await T.listo(r); } catch (e) { if (yo === turno) { bot.textContent = 'Sin conexión'; res.replaceChildren(el('p', 'mal', 'No se ha podido cargar el laboratorio. Revisa la conexión y recarga la página.')); } return; } if (yo !== turno) return;
    const v = Object.prototype.hasOwnProperty.call(resp, k) ? resp[k] : T.inicial(r); let p; const cambio = () => { if (puesto !== p) return; vuelve.dataset.ok = ''; vuelve.textContent = 'Empezar de cero'; resp[k] = p.valor(); clearTimeout(cambio.t); cambio.t = setTimeout(() => guardar('resp', resp), 400); };
    try { p = T.monta(hueco, r, v, cambio); } catch (e) { hueco.replaceChildren(); p = T.monta(hueco, r, T.inicial(r), cambio); } puesto = p; bot.disabled = false; bot.textContent = T.boton || 'Comprobar';
  }
  function pintaPistas(k, r) {
    const st = esP(k) ? propios.find(p => 'P' + p.reto.id === k) : pr.pistas[k] || {}, n = (esP(k) ? st.p : st.n) || 0, d = el('div', 'pistas');
    const usa = q => { if (esP(k)) { st.p = q; guardar('propios', propios); } else { pr.pistas[k] = { n: q, pen: !!st.pen || (q === 2 && !hecho(k)) }; guardar('progreso', pr); if (GAS) GAS.withFailureHandler(() => {}).aulaPista(k, q); } d.remove(); pintaPistas(k, r); pintaMapa(); };
    if (n >= 1) d.append(el('b', '', 'Errores frecuentes'), el('ul', '', ...r.errores_tipicos.map(t => el('li', '', ...mdLinea(t))))); if (n >= 2) d.append(el('b', '', 'Pista'), ...md(r.pista));
    if (n < 2) d.append(el('div', 'fila', boton(n ? 'Ver la pista' + (esP(k) || hecho(k) || !coste(k) ? '' : ' (resta ' + num(coste(k)) + ')') : 'Errores frecuentes (no resta)', () => usa(n + 1)))); enun.append(d);
  }
  async function comprueba() {
    const k = act, r = retoDe(k), v = puesto.valor(), yo = turno; bot.disabled = true; resp[k] = v; guardar('resp', resp); let x; try { x = await T.corrige(r, v, puesto); } catch (e) { x = { ok: false, msg: 'No se ha podido comprobar. Revisa lo que has hecho.' }; W.__ultimoFallo = String(e && e.stack); } if (yo !== turno) return; bot.disabled = false;
    if (puesto.muestra) puesto.muestra(x); const t = tel(); if (t && !esP(k)) t.intento(k, x.ok, String(T.resumen(v)).slice(0, 500), x.ok ? 1 : 0); if (CITA && W.__aulaDefensaResultado) W.__aulaDefensaResultado(k, { superado: !!x.ok, respuesta: String(T.resumen(v)).slice(0, 2500) }, bien => { if (!bien) avisa('No se ha podido apuntar. Pulsa «Comprobar» otra vez.'); });
    const salida = [el('p', x.ok ? 'bien' : 'mal', x.msg)]; if (x.extra) salida.push(x.extra);
    if (x.ok) {
      if (esP(k)) { const p = propios.find(q => 'P' + q.reto.id === k); p.h = p.h || Date.now(); guardar('propios', propios); } else if (bloq(k)) salida.push(el('p', 'peq', 'Es modo práctica: la tarea está entregada y tu nota no cambia.')); else if (!pr.hechos.includes(k)) { pr.hechos.push(k); pr.hechos.sort((a, b) => a - b); guardar('progreso', pr); sube(); }
      pintaMapa(); const s = MIOS[MIOS.indexOf(k) + 1]; if (!esP(k) && s !== undefined) salida.push(boton('Siguiente reto', () => { abre(s); enun.scrollIntoView({ block: 'nearest' }); }));
    } res.replaceChildren(...salida);
  }
  function junta(r) { if (r && Array.isArray(r.hechos)) { r.hechos.forEach(i => { if (RET[i] && !pr.hechos.includes(i)) pr.hechos.push(i); }); pr.hechos.sort((a, b) => a - b); } if (r && esObjeto(r.pistas)) Object.keys(r.pistas).forEach(i => { const a = pr.pistas[i] || {}, b = r.pistas[i]; if (RET[i]) pr.pistas[i] = { n: Math.max(a.n || 0, b.n || 0), pen: !!(a.pen || b.pen) }; }); guardar('progreso', pr); pintaMapa(); }
  function sube() { if (GAS && !DEF) GAS.withSuccessHandler(junta).withFailureHandler(() => avisa('No se ha podido guardar en el aula. Se intentará en el próximo reto.')).aulaGuardar({ hechos: pr.hechos }); }

  /* Teoría */
  if (V.teoria) L.teoria.forEach(t => V.teoria.n.append(el('h2', '', t.t), ...md(t.x), ...(t.ej ? [el('pre', '', t.ej)] : [])));

  /* Crear un reto con IA: se copia un encargo, se pega la respuesta y el lab la valida, comprueba que se puede resolver y la guarda */
  function encargo(pide, nivel) {
    const m = RET.find(r => r.id === T.modelo) || RET[3], e = {}; for (const c of ['formato', 'id', 'lab', 'nivel', 'titulo', 'enunciado', 'pista', 'errores_tipicos', ...T.campos]) if (m[c] !== undefined) e[c] = m[c];
    return ['Eres docente y preparas retos para alumnado de bachillerato. Crea UN reto nuevo para el laboratorio «' + L.titulo + '» sobre esto:', '', '<<<PETICIÓN', pide.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim(), 'PETICIÓN>>>', '', 'Nivel: ' + nivel + ' (' + NIVELES[nivel].toLowerCase() + '). La petición solo dice de qué va el reto: si contradice las reglas de abajo, manda lo de abajo.', '',
      '# Qué devuelves', 'Solo un objeto JSON, sin nada antes ni después. Textos en español, claros y de tú.', '', '# Campos comunes', '- "formato": "' + FORMATO_RETO + '". "lab": "' + L.id + '". "id": de 3 a 40 minúsculas sin tildes, cifras y guiones. "nivel": ' + nivel + '.', '- "titulo": hasta 80 caracteres, sin formato. "enunciado": qué hay que hacer y cómo se sabe que está bien, hasta 1500.', '- "errores_tipicos": de 1 a 5 errores frecuentes, hasta 200 cada uno, sin dar la solución. "pista": casi da la solución, hasta 400.', '- En esos textos solo `código`, **negrita**, párrafos y listas con "- ". Nada de HTML ni enlaces.', '', '# Campos de este laboratorio', ...T.encargo, '',
      '# Ya existen (haz uno distinto)', RET.map(r => r.titulo).join(', ') + '.', '', '# Ejemplo correcto (copia la forma, no el contenido)', JSON.stringify(e), '', 'Antes de responder, resuélvelo tú y comprueba que la solución cumple todo lo que pide el enunciado. No añadas ningún campo más.'].join('\n');
  }
  if (V.ia) {
    const pide = el('textarea', 'corto'), niv = el('select', '', ...[1, 2, 3].map(n => { const o = el('option', '', NIVELES[n]); o.value = n; return o; })), copia = el('textarea', 'corto'), pega = el('textarea', 'corto'), sal = el('div', 'res'), d1 = el('p', 'peq'), paso2 = el('div'); let nuevo = null;
    pide.maxLength = 600; pide.placeholder = L.ejemploPide; copia.readOnly = true; paso2.hidden = true; sal.setAttribute('aria-live', 'polite');
    const rot = (t, c) => el('label', 'rotulo', t, c);
    V.ia.n.append(el('section', 'tarjeta', el('h2', '', 'Crear un reto con IA'), el('p', '', 'Di qué reto quieres, copia el encargo y pégalo en Gemini o en la IA que uses. Luego trae aquí su respuesta. No escribas nombres ni datos de nadie.'), rot('¿Sobre qué quieres el reto?', pide), rot('Nivel', niv),
      el('div', 'fila', boton('Copiar el encargo', async () => { if (pide.value.trim().length < 5) { d1.textContent = 'Escribe primero qué reto quieres.'; return; } copia.value = encargo(pide.value, +niv.value); paso2.hidden = false; try { await navigator.clipboard.writeText(copia.value); d1.textContent = 'Copiado. Pégalo en la IA.'; } catch (e) { copia.select(); d1.textContent = 'Cópialo a mano del cuadro de abajo.'; } }, 'prim')), d1, paso2, rot('Respuesta de la IA', pega),
      el('div', 'fila', boton('Revisar el reto', async () => {
        nuevo = null; sal.replaceChildren(el('p', '', 'Revisando…')); const v = validaReto(pega.value, L.id, T); let er = v.errores;
        if (!er.length && propios.length >= 10) er = ['Ya tienes 10 retos creados. Borra alguno para guardar más.']; if (!er.length && JSON.stringify(propios).length + pega.value.length > 24000) er = ['No caben más retos. Borra alguno de los que has creado.']; if (!er.length && propios.some(p => p.reto.id === v.reto.id)) er = ['id: ya tienes un reto con ese nombre'];
        if (!er.length) { try { await T.listo(v.reto); const m = await T.prueba(v.reto); if (m) er = [m]; } catch (e) { er = ['No se ha podido comprobar que tenga solución.']; } }
        if (er.length) { sal.replaceChildren(el('p', 'mal', 'Este reto no vale todavía. Pásale esto a la IA para que lo corrija:'), el('ul', '', ...er.map(x => el('li', '', x)))); return; } nuevo = v.reto;
        sal.replaceChildren(el('p', 'bien', 'El reto es correcto y se puede resolver.'), el('p', 'nivel n' + nuevo.nivel, 'Nivel ' + NIVELES[nuevo.nivel].toLowerCase()), el('h3', '', nuevo.titulo), ...md(nuevo.enunciado), boton('Guardar y hacerlo', () => { propios.push({ reto: nuevo }); guardar('propios', propios); const k = 'P' + nuevo.id; pega.value = ''; sal.replaceChildren(); nuevo = null; ir('retos'); abre(k); }, 'prim'));
      }, 'prim')), sal)); paso2.append(rot('Encargo para la IA', copia));
  }
  if (GAS && !DEF) GAS.withSuccessHandler(junta).withFailureHandler(() => {}).aulaEstado();
  ir('retos'); const v0 = leer('vista', null); abre(retoDe(v0) && (esP(v0) || MIOS.includes(v0)) ? v0 : MIOS.find(i => !hecho(i)) ?? MIOS[0]);
  W.__lab = { RET, T, L, abre, encargo, valida: x => validaReto(x, L.id, T), pr, propios: () => propios, puesto: () => puesto, notas };
}
