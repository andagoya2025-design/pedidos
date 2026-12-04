'use strict';
// 3.1.45 (script): servidor/Codigo.gs solo puede diferir de 3.1.44 en la entrega 1 y 2 de FAVORES: columnas nuevas al final de la
// hoja favores, estado «En camino», punto de recogida, aviso al local (campo «favores» en pedidosNuevos, solo encendido),
// favores del motorizado (campo «favores» en misEntregas, solo encendido), acciones favorSali/favorEntregado/favorFotoVer, limpieza de fotos de factura y la versión.
// Se revierten esos bloques exactos y el resultado debe ser IDÉNTICO al TXT 3.1.44; luego sigue la cadena histórica.
const assert=require('node:assert/strict'),fs=require('node:fs');
const BLOQUES=[
[
"\nvar APP_VERSION = '3.1.45';\n// Marcador opaco, sin datos de pedidos. Una ejecución de Apps Script tiene su propio estado.\n",
"\nvar APP_VERSION = '3.1.44';\n// Marcador opaco, sin datos de pedidos. Una ejecución de Apps Script tiene su propio estado.\n"
],
[
"var gpsPendiente_ = false, gpsSolo_ = false; // 3.1.42: los puntos GPS no mueven la señal general de sincronización\nvar APP_VERSION_NUM = 30145; // 3.1.0 -> 30100 (la pantalla compara con su mínimo)\nvar SESION_SEGUNDOS = 21600;  // 6 h; se renueva con cada uso\n",
"var gpsPendiente_ = false, gpsSolo_ = false; // 3.1.42: los puntos GPS no mueven la señal general de sincronización\nvar APP_VERSION_NUM = 30144; // 3.1.0 -> 30100 (la pantalla compara con su mínimo)\nvar SESION_SEGUNDOS = 21600;  // 6 h; se renueva con cada uso\n"
],
[
"    ['descripcion', 't'], ['recoger', 't'], ['destino', 't'], ['lat', 'n'], ['lng', 'n'], ['tarifa', 'm'], ['costo_estimado', 'm'],\n    ['motorizado_id', 't'], ['nota_local', 't'], ['actualizado', 'd'], ['actualizado_por', 't'], ['op_id', 't'],\n    /* 3.1.45 (al final, por nombre) */ ['recoger_lat', 'n'], ['recoger_lng', 'n'], ['en_camino', 'd'], ['entregado', 'd'], ['entrega_lat', 'n'], ['entrega_lng', 'n'], ['foto_factura', 't']]\n};\n",
"    ['descripcion', 't'], ['recoger', 't'], ['destino', 't'], ['lat', 'n'], ['lng', 'n'], ['tarifa', 'm'], ['costo_estimado', 'm'],\n    ['motorizado_id', 't'], ['nota_local', 't'], ['actualizado', 'd'], ['actualizado_por', 't'], ['op_id', 't']]\n};\n"
],
[
"  favoresListar:      { tipo: 'sesion', roles: ['dueno', 'cajero'], fn: accionFavoresListar_ },\n  favorActualizar:    { tipo: 'sesion', roles: ['dueno', 'cajero'], fn: accionFavorActualizar_ },\n  /* 3.1.45 favores: motorizado y foto de factura */\n  favorSali:          { tipo: 'sesion', roles: ['motorizado'], fn: accionFavorSali_ },\n  favorEntregado:     { tipo: 'sesion', roles: ['motorizado'], fn: accionFavorEntregado_ },\n  favorFotoVer:       { tipo: 'sesion', roles: ['dueno', 'cajero', 'motorizado'], fn: accionFavorFotoVer_ }\n};\n",
"  favoresListar:      { tipo: 'sesion', roles: ['dueno', 'cajero'], fn: accionFavoresListar_ },\n  favorActualizar:    { tipo: 'sesion', roles: ['dueno', 'cajero'], fn: accionFavorActualizar_ }\n};\n"
],
[
"  var deuda = deudaMotorizado_(String(m.id), cajas, pedidos);\n  var salida = { ok: true, data: {\n    motorizado: { id: String(m.id), nombre: String(m.nombre) },\n",
"  var deuda = deudaMotorizado_(String(m.id), cajas, pedidos);\n  return { ok: true, data: {\n    motorizado: { id: String(m.id), nombre: String(m.nombre) },\n"
],
[
"  } };\n  var favores = favoresDelMotorizado_(m, cfg); if (favores) salida.data.favores = favores; // 3.1.45: favores asignados (solo encendido)\n  return salida;\n}\n",
"  } };\n}\n"
],
[
"  var cambios = cambiosPedido_().filter(function (p) { return permitido(p) && ['Pendiente','Confirmada cliente'].indexOf(String(p.estado))>=0; });\n  var salida = { ok: true, data: {\n    ultimo: Number(CacheService.getScriptCache().get('ULTIMO_PEDIDO') || 0),\n",
"  var cambios = cambiosPedido_().filter(function (p) { return permitido(p) && ['Pendiente','Confirmada cliente'].indexOf(String(p.estado))>=0; });\n  return { ok: true, data: {\n    ultimo: Number(CacheService.getScriptCache().get('ULTIMO_PEDIDO') || 0),\n"
],
[
"  } };\n  var favores = favoresAvisos_(local); if (favores) salida.data.favores = favores; // 3.1.45: aviso de favores nuevos (solo encendido)\n  return salida;\n}\n",
"  } };\n}\n"
],
[
"    });\n    fotos += limpiarFotosFavores_(limite); // 3.1.45: también las fotos de factura de favores\n    bitacora_({ usuario: 'sistema', rol: '', local_id: 'TODOS' }, 'PRIVACIDAD', 'LIMPIEZA', n + ' puntos de recorrido y ' + fotos + ' fotos de entrega (más de ' + dias + ' días)', '');\n",
"    });\n    bitacora_({ usuario: 'sistema', rol: '', local_id: 'TODOS' }, 'PRIVACIDAD', 'LIMPIEZA', n + ' puntos de recorrido y ' + fotos + ' fotos de entrega (más de ' + dias + ' días)', '');\n"
],
[
" * caja ni inventario. Sin manejo de dinero del motorizado (eso es la fase 2, tras decisión del cliente). */\nvar FAVOR_PASOS = { Recibido: ['Aceptado', 'Rechazado'], Aceptado: ['Asignado', 'Cancelado'], Asignado: ['En camino', 'Entregado', 'Cancelado'], 'En camino': ['Entregado', 'Cancelado'] }; // 3.1.45: En camino\nfunction telFavor_(v) { return String(v == null ? '' : v).replace(/\\D/g, ''); } // compara solo dígitos (la hoja puede guardar '+593… como texto)\n",
" * caja ni inventario. Sin manejo de dinero del motorizado (eso es la fase 2, tras decisión del cliente). */\nvar FAVOR_PASOS = { Recibido: ['Aceptado', 'Rechazado'], Aceptado: ['Asignado', 'Cancelado'], Asignado: ['Entregado', 'Cancelado'] };\nfunction telFavor_(v) { return String(v == null ? '' : v).replace(/\\D/g, ''); } // compara solo dígitos (la hoja puede guardar '+593… como texto)\n"
],
[
"    var m = leerTabla_('motorizados').filter(function (x) { return String(x.id) === String(f.motorizado_id); })[0];\n    if (m) { o.motorizado = String(m.nombre); o.motorizado_placa = String(m.placa || ''); } // 3.1.45: el cliente ve nombre y placa\n  }\n",
"    var m = leerTabla_('motorizados').filter(function (x) { return String(x.id) === String(f.motorizado_id); })[0];\n    if (m) o.motorizado = String(m.nombre);\n  }\n"
],
[
"  }\n  o.en_camino = iso_(f.en_camino); o.entregado = iso_(f.entregado); // 3.1.45\n  if (interno) {\n",
"  }\n  if (interno) {\n"
],
[
"    o.lat = f.lat; o.lng = f.lng; o.motorizado_id = String(f.motorizado_id || ''); o.actualizado = iso_(f.actualizado);\n    o.recoger_lat = f.recoger_lat === undefined ? '' : f.recoger_lat; o.recoger_lng = f.recoger_lng === undefined ? '' : f.recoger_lng; // 3.1.45: mapa\n    o.tiene_foto = !!String(f.foto_factura || ''); // 3.1.45: la foto se ve con favorFotoVer (privada)\n  }\n",
"    o.lat = f.lat; o.lng = f.lng; o.motorizado_id = String(f.motorizado_id || ''); o.actualizado = iso_(f.actualizado);\n  }\n"
],
[
"      lat: coord_(data.lat, -90, 90), lng: coord_(data.lng, -180, 180), tarifa: '', costo_estimado: '', motorizado_id: '', nota_local: '',\n      actualizado: ahora, actualizado_por: 'cliente', op_id: opId,\n      recoger_lat: coord_(data.recoger_lat, -90, 90), recoger_lng: coord_(data.recoger_lng, -180, 180) }; // 3.1.45: punto de recogida (mapa)\n    agregarFilas_('favores', [HOJAS.favores.map(function (c) { return fila[c[0]]; })]);\n",
"      lat: coord_(data.lat, -90, 90), lng: coord_(data.lng, -180, 180), tarifa: '', costo_estimado: '', motorizado_id: '', nota_local: '',\n      actualizado: ahora, actualizado_por: 'cliente', op_id: opId };\n    agregarFilas_('favores', [HOJAS.favores.map(function (c) { return fila[c[0]]; })]);\n"
],
[
"}\n/* 3.1.45 favores — entrega 1 y 2: aviso al local, favores del motorizado (Salí / Entregado con foto de factura).\n * Aditivo: con el servicio apagado las respuestas de pedidosNuevos y misEntregas no cambian (no llevan el campo «favores»). */\nfunction favoresAvisos_(local) {\n  if (!favoresActivos_()) return null;\n  return leerTabla_('favores').filter(function (f) { return String(f.estado) === 'Recibido' && (local === 'TODOS' || String(f.local_id) === local); })\n    .map(function (f) { var x = String(f.cliente_nombre || '').trim().split(/\\s+/)[0] || ''; return { id: String(f.id), numero: String(f.numero), nombre_aviso: /^[\\p{L}\\p{M}][\\p{L}\\p{M}'’-]{0,23}$/u.test(x) ? x : '' }; });\n}\nfunction favorMoto_(f) {\n  var o = favorSalida_(f, true);\n  delete o.motorizado; delete o.motorizado_placa; delete o.motorizado_id; delete o.actualizado; delete o.local_id;\n  return o;\n}\nfunction favoresDelMotorizado_(m, cfg) {\n  if (String(cfg.favores_activo || 'NO') !== 'SI') return null;\n  var hoy = fechaCalendario_(new Date(), cfg);\n  return leerTabla_('favores').filter(function (f) {\n    if (String(f.motorizado_id) !== String(m.id)) return false;\n    return ['Asignado', 'En camino'].indexOf(String(f.estado)) >= 0 || (String(f.estado) === 'Entregado' && fechaCalendario_(f.entregado, cfg) === hoy);\n  }).map(favorMoto_).sort(function (a, b) { return a.creado < b.creado ? -1 : 1; });\n}\nfunction favorDeMotorizado_(data, ctx) {\n  exigirFavores_();\n  var m = miMotorizado_(ctx), id = limpiarTexto_((data || {}).id, 60);\n  var f = leerTabla_('favores').filter(function (x) { return String(x.id) === id; })[0];\n  if (!f) throw fallo_('Ese favor ya no existe.', 'NO_EXISTE');\n  if (String(f.motorizado_id) !== String(m.id)) throw fallo_('Este favor no está asignado a usted.', 'PERMISO');\n  return f;\n}\nfunction accionFavorSali_(data, ctx) {\n  data = data || {};\n  var lock = candado_(), f;\n  try {\n    f = favorDeMotorizado_(data, ctx);\n    if (String(f.estado) === 'En camino') return { ok: true, data: { favor: favorMoto_(f), repetido: true } };\n    if (String(f.estado) !== 'Asignado') throw fallo_('Este favor está «' + f.estado + '». Toque Actualizar.', 'CAMBIO');\n    var cambios = { estado: 'En camino', en_camino: new Date(), actualizado: new Date(), actualizado_por: String(ctx.sesion.usuario || '') };\n    actualizarCampos_('favores', f._fila, f, cambios);\n    Object.keys(cambios).forEach(function (k) { f[k] = cambios[k]; });\n  } finally { lock.releaseLock(); }\n  bitacora_(ctx.sesion, 'FAVORES', 'SALI', String(f.numero), ctx.dispositivo);\n  return { ok: true, data: { favor: favorMoto_(f) } };\n}\nfunction accionFavorEntregado_(data, ctx) {\n  data = data || {};\n  favorDeMotorizado_(data, ctx); // permiso antes de guardar la foto\n  var foto = '', avisoFoto = '';\n  if (data.foto) {\n    try { foto = guardarFoto_(data.foto, 'favor-' + limpiarTexto_(data.id, 40), 'Fotos de entregas', false); }\n    catch (ef) { avisoFoto = ef.message; } // la foto de la factura es opcional: el favor igual se marca entregado\n  }\n  var lock = candado_(), f;\n  try {\n    f = favorDeMotorizado_(data, ctx);\n    if (String(f.estado) === 'Entregado') return { ok: true, data: { favor: favorMoto_(f), repetido: true } };\n    if (String(f.estado) !== 'En camino') throw fallo_('Primero toque «Salí». Este favor está «' + f.estado + '».', 'CAMBIO');\n    var cambios = { estado: 'Entregado', entregado: new Date(), entrega_lat: coord_(data.lat, -90, 90), entrega_lng: coord_(data.lng, -180, 180),\n      actualizado: new Date(), actualizado_por: String(ctx.sesion.usuario || '') };\n    if (foto) cambios.foto_factura = foto;\n    actualizarCampos_('favores', f._fila, f, cambios);\n    Object.keys(cambios).forEach(function (k) { f[k] = cambios[k]; });\n  } finally { lock.releaseLock(); }\n  bitacora_(ctx.sesion, 'FAVORES', 'ENTREGADO', String(f.numero) + (avisoFoto ? ' (sin foto)' : ''), ctx.dispositivo);\n  var r = { ok: true, data: { favor: favorMoto_(f) } };\n  if (avisoFoto) r.data.aviso_foto = avisoFoto;\n  return r;\n}\n/* Limpieza diaria (privacidad): fotos de factura de favores entregados hace más de N días. Devuelve cuántas borró. */\nfunction limpiarFotosFavores_(limite) {\n  if (!SpreadsheetApp.getActive().getSheetByName('favores')) return 0;\n  var n = 0;\n  leerTabla_('favores').forEach(function (f) {\n    if (!String(f.foto_factura || '') || !(f.entregado instanceof Date) || f.entregado >= limite) return;\n    var m = /\\/d\\/([A-Za-z0-9_-]{20,})/.exec(String(f.foto_factura)) || /id=([A-Za-z0-9_-]{20,})/.exec(String(f.foto_factura));\n    try { if (m) DriveApp.getFileById(m[1]).setTrashed(true); } catch (e) { console.error('foto favor: ' + e); }\n    actualizarCampos_('favores', f._fila, f, { foto_factura: '' });\n    n++;\n  });\n  return n;\n}\nfunction accionFavorFotoVer_(data, ctx) {\n  data = data || {};\n  var f;\n  if (ctx.sesion.rol === 'motorizado') f = favorDeMotorizado_(data, ctx);\n  else {\n    f = leerTabla_('favores').filter(function (x) { return String(x.id) === String(data.id); })[0];\n    if (!f) throw fallo_('Ese favor ya no existe.', 'NO_EXISTE');\n    if (!puedeVerLocal_(ctx, f.local_id)) throw fallo_('No tiene permiso para ese local.', 'PERMISO');\n  }\n  var u = String(f.foto_factura || '');\n  var fid = (/\\/d\\/([-\\w]{20,})/.exec(u) || /[?&]id=([-\\w]{20,})/.exec(u) || [])[1];\n  if (!fid) throw fallo_('Este favor no tiene foto.', 'NO_EXISTE');\n  var blob;\n  try { blob = DriveApp.getFileById(fid).getBlob(); }\n  catch (e) { throw fallo_('No se pudo abrir la foto. Intente más tarde.', 'FOTO'); }\n  return { ok: true, data: { numero: String(f.numero), entregado: iso_(f.entregado), imagen: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) } };\n}\n/* <<< 3.1.44 favores */\n",
"}\n/* <<< 3.1.44 favores */\n"
]
];
module.exports.BLOQUES=BLOQUES;
module.exports.servidor=function(src){
 src=require('./proteger-favores-precio.cjs').servidor(src); // 3.1.46: primero se revierte precio, cancelación y cambio de motorizado
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.45.txt','utf8'),'TXT 3.1.45 idéntico a Codigo.gs');
 for(const [nuevo,viejo] of BLOQUES){
  assert.equal(src.split(nuevo).length-1,1,'bloque 3.1.45 esperado una sola vez');
  src=src.replace(nuevo,()=>viejo);
 }
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.44.txt','utf8'),'fuera de la entrega de favores el servidor es idéntico a 3.1.44');
 return src;
};
