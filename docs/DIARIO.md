# Diario del proyecto

## 2026-12-01 09:10 · Python básico: fondo del editor y Ctrl+Z
- Hecho por: sesión en el PC de Julio (Remote Control, hilo del proyecto Aula interactiva)
> Nuevo desplegable «🖌️ Fondo» junto a «🎨 Colores» (fondo del estilo o 10 colores fijos; se guarda en localStorage). Historial propio de deshacer/rehacer en los dos editores (Ctrl+Z, Ctrl+Y, Ctrl+Mayús+Z), porque los cambios por código (autocierre, Tab, Intro con sangría, cargar ejemplo) rompían el del navegador; agrupa lo escrito seguido. Probado en el navegador: escribir, Intro, deshacer dos pasos y rehacer. Desplegado en python-basico (mismo despliegue) y en el Aula interactiva (desplegar.js).
**Pendiente**: nada.

## 2026-12-01 09:40 · Aula interactiva: avisos del alumnado en GitHub para Dukas
- Hecho por: hilo de Claude del proyecto Aula interactiva
> Nuevo `aula-interactiva/src/Github.gs`: cada hora, cada aviso abierto se publica como issue en docentes40 (etiqueta `aviso`, `tipo:…`, `lab:…`), con el seudónimo, nombres y correos tapados y sin capturas (se quedan en el Drive). Sincroniza en los dos sentidos: etiquetas `en-revision`/`planificado` y cerrar (completada o «not planned») cambian el estado en el aula; comentarios «Al alumno:» o «Motivo:» llegan al alumno; las respuestas del alumno vuelven como comentario con `respuesta-alumno`; al resolverse en el aula (versión en Versiones.gs) la issue se cierra sola. Mensajes automáticos al alumno más amables (agradecen y dicen la versión). Aula 1.8.0.12. Nuevo permiso `script.external_request`. Convenciones para Dukas en `aula-interactiva/DUKAS.md`. Pruebas: 46/46 (prueba 23 nueva, con GitHub simulado).
**Decisiones**: dónde van los avisos → issues públicas de docentes40, sin nombres ni capturas (propuesta aceptada por Julio en el chat del proyecto); sincronización → disparador horario en Apps Script con token en PropertiesService (Claude).
**Pendiente**: Julio crea el token de GitHub y lo guarda como `GITHUB_TOKEN`, y abre la URL del aula para aceptar el permiso nuevo.

## 2026-12-01 10:25 · Aula interactiva: primera revisión de avisos de Dukas (Python 1.7.1.12, aula 1.8.1.13)
- Hecho por: hilo de Claude del proyecto Orquestador (Dukas), revisión periódica de avisos
> Revisados los 13 avisos abiertos (#31–#43): todos con `en-revision` salvo #38 (lista de autocompletar visible) con `planificado`. Preguntas «Al alumno:» en #32, #33, #35, #39, #40, #43 (#35 y #43 ya funcionan en Chromium; puede ser Firefox) y explicación del Tab en #38. Avisos ya arreglados en versiones publicadas: se añaden sus ids a esas versiones en `Versiones.gs` (1.5.1.9 reto 7 → AV-MX377HJ4-XG4T; 1.6.0.10 colores → AV-MX3Q2JTE-BWCH, AV-MX4DT4Y7-39M5; 1.7.0.11 Ctrl+Z → AV-MX4EMGJ4-48YV, AV-MX4F5GDI-P4M5). Python 1.7.1.12: el grupo admite 30 caracteres (AV-MX4E74MN-JTHC). Aula 1.8.1.13: al copiar a GitHub ya no se tapan partículas de nombres («del», «los»…), que estropeaban el texto. Pruebas: 46/46.
**Decisiones**: avisos ya resueltos → ids en la versión que los arregló, no en una nueva (Dukas).
**Pendiente**: desplegar (`node desplegar.js`, clasp `--user educaand`) fuera de clase; las respuestas del alumnado a las preguntas.
