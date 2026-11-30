'use strict';
// 3.1.62 (script 3.1.39): servidor/Codigo.gs solo puede diferir de 3.1.38 en (1) la acción gananciaReporte (bloque marcado y su registro),
// (2) el traspaso que crea el insumo del otro local con el mínimo del origen y (3) los números de versión.
// Se revierte ese cambio exacto y el resultado debe ser idéntico al TXT 3.1.38.
const assert=require('node:assert/strict'),fs=require('node:fs');
function unaVez(src,a,b){assert.equal(src.split(a).length,2,'cambio esperado una sola vez: '+a.slice(0,70));return src.replace(a,()=>b);}
module.exports.servidor=function(src){
 const ini='/* >>> 3.1.62 ganancia real */',fin='/* <<< 3.1.62 ganancia real */\n\n';
 const i=src.indexOf(ini),j=src.indexOf(fin);
 assert.ok(i>=0&&j>i,'bloque de ganancia real no encontrado');
 assert.equal(src.split(ini).length,2);
 src=src.slice(0,i)+src.slice(j+fin.length);
 src=unaVez(src,"  gananciaReporte:    { tipo: 'dueno',   fn: accionGananciaReporte_ },\n",'');
 src=unaVez(src,"cant, numero_(ins.minimo), true, ahora, ins.costo","cant, 0, true, ahora, ins.costo");
 src=unaVez(src,"var APP_VERSION = '3.1.39';","var APP_VERSION = '3.1.38';");
 src=unaVez(src,'var APP_VERSION_NUM = 30139;','var APP_VERSION_NUM = 30138;');
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.38.txt','utf8'),'sin la ganancia real, el servidor es idéntico a 3.1.38');
 return src;
};

// js/reportes.js: solo puede diferir de 3.1.61 en la sección «Ganancia real» (contenedor, llamada y bloque marcado).
module.exports.reportes=function(src){
 const ini='  /* >>> 3.1.62 ganancia real */',fin='  /* <<< 3.1.62 ganancia real */\n\n';
 const i=src.indexOf(ini),j=src.indexOf(fin);
 assert.ok(i>=0&&j>i,'bloque de ganancia en reportes no encontrado');
 src=src.slice(0,i)+src.slice(j+fin.length);
 src=unaVez(src,"'<div id=\"rp-ganancia\"></div><div id=\"rp-cuerpo\">'","'<div id=\"rp-cuerpo\">'");
 src=unaVez(src,"      gananciaCargar(); /* 3.1.62 */\n",'');
 return src;
};
