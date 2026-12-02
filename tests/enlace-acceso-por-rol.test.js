'use strict';
// 3.1.65 — El mensaje de acceso lleva el enlace del rol: el motorizado recibe /driver.html; dueño y cajero, el principal.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
function cargar(href){
  const global={location:{href}};
  const src=fs.readFileSync('js/comun.js','utf8');
  const i=src.indexOf('UI.enlaceApp = function'),j=src.indexOf('/* WhatsApp al número dado');
  const UI={};
  new Function('global','UI',src.slice(i,j))(global,UI);
  return UI;
}
const URLS=['https://demo.invalid/','https://demo.invalid/pedidos/','https://demo.invalid/index.html#pedidos','https://demo.invalid/pedidos/index.html?x=1'];
test('el motorizado recibe el enlace de su app (driver.html), con cualquier forma de la dirección actual',()=>{
  for(const h of URLS)for(const rol of ['motorizado','Motorizado']){
    const UI=cargar(h),base=UI.enlaceApp(),t=UI.textoAcceso('YJOSÉ PERALTA','moto1','',rol);
    assert.ok(t.includes('1) Abre: '+base+'driver.html\n'),h+' '+rol+'\n'+t);
  }
});
test('el dueño sigue recibiendo el enlace principal, sin driver (3.1.68: el cajero tiene el suyo, ver caja-independiente.test.js)',()=>{
  for(const h of URLS)for(const rol of ['dueno','Dueño','']){
    const UI=cargar(h),base=UI.enlaceApp(),t=UI.textoAcceso('Ana','ana','x',rol);
    assert.ok(t.includes('1) Abre: '+base+'\n'),h+' '+rol);
    assert.ok(!t.includes('driver'),h+' '+rol);
  }
});
test('el resto del mensaje no cambia: usuario, clave y aviso de cambio de clave',()=>{
  const UI=cargar(URLS[0]);
  const t=UI.textoAcceso('YJOSÉ PERALTA','moto1','','Motorizado');
  assert.match(t,/^Hola YJOSÉ, este es tu acceso al sistema \(Motorizado\):/);
  assert.ok(t.includes('Usuario: moto1\n   Clave: (te la doy aparte)'));
  assert.ok(t.endsWith('Puedes cambiar tu clave en «Mi cuenta».'));
  assert.ok(cargar(URLS[0]).textoAcceso('A','u','secreta','cajero').includes('Clave: secreta'));
});
