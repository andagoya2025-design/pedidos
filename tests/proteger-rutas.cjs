'use strict';
// 3.1.60: js/datos.js y js/app.js solo pueden diferir del motor estable en reconocer /pedir y /driver también SIN «.html»
// (Cloudflare redirige /pedir.html a /pedir). Cada función revierte ese cambio exacto (debe aparecer UNA sola vez)
// y el resultado debe ser idéntico a la base.
const assert=require('node:assert/strict');
function quitar(src,lista){
 let r=src;
 for(const [nuevo,viejo] of lista){assert.equal(r.split(nuevo).length,2,'cambio esperado una sola vez: '+nuevo.slice(0,60));r=r.replace(nuevo,()=>viejo);}
 return r;
}
module.exports.datos=src=>quitar(src,[
 ["/\\/pedir(\\.html)?\\/?$/.test(global.location.pathname) ? 'cliente' : /\\/driver(\\.html)?\\/?$/.test(global.location.pathname) ? 'driver' : 'admin'; /* 3.1.60: también sin .html (Cloudflare redirige /pedir.html a /pedir) */",
  "/\\/pedir\\.html$/.test(global.location.pathname) ? 'cliente' : /\\/driver\\.html$/.test(global.location.pathname) ? 'driver' : 'admin';"],
 ["    /* Al cerrar sesión: se borra todo menos las preferencias del equipo (tema claro/oscuro, sonido/voz/volumen y la lista de compras).\n       3.1.61: la voz configurada queda hasta que la persona la cambie. */\n    limpiarSesion: function () {\n      var conservar = ['tema', 'sonido_pedidos', 'modo_avisos', 'volumen_voz', 'cliente_modo_avisos', 'cliente_volumen_voz', 'compras_factor'], previo = this._todo(), guardado = {};\n      conservar.forEach(function (k) { if (previo[k] !== undefined && previo[k] !== null && previo[k] !== '') guardado[k] = previo[k]; });\n      try { global.localStorage.removeItem(CLAVE_MEMORIA); } catch (e) {}\n      Object.keys(guardado).forEach(function (k) { MEMORIA.guardar(k, guardado[k]); });\n    }",
  "    /* Al cerrar sesión: se borra todo menos el tema (claro/oscuro) del equipo. */\n    limpiarSesion: function () {\n      var tema = this.leer('tema');\n      try { global.localStorage.removeItem(CLAVE_MEMORIA); } catch (e) {}\n      if (tema) this.guardar('tema', tema);\n    }"]
]);
module.exports.app=src=>quitar(src,[
 ["/\\/driver(\\.html)?\\/?$/.test(global.location.pathname) && sesion.rol","/\\/driver\\.html$/.test(global.location.pathname) && sesion.rol"]
]);
