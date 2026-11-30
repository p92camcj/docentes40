/**
 * Generador.gs — Lee las SdA del Generador (solo lectura) e importa lo necesario.
 * indice.json es compartido por todo el centro: se muestra lo del docente o lo compartido con él.
 * Una programación (tipo «programacion») lleva sus SdA en «sdas»; cada una se importa como
 * <id de la programación>:<posición>.
 */
function carpetaGenerador_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ID_CARPETA_GENERADOR');
  if (id) return DriveApp.getFolderById(id);
  var it = DriveApp.getFoldersByName(CARPETA_GENERADOR);
  if (!it.hasNext()) throw new Error('No encuentro la carpeta «' + CARPETA_GENERADOR + '».');
  var f = it.next();
  p.setProperty('ID_CARPETA_GENERADOR', f.getId());
  return f;
}
function leerJsonDrive_(fileId) {
  return JSON.parse(DriveApp.getFileById(fileId).getBlob().getDataAsString('UTF-8'));
}
function indiceGenerador_() {
  var it = carpetaGenerador_().getFilesByName('indice.json');
  if (!it.hasNext()) throw new Error('No encuentro indice.json en la carpeta del Generador.');
  var lista = JSON.parse(it.next().getBlob().getDataAsString('UTF-8'));
  var yo = correoDocente_();
  return (Array.isArray(lista) ? lista : []).filter(function (x) {
    var c = x.compartido || {};
    return x.autor === yo || c.todos || (c.emails || []).indexOf(yo) >= 0;
  });
}

/** SdA y programaciones del docente, con las SdA de cada programación. */
function listarSdA() {
  exigirDocente_();
  return indiceGenerador_().filter(function (x) { return x.autor === correoDocente_(); }).map(function (x) {
    var item = { id: String(x.id), tipo: String(x.tipo), titulo: String(x.titulo || ''), curso: String(x.curso || ''), sdas: [] };
    if (x.tipo === 'programacion') {
      try {
        item.sdas = (leerJsonDrive_(x.fileId).sdas || []).map(function (s, i) { return { pos: i, titulo: String(s.titulo || '') }; });
      } catch (e) { item.sdas = []; }
    }
    return item;
  });
}

/** Importa (o vuelve a leer) una SdA: SDA, ACTIVIDADES y los criterios literales de su materia. */
function importarSdA(id, pos) {
  exigirDocente_();
  id = idSeguro_(id);
  var x = indiceGenerador_().filter(function (i) { return i.id === id; })[0];
  if (!x) throw new Error('No encuentro esa SdA en el Generador.');
  var datos = leerJsonDrive_(x.fileId), sda = datos, sdaId = id;
  if (x.tipo === 'programacion') {
    pos = enteroEn_(pos, 0, 200);
    sda = (datos.sdas || [])[pos];
    if (!sda) throw new Error('Esa programación no tiene la SdA ' + (pos + 1) + '.');
    sdaId = id + ':' + pos;
  }
  var clave = String(sda.materiaKey || datos.materiaKey || ''), curso = String(sda.curso || datos.curso || '');
  var cur = CURRICULO[clave], criteriosCurso = cur && cur.criterios[curso] ? cur.criterios[curso] : [];
  return conBloqueo_(function () {
    guardarFila_('SDA', ['sda_id'], { sda_id: sdaId, titulo: textoSeguro_(sda.titulo, 200), curso: textoSeguro_(curso, 40),
      materia_key: textoSeguro_(clave, 20), materia: textoSeguro_(sda.materia || datos.materia, 120), file_id: x.fileId,
      criterios: (sda.criterios || []).map(String).join(','), importada: ahora_() });
    (sda.actividades || []).forEach(function (a, i) {
      guardarFila_('ACTIVIDADES', ['sda_id', 'act'], { sda_id: sdaId, act: textoSeguro_(a.abreviatura || 'A' + (i + 1), 10),
        titulo: textoSeguro_(a.titulo, 200), tipo: textoSeguro_(a.tipo, 40), sesiones: String(Number(a.sesiones) || 1),
        criterios: (a.criterios || []).map(String).join(','), instrumentos: (a.instrumentos || []).map(String).join(', ') });
    });
    criteriosCurso.forEach(function (c) {
      guardarFila_('CRITERIOS', ['materia_key', 'curso', 'codigo'], { materia_key: clave, curso: curso, codigo: c.codigo,
        ce: String(c.ce), texto: c.texto });
    });
    return { sda_id: sdaId, actividades: (sda.actividades || []).length, criterios: criteriosCurso.length };
  });
}
