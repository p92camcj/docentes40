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
