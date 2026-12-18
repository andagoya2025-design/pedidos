'use strict';
// 3.1.47 (script): PRIVACIDAD Y LICENCIA (orden del dueño, 17/12/2026).
// (1) La fecha interna de 1 año del instalador viejo ya no corta los pedidos (manda la licencia IAS de la tienda; solo bloquea
//     el interruptor manual licencia_estado). (2) La limpieza diaria que promete la política de privacidad se enciende sola:
//     al instalar y, si falta, al ingresar (asegurarLimpieza_, una revisión cada 6 h). Versión 3.1.47 / 30147.
// Se revierten estos bloques exactos y el resultado debe ser IDÉNTICO al TXT 3.1.46; luego sigue la cadena histórica.
const assert=require('node:assert/strict'),fs=require('node:fs');
const BLOQUES=[
 [
  "var APP_VERSION = '3.1.47';",
  "var APP_VERSION = '3.1.46';"
 ],
 [
  "var APP_VERSION_NUM = 30147; //",
  "var APP_VERSION_NUM = 30146; //"
 ],
 [
  "  /* 3.1.47: la fecha interna del instalador viejo (1 año) ya NO corta los pedidos: el control de pago es la licencia IAS de la tienda\n     (pantalla 3.1.77, js/licencia.js). Solo detiene el interruptor manual licencia_estado («suspendida»). vence/vencida quedan como dato. */\n  return { estado: estado !== 'activa' ? 'suspendida' : 'activa', vence: vence, vencida: vencida, fecha_valida: valida };\n",
  "  return { estado: (estado !== 'activa' || !valida || vencida) ? 'suspendida' : 'activa', vence: vence, vencida: vencida };\n"
 ],
 [
  "    PropertiesService.getScriptProperties().setProperty('INSTALADO', 'SI');\n    try { instalarLimpiezaDiaria(); } catch (e) { console.error('limpieza: ' + e); } // 3.1.47: la limpieza de la política de privacidad se enciende al instalar\n    SpreadsheetApp.flush();\n",
  "    PropertiesService.getScriptProperties().setProperty('INSTALADO', 'SI');\n    SpreadsheetApp.flush();\n"
 ],
 [
  "  asegurarLimpieza_(); // 3.1.47: si la limpieza diaria no está encendida (copia del molde, script pegado), se enciende sola\n  return { ok: true, data: { token: token, sesion: ses, publico: datosPublicos_(), puede_cambiar_clave: permisoMiClave_(ses.rol, leerConfig_()) }",
  "  return { ok: true, data: { token: token, sesion: ses, publico: datosPublicos_(), puede_cambiar_clave: permisoMiClave_(ses.rol, leerConfig_()) }"
 ],
 [
  "function instalarLimpiezaDiaria() {\n  var ya = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'limpiarDatosViejos'; });\n  if (!ya) ScriptApp.newTrigger('limpiarDatosViejos').timeBased().everyDays(1).atHour(4).create();\n}\n\n/* 3.1.47: cumple la política de privacidad (GPS y fotos de entrega 30 días, clientes 2 años) sin pasos manuales:\n   revisa a lo sumo cada 6 h (al ingresar) que la limpieza diaria exista y, si falta, la crea. Nunca impide el ingreso. */\nfunction asegurarLimpieza_() {\n  try {\n    var c = CacheService.getScriptCache();\n    if (c.get('limpieza_ok') === '1') return;\n    instalarLimpiezaDiaria();\n    c.put('limpieza_ok', '1', 21600);\n  } catch (e) { console.error('limpieza: ' + e); }\n}\n",
  "function instalarLimpiezaDiaria() {\n  var ya = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'limpiarDatosViejos'; });\n  if (!ya) ScriptApp.newTrigger('limpiarDatosViejos').timeBased().everyDays(1).atHour(4).create();\n}\n"
 ]
];
module.exports.BLOQUES=BLOQUES;
module.exports.servidor=function(src){
 src=require('./proteger-comprobantes.cjs').servidor(src); // 3.1.48: primero se revierte el comprobante
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.47.txt','utf8'),'TXT 3.1.47 idéntico a la fuente revertida');
 for(const [nuevo,viejo] of BLOQUES){assert.equal(src.split(nuevo).length-1,1,'bloque 3.1.47 esperado una sola vez');src=src.replace(nuevo,()=>viejo);}
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.46.txt','utf8'),'fuera de privacidad y licencia 3.1.47 el servidor es idéntico a 3.1.46');
 return src;
};
