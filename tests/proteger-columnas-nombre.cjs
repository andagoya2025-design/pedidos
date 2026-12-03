'use strict';
// 3.1.43 (script): servidor/Codigo.gs solo puede diferir de 3.1.42 en las columnas POR NOMBRE
// (mapa de títulos, leer/agregar/actualizar, columnas nuevas por nombre, solicitudes, bitácora, rastreo, GPS y ayuda) y la versión.
// Se revierten esos bloques exactos (cada uno una sola vez) y el resultado debe ser IDÉNTICO al TXT 3.1.42.
const assert=require('node:assert/strict'),fs=require('node:fs');
const BLOQUES=[
[
"\nvar APP_VERSION = '3.1.43';\n// Marcador opaco, sin datos de pedidos. Una ejecución de Apps Script tiene su propio estado.",
"\nvar APP_VERSION = '3.1.42';\n// Marcador opaco, sin datos de pedidos. Una ejecución de Apps Script tiene su propio estado."
],
[
"var gpsPendiente_ = false, gpsSolo_ = false; // 3.1.42: los puntos GPS no mueven la señal general de sincronización\nvar APP_VERSION_NUM = 30143; // 3.1.0 -> 30100 (la pantalla compara con su mínimo)\nvar SESION_SEGUNDOS = 21600;  // 6 h; se renueva con cada uso",
"var gpsPendiente_ = false, gpsSolo_ = false; // 3.1.42: los puntos GPS no mueven la señal general de sincronización\nvar APP_VERSION_NUM = 30142; // 3.1.0 -> 30100 (la pantalla compara con su mínimo)\nvar SESION_SEGUNDOS = 21600;  // 6 h; se renueva con cada uso"
],
[
"  // Protección: solo el dueño de la hoja la edita a mano (el script sí escribe).\n  olvidarMapaColumnas_(nombre); // títulos recién escritos: el mapa se vuelve a leer\n  return sh;",
"  // Protección: solo el dueño de la hoja la edita a mano (el script sí escribe).\n  return sh;"
],
[
"\n/* 3.1.43 — Columnas por NOMBRE: se lee la fila de títulos y cada campo se busca por su título.\n * El dueño puede mover columnas de lugar dentro de una pestaña sin que se crucen los datos.\n * Reglas de seguridad: un título del sistema repetido detiene la escritura (no se adivina);\n * un título que falta no se inventa: al leer queda vacío y al grabar un dato en él se avisa con claridad.\n * Columnas extra que agregue el dueño se respetan y no se tocan. El mapa vive solo durante esta ejecución. */\nvar MAPA_COLUMNAS_ = {};\nfunction olvidarMapaColumnas_(nombre) { if (nombre) delete MAPA_COLUMNAS_[nombre]; else MAPA_COLUMNAS_ = {}; }\nfunction mapaColumnas_(nombre, shExistente) {\n  if (MAPA_COLUMNAS_[nombre]) return MAPA_COLUMNAS_[nombre];\n  var sh = shExistente || hoja_(nombre);\n  var cols = HOJAS[nombre];\n  var total = sh.getLastColumn();\n  var titulos = total > 0 ? sh.getRange(1, 1, 1, total).getValues()[0] : [];\n  var vistos = Object.create(null);\n  titulos.forEach(function (t, i) {\n    var k = String(t == null ? '' : t).trim();\n    if (!k) return;\n    if (k in vistos) vistos[k] = -1; else vistos[k] = i;\n  });\n  var idx = Object.create(null), faltan = [], ancho = 0;\n  cols.forEach(function (c) {\n    var i = vistos[c[0]];\n    if (i === -1) throw fallo_('La columna \"' + c[0] + '\" está repetida en la pestaña \"' + nombre + '\". Deje una sola con ese título.', 'ESQUEMA');\n    if (i === undefined) { faltan.push(c[0]); return; }\n    idx[c[0]] = i;\n    if (i + 1 > ancho) ancho = i + 1;\n  });\n  var ordenNormal = !faltan.length && cols.every(function (c, j) { return idx[c[0]] === j; });\n  MAPA_COLUMNAS_[nombre] = { idx: idx, faltan: faltan, ancho: ancho, normal: ordenNormal };\n  return MAPA_COLUMNAS_[nombre];\n}\nfunction faltaColumna_(nombre, campo) {\n  return fallo_('Falta la columna \"' + campo + '\" en la pestaña \"' + nombre + '\". No borre ni cambie los títulos de las columnas.', 'ESQUEMA');\n}\n/* Convierte filas leídas de la hoja (en su orden real) a objetos {campo: valor}. */\nfunction filasAObjetos_(nombre, valores, primeraFila) {\n  var cols = HOJAS[nombre], m = mapaColumnas_(nombre);\n  return valores.map(function (fila, i) {\n    var o = { _fila: primeraFila + i };\n    cols.forEach(function (c) { var j = m.idx[c[0]]; o[c[0]] = j === undefined ? '' : fila[j]; });\n    return o;\n  });\n}\n/* Columna (1, 2, 3…) donde está hoy un campo, o error claro si falta. */\nfunction columnaDe_(nombre, campo) {\n  var j = mapaColumnas_(nombre).idx[campo];\n  if (j === undefined) throw faltaColumna_(nombre, campo);\n  return j + 1;\n}\n/* Lee solo las últimas n filas, por nombre de columna (rápido aunque la hoja crezca). */\nfunction leerUltimas_(nombre, n) {\n  var sh = hoja_(nombre), ult = sh.getLastRow();\n  if (ult < 2) return [];\n  var m = mapaColumnas_(nombre, sh);\n  if (!m.ancho) return [];\n  var desde = Math.max(2, ult - n + 1);\n  return filasAObjetos_(nombre, sh.getRange(desde, 1, ult - desde + 1, m.ancho).getValues(), desde);\n}\n/* Lee una fila concreta, por nombre de columna. */\nfunction leerFila_(nombre, fila) {\n  var sh = hoja_(nombre), m = mapaColumnas_(nombre, sh);\n  if (!m.ancho) return filasAObjetos_(nombre, [[]], fila)[0];\n  return filasAObjetos_(nombre, sh.getRange(fila, 1, 1, m.ancho).getValues(), fila)[0];\n}\n\n/* Devuelve [{campo: valor, _fila: n}] usando los nombres de columna. */",
"\n/* Devuelve [{campo: valor, _fila: n}] usando los nombres de columna. */"
],
[
"  var ultima = sh.getLastRow();\n  if (ultima < 2) return [];",
"  var ultima = sh.getLastRow();\n  var cols = HOJAS[nombre];\n  if (ultima < 2) return [];"
],
[
"  if (ultima < 2) return [];\n  var m = mapaColumnas_(nombre, sh);\n  if (!m.ancho) return [];\n  var valores = sh.getRange(2, 1, ultima - 1, m.ancho).getValues();\n  return filasAObjetos_(nombre, valores, 2);\n}",
"  if (ultima < 2) return [];\n  var valores = sh.getRange(2, 1, ultima - 1, cols.length).getValues();\n  return valores.map(function (fila, i) {\n    var o = { _fila: i + 2 };\n    cols.forEach(function (c, j) { o[c[0]] = fila[j]; });\n    return o;\n  });\n}"
],
[
"  var datos = filas.map(function (f) { return convertirFila_(nombre, f); });\n  var m = mapaColumnas_(nombre, sh);\n  if (!m.normal) {\n    // Columnas movidas (o con extras del dueño): cada dato va a la columna que lleva su título.\n    datos.forEach(function (f) {\n      cols.forEach(function (c, i) { if (m.idx[c[0]] === undefined && f[i] !== '' && f[i] !== false) throw faltaColumna_(nombre, c[0]); });\n    });\n    var ancho = Math.max(m.ancho, 1);\n    var formatoFila = [];\n    for (var k = 0; k < ancho; k++) formatoFila.push('General');\n    cols.forEach(function (c) { var j = m.idx[c[0]]; if (j !== undefined) formatoFila[j] = formatoDe_(c[1]); });\n    var reordenados = datos.map(function (f) {\n      var fila = [];\n      for (var k2 = 0; k2 < ancho; k2++) fila.push('');\n      cols.forEach(function (c, i) { var j = m.idx[c[0]]; if (j !== undefined) fila[j] = f[i]; });\n      return fila;\n    });\n    var rr = sh.getRange(sh.getLastRow() + 1, 1, reordenados.length, ancho);\n    rr.setNumberFormats(reordenados.map(function () { return formatoFila.slice(); }));\n    marcarRevisionSync_(nombre);\n    rr.setValues(reordenados);\n    return;\n  }\n  var formatos = datos.map(function () { return cols.map(function (c) { return formatoDe_(c[1]); }); });",
"  var datos = filas.map(function (f) { return convertirFila_(nombre, f); });\n  var formatos = datos.map(function () { return cols.map(function (c) { return formatoDe_(c[1]); }); });"
],
[
"  var n = 0;\n  var m = mapaColumnas_(nombre, sh);\n  cols.forEach(function (c, i) {",
"  var n = 0;\n  cols.forEach(function (c, i) {"
],
[
"    if (iguales_(actual[c[0]], nuevo)) return;\n    var j = m.idx[c[0]];\n    if (j === undefined) throw faltaColumna_(nombre, c[0]);\n    marcarRevisionSync_(nombre);",
"    if (iguales_(actual[c[0]], nuevo)) return;\n    marcarRevisionSync_(nombre);"
],
[
"    marcarRevisionSync_(nombre);\n    sh.getRange(filaNum, j + 1).setNumberFormat(formatoDe_(c[1])).setValue(nuevo);\n    n++;",
"    marcarRevisionSync_(nombre);\n    sh.getRange(filaNum, i + 1).setNumberFormat(formatoDe_(c[1])).setValue(nuevo);\n    n++;"
],
[
"  if (ultima < 2) return { ok: true, data: { registros: [] } };\n  var lista = leerUltimas_('bitacora', limite).reverse().map(function (f) {\n    return { fecha: f.fecha instanceof Date ? f.fecha.toISOString() : '', usuario: String(f.usuario), rol: String(f.rol), local_id: String(f.local_id), modulo: String(f.modulo), accion: String(f.accion), detalle: String(f.detalle) };\n  });",
"  if (ultima < 2) return { ok: true, data: { registros: [] } };\n  var desde = Math.max(2, ultima - limite + 1);\n  var cols = HOJAS.bitacora;\n  var filas = sh.getRange(desde, 1, ultima - desde + 1, cols.length).getValues();\n  var lista = filas.reverse().map(function (f) {\n    return { fecha: f[0] instanceof Date ? f[0].toISOString() : '', usuario: String(f[1]), rol: String(f[2]), local_id: String(f[3]), modulo: String(f[4]), accion: String(f[5]), detalle: String(f[6]) };\n  });"
],
[
"      var actuales = sh.getLastColumn();\n      // 3.1.43: por NOMBRE. Antes se contaban columnas; si el dueño movió o agregó alguna, faltaría agregar las nuevas.\n      olvidarMapaColumnas_(n);\n      var m = mapaColumnas_(n, sh);\n      if (!m.faltan.length) return;\n      var faltan = cols.filter(function (c) { return m.faltan.indexOf(c[0]) >= 0; });\n      var necesarias = actuales + faltan.length;\n      if (sh.getMaxColumns() < necesarias) sh.insertColumnsAfter(sh.getMaxColumns(), necesarias - sh.getMaxColumns());\n      sh.getRange(1, actuales + 1, 1, faltan.length).setValues([faltan.map(function (c) { return c[0]; })])",
"      var actuales = sh.getLastColumn();\n      if (actuales >= cols.length) return;\n      if (sh.getMaxColumns() < cols.length) sh.insertColumnsAfter(sh.getMaxColumns(), cols.length - sh.getMaxColumns());\n      var faltan = cols.slice(actuales);\n      sh.getRange(1, actuales + 1, 1, faltan.length).setValues([faltan.map(function (c) { return c[0]; })])"
],
[
"      faltan.forEach(function (c, i) { sh.getRange(2, actuales + 1 + i, maxFilas, 1).setNumberFormat(formatoDe_(c[1])); });\n      olvidarMapaColumnas_(n);\n    });",
"      faltan.forEach(function (c, i) { sh.getRange(2, actuales + 1 + i, maxFilas, 1).setNumberFormat(formatoDe_(c[1])); });\n    });"
],
[
"  // Migración aditiva: no alterar columnas ni datos existentes, solo añadir campos nuevos.\n  // 3.1.43: por NOMBRE. Las 11 columnas originales deben existir (en cualquier orden); las nuevas se agregan al final.\n  var cols = HOJAS.pedido_cambios, anterior = 11;",
"  // Migración aditiva: no alterar columnas ni datos existentes, solo añadir campos nuevos.\n  var cols = HOJAS.pedido_cambios, anterior = 11;"
],
[
"  var cols = HOJAS.pedido_cambios, anterior = 11;\n  olvidarMapaColumnas_('pedido_cambios');\n  var m = mapaColumnas_('pedido_cambios', sh);\n  for (var i = 0; i < anterior; i++) {",
"  var cols = HOJAS.pedido_cambios, anterior = 11;\n  var encabezados = sh.getRange(1, 1, 1, anterior).getValues()[0];\n  for (var i = 0; i < anterior; i++) {"
],
[
"  for (var i = 0; i < anterior; i++) {\n    if (m.idx[cols[i][0]] === undefined) throw fallo_('La estructura de solicitudes no coincide; revise los encabezados antes de continuar.', 'ESQUEMA');\n  }",
"  for (var i = 0; i < anterior; i++) {\n    if (String(encabezados[i]) !== cols[i][0]) throw fallo_('La estructura de solicitudes no coincide; revise los encabezados antes de continuar.', 'ESQUEMA');\n  }"
],
[
"  }\n  if (m.faltan.length) {\n    var disponibles = sh.getLastColumn();\n    var faltantes = cols.filter(function (c) { return m.faltan.indexOf(c[0]) >= 0; });\n    if (sh.getMaxColumns() < disponibles + faltantes.length) sh.insertColumnsAfter(sh.getMaxColumns(), disponibles + faltantes.length - sh.getMaxColumns());\n    sh.getRange(1, disponibles + 1, 1, faltantes.length).setValues([faltantes.map(function (c) { return c[0]; })]);",
"  }\n  var disponibles = sh.getLastColumn();\n  if (disponibles < cols.length) {\n    if (sh.getMaxColumns() < cols.length) sh.insertColumnsAfter(sh.getMaxColumns(), cols.length - sh.getMaxColumns());\n    var faltantes = cols.slice(disponibles);\n    sh.getRange(1, disponibles + 1, 1, faltantes.length).setValues([faltantes.map(function (c) { return c[0]; })]);"
],
[
"    });\n    olvidarMapaColumnas_('pedido_cambios');\n  }",
"    });\n  }"
],
[
"  }\n  if (mapaColumnas_('pedido_cambios', sh).faltan.length) throw fallo_('La hoja de solicitudes contiene columnas incompatibles.', 'ESQUEMA');\n  return sh;",
"  }\n  var cabeceras = sh.getRange(1, 1, 1, cols.length).getValues()[0];\n  for (var k = 0; k < cols.length; k++) {\n    if (String(cabeceras[k]) !== cols[k][0]) throw fallo_('La hoja de solicitudes contiene columnas incompatibles.', 'ESQUEMA');\n  }\n  return sh;"
],
[
"function rastreoReciente_(n) {\n  return leerUltimas_('rastreo', n).map(function (f) { delete f._fila; return f; });\n}",
"function rastreoReciente_(n) {\n  var sh = hoja_('rastreo'), ult = sh.getLastRow();\n  if (ult < 2) return [];\n  var desde = Math.max(2, ult - n + 1);\n  var cols = HOJAS.rastreo;\n  return sh.getRange(desde, 1, ult - desde + 1, cols.length).getValues().map(function (f) {\n    var o = {}; cols.forEach(function (c, i) { o[c[0]] = f[i]; }); return o;\n  });\n}"
],
[
"  if (n < 2) return null;\n  var coincidencias = sh.getRange(2, columnaDe_('bitacora', 'detalle'), n - 1, 1).createTextFinder('GPS_CORTE:' + String(p.id)).matchCase(true).matchEntireCell(true).findAll();\n  if (!coincidencias.length) return null;",
"  if (n < 2) return null;\n  var coincidencias = sh.getRange(2, 7, n - 1, 1).createTextFinder('GPS_CORTE:' + String(p.id)).matchCase(true).matchEntireCell(true).findAll();\n  if (!coincidencias.length) return null;"
],
[
"  var fila = coincidencias.reduce(function (mayor, r) { return Math.max(mayor, r.getRow()); }, 2);\n  var v = leerFila_('bitacora', fila);\n  return v.modulo === 'GPS' && v.accion === 'CORTE' && v.fecha instanceof Date ? v.fecha : null;\n}",
"  var fila = coincidencias.reduce(function (mayor, r) { return Math.max(mayor, r.getRow()); }, 2);\n  var v = sh.getRange(fila, 1, 1, 7).getValues()[0];\n  return v[4] === 'GPS' && v[5] === 'CORTE' && v[0] instanceof Date ? v[0] : null;\n}"
],
[
"  if (n < 2) return null;\n  var celda = sh.getRange(2, columnaDe_('rastreo', 'id'), n - 1, 1).createTextFinder(id).matchCase(true).matchEntireCell(true).findNext();\n  if (!celda) return null;",
"  if (n < 2) return null;\n  var celda = sh.getRange(2, 1, n - 1, 1).createTextFinder(id).matchCase(true).matchEntireCell(true).findNext();\n  if (!celda) return null;"
],
[
"  if (!celda) return null;\n  var v = leerFila_('rastreo', celda.getRow());\n  return { id:v.id, pedido_id:v.pedido_id, motorizado_id:v.motorizado_id, fecha:v.fecha, lat:v.lat, lng:v.lng, precision:v.precision };\n}",
"  if (!celda) return null;\n  var v = sh.getRange(celda.getRow(), 1, 1, 7).getValues()[0];\n  return { id:v[0], pedido_id:v[1], motorizado_id:v[2], fecha:v[3], lat:v[4], lng:v[5], precision:v[6] };\n}"
],
[
"  if (n < 2) return { avisos: avisos, cerradas: cerradas };\n  var celdas = sh.getRange(2, columnaDe_('bitacora', 'modulo'), n - 1, 1).createTextFinder('AYUDA').matchCase(true).matchEntireCell(true).findAll();\n  celdas.forEach(function (c) {",
"  if (n < 2) return { avisos: avisos, cerradas: cerradas };\n  var celdas = sh.getRange(2, 5, n - 1, 1).createTextFinder('AYUDA').matchCase(true).matchEntireCell(true).findAll();\n  celdas.forEach(function (c) {"
],
[
"  celdas.forEach(function (c) {\n    var f = leerFila_('bitacora', c.getRow()), v = [f.fecha, f.usuario, f.rol, f.local_id, f.modulo, f.accion, f.detalle];\n    var accion = String(v[5]), detalle = String(v[6]), i = detalle.indexOf('|'), id = i < 0 ? detalle : detalle.slice(0, i);\n    if (v[4] !== 'AYUDA' || !id) return;",
"  celdas.forEach(function (c) {\n    var v = sh.getRange(c.getRow(), 1, 1, 7).getValues()[0], accion = String(v[5]), detalle = String(v[6]), i = detalle.indexOf('|'), id = i < 0 ? detalle : detalle.slice(0, i);\n    if (v[4] !== 'AYUDA' || !id) return;"
]
];
module.exports.BLOQUES=BLOQUES;
module.exports.servidor=function(src){
 src=require('./proteger-favores.cjs').servidor(src); // 3.1.44: primero se revierte el módulo de favores
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.43.txt','utf8'),'TXT 3.1.43 idéntico a Codigo.gs');
 for(const [nuevo,viejo] of BLOQUES){
  assert.equal(src.split(nuevo).length-1,1,'bloque 3.1.43 esperado una sola vez');
  src=src.replace(nuevo,()=>viejo);
 }
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.42.txt','utf8'),'fuera de las columnas por nombre el servidor es idéntico a 3.1.42');
 return src;
};
