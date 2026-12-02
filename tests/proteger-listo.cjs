'use strict';
// 3.1.69 (script 3.1.41): servidor/Codigo.gs solo puede diferir de 3.1.40 en «Listo para retirar» (retiro/mesa):
// (1) la columna nueva `listo` de Pedidos, (2) la acción pedidoListo y su función marcada, (3) el campo `listo` que ve el cliente
// y (4) las versiones. Se revierte ese cambio exacto y el resultado debe ser idéntico al TXT 3.1.40 (y de ahí hacia atrás por proteger-ideal).
const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports.servidor=function(src){
 src=require('./proteger-gps-limites.cjs').servidor(src);
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.41.txt','utf8'),'TXT 3.1.41 idéntico a Codigo.gs');
 const ini='/* >>> 3.1.41 listo para retirar */',fin='/* <<< 3.1.41 listo para retirar */\n\n';
 const i=src.indexOf(ini),j=src.indexOf(fin);
 assert.ok(i>=0&&j>i&&src.split(ini).length===2,'bloque «listo para retirar» no encontrado');
 src=src.slice(0,i)+src.slice(j+fin.length);
 for(const [nuevo,viejo] of [["var APP_VERSION = '3.1.41';", "var APP_VERSION = '3.1.40';"], ["var APP_VERSION_NUM = 30141;", "var APP_VERSION_NUM = 30140;"], ["['anulado_por', 't'], ['propina_pago_json','t'],\n    /* 3.1.41 */ ['listo', 'd']],", "['anulado_por', 't'], ['propina_pago_json','t']],"], ["  pedidoListo:        { tipo: 'sesion',  roles: ['dueno', 'cajero'], fn: accionPedidoListo_ }, // 3.1.41\n", ""], ["entregado: iso_(p.entregado), listo: iso_(p.listo), /* 3.1.41 */ hora_estimada: iso_(p.hora_estimada), total: redondear_(p.total),", "entregado: iso_(p.entregado), hora_estimada: iso_(p.hora_estimada), total: redondear_(p.total),"]]){assert.equal(src.split(nuevo).length,2,'cambio esperado una sola vez: '+nuevo.slice(0,60));src=src.replace(nuevo,()=>viejo);}
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.40.txt','utf8'),'fuera de «listo para retirar» el servidor es idéntico a 3.1.40');
 return src;
};

// 3.1.69: en js/pedidos.js y js/pedir.js «Listo para retirar» solo agrega bloques marcados (/* >>> … */ … /* <<< … */); se quitan todos
// (cantidad exacta) y, en pedir.js, se restaura la única condición modificada. Se aplica ANTES de los demás transformadores.
function sinBloques(src,cuantos){
 const re=/^[ \t]*\/\* >>> 3\.1\.69 listo para retirar[^\n]*\n[\s\S]*?^[ \t]*\/\* <<< 3\.1\.69 listo para retirar \*\/\n/gm;
 assert.equal((src.match(re)||[]).length,cuantos,'bloques «listo para retirar» esperados: '+cuantos);
 return src.replace(re,'');
}
module.exports.pedidos=src=>sinBloques(src,3);
module.exports.pedir=src=>{
 src=sinBloques(src,2);
 const nuevo="(r.estado !== 'Entregado' && !listoYa ? '<p class=\"item-sub\"",viejo="(r.estado !== 'Entregado' ? '<p class=\"item-sub\"";
 assert.equal(src.split(nuevo).length,2,'condición esperada una sola vez');
 return src.replace(nuevo,()=>viejo);
};
