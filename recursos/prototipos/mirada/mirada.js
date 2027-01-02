/* Motor común de los juegos de mirada: cámara, calibración, mirada (x, y de -1 a 1), parpadeo y menú.
   Un juego llama a Mirada.arrancar({...}) y luego lee Mirada.x, Mirada.y, Mirada.cerrado… en cada fotograma. */
(function () {
  'use strict';
  const M = window.Mirada = { x: 0, y: 0, cerrado: false, hayCara: false, fuera: false, conCamara: false, modo: 'ojos', activo: false };
  const $ = (t, a, ...h) => { const e = document.createElement(t); Object.keys(a || {}).forEach(k => { if (k === 'clic') e.addEventListener('click', a[k]); else if (k in e && k !== 'list') e[k] = a[k]; else e.setAttribute(k, a[k]); }); e.append(...h.filter(x => x != null)); return e; };
  M.el = $;
  const movil = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  const enMarco = window.self !== window.top;
  const url = new URLSearchParams(location.search);
  const limita = (v, a, b) => Math.max(a, Math.min(b, v)), mediana = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
  const espera = ms => new Promise(r => setTimeout(r, ms));
  M.limita = limita;
  M.guardar = (k, v) => { try { localStorage.setItem('mirada.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
  M.recordar = (k, d) => { try { const v = JSON.parse(localStorage.getItem('mirada.' + k)); return v == null ? d : v; } catch (e) { return d; } };

  M.HUESOS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];

  /* ---------- Avisos a los juegos ---------- */
  const oyentes = {};
  M.al = (que, f) => { (oyentes[que] = oyentes[que] || []).push(f); };
  const avisa = (que, d) => (oyentes[que] || []).forEach(f => f(d));

  /* ---------- Sonido, hecho en el momento (sin ficheros) ---------- */
  let audio = null; M.sonidoSi = M.recordar('sonido', true);
  const abreAudio = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; } };
  M.tono = (f, dur, o) => {
    if (!audio || !M.sonidoSi) return; o = o || {};
    const t = audio.currentTime + (o.en || 0), g = audio.createGain(), s = audio.createOscillator();
    s.type = o.tipo || 'sine'; s.frequency.setValueAtTime(f, t); if (o.hasta) s.frequency.exponentialRampToValueAtTime(o.hasta, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol || 0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(g).connect(audio.destination); s.start(t); s.stop(t + dur + 0.05);
  };
  M.ruido = (dur, o) => {
    if (!audio || !M.sonidoSi) return; o = o || {};
    const n = Math.floor(audio.sampleRate * dur), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = audio.createBufferSource(), g = audio.createGain(), f = audio.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = o.f || 900; s.buffer = b; g.gain.value = o.vol || 0.15; s.connect(f).connect(g).connect(audio.destination); s.start();
  };

  /* ---------- Capas ---------- */
  let capa = null;
  const quitaCapa = () => { if (capa) capa.remove(); capa = null; };
  const ponCapa = (velo, ...h) => { quitaCapa(); capa = $('div', { className: 'mir-capa' + (velo ? ' velo' : '') }, $('div', { className: 'mir-hoja' }, ...h)); document.body.append(capa); const b = capa.querySelector('.prim'); if (b) b.focus({ preventScroll: true }); return capa; };
  M.cartel = (titulo, textos, botones) => ponCapa(true, $('h2', {}, titulo), ...textos.map(t => $('p', {}, t)),
    $('div', { className: 'mir-fila' }, ...botones.map((b, i) => $('button', { type: 'button', className: i ? '' : 'prim', clic: () => { quitaCapa(); b[1](); } }, b[0]))));
  M.quitaCartel = quitaCapa;

  /* ---------- Cámara y detector ---------- */
  const lienzo = document.createElement('canvas');
  let video = null, pista = null, trab = null, ocupado = false, listo = false, corriendo = false, peticion = 0;
  const tiempos = [], marcas = []; let motor = '', cara = null, ultimaCara = 0, graficaProbada = false, tVideo = -1, falloMotor = '';
  const ms = () => tiempos.length ? mediana(tiempos) : 0;
  const fps = () => marcas.length > 2 ? (marcas.length - 1) * 1000 / (marcas[marcas.length - 1] - marcas[0]) : 0;
  M.datos = () => {
    if (!M.conCamara) return 'Sin cámara: el ratón o el dedo hacen de mirada';
    const a = pista.getSettings ? pista.getSettings() : {}, c = pista.getCapabilities ? pista.getCapabilities() : {};
    return 'Cámara ' + video.videoWidth + '×' + video.videoHeight + (c.width && c.width.max ? ' (máx. ' + c.width.max + '×' + c.height.max + ')' : '') + (a.frameRate ? ' a ' + Math.round(a.frameRate) + ' fps' : '') + ' · análisis ' + fps().toFixed(0) + ' por segundo, ' + Math.round(ms()) + ' ms · ' + motor + (trab ? '' : ' en la página');
  };

  function errorCamara(e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'El navegador tiene la cámara bloqueada para esta página. Pulsa el icono que hay junto a la dirección, permite la cámara y vuelve a intentarlo.';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No encuentro ninguna cámara en este equipo.';
    if (n === 'NotReadableError' || n === 'AbortError') return 'Hay una cámara, pero no responde. Cierra Meet, Cheese u otra pestaña que la esté usando y vuelve a intentarlo.';
    return 'No he podido abrir la cámara: ' + (e && e.message || e);
  }

  async function abreCamara() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('este navegador no da acceso a la cámara. Abre el juego en Chrome, Firefox o Safari con una dirección https.');
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: movil ? 1280 : 640 }, height: { ideal: movil ? 720 : 480 }, frameRate: { ideal: 30 } } });
    pista = s.getVideoTracks()[0];
    pista.addEventListener('ended', () => { if (M.activo) pausa(); M.hayCara = false; M.cartel('Se ha perdido la cámara', ['Puede que se haya desconectado o que otra aplicación la haya cogido.'], [['Volver a empezar', () => location.reload()]]); });
    video = $('video', { muted: true, autoplay: true, playsInline: true }); video.setAttribute('playsinline', ''); video.srcObject = s;
    /* siempre dentro de la página: un vídeo que se quita del documento se pausa */
    video.className = 'mir-oculto'; document.body.append(video);
    await video.play();
  }
  const cierraCamara = () => { corriendo = false; if (pista) pista.stop(); if (trab) trab.terminate(); trab = null; pista = null; };

  const cargaGuion = s => new Promise((ok, mal) => { document.head.append($('script', { src: s, onload: ok, onerror: () => mal(new Error('no se ha podido descargar ' + s)) })); });
  function conTrabajador(cual) {
    return new Promise((ok, mal) => {
      const t = new Worker('cara.js?v=' + window.VERSION_MIRADA), plazo = setTimeout(() => { t.terminate(); mal(new Error('tarda demasiado')); }, 90000);
      t.onerror = () => { clearTimeout(plazo); t.terminate(); mal(new Error('sin trabajador')); };
      t.onmessage = e => {
        const d = e.data;
        if (d.que === 'listo') { clearTimeout(plazo); trab = t; motor = d.motor; ok(); }
        else if (d.que === 'cara') { ocupado = false; recibe(d); }
        else if (d.que === 'grafica') { ocupado = false; motor = d.motor; tiempos.length = marcas.length = 0; }
        else if (d.que === 'pelo') avisa('pelo', d.si);
        else if (d.que === 'fallo') { clearTimeout(plazo); ocupado = false; if (trab) falloMotor = d.texto; else { t.terminate(); mal(new Error(d.texto)); } }
      };
      t.postMessage({ que: 'preparar', motor: cual, pide: cfg.pide });
    });
  }
  async function preparaMotor() {
    const cual = url.get('motor') === 'gpu' ? 'GPU' : 'CPU';
    graficaProbada = !!url.get('motor');
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function' && url.get('hilo') !== 'pagina') {
      try { await conTrabajador(cual); return; } catch (e) { /* se intenta en la propia página */ }
    }
    /* dentro de una función, para que los cientos de nombres de la librería no pisen los de la página */
    window.exports = {}; new Function('exports', await (await fetch('lib/vision_bundle.js')).text())(window.exports); await cargaGuion('cara.js?v=' + window.VERSION_MIRADA);
    motor = await window.Cara.preparar(cual, cfg.pide);
  }

  /* Con «cuadro», el fotograma que ve el juego es exactamente el que se ha analizado: lo que se pinta encima no baila */
  let cuadroA = document.createElement('canvas'), cuadroB = document.createElement('canvas');
  const copiaCuadro = (w, h) => { if (!cfg.cuadro) return; if (cuadroB.width !== w || cuadroB.height !== h) { cuadroB.width = w; cuadroB.height = h; } cuadroB.getContext('2d').drawImage(video, 0, 0, w, h); };
  M.tinte = si => { if (trab) trab.postMessage({ que: 'pelo', si }); else if (window.Cara) window.Cara.cargarPelo(si).then(() => avisa('pelo', si)); };
  /* En los juegos de manos, la cara solo se mira si hace falta: así van el doble de rápido */
  M.usaCara = si => { if (trab) trab.postMessage({ que: 'usaCara', si }); else if (window.Cara) window.Cara.usaCara(si); };
  async function foto() {
    const w = video.videoWidth, h = video.videoHeight, t = performance.now();
    if (!w) return;
    ocupado = true; copiaCuadro(w, h);
    try {
      if (!trab) {
        lienzo.width = w; lienzo.height = h; lienzo.getContext('2d').drawImage(cfg.cuadro ? cuadroB : video, 0, 0);
        const r = window.Cara.detectar(lienzo, t, w, h); recibe(r);
        setTimeout(() => { ocupado = false; }, Math.min(80, r.ms)); return;
      }
      const img = await createImageBitmap(cfg.cuadro ? cuadroB : video);
      if (!trab) { img.close(); return; }
      if (!graficaProbada && tiempos.length >= 12) { graficaProbada = true; if (ms() > 55) { trab.postMessage({ que: 'grafica', img, w, h, ms: ms() }, [img]); return; } }
      trab.postMessage({ que: 'foto', img, t, w, h }, [img]);
    } catch (e) { ocupado = false; falloMotor = String(e && e.message || e); }
  }
  function bucle() {
    if (!corriendo) return;
    requestAnimationFrame(bucle);
    if (ocupado || document.hidden || video.readyState < 2 || video.currentTime === tVideo) return;
    tVideo = video.currentTime; foto();
  }

  /* ---------- De la cara a la mirada ---------- */
  const A = window.Aprende;
  let cal = null, umbral = 0.5, corr = [{ a: 0, b: 1 }, { a: 0, b: 1 }], todas = [], cabeceos = [], recientes = null, eleccion = null, sitio = null, tMovido = 0, previas = [], tCierre = 0, tAbre = 0, avisadoLargo = false, tPred = 0;

  const predice = c => { const q = A.predice(c, cal); return [corr[0].a + corr[0].b * q[0], corr[1].a + corr[1].b * q[1]]; };
  /* Medidas de la postura, para notar si la persona se ha movido desde el último ajuste */
  const postura = l => ({ cx: mediana(l.map(m => m.c.cx)), cy: mediana(l.map(m => m.c.cy)), ancho: mediana(l.map(m => m.c.ancho)) });
  const seHaMovido = c => sitio && (Math.abs(c.cx - sitio.cx) > 0.14 || Math.abs(c.cy - sitio.cy) > 0.14 || c.ancho / sitio.ancho > 1.3 || sitio.ancho / c.ancho > 1.3);

  function recibe(r) {
    const ahora = performance.now();
    tiempos.push(r.ms); if (tiempos.length > 25) tiempos.shift();
    marcas.push(ahora); if (marcas.length > 25) marcas.shift();
    const sinMirar = r.cara === undefined; if (!sinMirar) { cara = M.cara = r.cara; M.hayCara = !!cara; }
    if (cfg.cuadro) { const c = cuadroA; cuadroA = cuadroB; cuadroB = c; M.cuadro = cuadroA; }
    M.ultimo = r; if (!sinMirar) avisa('cara', cara); avisa('analisis', r); if (sinMirar) return;
    if (!cara) { if (M.cerrado) { M.cerrado = false; avisa('abre', 0); } M.fuera = ahora - ultimaCara > 300; return; }
    ultimaCara = ahora;
    if (!cal) return;
    if (!M.cerrado && cara.parpado > umbral) { M.cerrado = true; tCierre = ahora; avisadoLargo = false; avisa('parpadeo'); }
    else if (M.cerrado && cara.parpado < umbral - 0.08) { M.cerrado = false; tAbre = ahora; avisa('abre', ahora - tCierre); }
    if (M.cerrado) { if (!avisadoLargo && ahora - tCierre > 900) { avisadoLargo = true; avisa('largo'); } return; }
    if (ahora - tAbre < 120) return;
    if (!seHaMovido(cara)) tMovido = 0; else if (!tMovido) tMovido = ahora;
    M.movido = tMovido > 0 && ahora - tMovido > 1500;
    const p = predice(cara);
    previas.push(p); if (previas.length > 3) previas.shift();
    M.crudo = [mediana(previas.map(q => q[0])), mediana(previas.map(q => q[1]))];
    M.fuera = Math.abs(M.crudo[0]) > 2 || Math.abs(M.crudo[1]) > 2.6;
    /* quieto, filtra mucho el temblor; en un salto de mirada, casi nada */
    const salto = Math.hypot(M.crudo[0] - M.x, M.crudo[1] - M.y), k = 1 - Math.exp(-Math.min(300, ahora - tPred) / (salto > 0.45 ? 60 : 190)); tPred = ahora;
    M.x += (limita(M.crudo[0], -1.15, 1.15) - M.x) * k; M.y += (limita(M.crudo[1], -1.15, 1.15) - M.y) * k;
    avisa('mirada', { x: M.crudo[0], y: M.crudo[1] });
  }
  /* En qué casilla cae la mirada; «antes» evita que baile en el borde */
  M.casilla = (v, n, antes) => { const p = (v + 1) / 2 * n, c = limita(Math.floor(p), 0, n - 1); return antes != null && antes !== c && Math.abs(p - (antes + 0.5)) < 0.62 ? antes : c; };
  M.px = () => [(M.x + 1) / 2 * innerWidth, (M.y + 1) / 2 * innerHeight];

  /* ---------- Sin cámara: el ratón o el dedo hacen de mirada ---------- */
  function sinCamara() {
    M.conCamara = false; M.hayCara = true; M.ejes = { x: true, y: true }; cal = null; let baja = 0, avisado = null;
    const mueve = e => { M.x = e.clientX / innerWidth * 2 - 1; M.y = e.clientY / innerHeight * 2 - 1; M.crudo = [M.x, M.y]; };
    addEventListener('pointermove', mueve);
    const cierra = () => { if (M.cerrado || !M.activo) return; M.cerrado = true; baja = performance.now(); avisa('parpadeo'); avisado = setTimeout(() => avisa('largo'), 900); };
    const abre = () => { if (!M.cerrado) return; clearTimeout(avisado); M.cerrado = false; avisa('abre', performance.now() - baja); };
    addEventListener('pointerdown', e => { if (e.target.closest('button, a, input, select, .mir-capa')) return; mueve(e); cierra(); });
    addEventListener('pointerup', abre); addEventListener('pointercancel', abre);
    addEventListener('keydown', e => { if (e.code === 'Space' && !e.target.closest('button, a, input, select')) { e.preventDefault(); if (!e.repeat) cierra(); } });
    addEventListener('keyup', e => { if (e.code === 'Space') abre(); });
    setInterval(() => { if (M.activo && !M.cerrado) avisa('mirada', { x: M.x, y: M.y }); }, 50);
    quitaCapa(); empiezaJuego();
  }

  /* ---------- Pantallas ---------- */
  let cfg = null, empezado = false;
  M.arrancar = c => { cfg = c; M.modo = url.get('modo') || 'ojos'; portada(); };

  function portada() {
    const politica = document.permissionsPolicy || document.featurePolicy;
    const tapado = enMarco && !(politica && politica.allowsFeature && politica.allowsFeature('camera'));
    ponCapa(false, $('h1', {}, cfg.titulo), $('p', { className: 'mir-lema' }, cfg.lema),
      $('ol', {}, ...cfg.pasos.map(p => $('li', {}, p))), cfg.aviso ? $('p', { className: 'mir-mal' }, cfg.aviso) : null,
      $('div', { className: 'mir-fila' },
        tapado ? $('a', { className: 'boton prim', href: location.href, target: '_blank', rel: 'noopener' }, 'Abrir el juego') : $('button', { type: 'button', className: 'prim', clic: () => { abreAudio(); conCamara(); } }, 'Empezar con la cámara'),
        cfg.soloCamara ? null : $('button', { type: 'button', clic: () => { abreAudio(); sinCamara(); } }, movil ? 'Probar con el dedo' : 'Probar con el ratón')),
      $('p', { className: 'mir-suave' }, tapado ? 'Se abre en otra pestaña porque dentro de esta página el navegador no deja usar la cámara.' : 'El vídeo se analiza en tu dispositivo: no se graba ni se envía. La primera vez se descargan unos ' + (cfg.pide && cfg.pide.manos ? 10 : 7) + ' MB.'), $('p', { className: 'mir-suave' }, 'Versión ' + window.VERSION_MIRADA));
  }

  const estado = t => { ponCapa(false, $('h2', {}, t), $('p', { className: 'mir-suave', role: 'status' }, 'La primera vez puede tardar un poco.')); };
  const falla = t => { cierraCamara(); ponCapa(false, $('h2', {}, 'No se puede empezar'), $('p', {}, t), $('div', { className: 'mir-fila' }, $('button', { type: 'button', className: 'prim', clic: () => location.reload() }, 'Volver a intentarlo'), cfg.soloCamara ? null : $('button', { type: 'button', clic: sinCamara }, movil ? 'Probar con el dedo' : 'Probar con el ratón'))); };

  async function conCamara() {
    estado('Abriendo la cámara…');
    try { await abreCamara(); } catch (e) { falla(errorCamara(e)); return; }
    M.conCamara = true; estado(cfg.pide && cfg.pide.manos ? 'Preparando el detector de manos…' : 'Preparando el detector de caras…');
    try { await preparaMotor(); } catch (e) { falla('El detector de caras no funciona en este navegador. Actualízalo o prueba con otro. Detalle: ' + (e && e.message || e)); return; }
    corriendo = true; bucle(); comprueba();
  }

  function consejo(ctx) {
    if (falloMotor) return ['mal', 'El detector ha fallado: ' + falloMotor];
    if (cfg.pide && cfg.pide.sinCara) return M.ultimo && M.ultimo.manos.length ? ['', cfg.manoBien || 'Veo tu mano. Todo listo.'] : ['mal', cfg.manoMal || 'Levanta una mano abierta delante de la cámara.'];
    ctx.drawImage(video, 0, 0, 32, 24);
    const d = ctx.getImageData(0, 0, 32, 24).data; let dentro = 0, nd = 0, todo = 0;
    for (let i = 0; i < 768; i++) {
      const l = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11, x = (i % 32) / 32, y = Math.floor(i / 32) / 24; todo += l / 768;
      if (cara && Math.abs(x - cara.cx) < cara.ancho * 0.4 && Math.abs(y - cara.cy) < cara.ancho * 0.5) { dentro += l; nd++; }
    }
    if (todo < 12) return ['mal', 'La imagen está negra. ¿Está cerrada la tapa de la cámara?'];
    if (!cara) return ['mal', 'No te veo la cara. Ponte de frente, a la altura de la cámara.'];
    const luz = nd ? dentro / nd : todo;
    if (cara.ancho < (cfg.pide && cfg.pide.caras > 1 ? 0.1 : video.videoWidth < video.videoHeight ? 0.3 : 0.2)) return ['mal', 'Acércate un poco: a unos ' + (movil ? 30 : 50) + ' cm de la pantalla.'];
    if (cara.ancho > 0.72) return ['mal', 'Aléjate un poco.'];
    if (luz < 55) return ['mal', 'Hay poca luz en tu cara. Enciende una luz o ponte frente a una ventana.'];
    if (luz < todo * 0.6) return ['mal', 'Tienes la luz detrás. Gírate para que te dé de frente.'];
    return ['', 'Te veo bien. Quédate a esta distancia.'];
  }

  function comprueba() {
    const marco = $('canvas', {}), mini = $('canvas', { width: 32, height: 24 }), ctx = mini.getContext('2d', { willReadFrequently: true });
    const texto = $('p', { role: 'status' }, cfg.pide && cfg.pide.sinCara ? 'Buscando tu mano…' : 'Buscando tu cara…'), datos = $('p', { className: 'mir-suave' });
    const sigue = $('button', { type: 'button', className: 'prim', disabled: true, clic: () => { clearInterval(reloj); if (cfg.sinCalibrar) { quitaCapa(); empiezaJuego(); } else calibra(); } }, cfg.sinCalibrar ? 'Empezar' : 'Calibrar');
    const salta = cfg.saltable ? $('button', { type: 'button', clic: () => { clearInterval(reloj); cal = null; M.conMirada = false; quitaCapa(); empiezaJuego(); } }, cfg.saltable) : null;
    const ayuda = $('p', { className: 'mir-suave' });
    const bs = ['ojos', 'cabeza'].map(m => $('button', { type: 'button', clic: () => pon(m) }, m === 'ojos' ? 'Con los ojos' : 'Con la cabeza'));
    const pon = m => { M.modo = m; bs.forEach((b, i) => b.setAttribute('aria-pressed', String(m === ['ojos', 'cabeza'][i]))); ayuda.textContent = m === 'ojos' ? (movil ? 'Apoya el móvil en algo, a la altura de los ojos y a unos 30 cm. ' + (cfg.tumbado ? 'Este juego va mejor con el móvil tumbado.' : 'No lo sostengas con la mano.') : 'Mantén la cabeza quieta y mueve solo los ojos. Las gafas con reflejos lo dificultan.') : 'Apunta con la nariz a donde quieras ir. Es lo más fiable si los ojos fallan.'; };
    ponCapa(false, $('h2', {}, 'Colócate'), $('div', { className: 'mir-video' }, marco), texto, ...(cfg.sinCalibrar ? [] : [$('p', { style: 'margin-bottom:6px' }, '¿Cómo quieres jugar?'), $('div', { className: 'mir-fila', style: 'margin-bottom:8px' }, ...bs), ayuda]), $('div', { className: 'mir-fila' }, sigue, salta), datos);
    pon(M.modo);
    (function dibuja() {
      if (!capa || !capa.contains(marco)) return;
      requestAnimationFrame(dibuja); const W = video.videoWidth, H = video.videoHeight; if (!W) return;
      if (marco.width !== W || marco.height !== H) { marco.width = W; marco.height = H; }
      const g = marco.getContext('2d'); g.drawImage(video, 0, 0);
      g.strokeStyle = g.fillStyle = '#7dffb0'; g.lineWidth = W / 200;
      ((M.ultimo && M.ultimo.manos) || []).forEach(m => { M.HUESOS.forEach(h => { g.beginPath(); h.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](m.p[i][0] * W, m.p[i][1] * H)); g.stroke(); }); });
      g.lineWidth = 2; if (!cara) return;
      [[0, 1, 4], [2, 3, 5]].forEach(t => { const a = cara.ojos[t[0]], b = cara.ojos[t[1]], i = cara.ojos[t[2]]; g.beginPath(); g.moveTo(a[0] * W, a[1] * H); g.lineTo(b[0] * W, b[1] * H); g.stroke(); g.beginPath(); g.arc(i[0] * W, i[1] * H, 4, 0, 7); g.fill(); });
    })();
    const reloj = setInterval(() => {
      if (!capa || !capa.contains(marco)) { clearInterval(reloj); return; }
      const c = consejo(ctx); texto.textContent = c[1]; texto.className = c[0] && 'mir-mal'; sigue.disabled = cfg.pide && cfg.pide.sinCara ? !M.ultimo || !M.ultimo.manos.length : !cara;
      datos.textContent = M.datos();
    }, 200);
  }

  const E = 0.85, PUNTOS = [[0, 0], [-E, -E], [0, -E], [E, -E], [E, 0], [E, E], [0, E], [-E, E], [-E, 0]], ESQUINAS = [[0, 0], [-E, -E], [E, -E], [E, E], [-E, E]], EXAMEN = [[-0.5, -0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5]];
  let vuelta = 0, luzRelleno = null, luzFrase = null, luzCaja = null;
  function ponLuz() {
    luzRelleno = $('i', {}); luzFrase = $('p', { className: 'mir-frase', role: 'status' }); luzCaja = $('div', { className: 'mir-luz' }, luzRelleno, $('b', {}));
    quitaCapa(); capa = $('div', { className: 'mir-capa' }, luzCaja, luzFrase); document.body.append(capa); llevaLuz([0, 0]);
  }
  const llevaLuz = p => { luzCaja.style.left = (p[0] + 1) * 50 + '%'; luzCaja.style.top = (p[1] + 1) * 50 + '%'; luzRelleno.style.transform = 'scale(1)'; };
  /* Muestras mirando un punto; null si no se ve la cara en unos segundos */
  async function recoge(p, n, o) {
    llevaLuz(p); await espera(o.antes); const l = [], t0 = performance.now();
    while (l.length < n || performance.now() - t0 < o.minimo) {
      if (o.sigo && !o.sigo()) return null;
      if (performance.now() - t0 > o.plazo) return null;
      if (await unaCara() && cara) { l.push({ c: cara, x: p[0], y: p[1], p: o.num, w: 1 }); luzRelleno.style.transform = 'scale(' + Math.max(0.2, 1 - l.length / n) + ')'; }
    }
    /* fuera los parpadeos y las miradas que se escaparon */
    const pa = mediana(l.map(m => m.c.parpado)), h = mediana(l.map(m => m.c.mirH)), v = mediana(l.map(m => m.c.mirV));
    return l.filter(m => m.c.parpado < pa + 0.15 && Math.abs(m.c.mirH - h) < 0.25 && Math.abs(m.c.mirV - v) < 0.25);
  }

  async function calibra() {
    const mia = ++vuelta, sigo = () => mia === vuelta, ojos = M.modo === 'ojos', textos = cfg.calibrar || {};
    cal = null; corr = [{ a: 0, b: 1 }, { a: 0, b: 1 }]; previas = []; recientes = null; sitio = null; M.movido = false; M.calidad = null;
    formato = innerWidth > innerHeight ? 'h' : 'v';
    const noTeVeo = () => { if (sigo()) M.cartel('No te veo bien', ['No he podido leer tu cara durante la calibración. Mira la luz y la distancia.'], [['Volver a colocarme', comprueba]]); };
    ponLuz(); luzFrase.textContent = (textos.inicio || 'Sigue la luz') + (ojos ? ' con los ojos, sin mover la cabeza.' : ' apuntándole con la nariz.'); await espera(1500);
    const ms = [], lista = ojos ? PUNTOS : ESQUINAS, abiertos = [];
    for (let i = 0; i < lista.length; i++) {
      const l = await recoge(lista[i], ojos ? 10 : 14, { antes: ojos ? 650 : 950, minimo: 500, plazo: 9000, num: i, sigo });
      if (!l || !l.length) { noTeVeo(); return; }
      ms.push(...l); abiertos.push(...l.map(m => m.c.parpado)); M.tono(480 + i * 35, 0.1);
    }
    /* Mirar al centro moviendo la cabeza: así aprende a descontar la postura */
    cabeceos = [];
    if (ojos) {
      luzFrase.textContent = 'Sigue mirando la luz y mueve despacio la cabeza, como diciendo que no y luego que sí.'; llevaLuz([0, 0]); await espera(2200); const t0 = performance.now(), pa = mediana(abiertos);
      while (sigo() && performance.now() - t0 < 5000) { if (await unaCara() && cara && cara.parpado < pa + 0.25) cabeceos.push({ c: cara, x: 0, y: 0, p: 'cabeza', w: 0.5 }); luzRelleno.style.transform = 'scale(' + Math.max(0.2, 1 - (performance.now() - t0) / 5000) + ')'; }
      M.tono(820, 0.1);
    }
    if (!sigo()) return;
    /* Parpadeo: el umbral queda entre «abierto» y «cerrado» de esta persona */
    abiertos.sort((a, b) => a - b); const alto = abiertos[Math.floor(abiertos.length * 0.92)];
    llevaLuz([0, 0]); luzFrase.textContent = 'Ahora cierra fuerte los ojos dos veces.';
    let pico = 0, veces = 0, dentro = false; const t1 = performance.now();
    while (sigo() && veces < 2 && performance.now() - t1 < 7000) {
      if (!(await unaCara()) || !cara) continue;
      if (!dentro && cara.parpado > alto + 0.15) dentro = true;
      if (dentro) { pico = Math.max(pico, cara.parpado); if (cara.parpado < alto + 0.08) { dentro = false; veces++; M.tono(780, 0.1); } }
    }
    if (!sigo()) return;
    umbral = veces ? alto + (pico - alto) * 0.5 : limita(alto + 0.2, 0.45, 0.7);

    eleccion = ojos ? A.elige(ms, cabeceos) : { tipo: 'cabeza', usaCabeza: false };
    if (!eleccion.usaCabeza) cabeceos = [];
    cal = A.ajusta(ms.concat(cabeceos), eleccion.tipo);
    /* Examen en cuatro puntos que no ha visto nunca: de aquí sale la nota */
    luzFrase.textContent = 'Última vuelta: compruebo si te leo bien.'; await espera(500); const pruebas = [], ex = [];
    for (let i = 0; i < EXAMEN.length; i++) {
      const l = await recoge(EXAMEN[i], 8, { antes: 750, minimo: 400, plazo: 6000, num: 'e' + i, sigo });
      if (!l || !l.length) { noTeVeo(); return; }
      const q = l.map(m => predice(m.c)); pruebas.push({ t: EXAMEN[i], p: [mediana(q.map(a => a[0])), mediana(q.map(a => a[1]))], q }); ex.push(...l); M.tono(700 + i * 60, 0.1);
    }
    todas = ms.concat(ex); M.conMirada = true; reaprende(); sitio = postura(ex); M.x = M.y = 0;
    resultados(pruebas, veces);
  }
  const reaprende = () => { cal = A.ajusta(todas.concat(cabeceos), eleccion.tipo); previas = []; corr = [{ a: 0, b: 1 }, { a: 0, b: 1 }]; if (recientes) corr = A.corrige(recientes.map(l => { const q = l.map(m => A.predice(m.c, cal)); return { p: [mediana(q.map(a => a[0])), mediana(q.map(a => a[1]))], t: [l[0].x, l[0].y] }; })); };

  function resultados(pruebas, veces) {
    const fallo = e => { const l = [].concat(...pruebas.map(t => t.q.map(q => Math.abs(q[e] - t.t[e])))).sort((a, b) => a - b); return l[Math.floor(l.length * 0.8)]; };
    const fx = fallo(0), fy = fallo(1), nivel = f => f < 0.3 ? 'bien' : f < 0.5 ? 'regular' : 'mal';
    /* con un fallo mayor de medio lado de pantalla, esa dirección no sirve para elegir */
    M.ejes = { x: fx < 0.55 || fx <= fy, y: fy < 0.55 || fy < fx }; M.fallo = [fx, fy]; M.calidad = 1 - Math.min(1, (fx + fy) / 2);
    const mapa = $('canvas', { className: 'mir-mapa', width: innerWidth, height: innerHeight, role: 'img', ariaLabel: 'Mapa con los puntos que mirabas y dónde te he leído' }), g = mapa.getContext('2d'), P = p => [(limita(p[0], -1, 1) + 1) / 2 * mapa.width, (limita(p[1], -1, 1) + 1) / 2 * mapa.height], u = Math.max(mapa.width, mapa.height) / 100, est = getComputedStyle(document.documentElement);
    const acento = est.getPropertyValue('--acento'), tinta = est.getPropertyValue('--tinta');
    pruebas.forEach(t => {
      const a = P(t.t), b = P(t.p); g.lineWidth = u * 0.7; g.strokeStyle = tinta; g.globalAlpha = 1; g.beginPath(); g.arc(a[0], a[1], u * 3.4, 0, 7); g.stroke(); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.fillStyle = acento; g.globalAlpha = 0.35; t.q.forEach(q => { const c = P(q); g.beginPath(); g.arc(c[0], c[1], u * 1.1, 0, 7); g.fill(); }); g.globalAlpha = 1; g.beginPath(); g.arc(b[0], b[1], u * 2.2, 0, 7); g.fill();
    });
    const fila = (n, f) => $('li', {}, n + ': ', $('b', {}, nivel(f)), ' (fallo del ' + Math.round(f * 50) + ' % de la pantalla)');
    const consejo = [], alto = innerHeight > innerWidth;
    if (movil && alto && fx >= 0.3) consejo.push('Con el móvil tumbado distinguiría mejor izquierda y derecha.');
    if (Math.max(fx, fy) >= 0.5) consejo.push('Prueba con más luz de frente, el móvil o la pantalla a la altura de los ojos y sin gafas si puedes.');
    if (!M.ejes.x || !M.ejes.y) consejo.push(cfg.unEje || 'Aun así puedes jugar, aunque fallará a ratos.');
    if (!veces) consejo.push('No he notado los parpadeos. Ciérralos del todo y un poco más despacio.');
    const informe = 'v' + window.VERSION_MIRADA + ' · ' + cfg.titulo + ' · ' + (M.modo === 'ojos' ? 'ojos' : 'cabeza') + ' · ' + (movil ? 'móvil' : 'ordenador') + ' ' + innerWidth + '×' + innerHeight + ' · fallo lados ' + Math.round(fx * 50) + ' %, arriba-abajo ' + Math.round(fy * 50) + ' % · parpadeos ' + veces + '/2 · método ' + eleccion.tipo + (eleccion.usaCabeza ? ' con cabeza' : '') + (eleccion.notas ? ' ' + Object.keys(eleccion.notas).map(k => k + ' ' + eleccion.notas[k].toFixed(2)).join(', ') : '') + ' · cara ' + Math.round(sitio.ancho * 100) + ' % · ' + M.datos();
    M.informe = informe; M.guardar('informe', informe);
    const copia = $('button', { type: 'button', clic: async () => { try { await navigator.clipboard.writeText(informe); copia.textContent = 'Copiado'; } catch (e) { copia.replaceWith($('p', { className: 'mir-suave' }, informe)); } } }, 'Copiar resultados');
    const mal = Math.max(fx, fy) >= 0.5 || !veces, b = (t, f, p) => $('button', { type: 'button', className: p ? 'prim' : '', clic: f }, t);
    const jugar = b('Jugar', () => { if (formato !== (innerWidth > innerHeight ? 'h' : 'v')) { calibra(); return; } quitaCapa(); empiezaJuego(); }, !mal), repite = b('Repetir', calibra, mal);
    ponCapa(false, $('h2', {}, mal ? 'Te leo a medias' : Math.max(fx, fy) < 0.3 ? 'Te leo muy bien' : 'Te leo bien'), $('div', { className: 'mir-dos' }, mapa, $('div', {},
      $('p', { className: 'mir-suave' }, 'Círculo: adónde mirabas. Punto: adónde creo que mirabas.'),
      $('ul', {}, fila('Izquierda y derecha', fx), fila('Arriba y abajo', fy), $('li', {}, 'Parpadeos: ', $('b', {}, veces === 2 ? 'bien' : veces ? 'regular' : 'mal'))),
      ...consejo.map(t => $('p', {}, t)))), $('div', { className: 'mir-fila' }, ...(mal ? [repite, jugar] : [jugar, repite]), M.modo === 'ojos' && mal ? b('Usar la cabeza', () => { M.modo = 'cabeza'; calibra(); }) : null, copia));
  }

  /* Espera a la siguiente cara analizada (o medio segundo, si no llega) */
  let pendientes = []; M.al('cara', () => { const l = pendientes; pendientes = []; l.forEach(f => f(true)); });
  const unaCara = () => new Promise(r => { const t = setTimeout(() => r(false), 500); pendientes.push(v => { clearTimeout(t); r(v); }); });

  /* Tres luces antes de cada partida: corrige la postura de ese momento y, de paso, enseña un poco más al modelo */
  let ajustando = false;
  async function ajusteRapido() {
    if (!M.conCamara || !cal) return; const mia = ++vuelta, sigo = () => mia === vuelta;
    ponLuz(); luzFrase.textContent = M.modo === 'ojos' ? 'Ajuste rápido: sigue la luz con los ojos.' : 'Ajuste rápido: sigue la luz con la nariz.'; await espera(500);
    const nuevas = []; for (const p of [[0, 0], [-0.75, -0.75], [0.75, 0.75]]) { const l = await recoge(p, 7, { antes: 650, minimo: 300, plazo: 3500, num: 'r', sigo }); if (!l || l.length < 3) { if (sigo()) quitaCapa(); return; } nuevas.push(l); M.tono(600 + nuevas.length * 80, 0.08); }
    recientes = nuevas; nuevas.forEach(l => l.forEach(m => { m.w = 2; })); todas = todas.concat(...nuevas).slice(-500);
    reaprende(); sitio = postura([].concat(...nuevas)); tMovido = 0; M.movido = false; quitaCapa();
  }
  /* Un juego llama a esto para empezar otra partida */
  M.otra = async f => { if (ajustando) return; ajustando = true; M.activo = false; try { if (ajustaSiempre) await ajusteRapido(); } finally { ajustando = false; M.activo = true; quitaCapa(); f(); } };
  /* Un juego llama a esto cuando se confirma adónde miraba la persona: más muestras buenas, gratis */
  M.aprende = l => { if (!M.conCamara || !cal || l.length < 5) return; todas = todas.concat(l.slice(-12).map(m => ({ c: m.c, x: m.x, y: m.y, p: 'j', w: 1 }))).slice(-500); reaprende(); };
  async function centra() { await ajusteRapido(); quitaCapa(); sigueJuego(); }

  /* ---------- Menú y pausa ---------- */
  let ajustaSiempre = M.recordar('ajuste', true), menu = null, tira = null, aviso = null, verDatos = M.recordar('datos', false), formato = '';
  function empiezaJuego() {
    formato = innerWidth > innerHeight ? 'h' : 'v';
    if (!menu) {
      menu = $('button', { type: 'button', className: 'mir-menu', clic: abreMenu }, 'Menú'); tira = $('div', { className: 'mir-datos' }); aviso = $('div', { className: 'mir-datos mir-movido', role: 'status' }, 'Te has movido. Vuelve a tu sitio o pulsa «Menú» y «Ajustar a mi postura».'); aviso.hidden = true; document.body.append(menu, tira, aviso);
      setInterval(() => { aviso.hidden = !M.movido || !M.activo; tira.hidden = !verDatos || !!capa; if (verDatos) tira.textContent = M.datos(); }, 500); tira.hidden = true;
      addEventListener('resize', () => { const f = innerWidth > innerHeight ? 'h' : 'v'; if (cal && (M.activo || ajustando) && f !== formato) { vuelta++; pausa(); M.cartel('Has girado la pantalla', ['Hay que volver a calibrar para que la mirada coincida.'], [['Calibrar', calibra]]); } });
      document.addEventListener('visibilitychange', () => { if (document.hidden && M.activo) abreMenu(); });
    }
    if (empezado) { sigueJuego(); return; }
    empezado = true; M.activo = true; cfg.alEmpezar();
  }
  const pausa = () => { if (M.activo) { M.activo = false; if (cfg.alPausar) cfg.alPausar(); } };
  const sigueJuego = () => { M.activo = true; if (cfg.alSeguir) cfg.alSeguir(); };
  function abreMenu() {
    if (capa && !M.activo) return;
    const habia = capa; if (habia) return;
    pausa();
    const b = (t, f) => $('button', { type: 'button', clic: f }, t);
    const son = b('', () => { M.sonidoSi = !M.sonidoSi; M.guardar('sonido', M.sonidoSi); pinta(); }), dat = b('', () => { verDatos = !verDatos; M.guardar('datos', verDatos); pinta(); });
    const pinta = () => { aj.textContent = 'Ajuste rápido antes de cada partida: ' + (ajustaSiempre ? 'sí' : 'no'); son.textContent = 'Sonido: ' + (M.sonidoSi ? 'sí' : 'no'); dat.textContent = 'Datos de la cámara: ' + (verDatos ? 'sí' : 'no'); };
    const aj = b('', () => { ajustaSiempre = !ajustaSiempre; M.guardar('ajuste', ajustaSiempre); pinta(); });
    const ajustes = $('div', { className: 'mir-col' }); if (cfg.ajustes) cfg.ajustes(ajustes); pinta();
    const c = ponCapa(true, $('h2', {}, 'En pausa'), $('div', { className: 'mir-col' },
      $('button', { type: 'button', className: 'prim', clic: () => { quitaCapa(); sigueJuego(); } }, 'Seguir'),
      cal ? b('Ajustar a mi postura', centra) : null, M.conCamara ? b(cfg.sinCalibrar ? 'Volver a colocarme' : 'Volver a colocarme y calibrar', comprueba) : null, ajustes, cal ? aj : null, son, dat, b('Salir y apagar la cámara', () => { cierraCamara(); location.reload(); })),
      cfg.truco ? $('details', { style: 'margin-top:14px' }, $('summary', {}, '¿Cómo funciona?'), $('p', { style: 'margin-top:8px' }, cfg.truco)) : null, $('p', { className: 'mir-suave', style: 'margin:14px 0 0' }, 'Versión ' + window.VERSION_MIRADA));
    return c;
  }
  addEventListener('pagehide', cierraCamara);
  addEventListener('keydown', e => { if (e.key === 'Escape' && M.activo) abreMenu(); });
})();
