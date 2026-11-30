'use strict';
// 3.1.63: js/inventario.js solo puede diferir de 3.1.62 en (1) la «Cantidad ideal» (campo del formulario, validación y su uso en la lista de compras)
// y (2) el aviso inmediato cuando un conteo difiere mucho. Se revierte ese cambio exacto y el resultado debe ser idéntico a 3.1.62.
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const BASE='6f8690a';
function unaVez(src,a,b){assert.equal(src.split(a).length,2,'cambio esperado una sola vez: '+a.slice(0,70));return src.replace(a,()=>b);}
module.exports.inventario=function(actual){
 actual=unaVez(actual,"        var pedir = Math.max(Math.ceil((i.ideal > 0 ? i.ideal : i.minimo * f) - i.stock), 1); /* 3.1.63: la cantidad ideal manda sobre el factor */","        var pedir = Math.max(Math.ceil(i.minimo * f - i.stock), 1);");
 actual=unaVez(actual,"' · mín. ' + x.i.minimo + (x.i.ideal > 0 ? ' · ideal ' + x.i.ideal : '') + (x.i.minimo <= 0 && !(x.i.ideal > 0) ?","' · mín. ' + x.i.minimo + (x.i.minimo <= 0 ?");
 const ini="        '<div class=\"campo\"><label for=\"ins-ideal\">",fin="        (locales.length > 1 ?";
 const a=actual.indexOf(ini),b=actual.indexOf(fin);
 assert.ok(a>=0&&b>a,'campo de cantidad ideal no encontrado');
 actual=actual.slice(0,a)+actual.slice(b);
 const ia=actual.indexOf("        /* 3.1.63: cantidad ideal"),ib=actual.indexOf("        if (nuevo) enviar.stock = cantidadInventarioUI");
 assert.ok(ia>=0&&ib>ia,'validación de cantidad ideal no encontrada');
 actual=actual.slice(0,ia)+actual.slice(ib);
 actual=unaVez(actual,"          var difGrande = !res.repetido && p.tipo === 'conteo' ? conteoDiferente(p, res) : '';\n",'');
 actual=unaVez(actual,"          if (difGrande) UI.aviso(difGrande, 'error');\n",'');
 const ca=actual.indexOf("  /* 3.1.63: un conteo que difiere mucho"),cb=actual.indexOf("  async function enviarMovimiento(boton, p) {");
 assert.ok(ca>=0&&cb>ca,'aviso de conteo no encontrado');
 actual=actual.slice(0,ca)+actual.slice(cb);
 const viejo=execFileSync('git',['show',BASE+':js/inventario.js'],{encoding:'utf8',maxBuffer:8*1024*1024});
 assert.equal(actual,viejo,'sin la cantidad ideal y el aviso de conteo, inventario.js es idéntico a 3.1.62');
 return actual;
};
