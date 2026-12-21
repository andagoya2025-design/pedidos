'use strict';
// 3.1.89 (pantalla): pedido enviado, carrito y botones de ubicación más ordenados. Solo CSS, textos y pantalla; el script (Codigo.gs) NO cambia.
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main 1c7ba73 (pantalla 3.1.88); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "css/modulos.css": [
  [
   ".pestana { min-height: 40px; }\n.pedir-pie small { display: inline-block; max-width: 100%; overflow-wrap: anywhere; }\n/* <<< 3.1.88 */\n\n/* >>> 3.1.89 pedido enviado, carrito y ubicación: más orden y menos alto (solo presentación) */\n.exito-grande { max-width: 560px; margin-left: auto; margin-right: auto; padding: 18px 16px 20px; }\n.exito-grande h2 { font-size: clamp(20px, 5vw, 24px); line-height: 1.25; }\n.exito-grande .numero-pedido { display: inline-block; font-size: clamp(28px, 8vw, 36px); padding: 6px 18px; border-radius: 14px; background: var(--acento-suave); }\n.paso-flujo { display: flex; align-items: flex-start; gap: 12px; text-align: left; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--borde); font-size: 14px; line-height: 1.5; }\n.paso-flujo > span { flex: 0 0 auto; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--acento); color: #fff; font-size: 13px; font-weight: 700; }\n.paso-flujo > div { min-width: 0; overflow-wrap: anywhere; }\n.exito-grande .acciones { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); }\n@media (min-width: 560px) { .exito-grande .acciones { grid-template-columns: repeat(2, minmax(0, 1fr)); } }\n@media (max-width: 559px) {\n  .ubic-opciones { grid-template-columns: minmax(0, 1fr); gap: 8px; }\n  .ubic-op { grid-template-columns: 34px minmax(0, 1fr); grid-template-areas: \"i t\" \"i s\"; align-items: center; justify-items: start; text-align: left; column-gap: 12px; min-height: 60px; padding: 10px 14px; }\n  .ubic-op span { grid-area: i; font-size: 22px; justify-self: center; }\n  .ubic-op b { grid-area: t; }\n  .ubic-op small { grid-area: s; }\n}\n.preenvio-linea { border-radius: 14px; }\n/* <<< 3.1.89 */\n",
   ".pestana { min-height: 40px; }\n.pedir-pie small { display: inline-block; max-width: 100%; overflow-wrap: anywhere; }\n/* <<< 3.1.88 */\n"
  ]
 ],
 "js/config.js": [
  [
   "    origenNegocio: negocio.url ? negocio.origen : (negocio.unica ? 'falta-enlace' : 'fijo'),\n    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.89',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000\n  });\n",
   "    origenNegocio: negocio.url ? negocio.origen : (negocio.unica ? 'falta-enlace' : 'fijo'),\n    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.88',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000\n  });\n"
  ]
 ],
 "sw.js": [
  [
   " * - Nunca guarda datos del negocio: los pedidos van siempre al servidor.\n * ============================================================\n */\nvar VERSION = 'app-3.1.104-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;\n\n",
   " * - Nunca guarda datos del negocio: los pedidos van siempre al servidor.\n * ============================================================\n */\nvar VERSION = 'app-3.1.103-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;\n\n"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3188-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.89 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3188-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.88 → 3.1.87
};
