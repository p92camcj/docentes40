/* Detecta la cara en cada fotograma y devuelve solo números: nunca sale una imagen de aquí.
   Funciona igual dentro de un trabajador (lo normal: el juego no se frena) que en la propia página (navegadores antiguos). */
(function (g) {
  'use strict';
  const enTrabajador = typeof document === 'undefined';
  let pide = {}, tinte = null, lt = null, ltc = null;
  let vision = null, ficheros = null, detector = null, motor = '', manos = null, conCara = true, msCara = 0, msManos = 0, par = 0;

  const punto = (p, w, h) => [p.x * w, p.y * h];
  const medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  /* Posición de c respecto al segmento a→b, en proporción a su longitud: [a lo largo, en perpendicular] */
  function relativo(a, b, c) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, m = medio(a, b), x = c[0] - m[0], y = c[1] - m[1];
    return [(x * dx + y * dy) / (l * l), (y * dx - x * dy) / (l * l), l];
  }

  function leer(res, w, h, cual) {
    cual = cual || 0; const lm = res.faceLandmarks && res.faceLandmarks[cual];
    if (!lm || lm.length < 478) return null;
    const P = i => punto(lm[i], w, h), b = {};
    res.faceBlendshapes[cual].categories.forEach(c => { b[c.categoryName] = c.score; });
    const o1 = relativo(P(33), P(133), P(468)), o2 = relativo(P(362), P(263), P(473));
    const cara = relativo(P(234), P(454), P(1)), alto = Math.hypot(P(10)[0] - P(152)[0], P(10)[1] - P(152)[1]) || 1;
    const m = medio(P(10), P(152)), u = relativo(P(234), P(454), [P(1)[0] - m[0] + medio(P(234), P(454))[0], P(1)[1] - m[1] + medio(P(234), P(454))[1]]);
    return {
      ojoH: (o1[0] + o2[0]) / 2, ojoV: (o1[1] + o2[1]) / 2,
      mirH: (b.eyeLookInLeft + b.eyeLookOutRight - b.eyeLookOutLeft - b.eyeLookInRight) / 2,
      mirV: (b.eyeLookUpLeft + b.eyeLookUpRight - b.eyeLookDownLeft - b.eyeLookDownRight) / 2,
      giro: cara[0], cabeceo: u[1] * cara[2] / alto,
      parpado: (b.eyeBlinkLeft + b.eyeBlinkRight) / 2, boca: b.jawOpen, cejas: Math.max(b.browInnerUp, (b.browOuterUpLeft + b.browOuterUpRight) / 2), sonrisa: (b.mouthSmileLeft + b.mouthSmileRight) / 2,
      ancho: cara[2] / w, cx: m[0] / w, cy: m[1] / h,
      ojos: [33, 133, 362, 263, 468, 473].map(i => [lm[i].x, lm[i].y])
    };
  }

  /* Miniatura gris de los dos ojos, enderezada y promediada en 10×5 puntos: recoge lo que el iris solo no dice */
  let lz = null, lc = null;
  function trozo(img, lm, w, h) {
    try {
      if (!lz) { lz = enTrabajador ? new OffscreenCanvas(80, 20) : Object.assign(document.createElement('canvas'), { width: 80, height: 20 }); lc = lz.getContext('2d', { willReadFrequently: true }); }
      [[33, 133], [362, 263]].forEach((o, k) => {
        const a = punto(lm[o[0]], w, h), b = punto(lm[o[1]], w, h), m = medio(a, b), e = 40 / (1.3 * Math.hypot(b[0] - a[0], b[1] - a[1]));
        lc.setTransform(1, 0, 0, 1, 0, 0); lc.save(); lc.beginPath(); lc.rect(k * 40, 0, 40, 20); lc.clip();
        lc.translate(k * 40 + 20, 10); lc.rotate(-Math.atan2(b[1] - a[1], b[0] - a[0])); lc.scale(e, e); lc.translate(-m[0], -m[1]); lc.drawImage(img, 0, 0, w, h); lc.restore();
      });
      const d = lc.getImageData(0, 0, 80, 20).data, v = Array(50).fill(0);
      for (let y = 0; y < 20; y++) for (let x = 0; x < 80; x++) { const i = (y * 80 + x) * 4; v[(y >> 2) * 10 + ((x % 40) >> 2)] += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; }
      const med = v.reduce((p, q) => p + q, 0) / 50, des = Math.sqrt(v.reduce((p, q) => p + (q - med) * (q - med), 0) / 50) || 1;
      return v.map(q => (q - med) / des);
    } catch (e) { return null; }
  }

  const crear = d => vision.FaceLandmarker.createFromOptions(ficheros, {
    baseOptions: { modelAssetPath: new URL('lib/face_landmarker.task', g.CARA_BASE || g.location.href).href, delegate: d },
    runningMode: 'VIDEO', numFaces: pide.caras || 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: !!pide.malla
  });

  const crearManos = d => vision.HandLandmarker.createFromOptions(ficheros, {
    baseOptions: { modelAssetPath: new URL('lib/hand_landmarker.task', g.CARA_BASE || g.location.href).href, delegate: d },
    runningMode: 'VIDEO', numHands: pide.manos, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
  });
  /* Cada mano: 21 puntos en la imagen (x, y de 0 a 1) y los mismos en metros, con el origen en la palma */
  const leerManos = res => (res.landmarks || []).map((l, k) => ({ p: l.map(q => [q.x, q.y, q.z]), m: res.worldLandmarks[k].map(q => [q.x, q.y, q.z]), lado: ((res.handednesses || res.handedness || [])[k] || [{}])[0].categoryName }));

  async function preparar(cual, opciones) {
    pide = opciones || {};
    vision = g.exports;
    ficheros = await vision.FilesetResolver.forVisionTasks(new URL('lib', g.CARA_BASE || g.location.href).href);
    conCara = !pide.sinCara; if (conCara) detector = await crear(cual); if (pide.manos) manos = await crearManos(cual); motor = cual;
    return motor;
  }

  let ultimo = 0, msPelo = 0, turno = 0;
  function detectar(img, t, w, h) {
    t = Math.max(ultimo + 1, t); ultimo = t;
    const a = performance.now();
    if (manos) {
      /* manos y cara a la vez: si no da tiempo, la cara se mira en fotogramas alternos */
      const r = { motor, manos: leerManos(manos.detectForVideo(img, t)) }, b = performance.now(); msManos += (b - a - msManos) * .2;
      if (conCara && detector && !(msCara + msManos > 40 && ++par % 2)) { const f = detector.detectForVideo(img, t); r.cara = leer(f, w, h); if (r.cara) r.cara.trozo = trozo(img, f.faceLandmarks[0], w, h); msCara += (performance.now() - b - msCara) * .2; }
      if (tinte && (msPelo < 25 || ++turno % 2 === 0)) { const b = performance.now(); r.pelo = mascaraPelo(img, w, h, t); msPelo += (performance.now() - b - msPelo) * .3; }
      r.ms = performance.now() - a; return r;
    }
    const res = detector.detectForVideo(img, t), cara = leer(res, w, h);
    if (cara) cara.trozo = trozo(img, res.faceLandmarks[0], w, h);
    const r = { motor, cara };
    if (pide.caras > 1) r.caras = (res.faceLandmarks || []).map((_, i) => leer(res, w, h, i)).filter(Boolean);
    if (pide.malla && cara) {
      const lm = res.faceLandmarks[0], m = new Float32Array(lm.length * 3); lm.forEach((p, i) => { m[i * 3] = p.x; m[i * 3 + 1] = p.y; m[i * 3 + 2] = p.z; });
      r.malla = m; r.matriz = Array.from(res.facialTransformationMatrixes[0].data);
    }
    /* si va lento, el pelo se busca uno de cada tres fotogramas */
    if (tinte && (msPelo < 25 || ++turno % 3 === 0)) { const b = performance.now(); r.pelo = mascaraPelo(img, w, h, t); msPelo += (performance.now() - b - msPelo) * .3; }
    r.ms = performance.now() - a; return r;
  }

  /* Dónde está el pelo: otro modelo de Google, que solo se carga si alguien prueba un tinte. Con «persona», el que separa a la persona del fondo */
  async function cargarPelo(si) {
    if (!si) { if (tinte) tinte.close(); tinte = null; return; }
    if (!tinte) tinte = await vision.ImageSegmenter.createFromOptions(ficheros, { baseOptions: { modelAssetPath: new URL(si === 'persona' ? 'lib/selfie_segmenter.tflite' : 'lib/hair_segmenter.tflite', g.CARA_BASE || g.location.href).href, delegate: 'CPU' }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
  }
  function mascaraPelo(img, w, h, t) {
    const e = 256 / Math.max(w, h), W = Math.round(w * e), H = Math.round(h * e);
    if (!lt || lt.width !== W || lt.height !== H) { lt = enTrabajador ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H }); ltc = lt.getContext('2d'); }
    ltc.drawImage(img, 0, 0, W, H); let r = null;
    tinte.segmentForVideo(lt, t, res => { const m = res.confidenceMasks[res.confidenceMasks.length - 1], f = m.getAsFloat32Array(), d = new Uint8Array(f.length); for (let i = 0; i < f.length; i++) d[i] = f[i] * 255; r = { w: m.width, h: m.height, d }; });
    return r;
  }

  /* En un equipo lento se prueba la tarjeta gráfica y se queda el motor más rápido que siga viendo la cara */
  async function probarGrafica(img, w, h, msActual) {
    if (manos) {
      let otra = null;
      try {
        otra = await crearManos('GPU'); const l = []; for (let i = 0; i < 8; i++) { const a = performance.now(); otra.detectForVideo(img, ++ultimo); l.push(performance.now() - a); }
        if (l.slice(3).sort((a, b) => a - b)[2] < msManos * 0.75) { manos.close(); manos = otra; otra = null; motor = 'GPU'; }
      } catch (e) { /* se queda como estaba */ }
      if (otra) try { otra.close(); } catch (e) { /* ya estaba cerrado */ }
      return motor;
    }
    let otro = null;
    try {
      otro = await crear('GPU');
      const tiempos = []; let ve = false;
      for (let i = 0; i < 8; i++) {
        const a = performance.now(), r = otro.detectForVideo(img, ++ultimo);
        tiempos.push(performance.now() - a); ve = !!leer(r, w, h);
      }
      const media = tiempos.slice(3).sort((a, b) => a - b)[2];
      if (ve && media < msActual * 0.75) { detector.close(); detector = otro; motor = 'GPU'; return motor; }
    } catch (e) { /* sin gráfica utilizable: se sigue como estaba */ }
    if (otro) try { otro.close(); } catch (e) { /* ya estaba cerrado */ }
    return motor;
  }

  g.Cara = { preparar, detectar, probarGrafica, cargarPelo, usaCara: si => { conCara = si; } };
  if (!enTrabajador) return;

  g.exports = {};
  g.importScripts('lib/vision_bundle.js');
  g.onmessage = async e => {
    const d = e.data;
    try {
      if (d.que === 'preparar') g.postMessage({ que: 'listo', motor: await preparar(d.motor, d.pide) });
      if (d.que === 'usaCara') conCara = d.si;
      if (d.que === 'pelo') { await cargarPelo(d.si); g.postMessage({ que: 'pelo', si: d.si }); }
      if (d.que === 'foto') { const r = detectar(d.img, d.t, d.w, d.h); d.img.close(); r.que = 'cara'; g.postMessage(r); }
      if (d.que === 'grafica') { const m = await probarGrafica(d.img, d.w, d.h, d.ms); d.img.close(); g.postMessage({ que: 'grafica', motor: m }); }
    } catch (err) { g.postMessage({ que: 'fallo', texto: String(err && err.message || err) }); }
  };
})(self);
