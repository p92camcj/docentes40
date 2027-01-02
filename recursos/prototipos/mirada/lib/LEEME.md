MediaPipe Tasks Vision 0.10.21 (`@mediapipe/tasks-vision`, Google, licencia Apache 2.0) y el modelo `face_landmarker` float16/1.

- Se sirven desde aquí para no depender de otra web ni de los filtros del centro.
- **No subir de versión sin mirar antes qué envía:** la 1.5.0 manda estadísticas de uso a `odml.pa.googleapis.com`; la 0.10.21 no manda nada.
- Trae la variante sin SIMD, para navegadores antiguos; la 1.5.0 ya no.
- `vision_bundle.js` es el `vision_bundle.cjs` del paquete, sin la línea del mapa.
- `selfie_segmenter.tflite`: separa a la persona del fondo (varita mágica, invisibilidad). MediaPipe, Apache 2.0.
- `hair_segmenter.tflite`: detector de pelo de Google (Apache 2.0). Solo lo carga «Espejo mágico».
- `three.module.min.js`: three.js 0.160.1 (MIT, `LICENSE-three.txt`), para «Telequinesis» y «Espejo mágico».
- `hand_landmarker.task`: detector de manos de Google, float16/1 (Apache 2.0). Lo usan los juegos de manos.
