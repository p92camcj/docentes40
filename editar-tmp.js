const fs = require('fs');
function ed(f, pares) {
  let t = fs.readFileSync(f, 'utf8'); const crlf = t.includes('\r\n'); if (crlf) t = t.replace(/\r\n/g, '\n');
  pares.forEach(([a, b]) => { const n = t.split(a).length - 1; if (n !== 1) throw new Error(f + ': ' + n + ' veces: ' + a.slice(0, 80)); t = t.replace(a, () => b); });
  fs.writeFileSync(f, crlf ? t.replace(/\n/g, '\r\n') : t);
}
ed('docs/MAPA.md', [
  ['ya asignado a la sesión: `formularioLab`, `LabsPropios.gs`), aviso', 'ya asignado a la sesión: `formularioLab`, `LabsPropios.gs`) o «🛠 Pedir un lab a medida» (issue de GitHub; la sesión lo enseña como pedido: `formularioPedido`, `Github.gs`), aviso'],
  ['- SESIONES, APERTURAS — sesiones con sus labs y su apertura por grupo — escribe `Sesiones.gs`;', '- SESIONES, APERTURAS — sesiones con sus labs, los labs a medida pedidos para cada una (`pedidos`) y su apertura por grupo — escriben `Sesiones.gs` y, los pedidos, `Github.gs`;'],
  ['(convenciones en `aula-interactiva/DUKAS.md`)\n', '(convenciones en `aula-interactiva/DUKAS.md`)\n- Pedir un lab a medida (`pedirLabAMedida`, `quitarPedidoLab`, solo docente): issue con la etiqueta `lab a medida` y pedido anotado en su sesión — `Github.gs`\n'],
  ['(hoja AVISOS) e issues de GitHub con etiqueta `aviso`: la misma cosa sincronizada en los dos sentidos cada hora (`Github.gs`).', '(hoja AVISOS) e issues de GitHub con etiqueta `aviso`: la misma cosa sincronizada en los dos sentidos cada hora (`Github.gs`). Las issues `lab a medida` son otra cosa: encargos del docente, sin sincronización.']
]);
ed('aula-interactiva/DUKAS.md', [
  ['## Hablar con el alumno\n', `## Labs a medida (etiqueta \`lab a medida\`)

El docente los pide desde «SdA y sesiones» → «+ Añadir lab» → «🛠 Pedir un lab a medida». La issue dice qué debe practicar el
alumnado, curso, SdA, sesión, retos de ejemplo y fecha deseada. **No es un aviso**: no lleva \`aviso\`, no se sincroniza y sus
comentarios no llegan a ningún alumno. La sesión lo enseña como «🛠 Pedido» (solo al docente) hasta que exista el lab.

Al programarlo: entrada nueva en \`CATALOGO\` (\`src/Config.gs\`) con \`pedido: <número de la issue>\` (o una lista, si atiende
varias), su historial en \`Versiones.gs\` y, tras desplegar, cerrar la issue a mano. Con \`pedido\`, la sesión deja de enseñarlo
como pedido; añadirlo a la sesión lo hace el docente. Si no se va a hacer, explícalo en la issue, ciérrala como «not
planned» y díselo a Julio: el pedido se quita con su ✕ en la sesión.

## Hablar con el alumno
`]]);
ed('aula-interactiva/LEEME.md', [
  ['## Labs propios del docente (hoja LABS_PROPIOS)\n', `**«🛠 Pedir un lab a medida»** (aula 1.67.0.105; en «+ Añadir lab», \`formularioPedido\` en \`Interfaz.html\`): para un lab con retos que hay que programar. El destino es la sesión desde la que se abre y el curso viene puesto de la SdA. \`pedirLabAMedida({ id, sda_id, act, n, practicar, curso, retos?, fecha? })\` (\`Github.gs\`, solo docente) crea una issue con la etiqueta \`lab a medida\` usando \`gh_\` (necesita \`GITHUB_TOKEN\`), con los nombres del alumnado y los correos tapados (\`tapar_\`; si tapa algo, el panel lo dice), y la anota en \`SESIONES.pedidos\`. El \`id\` es de cada formulario: repetir el envío pone al día la misma issue (\`GH_PEDIDO_<id>\` guarda su número si no se pudo anotar). La fila enseña «🛠 Pedido: … (#n)» con el enlace (\`pedidosSesion_\`; el alumnado no lo ve) hasta que un lab de \`CATALOGO\` lleve ese número en \`pedido\` o el docente lo quite con ✕ (\`quitarPedidoLab\`; no cierra la issue). Prueba 81 y \`labs-propios-chromium.js\`.

## Labs propios del docente (hoja LABS_PROPIOS)
`],
  ['los resultados del test; y crearlos, asignarlos, editarlos y borrarlos desde el panel', 'los resultados del test; crearlos, asignarlos, editarlos y borrarlos desde el panel, y pedir un lab a medida']
]);
fs.mkdirSync('.orquestador', { recursive: true });
fs.writeFileSync('.orquestador/provisionales.json', JSON.stringify([{
  pregunta: '¿Cuándo deja una sesión de enseñar un lab a medida como «pedido»?',
  opciones: ['A Cuando el lab ya está desplegado (el lab lleva apuntado el número de su petición) o cuando tú lo quitas con ✕; después lo añades tú a la sesión', 'B En cuanto se cierra la issue en GitHub, aunque el lab aún no esté desplegado', 'C Solo cuando tú lo quitas con ✕'],
  contexto: 'La sesión enseña «🛠 Pedido: … (#n)» con el enlace a la issue. Solo lo ves tú. Quitarlo con ✕ no cierra la issue.',
  recomendacion: 'A Cuando el lab ya está desplegado (el lab lleva apuntado el número de su petición) o cuando tú lo quitas con ✕; después lo añades tú a la sesión'
}], null, 2));
fs.writeFileSync('.orquestador/autodecisiones.json', JSON.stringify([
  { pregunta: '¿Dónde se guarda el pedido?', eleccion: 'En una columna nueva al final de SESIONES («pedidos»), sin hoja nueva', motivo: 'El pedido es de una sesión y la issue ya tiene todo el detalle', tipo: 'tecnica' },
  { pregunta: '¿Cómo se elige la sesión de destino?', eleccion: 'Es la sesión desde la que se abre «+ Añadir lab»; el curso viene puesto de la SdA y se puede cambiar', motivo: 'Menos campos que rellenar y no se puede equivocar de sesión', tipo: 'menor' },
  { pregunta: '¿Qué pasa si el docente escribe un nombre de alumno?', eleccion: 'Se tapa como en los avisos ([nombre], [correo]) y el panel avisa para revisar la issue; el formulario recuerda que GitHub es público', motivo: 'Reutiliza tapar_; un nombre que coincida con una palabra corriente también se tapa', tipo: 'tecnica' },
  { pregunta: '¿Y si el envío falla a medias o se repite?', eleccion: 'Cada formulario lleva un identificador: al repetir se pone al día la misma issue en vez de crear otra', motivo: 'Mismo criterio que los avisos: nunca duplicar issues', tipo: 'tecnica' },
  { pregunta: '¿Qué campos son obligatorios?', eleccion: 'Qué debe practicar y el curso; los retos de ejemplo y la fecha son opcionales, y la fecha no puede haber pasado', motivo: 'Lo mínimo para poder programarlo', tipo: 'menor' }
], null, 2));
