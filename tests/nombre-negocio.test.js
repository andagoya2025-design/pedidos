'use strict';
// 3.1.73 — Sin el nombre fijo del producto en los textos que oye o ve el usuario del negocio. Fuera de estas frases, cada
// archivo del sitio es idéntico a la pantalla 3.1.72 (lo verifica pantalla-favores-entrega con la cadena de reversión).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const VISIBLES=['js/notificaciones.js','js/avisos-cliente.js','js/rastreo.js','js/pedidos.js','js/pwa-cliente.js','js/favores.js','js/favores-cliente.js'];
test('voces, ayudas del GPS y avisos sin «MiPedido» fijo',()=>{for(const f of VISIBLES)assert.doesNotMatch(fs.readFileSync(f,'utf8'),/MiPedido/,f);});
test('la voz de prueba usa el nombre del negocio, o solo «Prueba de voz» si no hay nombre',()=>{
 for(const f of ['js/notificaciones.js','js/avisos-cliente.js'])assert.match(fs.readFileSync(f,'utf8'),/'Prueba de voz'\+\(UI\.nombreNegocio\?' de '\+UI\.nombreNegocio:''\)\+'\.'/,f);
 assert.match(fs.readFileSync('js/ui.js','utf8'),/UI\.nombreNegocio = String\(pub\.negocio_nombre \|\| ''\)\.trim\(\)\.slice\(0, 60\);/);
});
test('el nombre del ícono al instalar no cambia (instalación protegida)',()=>{
 assert.match(fs.readFileSync('js/instalar.js','utf8'),/MiPedido Pro/);assert.equal(JSON.parse(fs.readFileSync('manifest-caja.json','utf8')).name,'MiPedido Caja');
});
