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
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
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
      const t = new Worker('cara.js'), plazo = setTimeout(() => { t.terminate(); mal(new Error('tarda demasiado')); }, 90000);
      t.onerror = () => { clearTimeout(plazo); t.terminate(); mal(new Error('sin trabajador')); };
      t.onmessage = e => {
        const d = e.data;
        if (d.que === 'listo') { clearTimeout(plazo); trab = t; motor = d.motor; ok(); }
        else if (d.que === 'cara') { ocupado = false; recibe(d); }
        else if (d.que === 'grafica') { ocupado = false; motor = d.motor; tiempos.length = marcas.length = 0; }
        else if (d.que === 'fallo') { clearTimeout(plazo); ocupado = false; if (trab) falloMotor = d.texto; else { t.terminate(); mal(new Error(d.texto)); } }
      };
      t.postMessage({ que: 'preparar', motor: cual });
    });
  }
  async function preparaMotor() {
    const cual = url.get('motor') === 'gpu' ? 'GPU' : 'CPU';
    graficaProbada = !!url.get('motor');
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function' && url.get('hilo') !== 'pagina') {
      try { await conTrabajador(cual); return; } catch (e) { /* se intenta en la propia página */ }
    }
    /* dentro de una función, para que los cientos de nombres de la librería no pisen los de la página */
    window.exports = {}; new Function('exports', await (await fetch('lib/vision_bundle.js')).text())(window.exports); await cargaGuion('cara.js');
    motor = await window.Cara.preparar(cual);
  }

  async function foto() {
    const w = video.videoWidth, h = video.videoHeight, t = performance.now();
    if (!w) return;
    ocupado = true;
    try {
      if (!trab) {
        lienzo.width = w; lienzo.height = h; lienzo.getContext('2d').drawImage(video, 0, 0);
        const r = window.Cara.detectar(lienzo, t, w, h); recibe(r);
        setTimeout(() => { ocupado = false; }, Math.min(80, r.ms)); return;
      }
      const img = await createImageBitmap(video);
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
  const ESCALA = { ojoH: 0.1, ojoV: 0.05, mirH: 0.35, mirV: 0.35, giro: 0.08, cabeceo: 0.08 };
  const USA = { ojos: ['ojoH', 'ojoV', 'mirH', 'mirV', 'giro', 'cabeceo'], cabeza: ['giro', 'cabeceo'] };
  const rasgos = (c, modo) => USA[modo].map(k => c[k] / ESCALA[k]);
  let cal = null, umbral = 0.5, desvio = [0, 0], previas = [], tCierre = 0, tAbre = 0, avisadoLargo = false, tPred = 0;

  function resuelve(A, b) {
    const n = b.length, m = A.map((f, i) => f.concat(b[i]));
    for (let i = 0; i < n; i++) {
      let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
      const aux = m[i]; m[i] = m[p]; m[p] = aux;
      for (let j = 0; j < n; j++) if (j !== i) { const k = m[j][i] / m[i][i]; for (let c = i; c <= n; c++) m[j][c] -= k * m[i][c]; }
    }
    return m.map((f, i) => f[n] / f[i]);
  }
  /* Regresión lineal con freno (ridge): pocas muestras, seis rasgos muy parecidos entre sí */
  function ajusta(ms, modo) {
    const n = ms.length, d = USA[modo].length, med = Array(d).fill(0), F = ms.map(m => rasgos(m.c, modo));
    F.forEach(f => f.forEach((v, i) => { med[i] += v / n; }));
    const A = Array.from({ length: d }, () => Array(d).fill(0));
    F.forEach(f => { for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) A[i][j] += (f[i] - med[i]) * (f[j] - med[j]) / n; });
    for (let i = 0; i < d; i++) A[i][i] += 0.004;
    return ['x', 'y'].map(eje => {
      const m0 = ms.reduce((s, m) => s + m[eje], 0) / n, b = Array(d).fill(0);
      F.forEach((f, k) => f.forEach((v, i) => { b[i] += (v - med[i]) * (ms[k][eje] - m0) / n; }));
      const w = resuelve(A, b); let sp = 0, st = 0;
      F.forEach((f, k) => { const p = f.reduce((s, v, i) => s + (v - med[i]) * w[i], 0), t = ms[k][eje] - m0; sp += p * t; st += t * t; });
      /* el freno encoge el resultado: se devuelve a su tamaño, sin pasarse */
      return { w, med, m0, g: sp > 0 ? Math.min(2, st / sp) : 1 };
    });
  }
  const predice = (c, m, modo) => { const f = rasgos(c, modo); return m.map(e => e.m0 + e.g * f.reduce((s, v, i) => s + (v - e.med[i]) * e.w[i], 0)); };

  function recibe(r) {
    const ahora = performance.now();
    tiempos.push(r.ms); if (tiempos.length > 25) tiempos.shift();
    marcas.push(ahora); if (marcas.length > 25) marcas.shift();
    cara = r.cara; M.hayCara = !!cara;
    avisa('cara', cara);
    if (!cara) { if (M.cerrado) { M.cerrado = false; avisa('abre', 0); } M.fuera = ahora - ultimaCara > 300; return; }
    ultimaCara = ahora;
    if (!cal) return;
    if (!M.cerrado && cara.parpado > umbral) { M.cerrado = true; tCierre = ahora; avisadoLargo = false; avisa('parpadeo'); }
    else if (M.cerrado && cara.parpado < umbral - 0.08) { M.cerrado = false; tAbre = ahora; avisa('abre', ahora - tCierre); }
    if (M.cerrado) { if (!avisadoLargo && ahora - tCierre > 900) { avisadoLargo = true; avisa('largo'); } return; }
    if (ahora - tAbre < 120) return;
    const p = predice(cara, cal, M.modo);
    previas.push(p); if (previas.length > 3) previas.shift();
    M.crudo = [mediana(previas.map(q => q[0])) + desvio[0], mediana(previas.map(q => q[1])) + desvio[1]];
    M.fuera = Math.abs(M.crudo[0]) > 2 || Math.abs(M.crudo[1]) > 2.6;
    const k = 1 - Math.exp(-Math.min(300, ahora - tPred) / 110); tPred = ahora;
    M.x += (limita(M.crudo[0], -1.15, 1.15) - M.x) * k; M.y += (limita(M.crudo[1], -1.15, 1.15) - M.y) * k;
    avisa('mirada', { x: M.crudo[0], y: M.crudo[1] });
  }
  /* En qué casilla cae la mirada; «antes» evita que baile en el borde */
  M.casilla = (v, n, antes) => { const p = (v + 1) / 2 * n, c = limita(Math.floor(p), 0, n - 1); return antes != null && antes !== c && Math.abs(p - (antes + 0.5)) < 0.62 ? antes : c; };
  M.px = () => [(M.x + 1) / 2 * innerWidth, (M.y + 1) / 2 * innerHeight];

  /* ---------- Sin cámara: el ratón o el dedo hacen de mirada ---------- */
  function sinCamara() {
    M.conCamara = false; M.hayCara = true; cal = null; let baja = 0, avisado = null;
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
  M.arrancar = c => { cfg = c; M.modo = url.get('modo') || (movil ? 'cabeza' : 'ojos'); portada(); };

  function portada() {
    const politica = document.permissionsPolicy || document.featurePolicy;
    const tapado = enMarco && !(politica && politica.allowsFeature && politica.allowsFeature('camera'));
    ponCapa(false, $('h1', {}, cfg.titulo), $('p', { className: 'mir-lema' }, cfg.lema),
      $('ol', {}, ...cfg.pasos.map(p => $('li', {}, p))), cfg.aviso ? $('p', { className: 'mir-mal' }, cfg.aviso) : null,
      $('div', { className: 'mir-fila' },
        tapado ? $('a', { className: 'boton prim', href: location.href, target: '_blank', rel: 'noopener' }, 'Abrir el juego') : $('button', { type: 'button', className: 'prim', clic: () => { abreAudio(); conCamara(); } }, 'Empezar con la cámara'),
        $('button', { type: 'button', clic: () => { abreAudio(); sinCamara(); } }, movil ? 'Probar con el dedo' : 'Probar con el ratón')),
      $('p', { className: 'mir-suave' }, tapado ? 'Se abre en otra pestaña porque dentro de esta página el navegador no deja usar la cámara.' : 'El vídeo se analiza en tu dispositivo: no se graba ni se envía. La primera vez se descargan unos 7 MB.'));
  }

  const estado = t => { ponCapa(false, $('h2', {}, t), $('p', { className: 'mir-suave', role: 'status' }, 'La primera vez puede tardar un poco.')); };
  const falla = t => { cierraCamara(); ponCapa(false, $('h2', {}, 'No se puede empezar'), $('p', {}, t), $('div', { className: 'mir-fila' }, $('button', { type: 'button', className: 'prim', clic: () => location.reload() }, 'Volver a intentarlo'), $('button', { type: 'button', clic: sinCamara }, movil ? 'Probar con el dedo' : 'Probar con el ratón'))); };

  async function conCamara() {
    estado('Abriendo la cámara…');
    try { await abreCamara(); } catch (e) { falla(errorCamara(e)); return; }
    M.conCamara = true; estado('Preparando el detector de caras…');
    try { await preparaMotor(); } catch (e) { falla('El detector de caras no funciona en este navegador. Actualízalo o prueba con otro. Detalle: ' + (e && e.message || e)); return; }
    corriendo = true; bucle(); comprueba();
  }

  function consejo(ctx) {
    if (falloMotor) return ['mal', 'El detector ha fallado: ' + falloMotor];
    ctx.drawImage(video, 0, 0, 32, 24);
    const d = ctx.getImageData(0, 0, 32, 24).data; let dentro = 0, nd = 0, todo = 0;
    for (let i = 0; i < 768; i++) {
      const l = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11, x = (i % 32) / 32, y = Math.floor(i / 32) / 24; todo += l / 768;
      if (cara && Math.abs(x - cara.cx) < cara.ancho * 0.4 && Math.abs(y - cara.cy) < cara.ancho * 0.5) { dentro += l; nd++; }
    }
    if (todo < 12) return ['mal', 'La imagen está negra. ¿Está cerrada la tapa de la cámara?'];
    if (!cara) return ['mal', 'No te veo la cara. Ponte de frente, a la altura de la cámara.'];
    const luz = nd ? dentro / nd : todo;
    if (cara.ancho < (video.videoWidth < video.videoHeight ? 0.3 : 0.2)) return ['mal', 'Acércate un poco: a unos 50 cm de la pantalla.'];
    if (cara.ancho > 0.72) return ['mal', 'Aléjate un poco.'];
    if (luz < 55) return ['mal', 'Hay poca luz en tu cara. Enciende una luz o ponte frente a una ventana.'];
    if (luz < todo * 0.6) return ['mal', 'Tienes la luz detrás. Gírate para que te dé de frente.'];
    return ['', 'Te veo bien. Quédate a esta distancia.'];
  }

  function comprueba() {
    const marco = $('canvas', {}), mini = $('canvas', { width: 32, height: 24 }), ctx = mini.getContext('2d', { willReadFrequently: true });
    const texto = $('p', { role: 'status' }, 'Buscando tu cara…'), datos = $('p', { className: 'mir-suave' });
    const sigue = $('button', { type: 'button', className: 'prim', disabled: true, clic: () => { clearInterval(reloj); calibra(); } }, 'Calibrar');
    const ayuda = $('p', { className: 'mir-suave' });
    const bs = ['ojos', 'cabeza'].map(m => $('button', { type: 'button', clic: () => pon(m) }, m === 'ojos' ? 'Con los ojos' : 'Con la cabeza'));
    const pon = m => { M.modo = m; bs.forEach((b, i) => b.setAttribute('aria-pressed', String(m === ['ojos', 'cabeza'][i]))); ayuda.textContent = m === 'ojos' ? (movil ? 'En el móvil los ojos se mueven muy poco: ponlo tumbado y apoyado. Si falla, usa la cabeza.' : 'Mantén la cabeza quieta y mueve solo los ojos. Las gafas con reflejos lo dificultan.') : 'Apunta con la nariz a donde quieras ir. Es lo más fiable, sobre todo en el móvil.'; };
    ponCapa(false, $('h2', {}, 'Colócate'), $('div', { className: 'mir-video' }, marco), texto, $('p', { style: 'margin-bottom:6px' }, '¿Cómo quieres jugar?'), $('div', { className: 'mir-fila', style: 'margin-bottom:8px' }, ...bs), ayuda, $('div', { className: 'mir-fila' }, sigue), datos);
    pon(M.modo);
    (function dibuja() {
      if (!capa || !capa.contains(marco)) return;
      requestAnimationFrame(dibuja); const W = video.videoWidth, H = video.videoHeight; if (!W) return;
      if (marco.width !== W || marco.height !== H) { marco.width = W; marco.height = H; }
      const g = marco.getContext('2d'); g.drawImage(video, 0, 0); if (!cara) return;
      g.strokeStyle = g.fillStyle = '#7dffb0'; g.lineWidth = 2;
      [[0, 1, 4], [2, 3, 5]].forEach(t => { const a = cara.ojos[t[0]], b = cara.ojos[t[1]], i = cara.ojos[t[2]]; g.beginPath(); g.moveTo(a[0] * W, a[1] * H); g.lineTo(b[0] * W, b[1] * H); g.stroke(); g.beginPath(); g.arc(i[0] * W, i[1] * H, 4, 0, 7); g.fill(); });
    })();
    const reloj = setInterval(() => {
      if (!capa || !capa.contains(marco)) { clearInterval(reloj); return; }
      const c = consejo(ctx); texto.textContent = c[1]; texto.className = c[0] && 'mir-mal'; sigue.disabled = !cara;
      datos.textContent = M.datos();
    }, 200);
  }

  /* Centro y cuatro esquinas: lo justo para una recta, y no cansa */
  const PUNTOS = [[0, 0], [-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]];
  let vuelta = 0;
  async function calibra() {
    const mia = ++vuelta, sigo = () => mia === vuelta; cal = null; desvio = [0, 0]; previas = [];
    const relleno = $('i', {}), luz = $('div', { className: 'mir-luz' }, relleno, $('b', {})), frase = $('p', { className: 'mir-frase', role: 'status' });
    quitaCapa(); capa = $('div', { className: 'mir-capa' }, luz, frase); document.body.append(capa);
    const coloca = p => { luz.style.left = (p[0] + 1) * 50 + '%'; luz.style.top = (p[1] + 1) * 50 + '%'; };
    const textos = cfg.calibrar || {};
    frase.textContent = (textos.inicio || 'Sigue la luz') + (M.modo === 'ojos' ? ' con los ojos, sin mover la cabeza.' : ' apuntándole con la nariz.');
    coloca(PUNTOS[0]); await espera(1400);
    const todas = [], abiertos = [];
    for (const p of PUNTOS) {
      coloca(p); relleno.style.transform = 'scale(1)'; await espera(950);
      const pide = 14, suyas = []; const t0 = performance.now();
      while (sigo() && (suyas.length < pide || performance.now() - t0 < 800)) {
        if (performance.now() - t0 > 9000) { M.cartel('No te veo bien', ['No he podido leer tu cara durante la calibración. Mira la luz y la distancia.'], [['Volver a colocarme', comprueba]]); return; }
        if (await unaCara() && cara) { suyas.push({ c: cara, x: p[0], y: p[1], p }); relleno.style.transform = 'scale(' + Math.max(0.2, 1 - suyas.length / pide) + ')'; }
      }
      if (!sigo()) return;
      /* fuera los parpadeos: lo que se aleje de los ojos abiertos en ese punto */
      const med = mediana(suyas.map(s => s.c.parpado)), buenas = suyas.filter(s => s.c.parpado < med + 0.15);
      todas.push(...buenas); abiertos.push(...buenas.map(s => s.c.parpado)); M.tono(520 + todas.length * 3, 0.12);
    }
    /* Parpadeo: el umbral queda entre «abierto» y «cerrado» de esta persona */
    abiertos.sort((a, b) => a - b); const alto = abiertos[Math.floor(abiertos.length * 0.92)];
    coloca([0, 0]); relleno.style.transform = 'scale(1)'; frase.textContent = 'Ahora cierra fuerte los ojos dos veces.';
    let pico = 0, veces = 0, dentro = false; const t1 = performance.now();
    while (sigo() && veces < 2 && performance.now() - t1 < 7000) {
      if (!(await unaCara()) || !cara) continue;
      if (!dentro && cara.parpado > alto + 0.15) dentro = true;
      if (dentro) { pico = Math.max(pico, cara.parpado); if (cara.parpado < alto + 0.08) { dentro = false; veces++; M.tono(780, 0.1); } }
    }
    if (!sigo()) return;
    umbral = veces ? alto + (pico - alto) * 0.5 : limita(alto + 0.2, 0.45, 0.7);

    /* Nota honrada: se ajusta con la mitad de las muestras y se examina con la otra mitad */
    const mitad = ajusta(todas.filter((_, i) => i % 2 === 0), M.modo), examen = todas.filter((_, i) => i % 2);
    const aciertos = examen.filter(s => { const q = predice(s.c, mitad, M.modo); return PUNTOS.slice().sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1]))[0] === s.p; }).length;
    M.calidad = aciertos / examen.length; cal = ajusta(todas, M.modo); M.x = M.y = 0;
    const seguir = () => { quitaCapa(); empiezaJuego(); };
    if (M.calidad >= 0.85 && veces) { seguir(); return; }
    const notas = [];
    if (M.calidad < 0.85) notas.push('He acertado adónde mirabas el ' + Math.round(M.calidad * 100) + ' % de las veces. Con más luz de frente y sin moverte sale mejor.' + (M.modo === 'ojos' ? ' Con la cabeza suele ir más fino.' : ''));
    if (!veces) notas.push('No he notado los parpadeos. Ciérralos del todo y un poco más despacio.');
    M.cartel('Calibración regular', notas, [['Repetir', calibra]].concat(M.modo === 'ojos' ? [['Usar la cabeza', () => { M.modo = 'cabeza'; calibra(); }]] : [], [['Seguir así', seguir]]));
  }
  /* Espera a la siguiente cara analizada (o medio segundo, si no llega) */
  let pendientes = []; M.al('cara', () => { const l = pendientes; pendientes = []; l.forEach(f => f(true)); });
  const unaCara = () => new Promise(r => { const t = setTimeout(() => r(false), 500); pendientes.push(v => { clearTimeout(t); r(v); }); });

  async function centra() {
    if (!M.conCamara) { sigueJuego(); return; }
    quitaCapa(); const luz = $('div', { className: 'mir-luz', style: 'left:50%;top:50%' }, $('i', {}), $('b', {}));
    capa = $('div', { className: 'mir-capa' }, luz, $('p', { className: 'mir-frase' }, 'Mira al centro.')); document.body.append(capa);
    await espera(900); const l = []; const t0 = performance.now();
    while (l.length < 10 && performance.now() - t0 < 4000) if (await unaCara() && cara && cara.parpado < umbral) l.push(predice(cara, cal, M.modo));
    if (l.length > 4) { desvio = [-mediana(l.map(p => p[0])), -mediana(l.map(p => p[1]))]; previas = []; }
    quitaCapa(); sigueJuego();
  }

  /* ---------- Menú y pausa ---------- */
  let menu = null, tira = null, verDatos = M.recordar('datos', false), formato = '';
  function empiezaJuego() {
    formato = innerWidth > innerHeight ? 'h' : 'v';
    if (!menu) {
      menu = $('button', { type: 'button', className: 'mir-menu', clic: abreMenu }, 'Menú'); tira = $('div', { className: 'mir-datos' }); document.body.append(menu, tira);
      setInterval(() => { tira.hidden = !verDatos || !!capa; if (verDatos) tira.textContent = M.datos(); }, 500); tira.hidden = true;
      addEventListener('resize', () => { const f = innerWidth > innerHeight ? 'h' : 'v'; if (M.conCamara && M.activo && f !== formato) { pausa(); M.cartel('Has girado la pantalla', ['Hay que volver a calibrar para que la mirada coincida.'], [['Calibrar', calibra]]); } });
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
    const pinta = () => { son.textContent = 'Sonido: ' + (M.sonidoSi ? 'sí' : 'no'); dat.textContent = 'Datos de la cámara: ' + (verDatos ? 'sí' : 'no'); }; pinta();
    const ajustes = $('div', { className: 'mir-col' }); if (cfg.ajustes) cfg.ajustes(ajustes);
    const c = ponCapa(true, $('h2', {}, 'En pausa'), $('div', { className: 'mir-col' },
      $('button', { type: 'button', className: 'prim', clic: () => { quitaCapa(); sigueJuego(); } }, 'Seguir'),
      M.conCamara ? b('Centrar la mirada', centra) : null, M.conCamara ? b('Volver a colocarme y calibrar', comprueba) : null, ajustes, son, dat, b('Salir y apagar la cámara', () => { cierraCamara(); location.reload(); })),
      cfg.truco ? $('details', { style: 'margin-top:14px' }, $('summary', {}, '¿Cómo funciona?'), $('p', { style: 'margin-top:8px' }, cfg.truco)) : null);
    return c;
  }
  addEventListener('pagehide', cierraCamara);
  addEventListener('keydown', e => { if (e.key === 'Escape' && M.activo) abreMenu(); });
})();
