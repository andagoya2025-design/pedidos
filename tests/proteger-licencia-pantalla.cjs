'use strict';
// 3.1.77 (pantalla): LICENCIA AL USAR (pedido del dueño de IASYN, 07/12/2026). Archivo NUEVO js/licencia.js (pregunta a la
// tienda IASYN la licencia de ESTE negocio por su /exec; pausa o avisa) + UNA línea <script> en index, caja, driver y pedir
// + su lugar en la lista del ayudante (sw.js). Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de
// main f8ddbe1 (pantalla 3.1.76); después sigue la cadena (3.1.76/3.1.75 → 3.1.74 → …).
const assert=require('node:assert/strict');
const L=r=>'\n  <script src="js/licencia.js" data-rol="'+r+'" data-producto="MiPedido"></script>';
const BLOQUES={
 "index.html":[[L('negocio'),'']],
 "caja.html":[[L('negocio'),'']],
 "driver.html":[[L('negocio'),'']],
 "pedir.html":[[L('publico'),'']],
 "sw.js":[["  'js/licencia.js',\n",'']]
};
module.exports.NUEVOS=['js/licencia.js'].concat(require('./proteger-comprobantes-pantalla.cjs').NUEVOS); // 3.1.79: + js/comprobante.js
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 contenido=require('./proteger-enlaces-negocio-pantalla.cjs').revertir(archivo,contenido); // 3.1.78: primero los enlaces con el negocio
 if(!BLOQUES[archivo])return contenido;
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.77 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t;
};
