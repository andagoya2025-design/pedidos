'use strict';
// 3.1.65: js/comun.js solo puede diferir de la base protegida en el enlace por rol del mensaje de acceso (textoAcceso).
// Se revierte ese cambio exacto y el resultado debe ser idéntico a la base.
const assert=require('node:assert/strict');
function unaVez(src,a,b){assert.equal(src.split(a).length,2,'cambio esperado una sola vez: '+a.slice(0,70));return src.replace(a,()=>b);}
module.exports.comun=function(src){
 src=unaVez(src,"    /* 3.1.65: cada rol recibe SU enlace; el motorizado entra por su propia app (driver.html), no por la del administrador. */\n    var enlace = UI.enlaceApp() + (/motorizad/i.test(String(rol || '')) ? 'driver.html' : '');\n","");
 src=unaVez(src,"'1) Abre: ' + enlace + '\\n' +","'1) Abre: ' + UI.enlaceApp() + '\\n' +");
 return src;
};
