'use strict';
// 3.1.67: ademas revierte el QR del pedido en el seguimiento (tarjetaSeguimiento).
// 3.1.66: js/pedir.js, js/menu.js y css/modulos.css solo pueden diferir de la base protegida en la entrega clara
// (botón "A domicilio" apagado con aviso, tarjeta de tiempo sin selector, aviso de locales sin zonas,
// copiar zonas entre locales y la pestaña «Listo para vender»).
// Se revierte ese cambio exacto y el resultado debe ser idéntico a la base.
const assert=require('node:assert/strict');
function unaVez(src,a,b){assert.equal(src.split(a).length,2,'cambio esperado una sola vez: '+a.slice(0,70));return src.replace(a,()=>b);}
module.exports.pedir=function(src){
 src=unaVez(src,"      /* 3.1.67: el QR del pedido también se ve en el seguimiento (retiro/mesa) mientras el pedido siga activo. */\n      (UI.qrUrl && UI.tipoEntrega(r) !== 'domicilio' && FINALES.indexOf(r.estado) < 0 ? '<div class=\"qr-pedido\" data-qr-seguimiento><img src=\"' + UI.esc(UI.qrUrl(UI.enlaceApp() + '#pedidos?ver=' + encodeURIComponent(r.numero), 360)) + '\" alt=\"Código QR de tu pedido ' + UI.esc(r.numero) + '\" width=\"150\" height=\"150\"><small>Muestra este código al llegar y te lo entregamos más rápido.</small></div>' : '') +\n","");
 src=unaVez(src,"    /* 3.1.66: sin zonas el botón sigue visible pero apagado, con su razón (antes desaparecía sin avisar). */\n","");
 src=unaVez(src,"    else tipos.push(['domicilio', '🛵', 'A domicilio', 'No disponible aquí', true]);\n","");
 src=unaVez(src,"return '<button type=\"button\" class=\"tipo-op' + (t[4] ? ' apagado' : '') + (entrega.tipo === t[0] ? ' activo' : '') + '\"' + (t[4] ? ' disabled aria-disabled=\"true\"' : ' data-tipo=\"' + t[0] + '\" aria-pressed=\"' + (entrega.tipo === t[0]) + '\"') + '>",
  "return '<button type=\"button\" class=\"tipo-op' + (entrega.tipo === t[0] ? ' activo' : '') + '\" data-tipo=\"' + t[0] + '\" aria-pressed=\"' + (entrega.tipo === t[0]) + '\">");
 src=unaVez(src,"      (!zonas.length ? '<p class=\"ayuda aviso-solo-retiro\" style=\"margin:10px 0 0\">Este local solo recibe pedidos para retirar por ahora.</p>' : '') +\n","");
 src=unaVez(src,"      /* 3.1.66: sin pedidos programados no hay nada que elegir; solo se informa el tiempo aproximado. */\n      (cfg().permitir_programar !== 'SI' ? '<div class=\"tarjeta tiempo-info\">⏱ <b>Tiempo aproximado:</b> ' + rangoPreparacion() + (!abierto() ? '<br><small>Tu pedido se preparará cuando el local abra.</small>' : '') + '</div>' : '<div class=\"tarjeta\"><h3 style=\"margin-top:0\">¿Cuándo?</h3><div class=\"segmento\">' +",
  "      '<div class=\"tarjeta\"><h3 style=\"margin-top:0\">¿Cuándo?</h3><div class=\"segmento\">' +");
 src=unaVez(src,"      '</div>') +\n      '<div class=\"tarjeta\"><h3 style=\"margin-top:0\">Tus datos</h3>'","      '</div>' +\n      '<div class=\"tarjeta\"><h3 style=\"margin-top:0\">Tus datos</h3>'");
 return src;
};
module.exports.menu=function(src){
 src=unaVez(src,"    /* 3.1.66: avisar qué locales activos no tienen zonas (sus clientes solo verán Retiro). */\n    var sinZona = (APP.locales || []).filter(function (l) { return l.activo && (APP.local === 'TODOS' || APP.local === l.id) && !d.zonas.some(function (z) { return z.activo && (z.local_id === 'TODOS' || z.local_id === l.id); }); });\n","");
 src=unaVez(src,"      (sinZona.length ? '<div class=\"tarjeta\" style=\"margin:0 0 12px\">⚠️ <b>Sin zonas de envío (solo retiro):</b> ' + sinZona.map(function (l) { return UI.esc(l.nombre); }).join(', ') + '</div>' : '') +\n","");
 src=unaVez(src,"    ['listo', '✅ Listo para vender', ['dueno']],\n","");
 src=unaVez(src,"      else if (pestana === 'listo') await pintarListo();\n","");
 src=unaVez(src,"      '<div class=\"acciones\" style=\"margin:0 0 12px\"><button class=\"btn\" type=\"button\" id=\"btn-nueva-zona\">＋ Nueva zona</button>' +\n      (d.zonas.length && (APP.locales || []).filter(function (l) { return l.activo; }).length > 1 ? '<button class=\"btn secundario\" type=\"button\" id=\"btn-copiar-zonas\">⧉ Copiar zonas a otro local</button>' : '') + '</div>' +\n",
  "      '<div class=\"acciones\" style=\"margin:0 0 12px\"><button class=\"btn\" type=\"button\" id=\"btn-nueva-zona\">＋ Nueva zona</button></div>' +\n");
 src=unaVez(src,"    var bcz = UI.$('#btn-copiar-zonas'); if (bcz) bcz.addEventListener('click', copiarZonas);\n","");
 const a=src.indexOf("  /* INICIO 3.1.66 copiar zonas y lista Listo para vender */"),b=src.indexOf("  /* FIN 3.1.66 copiar zonas y lista Listo para vender */\n\n");
 assert.ok(a>0&&b>a,'bloque 3.1.66 de menu.js');
 return src.slice(0,a)+src.slice(b+"  /* FIN 3.1.66 copiar zonas y lista Listo para vender */\n\n".length);
};
module.exports.css=function(src){
 return unaVez(src,".tipo-op.apagado { opacity: .55; cursor: not-allowed; box-shadow: none; }\n","");
};
