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
  "/\\/pedir\\.html$/.test(global.location.pathname) ? 'cliente' : /\\/driver\\.html$/.test(global.location.pathname) ? 'driver' : 'admin';"]
]);
module.exports.app=src=>quitar(src,[
 ["/\\/driver(\\.html)?\\/?$/.test(global.location.pathname) && sesion.rol","/\\/driver\\.html$/.test(global.location.pathname) && sesion.rol"]
]);
