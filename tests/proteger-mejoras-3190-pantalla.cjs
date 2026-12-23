'use strict';
// 3.1.90 (pantalla): menú al instante (guardado 12 h), versión del script visible, sello de éxito sin emoji, conexión anticipada, letra sin bloquear, campo de transacción. El script (Codigo.gs) NO cambia.
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main 102a0b1 (pantalla 3.1.89); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "css/modulos.css": [
  [
   "/* <<< 3.1.89 */\n\n/* >>> 3.1.90 sello de «pedido enviado» (icono en lugar de emoji) <<< */\n.exito-grande .exito-sello { display: grid; place-items: center; width: 64px; height: 64px; margin: 0 auto 6px; border-radius: 50%; background: #e7f5ec; color: #1f7a45; font-size: 0; }\n.exito-grande .exito-sello svg { width: 34px; height: 34px; }\n.cmp-ref::placeholder { text-overflow: ellipsis; }\n/* <<< 3.1.90 */\n",
   "/* <<< 3.1.89 */\n"
  ]
 ],
 "js/comprobante.js": [
  [
   "      '<div class=\"cmp-priv\">🔒 Solo el restaurante la ve. Puedes tapar tu número de cuenta; deja visibles el monto y la fecha.</div>' +\n      '<input class=\"cmp-ref\" type=\"text\" inputmode=\"numeric\" maxlength=\"40\" placeholder=\"N.º de transacción (opcional)\" data-cmp-ref value=\"' + esc(e.ref || '') + '\" aria-label=\"Número de transacción, opcional\">' +\n      '<button type=\"button\" class=\"cmp-enviar\" data-cmp-enviar disabled>Enviar comprobante</button>' +\n",
   "      '<div class=\"cmp-priv\">🔒 Solo el restaurante la ve. Puedes tapar tu número de cuenta; deja visibles el monto y la fecha.</div>' +\n      '<input class=\"cmp-ref\" type=\"text\" inputmode=\"numeric\" maxlength=\"40\" placeholder=\"Número de transacción (opcional)\" data-cmp-ref value=\"' + esc(e.ref || '') + '\" aria-label=\"Número de transacción, opcional\">' +\n      '<button type=\"button\" class=\"cmp-enviar\" data-cmp-enviar disabled>Enviar comprobante</button>' +\n"
  ]
 ],
 "js/config.js": [
  [
   "    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.90',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n",
   "    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.89',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n"
  ]
 ],
 "js/datos.js": [
  [
   "    if (typeof json.version_num === 'number') scriptViejo = json.version_num < cfg.versionScriptMinima;\n    if (json.version) { try { global.__scriptVersion = String(json.version); } catch (e) { /* solo informativo */ } } /* 3.1.90 */\n    /* >>> 3.1.79 versión del script para la línea «Pantalla · Cloud» */\n",
   "    if (typeof json.version_num === 'number') scriptViejo = json.version_num < cfg.versionScriptMinima;\n    /* >>> 3.1.79 versión del script para la línea «Pantalla · Cloud» */\n"
  ]
 ],
 "js/pedir.js": [
  [
   "    if (!global.APP_CONFIG.configurada) return bloqueo('Muy pronto', 'Este negocio aún está preparando sus pedidos en línea.');\n    /* >>> 3.1.90 menú al instante: si hay un menú guardado reciente se pinta ya y se actualiza detrás (el precio final siempre lo fija el servidor) */\n    var menuDeCache = leerMenuCache();\n    if (menuDeCache) M = menuDeCache;\n    /* <<< 3.1.90 */\n    try {\n",
   "    if (!global.APP_CONFIG.configurada) return bloqueo('Muy pronto', 'Este negocio aún está preparando sus pedidos en línea.');\n    try {\n"
  ],
  [
   "    try {\n      if (!menuDeCache) M = await DATOS.pedir('menuPublico', {});\n    } catch (err) {\n",
   "    try {\n      M = await DATOS.pedir('menuPublico', {});\n    } catch (err) {\n"
  ],
  [
   "    }\n    if (!menuDeCache && M && M.platos) guardarMenuCache(M);\n    var c = cfg();\n",
   "    }\n    var c = cfg();\n"
  ],
  [
   "    /* >>> 3.1.88 versión del script junto a la de la pantalla (ya viene en cada respuesta: sin llamadas nuevas) */\n    pintarVersionScript();\n    /* <<< 3.1.88 */\n",
   "    /* >>> 3.1.88 versión del script junto a la de la pantalla (ya viene en cada respuesta: sin llamadas nuevas) */\n    try { var vp = document.getElementById('pwa-version'); if (vp && M && M.version && vp.textContent.indexOf('Script') < 0) vp.textContent += ' · Script ' + String(M.version).slice(0, 12); } catch (e) { /* solo informativo */ }\n    /* <<< 3.1.88 */\n"
  ],
  [
   "    if (localId) pintarMenu(); else pintarLocales();\n    if (menuDeCache) revalidarMenu(menuDeCache);\n  }\n",
   "    if (localId) pintarMenu(); else pintarLocales();\n  }\n"
  ],
  [
   "  }\n\n  /* >>> 3.1.90 menú guardado en el teléfono (solo datos públicos del menú, máximo 12 h) */\n  function claveMenuCache() { return 'mp-menu-1' + ((global.APP_CONFIG && global.APP_CONFIG.memoria) || ''); }\n  function leerMenuCache() {\n    try {\n      var r = JSON.parse(global.localStorage.getItem(claveMenuCache()) || 'null');\n      if (r && r.m && r.m.platos && r.m.config && Date.now() - r.t < 12 * 3600 * 1000) return r.m;\n    } catch (e) { /* sin almacenamiento: se pide al servidor */ }\n    return null;\n  }\n  function guardarMenuCache(m) { try { global.localStorage.setItem(claveMenuCache(), JSON.stringify({ t: Date.now(), m: m })); } catch (e) { /* lleno o bloqueado */ } }\n  function pintarVersionScript() {\n    try {\n      var v = (M && M.version) || global.__scriptVersion || '';\n      var vp = document.getElementById('pwa-version');\n      if (vp && v && vp.textContent.indexOf('Script') < 0) vp.textContent += ' · Script ' + String(v).slice(0, 12);\n    } catch (e) { /* solo informativo */ }\n  }\n  async function revalidarMenu(anterior) {\n    try {\n      var fresco = await DATOS.pedir('menuPublico', {}, { sinReintento: true });\n      if (!fresco || !fresco.platos) return;\n      guardarMenuCache(fresco);\n      pintarVersionScript();\n      if (JSON.stringify(fresco) === JSON.stringify(anterior)) return;\n      M = fresco;\n      var cc = cfg();\n      if ((cc.licencia && cc.licencia.estado !== 'activa') || !localesConMenu().length) { global.location.reload(); return; }\n      marcarAgotados();\n      if (!document.querySelector('.velo') && paso === 1 && localId) pintarMenu();\n    } catch (e) { /* se queda con el menú guardado; al enviar el servidor valida todo */ }\n  }\n  /* <<< 3.1.90 */\n\n",
   "  }\n\n"
  ],
  [
   "    var qrPedido = UI.qrUrl(UI.enlaceApp() + '#pedidos?ver=' + encodeURIComponent(p.numero), 360);\n    cuerpo().innerHTML = '<div class=\"tarjeta exito-grande\" data-exito-vigente style=\"margin-top:6px\"><div class=\"ico confeti exito-sello\">' + UI.ico('check', 34) + '</div>' +\n      '<h2 style=\"margin:4px 0\">¡Pedido enviado al restaurante!</h2><p class=\"subtitulo\" style=\"margin-bottom:6px\">Tu número es</p>' +\n",
   "    var qrPedido = UI.qrUrl(UI.enlaceApp() + '#pedidos?ver=' + encodeURIComponent(p.numero), 360);\n    cuerpo().innerHTML = '<div class=\"tarjeta exito-grande\" data-exito-vigente style=\"margin-top:6px\"><div class=\"ico confeti\">🎉</div>' +\n      '<h2 style=\"margin:4px 0\">¡Pedido enviado al restaurante!</h2><p class=\"subtitulo\" style=\"margin-bottom:6px\">Tu número es</p>' +\n"
  ]
 ],
 "pedir.html": [
  [
   "  <link rel=\"apple-touch-icon\" href=\"iconos/icono-180.png\">\n  <link rel=\"preconnect\" href=\"https://script.google.com\">\n  <link rel=\"preconnect\" href=\"https://script.googleusercontent.com\" crossorigin>\n  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n",
   "  <link rel=\"apple-touch-icon\" href=\"iconos/icono-180.png\">\n  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n"
  ],
  [
   "  <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n  <link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap\" media=\"print\" onload=\"this.media='all'\">\n  <noscript><link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap\"></noscript>\n  <link rel=\"stylesheet\" href=\"css/app.css\">\n",
   "  <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n  <link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap\">\n  <link rel=\"stylesheet\" href=\"css/app.css\">\n"
  ]
 ],
 "sw.js": [
  [
   " */\nvar VERSION = 'app-3.1.105-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\n",
   " */\nvar VERSION = 'app-3.1.104-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\n"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3189-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.90 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3189-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.89 → 3.1.88
};
