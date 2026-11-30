/**
 * Avisos.gs — «Avisar al profesor»: sugerencias y errores del alumnado, con capturas y los últimos pasos.
 *
 * - Las capturas se guardan como archivos privados en la carpeta «Avisos del alumnado» del Drive del docente.
 * - Los pasos son lo que el alumno pulsó y los errores de la página; nunca lo que escribe (solo cuántos caracteres).
 * - Nada de esto se envía a ninguna IA.
 */
var TIPOS_AVISO = ['error', 'sugerencia', 'otro'];
var ESTADOS_AVISO = ['nuevo', 'visto', 'resuelto'];
var MAX_AVISOS_DIA = 10;
var MAX_IMAGEN = 3000000; /* caracteres base64, unos 2,2 MB */

function carpetaAvisos_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ID_CARPETA_AVISOS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { id = null; } }
  var f = DriveApp.getFolderById(CARPETA_DRIVE).createFolder('Avisos del alumnado');
  p.setProperty('ID_CARPETA_AVISOS', f.getId());
  return f;
}

/** Envía un aviso: { tipo, texto, rec, imagenes: [dataURL…], pasos: [texto…], entorno }. */
function aulaEnviarAviso(d) {
  var yo = exigirAlumno_();
  d = d || {};
  var tipo = TIPOS_AVISO.indexOf(d.tipo) >= 0 ? d.tipo : 'otro';
  var texto = textoSeguro_(d.texto, 2000);
  var rec = d.rec && CATALOGO[d.rec] ? String(d.rec) : '';
  if (rec && !yo.docente) { try { yo = alumnoEn_(rec, d.grupo); } catch (e) { /* el aviso llega igual, con su primer grupo */ } }
  var pasos = (Array.isArray(d.pasos) ? d.pasos : []).slice(-40).map(function (x) { return textoSeguro_(x, 200); });
  var entorno = textoSeguro_(d.entorno, 300);
  var imagenes = (Array.isArray(d.imagenes) ? d.imagenes : []).slice(0, 3);
  if (!texto && !imagenes.length) throw new Error('Escribe qué pasa o añade una captura.');
  var hoy = ahora_().slice(0, 10);
  if (leer_('AVISOS').filter(function (a) { return a.alu_id === yo.alu_id && a.fecha.slice(0, 10) === hoy; }).length >= MAX_AVISOS_DIA) {
    throw new Error('Has enviado muchos avisos hoy. Si es urgente, díselo a tu profesor en clase.');
  }
  var id = 'AV-' + new Date().getTime().toString(36).toUpperCase() + '-' + aleatorio_(4);
  /* Las capturas, fuera del bloqueo (Drive es lento) */
  var archivos = imagenes.map(function (u, i) {
    var m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+\/=]+)$/.exec(String(u));
    if (!m) throw new Error('La captura no es una imagen PNG o JPG.');
    if (m[2].length > MAX_IMAGEN) throw new Error('La captura es demasiado grande.');
    var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], id + '-' + (i + 1) + (m[1] === 'png' ? '.png' : '.jpg'));
    return carpetaAvisos_().createFile(blob).getId();
  });
  conBloqueo_(function () {
    guardarFila_('AVISOS', ['aviso_id'], { aviso_id: id, alu_id: yo.alu_id, grupo_id: yo.grupo_id, rec_id: rec, fecha: ahora_(),
      tipo: tipo, texto: texto, capturas: archivos.join(','), pasos: JSON.stringify(pasos), entorno: entorno, estado: 'nuevo' });
  });
  return { aviso_id: id };
}

/** Los últimos avisos para el panel del docente (con el nombre del alumno: son sus datos). */
function avisosLista() {
  exigirDocente_();
  var alumnado = leer_('ALUMNADO'), grupos = leer_('GRUPOS');
  return leer_('AVISOS').slice(-150).reverse().map(function (a) {
    var al = alumnado.filter(function (x) { return x.alu_id === a.alu_id; })[0];
    var g = grupos.filter(function (x) { return x.grupo_id === a.grupo_id; })[0];
    return { aviso_id: a.aviso_id, fecha: a.fecha, tipo: a.tipo, estado: a.estado || 'nuevo', texto: a.texto,
      alumno: a.alu_id === 'DOCENTE' ? 'Docente (prueba)' : (al ? al.nombre : a.alu_id), grupo: g ? g.nombre : '',
      recurso: a.rec_id && CATALOGO[a.rec_id] ? CATALOGO[a.rec_id].titulo : 'Aula', entorno: a.entorno,
      pasos: json_(a.pasos, []),
      capturas: a.capturas.split(',').filter(String).map(function (f) { return 'https:' + '/' + '/drive.google.com/file/d/' + f + '/view'; }) };
  });
}

function cambiarAviso(avisoId, estado) {
  exigirDocente_();
  avisoId = idSeguro_(avisoId);
  if (ESTADOS_AVISO.indexOf(estado) < 0) throw new Error('Estado no válido.');
  conBloqueo_(function () {
    if (!leer_('AVISOS').some(function (a) { return a.aviso_id === avisoId; })) throw new Error('Aviso desconocido.');
    guardarFila_('AVISOS', ['aviso_id'], { aviso_id: avisoId, estado: estado });
  });
  return true;
}

/**
 * JS común (aula y recursos): botón «Avisar», ventana del aviso, captura con html2canvas y registro de pasos.
 * Sin «//» ni datos de nadie: la página que lo incluye define window.__aulaRun y window.__aulaRec.
 */
function avisosJs_() {
  return [
    '(function () {',
    '  if (window.__aulaAvisos) return; window.__aulaAvisos = true;',
    '  var pasos = [], t0 = Date.now();',
    '  function paso(t) { pasos.push(Math.round((Date.now() - t0) / 1000) + " s · " + String(t).slice(0, 190)); if (pasos.length > 40) pasos.shift(); }',
    '  function describir(e) { if (!e || !e.tagName) return "?"; var d = e.tagName.toLowerCase();',
    '    if (e.id) d += "#" + e.id; var t = (e.getAttribute("aria-label") || e.textContent || e.value || "").replace(/\\s+/g, " ").trim();',
    '    if (e.tagName === "TEXTAREA" || (e.tagName === "INPUT" && /text|search|number/.test(e.type))) t = "";',
    '    return d + (t ? " «" + t.slice(0, 40) + "»" : ""); }',
    '  document.addEventListener("click", function (ev) { var e = ev.target.closest ? ev.target.closest("button,a,input,select,label,[role=button]") || ev.target : ev.target;',
    '    if (e.closest && e.closest("#aula-aviso")) return; paso("pulsa " + describir(e)); }, true);',
    '  document.addEventListener("change", function (ev) { var e = ev.target; if (e.closest && e.closest("#aula-aviso")) return;',
    '    if (e.tagName === "SELECT") paso("elige «" + (e.options[e.selectedIndex] || {}).text + "» en " + describir(e)); }, true);',
    '  document.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === "Tab" || ev.key === "Escape") {',
    '    var e = ev.target; if (e.closest && e.closest("#aula-aviso")) return;',
    '    paso("tecla " + (ev.ctrlKey ? "Ctrl+" : "") + ev.key + " en " + describir(e) + (e.value !== undefined && e.tagName === "TEXTAREA" ? " (" + e.value.length + " caracteres)" : "")); } }, true);',
    '  window.addEventListener("error", function (ev) { paso("ERROR: " + ev.message + (ev.lineno ? " (línea " + ev.lineno + ")" : "")); });',
    '  window.addEventListener("unhandledrejection", function (ev) { paso("ERROR: " + (ev.reason && ev.reason.message || ev.reason)); });',
    '  var ce = console.error; console.error = function () { try { paso("console.error: " + Array.prototype.join.call(arguments, " ")); } catch (e) {} return ce.apply(console, arguments); };',
    '  window.__aulaPaso = paso;',
    '',
    '  var h2c = null;',
    '  function cargarH2c(listo) { if (window.html2canvas) return listo(); if (h2c) return h2c.push(listo); h2c = [listo];',
    '    var s = document.createElement("script"); s.src = "https:" + "/" + "/cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";',
    '    s.onload = s.onerror = function () { var l = h2c; h2c = null; l.forEach(function (f) { f(); }); }; document.head.appendChild(s); }',
    '  function reducir(src, listo) { var im = new Image(); im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height));',
    '    var c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);',
    '    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); listo(c.toDataURL("image/jpeg", 0.75)); }; im.onerror = function () { listo(null); }; im.src = src; }',
    '  function capturar(listo) { cargarH2c(function () { if (!window.html2canvas) return listo(null);',
    '    window.html2canvas(document.body, { scale: Math.min(1, 1600 / Math.max(1, document.body.scrollWidth)), logging: false, useCORS: true })',
    '      .then(function (c) { listo(c.toDataURL("image/jpeg", 0.7)); }, function () { listo(null); }); }); }',
    '',
    '  function el(tag, estilo, texto) { var e = document.createElement(tag); if (estilo) e.setAttribute("style", estilo); if (texto) e.textContent = texto; return e; }',
    '  var B = "font:inherit;border:1px solid #c7ccd1;border-radius:18px;padding:7px 14px;background:#fff;color:#1f2328;cursor:pointer";',
    '  function abrir() {',
    '    paso("abre «Avisar al profesor»");',
    '    var boton = document.getElementById("aula-avisar"); if (boton) boton.disabled = true;',
    '    capturar(function (auto) { if (boton) boton.disabled = false; ventana(auto); });',
    '  }',
    '  function ventana(auto) {',
    '    var imgs = [];',
    '    var fondo = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100000;display:flex;align-items:flex-end;justify-content:center;font:15px system-ui,sans-serif");',
    '    fondo.id = "aula-aviso";',
    '    var caja = el("div", "background:#fff;color:#1f2328;width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:14px 14px 0 0;padding:16px;box-sizing:border-box");',
    '    caja.appendChild(el("h2", "margin:0 0 8px;font-size:18px", "Avisar al profesor"));',
    '    caja.appendChild(el("p", "margin:0 0 10px;font-size:13px;color:#5f6670", "Cuéntale un error o una idea de mejora. Le llega a tu profesor con lo último que has pulsado en esta página, para que pueda repetir el fallo."));',
    '    var tipo = el("select", "font:inherit;padding:6px;margin-bottom:8px;width:100%");',
    '    [["error", "Algo no funciona"], ["sugerencia", "Una sugerencia de mejora"], ["otro", "Otra cosa"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; tipo.appendChild(op); });',
    '    var texto = el("textarea", "font:inherit;width:100%;box-sizing:border-box;min-height:96px;padding:8px;border:1px solid #c7ccd1;border-radius:8px");',
    '    texto.maxLength = 2000; texto.placeholder = "¿Qué ha pasado o qué mejorarías? Qué hacías justo antes…";',
    '    var lista = el("div", "display:flex;gap:8px;flex-wrap:wrap;margin:8px 0");',
    '    function pintar() { lista.textContent = ""; imgs.forEach(function (u, i) { var f = el("div", "position:relative");',
    '      var im = el("img", "height:72px;border:1px solid #c7ccd1;border-radius:6px"); im.src = u; im.alt = "Captura " + (i + 1);',
    '      var x = el("button", "position:absolute;top:-6px;right:-6px;border:0;border-radius:50%;width:22px;height:22px;background:#d93025;color:#fff;cursor:pointer", "×");',
    '      x.type = "button"; x.setAttribute("aria-label", "Quitar captura"); x.onclick = function () { imgs.splice(i, 1); pintar(); };',
    '      f.appendChild(im); f.appendChild(x); lista.appendChild(f); }); }',
    '    function anadir(src) { if (imgs.length >= 3) return; reducir(src, function (u) { if (u) { imgs.push(u); pintar(); } }); }',
    '    if (auto) { imgs.push(auto); }',
    '    var archivo = el("input", "display:none"); archivo.type = "file"; archivo.accept = "image/*";',
    '    archivo.onchange = function () { var f = archivo.files && archivo.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { anadir(r.result); }; r.readAsDataURL(f); archivo.value = ""; };',
    '    var adj = el("button", B, "Añadir imagen"); adj.type = "button"; adj.onclick = function () { archivo.click(); };',
    '    var ayuda = el("p", "margin:4px 0 0;font-size:12px;color:#5f6670", (auto ? "La captura de esta página ya va incluida. " : "No se ha podido hacer la captura automática. ") + "Para una de toda la pantalla: Win+Mayús+S (o Impr Pant) y pégala aquí con Ctrl+V.");',
    '    caja.addEventListener("paste", function (ev) { var it = (ev.clipboardData && ev.clipboardData.items) || [];',
    '      for (var i = 0; i < it.length; i++) if (it[i].type.indexOf("image/") === 0) { var f = it[i].getAsFile(); var r = new FileReader(); r.onload = function () { anadir(r.result); }; r.readAsDataURL(f); ev.preventDefault(); } });',
    '    var estado = el("p", "min-height:18px;margin:8px 0;font-size:13px");',
    '    var enviar = el("button", B + ";background:#1a73e8;border-color:#1a73e8;color:#fff", "Enviar aviso"); enviar.type = "button";',
    '    var cerrar = el("button", B, "Cancelar"); cerrar.type = "button"; cerrar.onclick = function () { fondo.remove(); };',
    '    enviar.onclick = function () {',
    '      if (!texto.value.trim() && !imgs.length) { estado.textContent = "Escribe qué pasa o añade una captura."; return; }',
    '      enviar.disabled = true; estado.textContent = "Enviando…";',
    '      var datos = { tipo: tipo.value, texto: texto.value, rec: window.__aulaRec || "", grupo: window.__aulaGrupo || "", imagenes: imgs, pasos: pasos.slice(),',
    '        entorno: navigator.userAgent.slice(0, 200) + " · " + window.innerWidth + "x" + window.innerHeight };',
    '      window.__aulaRun.withSuccessHandler(function () { estado.textContent = "¡Gracias! Tu profesor ya tiene el aviso."; setTimeout(function () { fondo.remove(); }, 1600); })',
    '        .withFailureHandler(function (e) { enviar.disabled = false; estado.textContent = (e && e.message) || "No se ha podido enviar."; }).aulaEnviarAviso(datos);',
    '    };',
    '    var pie = el("div", "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"); pie.appendChild(cerrar); pie.appendChild(enviar);',
    '    [tipo, texto, lista, adj, archivo, ayuda, estado, pie].forEach(function (x) { caja.appendChild(x); });',
    '    pintar(); fondo.appendChild(caja); fondo.onclick = function (ev) { if (ev.target === fondo) fondo.remove(); };',
    '    document.body.appendChild(fondo); texto.focus();',
    '  }',
    '  function boton() { if (document.getElementById("aula-avisar")) return;',
    '    var b = el("button", "position:fixed;z-index:99999;" + (window.__aulaPosAviso || "right:8px;bottom:8px") + ";padding:6px 12px;border-radius:16px;border:0;background:#e37400;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer;opacity:.9", "⚑ Avisar");',
    '    b.id = "aula-avisar"; b.type = "button"; b.title = "Avisar al profesor de un error o una mejora"; b.onclick = abrir; document.body.appendChild(b); }',
    '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boton); else boton();',
    '})();'
  ].join('\n');
}
