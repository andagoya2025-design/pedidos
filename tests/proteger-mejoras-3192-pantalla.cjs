'use strict';
// 3.1.92 (pantalla): panel, cajero y motorizado premium: iconos en lugar de emoji, letra de 13 px (12 px en insignias) y toques de 44 px. Solo presentación. El script (Codigo.gs) NO cambia.
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de la candidata 3.1.91 (50ade21); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "css/modulos.css": [
  [
   "/* <<< 3.1.91 */\n\n/* >>> 3.1.92 panel, cajero y motorizado: letra de 13 px o más (12 px solo en insignias) y toques de 44 px o más (solo presentación) */\n.marca-sub, .campo .ayuda, .reloj, .tabla th, .pasos li, .pasos li span, .tipo-op small, .ubic-op small, .mapa-ayuda, .seg-linea span, .compartir-op, .entrega-grid .btn,\n.tarjeta-moto small, .resumen-mini span, .datos-grid span, .rk-dato span, .rk-dato small, .ganancia span, .insumo-stock span, .cb-cabeza small, .ux-comparacion-totales small,\n.banco-admin-sub, .mip-premium-admin #contenido .modulo p, .mp-cabeza, .mp-tit, .mp-version, #pwa-version, .ventana .acciones .vt-grupo, .mip-premium-admin .elite-config-secciones small,\n.mip-premium-admin .elite-config-secciones small *, .elite-contexto span, .mip-premium-admin .elite-catalogo-resumen span, .mapa-error:not([hidden]), .qr-enlace, .eje-hora, .mapa-credito, .banco-admin-oculta,\n.ux-sustitucion-premium .ux-premium-solicitud small, .ux-sustitucion-premium .ux-premium-toolbar, .ux-sustitucion-premium .ux-cambio-nombre small, .ux-sustitucion-premium .ux-cambio-extras label,\n.ux-sustitucion-premium [data-variante], .ux-sustitucion-premium .ux-premium-nota { font-size: 13px !important; }\n.nav-btn, :is(.mip-premium-admin,.mip-premium-driver) #app .nav-btn { font-size: 13px !important; letter-spacing: -.01em; }\n.chip-estado, .chip-tipo, .chip-nuevo, .sello, .etiqueta, .elite-kicker, .mip-avisos span, .mip-premium-admin .elite-plato-etiquetas .etiqueta { font-size: 12px !important; }\ndetails summary, details.otras-fechas summary, .mis-pedidos summary { min-height: 44px; }\n.btn-enlace-clientes small, .btn-enlace-clientes small * { font-size: 13px !important; }\n.btn.chico, .btn.secundario.chico, .pestana { min-height: 44px; }\nlabel:has(> #fav-activo) { min-height: 44px; }\n#fav-activo { width: 22px; height: 22px; }\n/* <<< 3.1.92 */\n",
   "/* <<< 3.1.91 */\n"
  ]
 ],
 "js/ui.js": [
  [
   "    '🔁': 'girar', '📎': 'clip', '💾': 'descargar', '🏷': 'etiqueta', '💡': 'bombilla', '🗺': 'mapa', '🎁': 'regalo', '✏': 'lapiz', '🌙': 'luna', '⚡': 'rayo',\n    '🔥': 'llama', '📞': 'telefono', '📸': 'camara', '🏦': 'banco', '📲': 'telefono', '⭐': 'estrella',\n    /* 3.1.91 */ '📷': 'camara', '🌱': 'hoja', '🥤': 'vaso', '👇': '', '🙌': '', '🙋': '',\n    /* 3.1.92 */ '📱': 'pantalla', '🗂': 'bitacora', '🎟': 'etiqueta', '🔗': 'enlace', '✨': 'estrella', '📅': 'reloj', '💳': 'dinero', '🛍': 'tienda', '🚪': 'volver', '👨\\u200d🍳': 'platos' };\n  var MAPA_ICO = {}, k0;\n  for (k0 in EMOJI_A_ICONO) MAPA_ICO[k0] = EMOJI_A_ICONO[k0];",
   "    '🔁': 'girar', '📎': 'clip', '💾': 'descargar', '🏷': 'etiqueta', '💡': 'bombilla', '🗺': 'mapa', '🎁': 'regalo', '✏': 'lapiz', '🌙': 'luna', '⚡': 'rayo',\n    '🔥': 'llama', '📞': 'telefono', '📸': 'camara', '🏦': 'banco', '📲': 'telefono', '⭐': 'estrella',\n    /* 3.1.91 */ '📷': 'camara', '🌱': 'hoja', '🥤': 'vaso', '👇': '', '🙌': '', '🙋': '' };\n  var MAPA_ICO = {}, k0;\n  for (k0 in EMOJI_A_ICONO) MAPA_ICO[k0] = EMOJI_A_ICONO[k0];"
  ]
 ],
 "js/config.js": [
  [
   "    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.92',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000",
   "    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.91',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000"
  ]
 ],
 "sw.js": [
  [
   " * ============================================================\n */\nvar VERSION = 'app-3.1.107-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;",
   " * ============================================================\n */\nvar VERSION = 'app-3.1.106-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3191-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.92 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3191-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.91 → 3.1.90
};
