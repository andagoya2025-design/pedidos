'use strict';
// 3.1.85 (pantalla): REVISIÓN DE DISEÑO (skill frontend-design, 18/12/2026): quitar lo que sobra, solo estilo y textos de etiquetas.
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main d53fd20 (pantalla 3.1.84); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "css/modulos.css": [
  [
   "}\n/* <<< 3.1.82 */\n\n/* >>> 3.1.85 diseño: quitar lo que sobra (capa aditiva, solo estilo) */\n.mp-tit { font-size: 13px; letter-spacing: .02em; }\n.mp-resumen [data-accion=\"verificar\"] { white-space: nowrap; }\n@media (min-width: 1100px) { .mp-cabeza, .mp-resumen { grid-template-columns: 128px 150px minmax(0,1.2fr) minmax(0,1.3fr) 84px minmax(156px,172px) 128px; } }\n.mp-sello.neutro { background: transparent; padding-left: 0; padding-right: 4px; color: var(--texto-2); font-weight: 600; }\n.privacidad .tarjeta a:not(.btn) { color: var(--primario, #C2410C); font-weight: 600; }\n.pedir-pie small { font-size: 12.5px; }\n/* #67 chips de pago alineados a la izquierda, justo debajo del título «Pago» (antes la columna los centraba) */\n@media (min-width: 1100px) { .mp-pago { flex-wrap: nowrap; align-content: flex-start; align-items: flex-start; } }\n/* #68 letras del detalle sin separación exagerada */\n.mp-tit { letter-spacing: .01em; word-spacing: .04em; font-weight: 700; }\n/* #70 botones de la fila del mismo alto */\n.mp-flecha-btn { min-height: 44px; }\n/* <<< 3.1.85 */\n",
   "}\n/* <<< 3.1.82 */\n"
  ]
 ],
 "js/config.js": [
  [
   "    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.85',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000\n",
   "    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.84',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000\n"
  ]
 ],
 "js/pedidos.js": [
  [
   "    }\n    var detalle = abierto ? '<div class=\"mp-detalle\">' +\n      '<div class=\"mp-col\"><div class=\"mp-tit\">Lo que pidió</div>' +\n        '<ul class=\"pedido-items\">' + (p.detalle || []).map(function (d) { return '<li><b>' + d.cantidad + '×</b> ' + UI.esc(d.nombre) + (d.extras ? ' <span class=\"pedido-linea\">(' + UI.esc(d.extras) + ')</span>' : '') + '</li>'; }).join('') + '</ul>' +\n        (p.propina ? '<div class=\"mp-dato\"><span>Propina</span><b>' + UI.dinero(p.propina) + '</b></div>' : '') + (p.calificacion ? '<div class=\"mp-sub\">' + '★'.repeat(p.calificacion) + '</div>' : '') +\n",
   "    }\n    var detalle = abierto ? '<div class=\"mp-detalle\">' +\n      '<div class=\"mp-col\"><div class=\"mp-tit\">LO QUE PIDIÓ</div>' +\n        '<ul class=\"pedido-items\">' + (p.detalle || []).map(function (d) { return '<li><b>' + d.cantidad + '×</b> ' + UI.esc(d.nombre) + (d.extras ? ' <span class=\"pedido-linea\">(' + UI.esc(d.extras) + ')</span>' : '') + '</li>'; }).join('') + '</ul>' +\n        (p.propina ? '<div class=\"mp-dato\"><span>Propina</span><b>' + UI.dinero(p.propina) + '</b></div>' : '') + (p.calificacion ? '<div class=\"mp-sub\">' + '★'.repeat(p.calificacion) + '</div>' : '') +\n"
  ]
 ],
 "pedir.html": [
  [
   "      <div class=\"lista\" aria-busy=\"true\"><div class=\"esqueleto\" style=\"min-height:220px\"></div><div class=\"esqueleto\" style=\"min-height:220px\"></div></div>\n    </main>\n    <footer class=\"pedir-pie\"><div style=\"margin-bottom:12px\"><button type=\"button\" class=\"btn secundario chico\" id=\"instalar-pwa\" hidden style=\"margin:8px auto\">Instalar MiPedido</button></div><div style=\"margin:8px 0\"><small id=\"pwa-version\"></small> · <button type=\"button\" class=\"enlace\" id=\"pwa-actualizar\">Buscar actualización</button><p id=\"pwa-estado\" role=\"status\"></p></div><button class=\"enlace\" type=\"button\" id=\"pie-politicas\">Cómo funciona tu pedido</button> · <a href=\"privacidad.html\" target=\"_blank\" rel=\"noopener\">Privacidad</a></footer>\n  </div>\n  <div class=\"barra-pedido\" id=\"barra-pedido\" hidden>\n",
   "      <div class=\"lista\" aria-busy=\"true\"><div class=\"esqueleto\" style=\"min-height:220px\"></div><div class=\"esqueleto\" style=\"min-height:220px\"></div></div>\n    </main>\n    <footer class=\"pedir-pie\"><div style=\"margin-bottom:12px\"><button type=\"button\" class=\"btn secundario chico\" id=\"instalar-pwa\" hidden style=\"margin:8px auto\">Instalar MiPedido</button></div><div style=\"margin:8px 0\"><small id=\"pwa-version\"></small> · <button type=\"button\" class=\"enlace\" id=\"pwa-actualizar\">Buscar actualización</button><p id=\"pwa-estado\" role=\"status\"></p></div><button class=\"enlace\" type=\"button\" id=\"pie-politicas\">📋 Cómo funciona tu pedido</button> · <a href=\"privacidad.html\" target=\"_blank\" rel=\"noopener\">🔒 Privacidad</a></footer>\n  </div>\n  <div class=\"barra-pedido\" id=\"barra-pedido\" hidden>\n"
  ]
 ],
 "politicas.html": [
  [
   "  <main class=\"privacidad\">\n    <a class=\"btn secundario chico\" href=\"pedir.html\">← Volver al pedido</a>\n    <h1>Cómo funciona tu pedido</h1>\n    <p class=\"subtitulo\" id=\"pv-negocio\">Cargando…</p>\n    <section class=\"tarjeta politicas-lista\" id=\"pl-lista\" aria-busy=\"true\"></section>\n",
   "  <main class=\"privacidad\">\n    <a class=\"btn secundario chico\" href=\"pedir.html\">← Volver al pedido</a>\n    <h1>📋 Cómo funciona tu pedido</h1>\n    <p class=\"subtitulo\" id=\"pv-negocio\">Cargando…</p>\n    <section class=\"tarjeta politicas-lista\" id=\"pl-lista\" aria-busy=\"true\"></section>\n"
  ],
  [
   "      <p>Un pedido enviado ya no se edita en la página. Escríbenos por WhatsApp con tu número de pedido y te ayudamos.</p>\n      <p id=\"pv-contacto\"></p>\n      <p><a href=\"privacidad.html\">Aviso de privacidad</a></p>\n    </section>\n  </main>\n",
   "      <p>Un pedido enviado ya no se edita en la página. Escríbenos por WhatsApp con tu número de pedido y te ayudamos.</p>\n      <p id=\"pv-contacto\"></p>\n      <p><a href=\"privacidad.html\">🔒 Aviso de privacidad</a></p>\n    </section>\n  </main>\n"
  ]
 ],
 "privacidad.html": [
  [
   "  <main class=\"privacidad\">\n    <a class=\"btn secundario chico\" href=\"pedir.html\">← Volver al pedido</a>\n    <h1>Aviso de privacidad</h1>\n    <p class=\"subtitulo\" id=\"pv-negocio\">Cargando…</p>\n    <div id=\"pv-propio\" hidden class=\"tarjeta\"></div>\n",
   "  <main class=\"privacidad\">\n    <a class=\"btn secundario chico\" href=\"pedir.html\">← Volver al pedido</a>\n    <h1>🔒 Aviso de privacidad</h1>\n    <p class=\"subtitulo\" id=\"pv-negocio\">Cargando…</p>\n    <div id=\"pv-propio\" hidden class=\"tarjeta\"></div>\n"
  ],
  [
   "      <p>Según la Ley Orgánica de Protección de Datos Personales del Ecuador puedes pedir ver, corregir o <b>eliminar</b> tus datos, y oponerte a recibir promociones. Escríbenos por WhatsApp y lo hacemos sin costo.</p>\n      <p id=\"pv-contacto\"></p>\n      <p><a href=\"politicas.html\">Cómo funciona tu pedido (pagos, cambios y entrega)</a></p>\n    </section>\n  </main>\n",
   "      <p>Según la Ley Orgánica de Protección de Datos Personales del Ecuador puedes pedir ver, corregir o <b>eliminar</b> tus datos, y oponerte a recibir promociones. Escríbenos por WhatsApp y lo hacemos sin costo.</p>\n      <p id=\"pv-contacto\"></p>\n      <p><a href=\"politicas.html\">📋 Cómo funciona tu pedido (pagos, cambios y entrega)</a></p>\n    </section>\n  </main>\n"
  ]
 ],
 "sw.js": [
  [
   " * ============================================================\n */\nvar VERSION = 'app-3.1.100-diseno';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;\n",
   " * ============================================================\n */\nvar VERSION = 'app-3.1.99-zoom';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;\n"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3184-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.85 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3184-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.84 → 3.1.83
};
