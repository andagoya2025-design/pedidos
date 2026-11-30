'use strict';
// 3.1.61: js/inventario.js solo puede diferir de 3.1.60 en (1) el aviso de stock negativo y (2) la lista de compras
// configurable. Revierte exactamente esos dos bloques; el resultado debe ser idéntico a la base.
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const BASE='583624b';
const AVISO="          (i.stock < 0 ? '<p class=\"ayuda aviso-negativo\" style=\"color:var(--error);margin:6px 0 0\">⚠️ Revise: hay menos de lo que dice el sistema. Haga un conteo.</p>' : '') +\n";
module.exports.inventario=function(actual){
 assert.equal(actual.split(AVISO).length,2,'el aviso de stock negativo debe aparecer una sola vez');
 actual=actual.replace(AVISO,'');
 const viejo=execFileSync('git',['show',BASE+':js/inventario.js'],{encoding:'utf8',maxBuffer:8*1024*1024});
 const ini='  /* 3.1.',fin='  async function editar(i) {';
 const a=actual.indexOf('  /* 3.1.61: lista de compras'),b=actual.indexOf(fin),oa=viejo.indexOf('  /* 3.1.3: lista de compras'),ob=viejo.indexOf(fin);
 assert.ok(a>=0&&b>a&&oa>=0&&ob>oa,'bloque de lista de compras no encontrado');
 return actual.slice(0,a)+viejo.slice(oa,ob)+actual.slice(b);
};
