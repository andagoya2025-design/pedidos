'use strict';
// 3.1.78 (pantalla): ENLACES CON EL NEGOCIO + arreglos de la prueba (orden del dueño, 08/12/2026).
// UI.conNegocio (js/comun.js) agrega ?n=&x= de ESTE negocio a los enlaces que arma la app (QR del menú, mesa y local,
// compartir, seguimiento, «Todos tus pedidos», acceso de cajero/motorizado, «Nuevo pedido») solo cuando el negocio salió
// del enlace o de la memoria; con la dirección de siempre queda igual. config.js escribe ?n=&x= en la dirección
// (pantalla única, para instalar en iPhone). menu.js: el ejemplo que tarda ya no da error falso. app.js: «Entrando…».
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main 2f1c720 (pantalla 3.1.77); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 "js/comun.js": [
  [
   "    return global.location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');\n  };\n  /* >>> 3.1.78 enlaces con el negocio: en la pantalla única (o abierta con ?x) cada enlace que arma la app lleva\n     ?n=<código>&x=<id de la /exec> de ESTE negocio; si la app usa la dirección de siempre, el enlace queda igual. */\n  UI.conNegocio = function (enlace) {\n    var c = global.APP_CONFIG || {}, id = String(c.url || '').replace(/^.*\\/macros\\/s\\//, '').replace(/\\/exec$/, '');\n    if ((c.origenNegocio !== 'enlace' && c.origenNegocio !== 'guardado') || !/^[A-Za-z0-9_-]{20,120}$/.test(id)) return enlace;\n    var partes = String(enlace).split('#'), u = partes[0];\n    if (/[?&]x=/.test(u)) return enlace;\n    u += (u.indexOf('?') < 0 ? '?' : '&') + (c.negocio ? 'n=' + encodeURIComponent(c.negocio) + '&' : '') + 'x=' + id;\n    return u + (partes.length > 1 ? '#' + partes.slice(1).join('#') : '');\n  };\n  /* <<< 3.1.78 */\n",
   "    return global.location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');\n  };\n"
  ],
  [
   "    if (/cajer/i.test(String(rol || ''))) enlace = UI.enlaceApp() + 'caja.html'; /* 3.1.68: el cajero entra por su propia app (caja.html) */\n    enlace = UI.conNegocio(enlace); /* 3.1.78: el acceso del personal lleva su negocio */\n",
   "    if (/cajer/i.test(String(rol || ''))) enlace = UI.enlaceApp() + 'caja.html'; /* 3.1.68: el cajero entra por su propia app (caja.html) */\n"
  ]
 ],
 "js/qr.js": [
  [
   "    return (UI.conNegocio || String)(base + 'pedir.html' + (q.length ? '?' + q.join('&') : '')); /* 3.1.78: con su negocio */\n",
   "    return base + 'pedir.html' + (q.length ? '?' + q.join('&') : '');\n"
  ]
 ],
 "js/pedidos.js": [
  [
   "    return (UI.conNegocio || String)(UI.enlaceApp() + 'pedir.html' + (p.clave_seguimiento ? '?s=' + encodeURIComponent(p.numero + '-' + p.clave_seguimiento) : '')); /* 3.1.78 */\n",
   "    return UI.enlaceApp() + 'pedir.html' + (p.clave_seguimiento ? '?s=' + encodeURIComponent(p.numero + '-' + p.clave_seguimiento) : '');\n"
  ],
  [
   "'\\n📋 Todos tus pedidos: ' + (UI.conNegocio || String)(UI.enlaceApp() + 'pedir.html?c=' + p.cliente_clave) : ''; /* 3.1.78 */",
   "'\\n📋 Todos tus pedidos: ' + UI.enlaceApp() + 'pedir.html?c=' + p.cliente_clave : '';"
  ],
  [
   "    var url = (UI.conNegocio || String)('pedir.html' + (APP.local !== 'TODOS' ? '?local=' + encodeURIComponent(APP.local) : '')); /* 3.1.78 */\n",
   "    var url = 'pedir.html' + (APP.local !== 'TODOS' ? '?local=' + encodeURIComponent(APP.local) : '');\n"
  ]
 ],
 "js/menu.js": [
  [
   "        } catch (err) {\n          /* >>> 3.1.78: una hoja nueva puede tardar más de 25 s; Google sigue trabajando: no es un error */\n          if (err.codigo === 'TIEMPO' || err.codigo === 'RED') { UI.aviso('Sigue cargando el ejemplo… en unos segundos aparece.', 'ok'); setTimeout(function () { pintarPlatos(true); }, 8000); setTimeout(function () { pintarPlatos(true); }, 25000); return; }\n          /* <<< 3.1.78 */\n          UI.error('No se cargó el ejemplo', err.message);\n        }\n",
   "        } catch (err) { UI.error('No se cargó el ejemplo', err.message); }\n"
  ]
 ],
 "js/app.js": [
  [
   "        var esperaIngreso = setTimeout(function () { var b = UI.$('#ingreso-mensaje'); if (b) { b.hidden = false; b.textContent = 'Entrando… la primera vez puede tardar unos segundos.'; } }, 2500); /* 3.1.78 */\n        var r = await DATOS.pedir('login', datos, { guardar: true }).finally(function () { clearTimeout(esperaIngreso); }); /* 3.1.78 */\n",
   "        var r = await DATOS.pedir('login', datos, { guardar: true });\n"
  ]
 ],
 "js/config.js": [
  [
   "  var URL_FINAL = negocio.url || (negocio.unica ? '' : URL_SCRIPT);\n  /* >>> 3.1.78: en la pantalla única, si el negocio salió de la memoria, se escribe ?n=&x= en la dirección.\n     Así «Agregar a inicio» (iPhone) guarda la app CON su negocio aunque la app instalada no comparta memoria con Safari. */\n  try {\n    if (negocio.unica && negocio.origen === 'guardado' && !/\\/instalar(\\.html)?$/.test(String(global.location.pathname || '')) && global.history && global.history.replaceState && !/[?&]x=/.test(String(global.location.search || ''))) {\n      var s78 = String(global.location.search || '');\n      global.history.replaceState(global.history.state, '', global.location.pathname + (s78 ? s78 + '&' : '?') + (negocio.n ? 'n=' + encodeURIComponent(negocio.n) + '&' : '') + 'x=' + negocio.url.replace(/^.*\\/macros\\/s\\//, '').replace(/\\/exec$/, '') + (global.location.hash || ''));\n    }\n  } catch (e) { /* sin cambio de dirección: sigue funcionando con la memoria */ }\n  /* <<< 3.1.78 */\n",
   "  var URL_FINAL = negocio.url || (negocio.unica ? '' : URL_SCRIPT);\n"
  ],
  [
   "    versionPantalla: '3.1.78',",
   "    versionPantalla: '3.1.77',"
  ]
 ],
 "sw.js": [
  [
   "var VERSION = 'app-3.1.93-enlaces-negocio';",
   "var VERSION = 'app-3.1.92-licencia-al-usar';"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 contenido=require('./proteger-mejoras-3192-pantalla.cjs').revertir(archivo,contenido); // 3.1.92, 3.1.91, 3.1.90, 3.1.89, 3.1.88, 3.1.87, 3.1.86, 3.1.85, 3.1.84, 3.1.83, 3.1.82 y 3.1.81: primero el lote premium y las mejoras; la cadena sigue con 3.1.80 y 3.1.79
 if(!BLOQUES[archivo])return contenido;
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.78 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t;
};
