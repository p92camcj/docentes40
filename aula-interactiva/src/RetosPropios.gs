/**
 * RetosPropios.gs — Formato JSON de los retos personalizados (retos propios) y su validador.
 *
 * Un reto propio es JSON declarativo, sin JS ni HTML (decisión de Julio): los labs lo interpretan con su propio código
 * y lo pintan con textContent. Formato completo, límites y ejemplos en docs/RETOS-PROPIOS.md.
 * Aquí solo se valida y se sanea: guardarlo (hoja RETOS_PROPIOS) y usarlo en los labs son otras tareas.
 */

var FORMATO_RETO_PROPIO = 'aula-reto-1';

var LIMITES_RETO_PROPIO = {
  json: 20000,          /* caracteres del texto JSON pegado */
  titulo: 80, enunciado: 1500, ejemplo: 600, codigo_inicial: 1500, pista: 400,
  errores: 5, error: 200,
  req: 6,
  pruebas: 10, entradas: 20, entrada: 200, salida: 1000, no_contiene: 5, texto_corto: 100,
  preparacion: 30, contenido: 2000, contenido_total: 10000,
  comprobaciones: 10, orden: 200, texto: 1000, mensaje: 200,
  ruta: 120, segmentos: 8, segmento: 40
};

/* Órdenes que solo leen: las únicas que puede llevar una comprobación «salida» (no cambian lo que hizo el alumno) */
var ORDENES_LECTURA_LINUX = ['pwd', 'ls', 'll', 'cat', 'head', 'tail', 'wc', 'grep', 'sort', 'uniq', 'find', 'tree', 'echo'];

/**
 * Valida y sanea un reto propio. `entrada`: el texto JSON pegado o el objeto ya leído.
 * Devuelve { ok: true, errores: [], reto } con un objeto nuevo que solo lleva los campos del formato,
 * o { ok: false, errores: ['campo: motivo', …], reto: null } con todos los errores a la vez.
 * Nunca lanza ni ejecuta nada de lo que llega.
 */
function validarRetoPropio_(entrada) {
  var errores = [];
  var mal = function (campo, motivo) { if (errores.length < 30) errores.push(campo + ': ' + motivo); };
  var o = entrada;
  if (typeof entrada === 'string') {
    if (entrada.length > LIMITES_RETO_PROPIO.json) return { ok: false, errores: ['reto: el JSON tiene más de ' + LIMITES_RETO_PROPIO.json + ' caracteres'], reto: null };
    try { o = JSON.parse(entrada.replace(/^﻿/, '')); } catch (e) { return { ok: false, errores: ['reto: no es un JSON válido (' + String(e.message).slice(0, 120) + ')'], reto: null }; }
  }
  if (!esObjetoRP_(o)) return { ok: false, errores: ['reto: debe ser un objeto { "formato": "' + FORMATO_RETO_PROPIO + '", … }'], reto: null };
  if (typeof entrada !== 'string') {
    var largo = 0;
    try { largo = JSON.stringify(o).length; } catch (e) { return { ok: false, errores: ['reto: no se puede leer como JSON'], reto: null }; }
    if (largo > LIMITES_RETO_PROPIO.json) return { ok: false, errores: ['reto: el JSON tiene más de ' + LIMITES_RETO_PROPIO.json + ' caracteres'], reto: null };
  }
  var L = LIMITES_RETO_PROPIO;
  var comunes = ['formato', 'id', 'lab', 'titulo', 'enunciado', 'ejemplo', 'pista', 'errores_tipicos', 'req', 'pruebas'];
  var lab = o.lab === 'python' || o.lab === 'linux' ? o.lab : null;
  if (!lab) mal('lab', 'debe ser "python" o "linux"');
  camposPermitidosRP_(o, comunes.concat(lab === 'python' ? ['codigo_inicial'] : lab === 'linux' ? ['preparacion', 'empezar_en'] : ['codigo_inicial', 'preparacion', 'empezar_en']), 'reto', mal);
  if (o.formato !== FORMATO_RETO_PROPIO) mal('formato', 'debe ser "' + FORMATO_RETO_PROPIO + '"');
  var reto = { formato: FORMATO_RETO_PROPIO, id: '', lab: lab };
  if (typeof o.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(o.id)) mal('id', 'de 3 a 40 caracteres: minúsculas sin tildes, cifras y guiones (empieza por letra o cifra)');
  else reto.id = o.id;
  reto.titulo = textoRP_(o.titulo, 'titulo', { max: L.titulo, min: 3, unaLinea: true, md: false }, mal);
  reto.enunciado = textoRP_(o.enunciado, 'enunciado', { max: L.enunciado, min: 10, md: true }, mal);
  reto.ejemplo = ejemploRP_(o.ejemplo, 'ejemplo', mal);
  reto.pista = textoRP_(o.pista, 'pista', { max: L.pista, min: 3, md: true }, mal);
  reto.errores_tipicos = listaRP_(o.errores_tipicos, 'errores_tipicos', 0, L.errores, mal).map(function (t, i) {
    return textoRP_(t, 'errores_tipicos[' + i + ']', { max: L.error, min: 3, md: true }, mal);
  });
  reto.req = listaRP_(o.req, 'req', 0, L.req, mal).map(function (r, i) {
    var ok = lab === 'linux' ? /^([a-z][a-z0-9_-]{0,19}|\||>|>>)$/ : /^[A-Za-z_][A-Za-z0-9_]{0,29}$/;
    if (typeof r !== 'string' || !ok.test(r)) {
      mal('req[' + i + ']', lab === 'linux' ? 'el nombre de una orden (como "grep") o "|", ">" o ">>"' : 'una palabra de Python (como "for" o "append")');
      return '';
    }
    return r;
  });
  if (lab === 'python') {
    reto.codigo_inicial = textoRP_(o.codigo_inicial, 'codigo_inicial', { max: L.codigo_inicial, opcional: true, codigo: true, sinRecortar: true }, mal);
    reto.pruebas = listaRP_(o.pruebas, 'pruebas', 1, L.pruebas, mal).map(function (p, i) { return pruebaPythonRP_(p, 'pruebas[' + i + ']', mal); });
  } else if (lab === 'linux') {
    var total = { contenido: 0 };
    reto.preparacion = listaRP_(o.preparacion, 'preparacion', 0, L.preparacion, mal).map(function (p, i) { return preparacionLinuxRP_(p, 'preparacion[' + i + ']', total, mal); });
    if (total.contenido > L.contenido_total) mal('preparacion', 'los archivos suman más de ' + L.contenido_total + ' caracteres');
    reto.empezar_en = o.empezar_en == null || o.empezar_en === '' ? '~' : rutaLinuxRP_(o.empezar_en, 'empezar_en', mal);
    reto.pruebas = listaRP_(o.pruebas, 'pruebas', 1, L.comprobaciones, mal).map(function (p, i) { return comprobacionLinuxRP_(p, 'pruebas[' + i + ']', mal); });
  }
  if (errores.length) return { ok: false, errores: errores, reto: null };
  return { ok: true, errores: [], reto: reto };
}

/* ---------- Python: entradas → salida esperada ---------- */

function pruebaPythonRP_(p, campo, mal) {
  var L = LIMITES_RETO_PROPIO;
  if (!esObjetoRP_(p)) { mal(campo, 'debe ser un objeto { "entradas": [...], "salida": ..., "comparar": ... }'); return null; }
  camposPermitidosRP_(p, ['entradas', 'salida', 'comparar', 'tolerancia', 'no_contiene'], campo, mal);
  var r = { entradas: [], comparar: '', salida: '' };
  r.entradas = listaRP_(p.entradas, campo + '.entradas', 0, L.entradas, mal).map(function (e, i) {
    if (typeof e === 'number' && isFinite(e)) e = String(e);
    return textoRP_(e, campo + '.entradas[' + i + ']', { max: L.entrada, opcional: true, unaLinea: true, codigo: true, sinRecortar: true }, mal);
  });
  if (['contiene', 'exacta', 'numero'].indexOf(p.comparar) < 0) { mal(campo + '.comparar', 'debe ser "contiene", "exacta" o "numero"'); return r; }
  r.comparar = p.comparar;
  if (p.comparar === 'numero') {
    if (typeof p.salida !== 'number' || !isFinite(p.salida) || Math.abs(p.salida) > 1e12) mal(campo + '.salida', 'con "numero", un número (sin comillas)');
    else r.salida = p.salida;
    if (p.tolerancia != null) {
      if (typeof p.tolerancia !== 'number' || !(p.tolerancia >= 0 && p.tolerancia <= 1000)) mal(campo + '.tolerancia', 'un número de 0 a 1000');
      else r.tolerancia = p.tolerancia;
    }
  } else {
    if (p.tolerancia != null) mal(campo + '.tolerancia', 'solo con "comparar": "numero"');
    if (typeof p.salida === 'number' && isFinite(p.salida)) p = Object.assign({}, p, { salida: String(p.salida) });
    r.salida = textoRP_(p.salida, campo + '.salida', { max: L.salida, min: 1, codigo: true }, mal);
  }
  if (p.no_contiene != null) {
    r.no_contiene = listaRP_(p.no_contiene, campo + '.no_contiene', 1, L.no_contiene, mal).map(function (t, i) {
      return textoRP_(t, campo + '.no_contiene[' + i + ']', { max: L.texto_corto, min: 1, unaLinea: true, codigo: true }, mal);
    });
  }
  return r;
}

/* ---------- Linux: preparación y comprobaciones ---------- */

function preparacionLinuxRP_(p, campo, total, mal) {
  var L = LIMITES_RETO_PROPIO;
  if (!esObjetoRP_(p)) { mal(campo, 'debe ser un objeto { "tipo": "carpeta" | "archivo", "ruta": ... }'); return null; }
  if (p.tipo === 'carpeta') {
    camposPermitidosRP_(p, ['tipo', 'ruta'], campo, mal);
    return { tipo: 'carpeta', ruta: rutaLinuxRP_(p.ruta, campo + '.ruta', mal) };
  }
  if (p.tipo === 'archivo') {
    camposPermitidosRP_(p, ['tipo', 'ruta', 'contenido'], campo, mal);
    var c = textoRP_(p.contenido, campo + '.contenido', { max: L.contenido, opcional: true, codigo: true, sinRecortar: true }, mal);
    total.contenido += c.length;
    return { tipo: 'archivo', ruta: rutaLinuxRP_(p.ruta, campo + '.ruta', mal), contenido: c };
  }
  mal(campo + '.tipo', 'debe ser "carpeta" o "archivo"');
  return null;
}

function comprobacionLinuxRP_(p, campo, mal) {
  var L = LIMITES_RETO_PROPIO;
  if (!esObjetoRP_(p)) { mal(campo, 'debe ser un objeto { "tipo": "existe" | "no_existe" | "contenido" | "salida", … }'); return null; }
  var r = { tipo: p.tipo };
  if (p.tipo === 'existe' || p.tipo === 'no_existe') {
    camposPermitidosRP_(p, ['tipo', 'ruta', 'clase', 'mensaje'], campo, mal);
    r.ruta = rutaLinuxRP_(p.ruta, campo + '.ruta', mal);
    if (p.clase != null) {
      if (p.clase !== 'archivo' && p.clase !== 'carpeta') mal(campo + '.clase', 'debe ser "archivo" o "carpeta"');
      else r.clase = p.clase;
    }
  } else if (p.tipo === 'contenido' || p.tipo === 'salida') {
    camposPermitidosRP_(p, ['tipo', p.tipo === 'contenido' ? 'ruta' : 'orden', 'comparar', 'texto', 'mensaje'], campo, mal);
    if (p.tipo === 'contenido') r.ruta = rutaLinuxRP_(p.ruta, campo + '.ruta', mal);
    else r.orden = ordenLecturaRP_(p.orden, campo + '.orden', mal);
    if (p.comparar !== 'exacta' && p.comparar !== 'contiene') mal(campo + '.comparar', 'debe ser "exacta" o "contiene"');
    else r.comparar = p.comparar;
    r.texto = textoRP_(p.texto, campo + '.texto', { max: L.texto, opcional: p.comparar === 'exacta', codigo: true }, mal);
  } else {
    mal(campo + '.tipo', 'debe ser "existe", "no_existe", "contenido" o "salida"');
    return null;
  }
  if (p.mensaje != null) r.mensaje = textoRP_(p.mensaje, campo + '.mensaje', { max: L.mensaje, min: 3, unaLinea: true, md: true }, mal);
  return r;
}

/** Ruta dentro de la carpeta personal: "~" o "~/a/b", sin «..», sin «.» sueltos ni caracteres raros. */
function rutaLinuxRP_(v, campo, mal) {
  var L = LIMITES_RETO_PROPIO;
  if (typeof v !== 'string' || !v) { mal(campo, 'falta la ruta (empieza por "~/")'); return ''; }
  if (v.length > L.ruta) { mal(campo, 'más de ' + L.ruta + ' caracteres'); return ''; }
  if (v === '~') return v;
  if (v.slice(0, 2) !== '~/') { mal(campo, 'debe empezar por "~/" (dentro de la carpeta personal)'); return ''; }
  var partes = v.slice(2).replace(/\/$/, '').split('/');
  if (partes.length > L.segmentos) { mal(campo, 'más de ' + L.segmentos + ' carpetas de profundidad'); return ''; }
  for (var i = 0; i < partes.length; i++) {
    var s = partes[i];
    if (!s || s === '.' || s === '..' || s.length > L.segmento || !/^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ._ -]+$/.test(s) || /^[ -]|[ ]$/.test(s)) {
      mal(campo, 'nombre no válido «' + s.slice(0, 40) + '» (letras, cifras, punto, guion, guion bajo y espacio; sin «..»)');
      return '';
    }
  }
  return '~/' + partes.join('/');
}

/** Orden de una comprobación «salida»: una línea, solo órdenes que leen (con tuberías), sin redirecciones ni sustituciones. */
function ordenLecturaRP_(v, campo, mal) {
  var L = LIMITES_RETO_PROPIO;
  if (typeof v !== 'string' || !v.trim()) { mal(campo, 'falta la orden'); return ''; }
  var t = v.trim();
  if (t.length > L.orden) { mal(campo, 'más de ' + L.orden + ' caracteres'); return ''; }
  if (/[\u0000-\u001F\u007F]/.test(t)) { mal(campo, 'una sola línea, sin caracteres de control'); return ''; }
  if (/[;&<>`]|\$\(/.test(t)) { mal(campo, 'sin «;», «&», «<», «>», «`» ni «$(»: solo órdenes que leen, unidas con «|»'); return ''; }
  var trozos = t.split('|');
  for (var i = 0; i < trozos.length; i++) {
    var orden = trozos[i].trim().split(/\s+/)[0];
    if (ORDENES_LECTURA_LINUX.indexOf(orden) < 0) { mal(campo, '«' + orden.slice(0, 20) + '» no vale aquí; solo ' + ORDENES_LECTURA_LINUX.join(', ')); return ''; }
  }
  return t;
}

/* ---------- Utilidades del validador ---------- */

function esObjetoRP_(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

function camposPermitidosRP_(o, permitidos, campo, mal) {
  Object.keys(o).forEach(function (k) {
    if (permitidos.indexOf(k) < 0) mal(campo, 'campo no permitido «' + String(k).slice(0, 40) + '»');
  });
}

function listaRP_(v, campo, min, max, mal) {
  if (v == null) { if (min) mal(campo, 'falta (lista de ' + min + ' a ' + max + ')'); return []; }
  if (!Array.isArray(v)) { mal(campo, 'debe ser una lista [ … ]'); return []; }
  if (v.length < min || v.length > max) { mal(campo, 'de ' + min + ' a ' + max + ' elementos y tiene ' + v.length); return []; }
  return v;
}

/**
 * Texto saneado: quita caracteres de control (deja saltos de línea y tabuladores; con unaLinea, ninguno), pasa \r\n a \n
 * y, salvo sinRecortar, recorta espacios de los extremos. Con md, solo el markdown limitado (ver mdLimitadoRP_).
 * Sin md ni codigo (el título), tampoco marcas. En código y salidas (codigo), «<» vale: nunca se pinta como HTML.
 */
function textoRP_(v, campo, op, mal) {
  if (v == null || v === '') {
    if (!op.opcional) mal(campo, 'falta');
    return '';
  }
  if (typeof v !== 'string') { mal(campo, 'debe ser texto entre comillas'); return ''; }
  var t = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g, '');
  if (!op.sinRecortar) t = t.trim();
  if (op.unaLinea && /[\n\t]/.test(t)) { mal(campo, 'debe ir en una sola línea'); return ''; }
  if (t.length > op.max) { mal(campo, 'más de ' + op.max + ' caracteres (tiene ' + t.length + ')'); return ''; }
  if (op.min && t.length < op.min) { mal(campo, 'demasiado corto (al menos ' + op.min + ' caracteres)'); return ''; }
  if (!op.codigo) {
    var problema = mdLimitadoRP_(t, !!op.md);
    if (problema) { mal(campo, problema); return ''; }
  }
  return t;
}

/**
 * Markdown limitado: `código` y **negrita** en línea, párrafos (línea en blanco) y listas con «- ».
 * Un * suelto es un asterisco (n * 2), no cursiva. Nada de HTML, enlaces, imágenes ni bloques de código.
 * Devuelve el problema en texto o ''.
 */
function mdLimitadoRP_(t, md) {
  if (/<\s*\/?\s*[A-Za-z!?]/.test(t)) return 'sin HTML (si es una comparación, deja un espacio después de «<»)';
  if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(t)) return 'sin entidades HTML como «&lt;»: escribe el carácter tal cual';
  if (/\b(javascript|vbscript|data)\s*:/i.test(t)) return 'sin «javascript:», «data:» ni parecidos';
  if (/\]\s*\(|!\[/.test(t)) return 'sin enlaces ni imágenes';
  if (/```|~~~/.test(t)) return 'sin bloques de código (usa `código` en línea)';
  if (!md && /`|\*\*/.test(t)) return 'sin formato (ni ` ni **)';
  if (md && (t.match(/`/g) || []).length % 2) return 'hay un ` sin cerrar';
  if (md && (t.replace(/`[^`]*`/g, '').match(/\*\*/g) || []).length % 2) return 'hay un ** sin cerrar';
  return '';
}

/** Ejemplo de ejecución: texto tal cual (consola); lo que escribe el usuario va entre {{ y }}. */
function ejemploRP_(v, campo, mal) {
  var t = textoRP_(v, campo, { max: LIMITES_RETO_PROPIO.ejemplo, opcional: true, codigo: true }, mal);
  if (!t) return t;
  if (/<\s*\/?\s*[A-Za-z!?]/.test(t)) { mal(campo, 'sin HTML: lo que escribe el usuario va entre {{ y }}'); return ''; }
  var abre = (t.match(/\{\{/g) || []).length, cierra = (t.match(/\}\}/g) || []).length;
  if (abre !== cierra || /\{\{[^}]*\{\{|\{\{[^}]*\n/.test(t)) { mal(campo, 'cada {{ se cierra con }} en la misma línea'); return ''; }
  return t;
}
