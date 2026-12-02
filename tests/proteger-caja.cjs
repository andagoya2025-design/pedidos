'use strict';
// 3.1.68: js/datos.js, js/app.js y js/comun.js solo pueden diferir de la base protegida en las tres líneas nuevas de la app Caja
// (perfil/almacenamiento propio, puerta de rol «exclusivo para cajeros» y enlace caja.html en el mensaje de acceso).
// Cada función revierte esa línea exacta (debe aparecer UNA sola vez); se aplica ANTES de los demás transformadores.
const assert=require('node:assert/strict');
function unaVez(src,a){assert.equal(src.split(a).length,2,'cambio esperado una sola vez: '+a.slice(0,70));return src.replace(a,'');}
module.exports.datos=src=>unaVez(src,"  if (perfil === 'admin' && /\\/caja(\\.html)?\\/?$/.test(global.location.pathname)) perfil = 'caja'; /* 3.1.68: la app Caja guarda su propia sesión, separada de la del administrador */\n");
module.exports.app=src=>unaVez(src,"    if (/\\/caja(\\.html)?\\/?$/.test(global.location.pathname) && sesion.rol !== 'cajero') { MEM.limpiarSesion(); return mostrarIngreso('Este acceso es exclusivo para cajeros.'); } /* 3.1.68 */\n");
module.exports.comun=src=>unaVez(src,"    if (/cajer/i.test(String(rol || ''))) enlace = UI.enlaceApp() + 'caja.html'; /* 3.1.68: el cajero entra por su propia app (caja.html) */\n");
