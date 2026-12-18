'use strict';
// 3.1.83 (pantalla): la foto del comprobante en el visor se ajusta ENTERA al marco con su proporción original (antes width:100% + max-height la estiraba).
// Cambia css/modulos.css y js/comprobante.js (ajuste, zoom, giro) + versiones (config.js, sw.js).
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main d6ba81a (pantalla 3.1.82); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "css/modulos.css": [
  [
   ".ventana-visor .cmp-marco img { display: block; margin: 0 auto; max-width: 100%; max-height: 62vh; width: auto; height: auto; border-radius: 0; cursor: inherit; }\n/* >>> 3.1.83 foto del visor sin deformar */\n.ventana-visor .cmp-marco { position: relative; flex: none; height: clamp(220px, calc(100dvh - 340px), 720px); }\n.ventana-visor .cmp-marco.cmp-ajuste { overflow: hidden; cursor: zoom-in; }\n.ventana-visor .cmp-marco.cmp-ajuste img { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; object-fit: contain; margin: 0; }\n.ventana-visor .cmp-marco:not(.cmp-ajuste) img { object-fit: fill; max-height: none; }\n[data-cmp-visor].cmp-full .cmp-marco { flex: 1 1 0; height: auto; min-height: 0; }\n@media (max-width: 600px) { .ventana-visor .cmp-marco { flex: 1 1 0; height: auto; min-height: 200px; } }\n/* <<< 3.1.83 */\n.ventana-visor .cmp-pie { flex: none; margin: 0; padding: 10px 12px; border-radius: 12px; background: #FAF6F1; color: #44403c; font-size: 13.5px; line-height: 1.45; }\n",
   ".ventana-visor .cmp-marco img { display: block; margin: 0 auto; max-width: 100%; max-height: 62vh; width: auto; height: auto; border-radius: 0; cursor: inherit; }\n.ventana-visor .cmp-pie { flex: none; margin: 0; padding: 10px 12px; border-radius: 12px; background: #FAF6F1; color: #44403c; font-size: 13.5px; line-height: 1.45; }\n"
  ]
 ],
 "js/comprobante.js": [
  [
   "              var zoom = 1, giro = 0, zn = caja.querySelector('[data-zn]'), full = caja.querySelector('[data-full]'), marco = caja.querySelector('[data-marco]'), ft = caja.querySelector('[data-fulltxt]');\n              /* 3.1.83: a 100 % la foto se AJUSTA entera al marco con su proporción original (object-fit: contain, por CSS); solo con zoom > 100 % toma ancho propio y se desplaza. Antes forzaba width:100% y la deformaba. */\n              var aplicar = function () {\n                var ajuste = zoom <= 1, tr = '';\n                marco.classList.toggle('cmp-ajuste', ajuste);\n                if (ajuste) {\n                  im.style.width = ''; im.style.maxWidth = '';\n                  if (giro) {\n                    var q = 1;\n                    if (giro % 180 && im.naturalWidth && marco.clientWidth) { var W = marco.clientWidth, H = marco.clientHeight, rr = im.naturalWidth / im.naturalHeight, cw = Math.min(W, H * rr), ch = cw / rr; q = Math.min(W / ch, H / cw); }\n                    tr = 'rotate(' + giro + 'deg)' + (q !== 1 ? ' scale(' + q + ')' : '');\n                  }\n                } else { im.style.width = (zoom * 100) + '%'; im.style.maxWidth = 'none'; if (giro) tr = 'rotate(' + giro + 'deg)'; }\n                im.style.transform = tr; zn.textContent = Math.round(zoom * 100) + '%';\n              };\n              im.addEventListener('load', function () { aplicar(); });\n              Array.prototype.forEach.call(caja.querySelectorAll('[data-z]'), function (b) { b.onclick = function () { zoom = Math.max(1, Math.min(4, Math.round((zoom + (b.getAttribute('data-z') === '+' ? 0.5 : -0.5)) * 10) / 10)); aplicar(); }; });\n              zn.onclick = function () { zoom = 1; giro = 0; aplicar(); marco.scrollLeft = 0; marco.scrollTop = 0; };\n              caja.querySelector('[data-rot]').onclick = function () { giro = (giro + 90) % 360; aplicar(); };\n              full.onclick = function () { var on = !caja.classList.contains('cmp-full'); caja.classList.toggle('cmp-full', on); if (ft) ft.textContent = on ? 'Salir' : 'Pantalla'; full.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa'); setTimeout(aplicar, 0); };\n              /* arrastrar para mover la foto cuando está acercada (con el dedo el navegador ya la mueve y permite pellizcar) */\n",
   "              var zoom = 1, giro = 0, zn = caja.querySelector('[data-zn]'), full = caja.querySelector('[data-full]'), marco = caja.querySelector('[data-marco]'), ft = caja.querySelector('[data-fulltxt]');\n              var aplicar = function () { im.style.width = (zoom * 100) + '%'; im.style.maxWidth = zoom > 1 ? 'none' : '100%'; im.style.transform = giro ? 'rotate(' + giro + 'deg)' : ''; zn.textContent = Math.round(zoom * 100) + '%'; };\n              Array.prototype.forEach.call(caja.querySelectorAll('[data-z]'), function (b) { b.onclick = function () { zoom = Math.max(1, Math.min(4, Math.round((zoom + (b.getAttribute('data-z') === '+' ? 0.5 : -0.5)) * 10) / 10)); aplicar(); }; });\n              zn.onclick = function () { zoom = 1; giro = 0; aplicar(); marco.scrollLeft = 0; marco.scrollTop = 0; };\n              caja.querySelector('[data-rot]').onclick = function () { giro = (giro + 90) % 360; aplicar(); };\n              full.onclick = function () { var on = !caja.classList.contains('cmp-full'); caja.classList.toggle('cmp-full', on); if (ft) ft.textContent = on ? 'Salir' : 'Pantalla'; full.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa'); };\n              /* arrastrar para mover la foto cuando está acercada (con el dedo el navegador ya la mueve y permite pellizcar) */\n"
  ]
 ],
 "js/config.js": [
  [
   "    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.83',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n",
   "    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.82',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n"
  ]
 ],
 "sw.js": [
  [
   " */\nvar VERSION = 'app-3.1.98-visor';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\n",
   " */\nvar VERSION = 'app-3.1.97-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\n"
  ]
 ]
}
;
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3182-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.83 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3182-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.82 → 3.1.81
};
