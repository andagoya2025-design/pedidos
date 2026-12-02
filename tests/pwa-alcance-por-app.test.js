'use strict';
// 3.1.79 — Cada app instalable (administrador, motorizado, cliente) reclama solo sus propios enlaces.
// Simula la regla del navegador: un enlace lo captura la app instalada cuyo alcance lo contiene,
// y si hay varias, gana la de alcance más largo (la más específica).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const BASES=['https://demo.invalid/','https://demo.invalid/pedidos/'];
const M={admin:'manifest.json',driver:'manifest-driver.json',cliente:'manifest-cliente.json',caja:'manifest-caja.json'};
const man=k=>JSON.parse(fs.readFileSync(M[k],'utf8'));
function apps(base){const o={};for(const k in M){const m=man(k),url=new URL(M[k],base);
  o[k]={scope:new URL(m.scope,url).href,start:new URL(m.start_url,url).href,id:new URL(m.id,url).href};}return o;}
function captura(base,enlace){const a=apps(base);let mejor=null;
  for(const k in a)if(enlace.startsWith(a[k].scope)&&(!mejor||a[k].scope.length>a[mejor].scope.length))mejor=k;
  return mejor;}
const CASOS=[
  ['',  'admin'],['index.html','admin'],['index.html#pedidos','admin'],['?o=1','admin'],['instalar.html','admin'],
  ['driver','driver'],['driver.html','driver'],['driver.html#entregas','driver'],['driver/','driver'],['driver?x=1','driver'],
  ['pedir','cliente'],['pedir.html','cliente'],['pedir?l=1&m=2','cliente'],['pedir.html#menu','cliente'],['pedir/','cliente'],
  ['caja','caja'],['caja.html','caja'],['caja.html#pedidos','caja'],['caja/','caja'],['caja?x=1','caja']
];
test('cada enlace lo captura solo la app que le corresponde',()=>{
  for(const b of BASES)for(const [ruta,esperada] of CASOS)
    assert.equal(captura(b,b+ruta),esperada,b+ruta);
});
test('la pantalla de inicio de cada app queda dentro de su propio alcance',()=>{
  for(const b of BASES){const a=apps(b);for(const k in a)
    assert.ok(a[k].start.startsWith(a[k].scope),k+' start '+a[k].start+' fuera de '+a[k].scope);}
});
test('las cuatro apps tienen identificador distinto (se instalan por separado)',()=>{
  for(const b of BASES){const a=apps(b),ids=Object.values(a).map(x=>x.id);assert.equal(new Set(ids).size,4);}
});
test('el administrador conserva el alcance de todo el sitio y las páginas HTML apuntan a su manifiesto',()=>{
  assert.equal(man('admin').scope,'./');
  assert.ok(fs.readFileSync('index.html','utf8').includes('href="manifest.json"'));
  assert.ok(fs.readFileSync('driver.html','utf8').includes('href="manifest-driver.json"'));
  assert.ok(fs.readFileSync('pedir.html','utf8').includes('href="manifest-cliente.json"'));
  assert.ok(fs.readFileSync('caja.html','utf8').includes('href="manifest-caja.json"'));
});
test('direcciones parecidas pero ajenas no las captura el motorizado ni el cliente que no corresponde',()=>{
  const b=BASES[0];
  assert.equal(captura(b,b+'js/driver.js'),'admin');
  assert.equal(captura(b,b+'js/caja.js'),'admin');
  assert.equal(captura(b,b+'iconos/icono-192.png'),'admin');
});
