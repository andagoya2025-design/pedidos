'use strict';
// 3.1.60 — La app reconoce las pantallas del cliente y del motorizado aunque la dirección llegue sin «.html»
// (Cloudflare redirige /pedir.html a /pedir). Sin esto, el cliente y el motorizado usaban la memoria del administrador.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const PEDIR=/\/pedir(\.html)?\/?$/,DRIVER=/\/driver(\.html)?\/?$/;
const SI_PEDIR=['/pedir','/pedir.html','/pedir/','/pedidos/pedir.html','/carpeta/pedir'];
const NO_PEDIR=['/','/index.html','/pedidos/','/pedidos','/pedidos/index.html','/driver','/predir','/pedir2','/pedirx.html'];
const SI_DRIVER=['/driver','/driver.html','/driver/','/pedidos/driver.html'];
const NO_DRIVER=['/','/index.html','/pedidos/','/drivers','/pedir.html','/driver2.html'];

test('las expresiones aceptan las direcciones con y sin .html y rechazan las demás',()=>{
  for(const p of SI_PEDIR)assert.ok(PEDIR.test(p),'cliente '+p);
  for(const p of NO_PEDIR)assert.ok(!PEDIR.test(p),'no cliente '+p);
  for(const p of SI_DRIVER)assert.ok(DRIVER.test(p),'motorizado '+p);
  for(const p of NO_DRIVER)assert.ok(!DRIVER.test(p),'no motorizado '+p);
});
test('datos.js, app.js y pwa-cliente.js usan esas expresiones (ya no exigen «.html»)',()=>{
  const datos=read('js/datos.js'),app=read('js/app.js'),pwa=read('js/pwa-cliente.js');
  assert.ok(datos.includes('/\\/pedir(\\.html)?\\/?$/.test(global.location.pathname)'));
  assert.ok(datos.includes('/\\/driver(\\.html)?\\/?$/.test(global.location.pathname)'));
  assert.ok(app.includes('/\\/driver(\\.html)?\\/?$/.test(global.location.pathname)'));
  assert.ok(pwa.includes('/\\/pedir(\\.html)?\\/?$/.test(window.location.pathname)'));
  for(const [n,s] of [['datos',datos],['app',app],['pwa-cliente',pwa]])assert.ok(!/\\\/(pedir|driver)\\\.html\$\//.test(s),n+' aún exige .html');
});
test('el service worker reconoce las ventanas del cliente y del motorizado sin .html al tocar una notificación',()=>{
  const sw=read('sw.js');
  assert.ok(sw.includes('(pedir|driver)(\\.html)?\\/?([?#]|$)'));
  const re=/\/(pedir|driver)(\.html)?\/?([?#]|$)/;
  for(const p of ['/pedir','/pedir.html?s=1','/driver.html','/driver','/pedidos/pedir.html'])assert.ok(re.test(p),p);
  for(const p of ['/','/index.html','/pedidos/','/instalar.html'])assert.ok(!re.test(p),p);
});
test('el service worker entrega y guarda copias sin marca de redirección',()=>{
  const sw=read('sw.js');
  assert.ok(/function limpia\(resp\)/.test(sw)&&/resp\.redirected/.test(sw));
  assert.ok(!/c\.addAll\(/.test(sw),'la instalación ya no usa addAll (conserva la redirección)');
  assert.ok(/return limpia\(r\)/.test(sw)&&/return limpia\(resp\)/.test(sw));
});
