/**
 * DefensasPantalla.gs — El lab de una defensa en curso (?r=<lab>&defensa=<def_id>), en pantalla completa y con el tiempo
 * a la vista. Solo ahí: ni en el aula ni en el modo defensa libre (&defensa=1) del docente.
 *
 *   - Al abrir el lab, un velo pide «⛶ Pantalla completa» (el navegador solo la deja poner al pulsar algo). Cada vez que
 *     el alumno sale de ella, el velo vuelve, el lab lo cuenta y lo apunta en DEF_CITAS.salidas_pantalla
 *     (aulaDefensaPantalla); el docente lo ve en «Defensas de hoy» (cola y tarjeta de puntuar, en directo desde la caché).
 *     Si el navegador no deja (o no tiene pantalla completa), se puede seguir sin ella: no se bloquea la defensa.
 *   - Marco verde alrededor de la pantalla; rojo parpadeante cuando quedan menos de 30 s; rojo fijo y «Tiempo terminado»
 *     al llegar a 0. El alumno puede seguir hasta que el docente pulse «■ Terminar».
 *   - Temporizador con lo que falta: desde que empezó la cita («▶ Iniciar», o su hora si va «a su hora») más la duración
 *     de la defensa, igual que el reloj del panel del docente (DefensasHoy.gs). Con la hora del servidor (desfase).
 */
var AVISO_FINAL_SEG = 30;

/** Fin de la defensa en ms (empezada o, si no, inicio de la cita, + duración), como el reloj de «Defensas de hoy». */
function finDefensaMs_(d, c) {
  var desde = msDe_(c.empezada);
  if (desde === null) desde = msDe_(c.inicio);
  return desde === null ? null : desde + d.duracion * 60000;
}

/** Lo que necesita el lab de la defensa x (defensaEnCurso_): fin, hora del servidor y salidas ya contadas. */
function datosPantallaDefensa_(x) {
  return { fin_ms: finDefensaMs_(x.d, x.cita), ahora_ms: ahoraMs_(), salidas: Number(x.cita.salidas_pantalla) || 0, aviso_seg: AVISO_FINAL_SEG };
}

/** El alumno ha salido de la pantalla completa en el lab de su defensa: suma una salida. Devuelve { salidas }. */
function aulaDefensaPantalla(defId) {
  var yo = exigirAlumno_();
  var x = defensaEnCurso_(yo, idSeguro_(defId));
  if (!x) throw new Error('Tu defensa no está en curso.');
  return conBloqueo_(function () {
    var c = buscarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: x.d.def_id, alu_id: x.alu_id });
    if (!citaEnCurso_(c)) throw new Error('Tu defensa no está en curso.');
    var n = Math.min(9999, (Number(c.salidas_pantalla) || 0) + 1);
    guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: x.d.def_id, alu_id: x.alu_id, salidas_pantalla: String(n), actualizado: ahora_() });
    ponerSalidasPantallaCache_(x.d.def_id, x.alu_id, n);
    return { salidas: n };
  });
}

/* Caché para el panel en directo (se consulta cada 5 s sin leer la hoja) */
function claveCachePantalla_(defId, aluId) { return 'defpant|' + defId + '|' + aluId; }
function ponerSalidasPantallaCache_(defId, aluId, n) {
  var c = cacheDefensa_();
  if (c) { try { c.put(claveCachePantalla_(defId, aluId), String(n), CACHE_DEFENSA_SEG); } catch (e) { /* se leerá de la hoja */ } }
}
/** Salidas de la pantalla completa de un alumno en una defensa: de la caché si está; si no, de DEF_CITAS. */
function salidasPantallaCache_(defId, aluId) {
  var c = cacheDefensa_(), t = c ? c.get(claveCachePantalla_(defId, aluId)) : null;
  if (t !== null && t !== undefined) return Number(t) || 0;
  var cita = leer_('DEF_CITAS').filter(function (x) { return x.def_id === defId && x.alu_id === aluId; })[0];
  var n = cita ? Number(cita.salidas_pantalla) || 0 : 0;
  ponerSalidasPantallaCache_(defId, aluId, n);
  return n;
}

/**
 * Código que va en la página del lab, tras el puente (usa window.__aulaRun). Sin «//» (Apps Script lo toma por comentario)
 * ni «</» (cerraría la etiqueta).
 */
function defensaPantallaJs_(defId, datos) {
  var P = { def_id: defId, fin_ms: datos && datos.fin_ms, ahora_ms: datos && datos.ahora_ms, salidas: datos ? datos.salidas : 0,
    aviso_seg: datos && datos.aviso_seg || AVISO_FINAL_SEG };
  return [
    '(function () {',
    '  var P = ' + jsonEnScript_(P) + ';',
    '  var desfase = (P.ahora_ms || Date.now()) - Date.now(), salidas = P.salidas || 0, dentro = false, saliendo = false;',
    '  var raiz = document.documentElement;',
    '  function pedir() { return raiz.requestFullscreen ? raiz.requestFullscreen() : raiz.webkitRequestFullscreen ? raiz.webkitRequestFullscreen() : null; }',
    '  function enPantalla() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }',
    '  var hayPantalla = !!((raiz.requestFullscreen || raiz.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled));',
    '  window.__aulaPantalla = { salidas: function () { return salidas; }, hay: hayPantalla };',
    '  var css = document.createElement("style");',
    '  css.textContent = "@keyframes aulaParpadeo{0%,100%{border-color:#d93025}50%{border-color:rgba(217,48,37,.12)}}" +',
    '    "@keyframes aulaParpadeoR{0%,100%{background:#d93025}50%{background:#7f1d18}}" +',
    '    "#aula-marco{position:fixed;top:0;left:0;right:0;bottom:0;border:10px solid #1e8e3e;box-sizing:border-box;pointer-events:none;z-index:2147483000}" +',
    '    "#aula-marco.aviso{animation:aulaParpadeo 1s ease-in-out infinite}#aula-marco.fin{border-color:#d93025}" +',
    '    "#aula-reloj{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483001;padding:4px 14px;border-radius:16px;" +',
    '    "background:#1e8e3e;color:#fff;font:700 17px system-ui,sans-serif;font-variant-numeric:tabular-nums;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.3)}" +',
    '    "#aula-reloj.aviso{animation:aulaParpadeoR 1s ease-in-out infinite}#aula-reloj.fin{background:#d93025}" +',
    '    "#aula-velo{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147482999;background:rgba(32,33,36,.94);display:flex;align-items:center;justify-content:center;font:16px system-ui,sans-serif;color:#fff}" +',
    '    "#aula-velo .caja{max-width:440px;margin:16px;padding:22px;border-radius:14px;background:#2d2e31;text-align:center;line-height:1.4}" +',
    '    "#aula-velo h2{margin:0 0 8px;font-size:21px}#aula-velo p{margin:6px 0}#aula-velo .aula-ojo{color:#fdd663;font-weight:700}" +',
    '    "#aula-velo button{margin:12px 6px 0;padding:10px 18px;border:0;border-radius:20px;font:700 16px system-ui,sans-serif;cursor:pointer;background:#1e8e3e;color:#fff}" +',
    '    "#aula-velo button.suave{background:#5f6368;font-weight:400;font-size:14px}";',
    '  var marco = document.createElement("div"); marco.id = "aula-marco";',
    '  var reloj = document.createElement("div"); reloj.id = "aula-reloj"; reloj.setAttribute("role", "timer");',
    '  var velo = null;',
    '  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); s = s % 60; return m + ":" + (s < 10 ? "0" : "") + s; }',
    '  function tic() {',
    '    if (typeof P.fin_ms !== "number") { reloj.textContent = "🎓 Defensa"; return; }',
    '    var resto = P.fin_ms - (Date.now() + desfase), clase = resto <= 0 ? "fin" : resto <= P.aviso_seg * 1000 ? "aviso" : "";',
    '    reloj.textContent = resto <= 0 ? "⏰ Tiempo terminado" : "⏱ Quedan " + mmss(resto);',
    '    if (marco.className !== clase) { marco.className = clase; reloj.className = clase; }',
    '  }',
    '  function quitarVelo() { if (velo && velo.parentNode) velo.parentNode.removeChild(velo); velo = null; }',
    '  function ponerVelo(fuera, fallo) {',
    '    quitarVelo();',
    '    velo = document.createElement("div"); velo.id = "aula-velo";',
    '    var caja = document.createElement("div"); caja.className = "caja"; velo.appendChild(caja);',
    '    function linea(etq, txt, clase) { var e = document.createElement(etq); e.textContent = txt; if (clase) e.className = clase; caja.appendChild(e); return e; }',
    '    linea("h2", fuera ? "⚠ Has salido de la pantalla completa" : "🎓 Tu defensa: pantalla completa");',
    '    if (fuera) linea("p", "Llevas " + salidas + (salidas === 1 ? " salida" : " salidas") + ". Tu profesor lo ve en su panel.", "aula-ojo");',
    '    linea("p", "La defensa se hace en pantalla completa y sin salir de ella. Arriba verás el tiempo que te queda.");',
    '    if (fallo) linea("p", "Tu navegador no deja poner la pantalla completa. Puedes seguir así: tu profesor lo verá.", "aula-ojo");',
    '    var b = document.createElement("button"); b.type = "button"; b.textContent = fuera ? "⛶ Volver a pantalla completa" : "⛶ Pantalla completa";',
    '    b.addEventListener("click", function () {',
    '      var r = null; try { r = pedir(); } catch (e) { ponerVelo(fuera, true); return; }',
    '      if (r && typeof r.then === "function") r.then(function () { quitarVelo(); }, function () { ponerVelo(fuera, true); });',
    '      else setTimeout(function () { if (enPantalla()) quitarVelo(); else ponerVelo(fuera, true); }, 400);',
    '    });',
    '    caja.appendChild(b);',
    '    if (fallo) { var s = document.createElement("button"); s.type = "button"; s.className = "suave"; s.textContent = "Seguir sin pantalla completa";',
    '      s.addEventListener("click", function () { quitarVelo(); }); caja.appendChild(s); }',
    '    document.body.appendChild(velo); b.focus();',
    '  }',
    '  function salir() {',
    '    salidas++;',
    '    try { window.__aulaRun.withSuccessHandler(function (r) { if (r && r.salidas > salidas) salidas = r.salidas; }).withFailureHandler(function () {}).aulaDefensaPantalla(P.def_id); } catch (e) {}',
    '    ponerVelo(true, false);',
    '  }',
    '  function cambio() {',
    '    if (enPantalla()) { dentro = true; quitarVelo(); return; }',
    '    if (dentro && !saliendo) { dentro = false; salir(); }',
    '  }',
    '  document.addEventListener("fullscreenchange", cambio); document.addEventListener("webkitfullscreenchange", cambio);',
    /* Volver al aula con «← Aula» (o cambiar de página) no es salirse: no cuenta */
    '  window.addEventListener("beforeunload", function () { saliendo = true; });',
    '  window.addEventListener("pagehide", function () { saliendo = true; });',
    '  document.addEventListener("click", function (ev) { var a = ev.target && ev.target.closest ? ev.target.closest("a[target=_top]") : null; if (a) saliendo = true; }, true);',
    '  function montar() {',
    '    document.head.appendChild(css); document.body.appendChild(marco); document.body.appendChild(reloj);',
    '    tic(); setInterval(tic, 500);',
    '    if (hayPantalla && !enPantalla()) ponerVelo(false, false);',
    '  }',
    '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();',
    '})();'
  ].join('\n');
}
