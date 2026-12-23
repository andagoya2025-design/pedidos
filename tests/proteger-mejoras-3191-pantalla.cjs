'use strict';
// 3.1.91 (pantalla): cliente premium: etiqueta Cloud, iconos en lugar de emoji, sin flechas en botones, letra de 13 px y toques de 44 px. El script (Codigo.gs) NO cambia.
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main 328433e (pantalla 3.1.90); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "css/modulos.css": [
  [
   "/* <<< 3.1.90 */\n\n/* >>> 3.1.91 cliente premium: letra de 13 px o más y toques de 44 px o más (solo presentación) */\n.pasos li, .pasos li span, .pasos-ayuda { font-size: 13px; }\n.pedir-pie small, .pedir-pie small * { font-size: 13px; }\n.item-sub, .campo small, .campo .ayuda, .tipo-op small, .plato small, .plato .sub, .plato-pie small, .precio-sub, .precio small { font-size: 13px; }\n.pestana { min-height: 44px; }\n.btn.chico, .btn.secundario.chico, .btn-agregar { min-height: 44px; }\n.cant-mas, .cant-menos, .cantidad button, .cant button { min-width: 44px; min-height: 44px; }\n.pedir-app #pwa-version, .pedir-app .pedir-pie small, .pedir-pie #pwa-version { font-size: 13px; }\n.chip-etiqueta, .preenvio-extra-precio small, .preenvio-precio-principal small, .preenvio-subtotal-tarjeta, .preenvio-subtotal-tarjeta * { font-size: 13px; }\n@media (max-width: 340px) { .pedir-app .preenvio-carrito-acceso .btn, .pedir-app .preenvio-carrito-label, .pedir-app .preenvio-carrito-acceso .btn * { font-size: 13px; } }\n.contador button, .sug-b { min-width: 44px; min-height: 44px; }\n.pedir-app .preenvio-precio-principal small, .pedir-app .preenvio-precio-principal small * { font-size: 13px; }\n/* <<< 3.1.91 */\n",
   "/* <<< 3.1.90 */\n"
  ]
 ],
 "js/config.js": [
  [
   "    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.91',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n",
   "    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.90',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n"
  ]
 ],
 "js/pedir.js": [
  [
   "      var vp = document.getElementById('pwa-version');\n      if (vp && v && vp.textContent.indexOf('Cloud') < 0) vp.textContent += ' · Cloud ' + String(v).slice(0, 12);\n    } catch (e) { /* solo informativo */ }\n",
   "      var vp = document.getElementById('pwa-version');\n      if (vp && v && vp.textContent.indexOf('Script') < 0) vp.textContent += ' · Script ' + String(v).slice(0, 12);\n    } catch (e) { /* solo informativo */ }\n"
  ],
  [
   "    var b = $('#btn-ver-pedido');\n    b.innerHTML = '<span class=\"cant\">' + n + '</span> Continuar <span class=\"barra-total\">' + UI.esc(UI.dinero(subtotal())) + '</span>';\n    if (saltar) { b.classList.remove('saltito'); void b.offsetWidth; b.classList.add('saltito'); }\n",
   "    var b = $('#btn-ver-pedido');\n    b.innerHTML = '<span class=\"cant\">' + n + '</span> Continuar <span class=\"barra-total\">' + UI.esc(UI.dinero(subtotal())) + ' →</span>';\n    if (saltar) { b.classList.remove('saltito'); void b.offsetWidth; b.classList.add('saltito'); }\n"
  ],
  [
   "      selectorTelefono(cli) + '</div>' +\n      '<div class=\"acciones-paso\"><button class=\"btn secundario\" type=\"button\" id=\"btn-atras\">Volver a platos</button><button class=\"btn\" type=\"submit\">Continuar</button></div>' + botonVaciarCheckoutPreenvio() +\n      '</form>';\n",
   "      selectorTelefono(cli) + '</div>' +\n      '<div class=\"acciones-paso\"><button class=\"btn secundario\" type=\"button\" id=\"btn-atras\">← Platos</button><button class=\"btn\" type=\"submit\">Continuar →</button></div>' + botonVaciarCheckoutPreenvio() +\n      '</form>';\n"
  ]
 ],
 "js/ui.js": [
  [
   "    llama: '<path d=\"M12 21c-3.500 0-6-2.400-6-5.800 0-2.600 1.600-4.200 3-5.700 1-1.100 1.600-2.400 1.400-4.500 2.900 1.200 5.100 3.700 5.300 6.400.8-.6 1.200-1.500 1.300-2.500 1.600 1.500 2 3.300 2 4.800 0 3.200-3 7.300-7 7.300z\"/>',\n    hoja: '<path d=\"M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19c2-5 5-8 9-10\"/>',\n    vaso: '<path d=\"M6 4h12l-1.500 16h-9zM7 9h10\"/>',\n    cerrar: '<path d=\"M6 6l12 12M18 6 6 18\"/>',\n",
   "    llama: '<path d=\"M12 21c-3.500 0-6-2.400-6-5.800 0-2.600 1.600-4.200 3-5.700 1-1.100 1.600-2.400 1.400-4.500 2.900 1.200 5.100 3.700 5.300 6.400.8-.6 1.200-1.500 1.300-2.500 1.600 1.500 2 3.300 2 4.800 0 3.200-3 7.300-7 7.300z\"/>',\n    cerrar: '<path d=\"M6 6l12 12M18 6 6 18\"/>',\n"
  ],
  [
   "    '🔁': 'girar', '📎': 'clip', '💾': 'descargar', '🏷': 'etiqueta', '💡': 'bombilla', '🗺': 'mapa', '🎁': 'regalo', '✏': 'lapiz', '🌙': 'luna', '⚡': 'rayo',\n    '🔥': 'llama', '📞': 'telefono', '📸': 'camara', '🏦': 'banco', '📲': 'telefono', '⭐': 'estrella',\n    /* 3.1.91 */ '📷': 'camara', '🌱': 'hoja', '🥤': 'vaso', '👇': '', '🙌': '', '🙋': '' };\n  var MAPA_ICO = {}, k0;\n",
   "    '🔁': 'girar', '📎': 'clip', '💾': 'descargar', '🏷': 'etiqueta', '💡': 'bombilla', '🗺': 'mapa', '🎁': 'regalo', '✏': 'lapiz', '🌙': 'luna', '⚡': 'rayo',\n    '🔥': 'llama', '📞': 'telefono', '📸': 'camara', '🏦': 'banco', '📲': 'telefono', '⭐': 'estrella' };\n  var MAPA_ICO = {}, k0;\n"
  ],
  [
   "      sp.className = 'ico-e'; sp.setAttribute('aria-hidden', 'true');\n      if (MAPA_ICO[m[1]]) { sp.innerHTML = UI.ico(MAPA_ICO[m[1]], 18); frag.appendChild(sp); }\n      ult = m.index + m[0].length;\n",
   "      sp.className = 'ico-e'; sp.setAttribute('aria-hidden', 'true');\n      sp.innerHTML = UI.ico(MAPA_ICO[m[1]], 18);\n      frag.appendChild(sp);\n      ult = m.index + m[0].length;\n"
  ]
 ],
 "sw.js": [
  [
   " */\nvar VERSION = 'app-3.1.106-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\n",
   " */\nvar VERSION = 'app-3.1.105-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\n"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3190-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.91 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3190-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.90 → 3.1.89
};
