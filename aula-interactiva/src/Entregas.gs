/**
 * Entregas.gs — «Ya lo hice antes»: en los recursos que el alumnado hizo fuera del aula (von Neumann y
 * binario), el alumno sube sus capturas y el docente pone la nota según hasta dónde llegó y lo da por completado.
 *
 * - Una fila por alumno y recurso en ENTREGAS (se van sumando capturas, hasta MAX_CAPTURAS_ENTREGA).
 * - Las capturas son archivos privados en «Capturas del alumnado», en la carpeta del proyecto.
 * - Al completar: PROGRESO guarda la nota (y, si el recurso tiene retos, los da por superados hasta ese número).
 */
/** Labs que admiten capturas: los que llevan «capturas: true» en CATALOGO (Config.gs); un lab nuevo no necesita más código. */
function conCapturas_(rec) { return !!(CATALOGO[rec] && CATALOGO[rec].capturas); }
/** Cómo se entrega el lab fuera de los retos: 'capturas', 'reflexion', 'escrita' (lab propio) o '' (para el panel y la página del alumno). */
function tipoEntrega_(rec) {
  if (esIdLabPropio_(rec)) { var l = labDe_(rec); return l && l.tipo === 'escrita' ? 'escrita' : ''; }
  return esReflexion_(rec) ? 'reflexion' : conCapturas_(rec) ? 'capturas' : '';
}
var MAX_CAPTURAS_ENTREGA = 10;

function carpetaEntregas_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ID_CARPETA_ENTREGAS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { id = null; } }
  var f = DriveApp.getFolderById(CARPETA_DRIVE).createFolder('Capturas del alumnado');
  p.setProperty('ID_CARPETA_ENTREGAS', f.getId());
  return f;
}

function entregaDe_(aluId, rec) {
  return leer_('ENTREGAS').filter(function (x) { return x.alu_id === aluId && x.rec_id === rec; })[0] || null;
}

/** Lo que el puente del recurso necesita saber: si admite capturas y cuántas lleva el alumno. */
function estadoEntrega_(aluId, rec) {
  if (!conCapturas_(rec)) return null;
  var e = entregaDe_(aluId, rec);
  /* Texto de ayuda de la caja: en los labs con medallas (binario) se pregunta por la medalla y la racha */
  var pregunta = CATALOGO[rec] && CATALOGO[rec].medallas ? '¿Cuál es la medalla más alta que conseguiste? ¿Y cuál es tu mejor racha?' : '';
  return { capturas: e ? e.capturas.split(',').filter(String).length : 0, estado: e ? e.estado : '', max: MAX_CAPTURAS_ENTREGA, pregunta: pregunta };
}

/** El alumno sube capturas de lo que ya hizo: { rec, texto, imagenes: [dataURL…] }. */
function aulaEnviarEntrega(d) {
  exigirAlumno_();
  d = d || {};
  var rec = String(d.rec || '');
  if (!conCapturas_(rec)) throw new Error('En este laboratorio no se suben capturas.');
  var yo = alumnoEn_(rec, d.grupo);
  var texto = textoSeguro_(d.texto, 500);
  var imagenes = (Array.isArray(d.imagenes) ? d.imagenes : []).slice(0, 5);
  if (!imagenes.length) throw new Error('Añade al menos una captura.');
  var previa = entregaDe_(yo.alu_id, rec);
  var ya = previa ? previa.capturas.split(',').filter(String) : [];
  if (previa && previa.estado === 'completado') throw new Error('Tu profesor ya lo ha dado por completado.');
  if (ya.length + imagenes.length > MAX_CAPTURAS_ENTREGA) throw new Error('Como mucho ' + MAX_CAPTURAS_ENTREGA + ' capturas por laboratorio (llevas ' + ya.length + ').');
  var base = 'EN-' + yo.alu_id + '-' + rec + '-' + new Date().getTime().toString(36).toUpperCase();
  var nuevos = imagenes.map(function (u, i) {
    var m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+\/=]+)$/.exec(String(u));
    if (!m) throw new Error('La captura no es una imagen PNG o JPG.');
    if (m[2].length > MAX_IMAGEN) throw new Error('La captura es demasiado grande.');
    var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], base + '-' + (i + 1) + (m[1] === 'png' ? '.png' : '.jpg'));
    return carpetaEntregas_().createFile(blob).getId();
  });
  return conBloqueo_(function () {
    var q = entregaDe_(yo.alu_id, rec), lista = (q ? q.capturas.split(',').filter(String) : []).concat(nuevos);
    var textos = [q && q.texto, texto].filter(String).join(' · ').slice(0, 1500);
    guardarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, grupo_id: yo.grupo_id, rec_id: rec, fecha: ahora_(),
      texto: textos, capturas: lista.join(','), estado: 'pendiente' });
    return { capturas: lista.length, estado: 'pendiente', max: MAX_CAPTURAS_ENTREGA };
  });
}

/**
 * Entregas para el panel del docente, las pendientes primero. Cada una lleva su grupo (grupo_id, grupo) y su tipo
 * («capturas», «reflexion» o «escrita»): el panel las agrupa por grupo de Classroom y, dentro, por recurso de origen.
 */
function entregasLista() {
  exigirDocente_();
  var porId = function (filas, clave) { var m = {}; filas.forEach(function (f) { m[f[clave]] = f; }); return m; };
  var alumnado = porId(leer_('ALUMNADO'), 'alu_id'), grupos = porId(leer_('GRUPOS'), 'grupo_id'), prog = {};
  leer_('PROGRESO').forEach(function (a) { prog[a.alu_id + '|' + a.rec_id] = a; });
  return leer_('ENTREGAS').map(function (x) {
    var al = alumnado[x.alu_id], g = grupos[x.grupo_id], p = prog[x.alu_id + '|' + x.rec_id];
    var cfg = labDe_(x.rec_id) || {}, refl = esReflexion_(x.rec_id), escrita = esIdLabPropio_(x.rec_id) ? escritaParaDocente_(p) : null;
    return { alu_id: x.alu_id, rec_id: x.rec_id, recurso: cfg.titulo || tituloRecurso_(x.rec_id), total: cfg.medallas ? 0 : cfg.retos || 0, medallas: cfg.medallas || null,
      alumno: x.alu_id === 'DOCENTE' ? 'Docente (prueba)' : (al ? al.nombre : x.alu_id), grupo_id: x.grupo_id || '', grupo: g ? g.nombre : '',
      tipo: refl ? 'reflexion' : escrita ? 'escrita' : 'capturas',
      fecha: x.fecha, texto: x.texto, estado: x.estado || 'pendiente', nota: x.nota, retos: x.retos,
      retos_app: p ? Number(p.retos) || 0 : 0, reflexion: refl ? reflexionParaDocente_(p) : null, escrita: escrita,
      capturas_id: x.capturas.split(',').filter(String),
      capturas: x.capturas.split(',').filter(String).map(function (f) { return 'https:' + '/' + '/drive.google.com/file/d/' + f + '/view'; }) };
  }).sort(function (a, b) { return (a.estado === 'pendiente' ? 0 : 1) - (b.estado === 'pendiente' ? 0 : 1) || (a.fecha < b.fecha ? 1 : -1); });
}

/**
 * Una captura de una entrega como data URL, para verla dentro del panel (miniatura o en grande en una ventana
 * superpuesta) sin abrir Drive en otra pestaña. Solo el docente y solo archivos que estén en ENTREGAS.
 * Las miniaturas (y las grandes que caben) quedan en CacheService 6 h: son pequeñas y no cambian.
 */
function entregaCaptura(fileId, grande) {
  exigirDocente_();
  var id = idSeguro_(fileId), clave = (grande ? 'capG:' : 'capM:') + id, cache = null;
  try { cache = CacheService.getScriptCache(); var c = cache.get(clave); if (c) return c; } catch (e) { cache = null; }
  var es = leer_('ENTREGAS').some(function (x) { return String(x.capturas || '').split(',').indexOf(id) >= 0; });
  if (!es) throw new Error('Esa captura no es de ninguna entrega.');
  var f = DriveApp.getFileById(id), b = null;
  if (!grande) { try { b = f.getThumbnail(); } catch (e) { b = null; } }
  if (!b) b = f.getBlob();
  var tipo = b.getContentType && b.getContentType() || 'image/jpeg';
  if (!/^image\/(png|jpeg|gif|webp)$/.test(tipo)) tipo = 'image/jpeg';
  var url = 'data:' + tipo + ';base64,' + Utilities.base64Encode(b.getBytes());
  if (cache && url.length < 95000) { try { cache.put(clave, url, 21600); } catch (e) {} }
  return url;
}

/**
 * El docente califica y da por completado: { alu_id, rec_id, retos (si el recurso tiene), nota (0-10) }.
 * Con retos, la nota sale de ellos (todos pesan igual) y quedan superados en el recurso.
 * Con medallas (binario), la nota es la de la medalla y los retos del lab no se tocan: el alumno puede hacerlos desde 0
 * y, en cada criterio, cuenta la mejor de las dos (NotasCriterio.gs).
 */
function completarEntrega(d) {
  exigirDocente_();
  d = d || {};
  var alu = idSeguro_(d.alu_id), rec = idSeguro_(d.rec_id), cfg = labDe_(rec);
  if (!cfg || !tipoEntrega_(rec)) throw new Error('Laboratorio no válido.');
  var porRetos = cfg.retos && !cfg.medallas;
  if (!porRetos && String(d.nota == null ? '' : d.nota).trim() === '') throw new Error('Escribe la nota.');
  var retos = porRetos ? enteroEn_(d.retos, 0, cfg.retos) : '';
  var nota = porRetos ? Math.round(retos / cfg.retos * 100) / 10 : Math.round(Number(String(d.nota).replace(',', '.')) * 10) / 10;
  if (cfg.medallas && !cfg.medallas.some(function (m) { return m.nota === nota; })) throw new Error('Elige la medalla.');
  if (!(nota >= 0 && nota <= 10)) throw new Error('La nota tiene que ir de 0 a 10.');
  var notaTxt = String(nota).replace('.', ',');
  conBloqueo_(function () {
    if (!entregaDe_(alu, rec)) throw new Error('Esa entrega no existe.');
    guardarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: alu, rec_id: rec, estado: 'completado', nota: notaTxt,
      retos: String(retos), revisada: ahora_() });
    var p = progresoDe_(alu, rec), datos = json_(p && p.datos_json, {}), fila = { alu_id: alu, rec_id: rec, nota: notaTxt, actualizado: ahora_() };
    if (porRetos && cfg.servidor === 'hechos') {
      var hasta = []; for (var i = 0; i < retos; i++) hasta.push(i);
      datos.hechos = hechosLista_((Array.isArray(datos.hechos) ? datos.hechos : []).concat(hasta), cfg);
      fila.datos_json = JSON.stringify(datos);
      fila.retos = String(datos.hechos.length);
      fila.nota = notaRetos_(datos, rec); /* por sesiones, como al guardar desde el lab */
    } else {
      fila.retos = '';
    }
    /* Con medallas, PROGRESO es solo del lab (sus retos y su nota); la de las capturas queda en ENTREGAS */
    if (!cfg.medallas) guardarFila_('PROGRESO', ['alu_id', 'rec_id'], fila);
  });
  /* La nota por capturas cuenta en las tareas ya entregadas de ese lab (fuera del bloqueo) */
  if (cfg.medallas) recalcularNotasTareas_([alu]);
  return true;
}

/**
 * Labs con medallas (binario): nota (0-10) de la entrega con capturas ya corregida de un alumno, o null.
 * entregas: ENTREGAS ya leída (opcional).
 */
function notaCapturasMedalla_(alu, rec, entregas) {
  if (!CATALOGO[rec] || !CATALOGO[rec].medallas) return null;
  var e = (entregas || leer_('ENTREGAS')).filter(function (x) { return x.alu_id === alu && x.rec_id === rec && x.estado === 'completado'; })[0];
  var n = e ? numeroComa_(e.nota) : null;
  return n === null ? null : n;
}

/**
 * Detalle de una tarea { clave: valor 0-1 } con la nota por capturas: cada reto vale lo mejor entre lo que hizo en el
 * lab y la medalla (nota / 10). Así la tarea, sus criterios y el informe cuentan la nota de las capturas.
 */
function detalleConCapturas_(det, nota) {
  if (nota === null || nota === undefined || !det || typeof det !== 'object') return det;
  var r = {}, v = Math.round(nota * 10) / 100;
  Object.keys(det).forEach(function (k) { r[k] = Math.max(Number(det[k]) || 0, v); });
  return r;
}

/** Deshace «completado» por si el docente se equivoca (la nota y los retos de PROGRESO se quedan). */
function reabrirEntrega(aluId, rec) {
  exigirDocente_();
  aluId = idSeguro_(aluId); rec = idSeguro_(rec);
  conBloqueo_(function () {
    if (!entregaDe_(aluId, rec)) throw new Error('Esa entrega no existe.');
    guardarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: aluId, rec_id: rec, estado: 'pendiente' });
  });
  if (CATALOGO[rec] && CATALOGO[rec].medallas) recalcularNotasTareas_([aluId]);
  return true;
}

/**
 * JS del recurso para subir capturas (solo si el puente puso window.__aulaEntrega).
 * Sin «//» ni innerHTML: textos con textContent.
 */
function entregasJs_() {
  return [
    '(function () {',
    '  var E = window.__aulaEntrega; if (!E || window.__aulaEntregas) return; window.__aulaEntregas = true;',
    '  function el(tag, estilo, texto) { var e = document.createElement(tag); if (estilo) e.setAttribute("style", estilo); if (texto) e.textContent = texto; return e; }',
    '  var B = "font:inherit;border:1px solid #c7ccd1;border-radius:18px;padding:7px 14px;background:#fff;color:#1f2328;cursor:pointer";',
    '  function reducir(src, listo) { var im = new Image(); im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height));',
    '    var c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);',
    '    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); listo(c.toDataURL("image/jpeg", 0.8)); }; im.onerror = function () { listo(null); }; im.src = src; }',
    '  function rotulo() { return E.estado === "completado" ? "📷 Completado ✓" : E.capturas ? "📷 Capturas enviadas (" + E.capturas + ")" : "📷 ¿Ya lo hiciste? Sube tus capturas"; }',
    '  var boton = null;',
    '  function ventana() {',
    '    var imgs = [];',
    '    var fondo = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100000;display:flex;align-items:flex-end;justify-content:center;font:15px system-ui,sans-serif");',
    '    var caja = el("div", "background:#fff;color:#1f2328;width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:14px 14px 0 0;padding:16px;box-sizing:border-box");',
    '    caja.appendChild(el("h2", "margin:0 0 8px;font-size:18px", "Ya lo hice: subir mis capturas"));',
    '    if (E.estado === "completado") {',
    '      caja.appendChild(el("p", "margin:0 0 12px", "Tu profesor ya ha revisado tus capturas y lo ha dado por completado."));',
    '    } else {',
    '      caja.appendChild(el("p", "margin:0 0 10px;font-size:13px;color:#5f6670", "Si ya hiciste esta actividad antes y guardaste capturas de pantalla, súbelas aquí. Tu profesor las revisa y te pone la nota según hasta dónde llegaste." + (E.capturas ? " Ya has enviado " + E.capturas + "; puedes añadir más." : "")));',
    '      var texto = el("textarea", "font:inherit;width:100%;box-sizing:border-box;min-height:64px;padding:8px;border:1px solid #c7ccd1;border-radius:8px");',
    '      texto.maxLength = 500; texto.placeholder = E.pregunta || "¿Hasta qué reto llegaste? (opcional)";',
    '      var lista = el("div", "display:flex;gap:8px;flex-wrap:wrap;margin:8px 0");',
    '      var hueco = Math.max(0, Math.min(5, E.max - E.capturas));',
    '      function pintar() { lista.textContent = ""; imgs.forEach(function (u, i) { var f = el("div", "position:relative");',
    '        var im = el("img", "height:72px;border:1px solid #c7ccd1;border-radius:6px"); im.src = u; im.alt = "Captura " + (i + 1);',
    '        var x = el("button", "position:absolute;top:-6px;right:-6px;border:0;border-radius:50%;width:22px;height:22px;background:#d93025;color:#fff;cursor:pointer", "×");',
    '        x.type = "button"; x.setAttribute("aria-label", "Quitar captura"); x.onclick = function () { imgs.splice(i, 1); pintar(); };',
    '        f.appendChild(im); f.appendChild(x); lista.appendChild(f); }); }',
    '      function anadir(src) { if (imgs.length >= hueco) { estado.textContent = "No caben más capturas."; return; } reducir(src, function (u) { if (u) { imgs.push(u); pintar(); } }); }',
    '      function leerArchivos(fs) { Array.prototype.slice.call(fs || []).forEach(function (f) { if (f.type.indexOf("image/") !== 0) return; var r = new FileReader(); r.onload = function () { anadir(r.result); }; r.readAsDataURL(f); }); }',
    '      var archivo = el("input", "display:none"); archivo.type = "file"; archivo.accept = "image/*"; archivo.multiple = true;',
    '      archivo.onchange = function () { leerArchivos(archivo.files); archivo.value = ""; };',
    '      var adj = el("button", B, "Elegir capturas"); adj.type = "button"; adj.onclick = function () { archivo.click(); };',
    '      var ayuda = el("p", "margin:4px 0 0;font-size:12px;color:#5f6670", "Hasta " + hueco + " imágenes. También puedes pegarlas aquí con Ctrl+V.");',
    '      caja.addEventListener("paste", function (ev) { var it = (ev.clipboardData && ev.clipboardData.items) || [], fs = [];',
    '        for (var i = 0; i < it.length; i++) if (it[i].type.indexOf("image/") === 0) fs.push(it[i].getAsFile()); if (fs.length) { ev.preventDefault(); leerArchivos(fs); } });',
    '      var estado = el("p", "min-height:18px;margin:8px 0;font-size:13px");',
    '      var enviar = el("button", B + ";background:#1a73e8;border-color:#1a73e8;color:#fff", "Enviar al profesor"); enviar.type = "button";',
    '      enviar.onclick = function () {',
    '        if (!imgs.length) { estado.textContent = "Añade al menos una captura."; return; }',
    '        enviar.disabled = true; estado.textContent = "Enviando…";',
    '        window.__aulaRun.withSuccessHandler(function (r) { E = r; window.__aulaEntrega = r; if (boton) boton.textContent = rotulo();',
    '          estado.textContent = "¡Enviado! Tu profesor revisará tus capturas."; setTimeout(function () { fondo.remove(); }, 1800); })',
    '          .withFailureHandler(function (e) { enviar.disabled = false; estado.textContent = (e && e.message) || "No se ha podido enviar."; })',
    '          .aulaEnviarEntrega({ rec: window.__aulaRec || "", grupo: window.__aulaGrupo || "", texto: texto.value, imagenes: imgs });',
    '      };',
    '      [texto, lista, adj, archivo, ayuda, estado].forEach(function (x) { caja.appendChild(x); });',
    '    }',
    '    var cerrar = el("button", B, "Cerrar"); cerrar.type = "button"; cerrar.onclick = function () { fondo.remove(); };',
    '    var pie = el("div", "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"); pie.appendChild(cerrar); if (enviar) pie.appendChild(enviar);',
    '    caja.appendChild(pie); fondo.appendChild(caja); fondo.onclick = function (ev) { if (ev.target === fondo) fondo.remove(); };',
    '    document.body.appendChild(fondo);',
    '  }',
    '  function poner() { if (document.getElementById("aula-entrega")) return;',
    '    boton = el("button", "position:fixed;z-index:99999;right:8px;bottom:8px;padding:6px 12px;border-radius:16px;border:0;background:#188038;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer;opacity:.92", rotulo());',
    '    boton.id = "aula-entrega"; boton.type = "button"; boton.onclick = ventana; document.body.appendChild(boton); }',
    '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poner); else poner();',
    '})();'
  ].join('\n');
}
