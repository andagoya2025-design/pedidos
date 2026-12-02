'use strict';
// 3.1.63 (script 3.1.40): servidor/Codigo.gs solo puede diferir de 3.1.39 en (1) las 3 columnas nuevas de insumos (ideal, costo_anterior, costo_cambio),
// (2) guardar/mostrar la cantidad ideal y recordar el costo anterior al cambiar el costo, (3) el bloque marcado de alertas de precio y (4) las versiones.
// Se revierte ese cambio exacto y el resultado debe ser idéntico al TXT 3.1.39 (y de ahí hacia atrás por proteger-ganancia).
const assert=require('node:assert/strict'),fs=require('node:fs');
function unaVez(src,a,b){assert.equal(src.split(a).length,2,'cambio esperado una sola vez: '+a.slice(0,70));return src.replace(a,()=>b);}
module.exports.servidor=function(src){
 src=require('./proteger-listo.cjs').servidor(src);
 const ini='/* >>> 3.1.63 alertas de precio */',fin='/* <<< 3.1.63 alertas de precio */\n\n';
 const i=src.indexOf(ini),j=src.indexOf(fin);
 assert.ok(i>=0&&j>i,'bloque de alertas de precio no encontrado');
 assert.equal(src.split(ini).length,2);
 src=src.slice(0,i)+src.slice(j+fin.length);
 src=unaVez(src,"    alertas_precio: alertasPrecio_(cfg, local, insumos, recetas), // 3.1.40\n",'');
 src=unaVez(src,"    /* 3.1.3 */ ['costo', 'm'], ['proveedor', 't'], ['proveedor_tel', 't'],\n    /* 3.1.40 */ ['ideal', 'n'], ['costo_anterior', 'm'], ['costo_cambio', 'd']],\n  movimientos_inventario:","    /* 3.1.3 */ ['costo', 'm'], ['proveedor', 't'], ['proveedor_tel', 't']],\n  movimientos_inventario:");
 src=unaVez(src,"proveedor: String(i.proveedor || ''), proveedor_tel: String(i.proveedor_tel || ''), // 3.1.3\n    ideal: i.ideal === '' || i.ideal == null ? '' : numero_(i.ideal), costo_anterior: i.costo_anterior === '' || i.costo_anterior == null ? '' : redondear_(i.costo_anterior), costo_cambio: i.costo_cambio instanceof Date ? i.costo_cambio.toISOString() : '' }; // 3.1.40","proveedor: String(i.proveedor || ''), proveedor_tel: String(i.proveedor_tel || '') }; // 3.1.3");
 src=unaVez(src,"  /* 3.1.40: cantidad ideal de compra (opcional; vacío o 0 = usar el factor de la lista de compras) */\n  var ideal = data.ideal === '' || data.ideal == null || Number(data.ideal) === 0 ? '' : cantidadInventario_(data.ideal, false);\n  if (ideal !== '' && !(ideal > 0)) throw fallo_('Cantidad ideal no válida.');\n  if (ideal !== '' && !(ideal > minimo)) throw fallo_('La cantidad ideal debe ser mayor que el mínimo.');\n",'');
 src=unaVez(src,"      var cambiosInsumo = { nombre: nombre, unidad: unidad, minimo: minimo, activo: data.activo !== false, costo: costo, proveedor: proveedor, proveedor_tel: provTel, ideal: ideal };\n      /* 3.1.40: si el costo cambia, se recuerda el anterior y la fecha (alerta de precio en Reportes) */\n      if (costo !== '' && actual.costo !== '' && actual.costo != null && redondear_(costo) !== redondear_(actual.costo)) { cambiosInsumo.costo_anterior = redondear_(actual.costo); cambiosInsumo.costo_cambio = new Date().toISOString(); }\n      if (actualizarCampos_('insumos', actual._fila, actual, cambiosInsumo)) {","      if (actualizarCampos_('insumos', actual._fila, actual, { nombre: nombre, unidad: unidad, minimo: minimo, activo: data.activo !== false, costo: costo, proveedor: proveedor, proveedor_tel: provTel })) {");
 src=unaVez(src,"ahora, costo, proveedor, provTel, ideal];","ahora, costo, proveedor, provTel];");
 src=unaVez(src,"var APP_VERSION = '3.1.40';","var APP_VERSION = '3.1.39';");
 src=unaVez(src,'var APP_VERSION_NUM = 30140;','var APP_VERSION_NUM = 30139;');
 assert.equal(src,fs.readFileSync('servidor/Codigo_MiPedido_3.1.39.txt','utf8'),'sin ideal/precios, el servidor es idéntico a 3.1.39');
 return require('./proteger-ganancia.cjs').servidor(src);
};
