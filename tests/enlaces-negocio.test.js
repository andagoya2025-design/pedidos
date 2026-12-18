'use strict';
// 3.1.78 — Enlaces con el negocio (pantalla única) + arreglos de la prueba. Datos ficticios, sin red.
// Lo importante: en pedidos.iasyndigital.fyi TODO enlace que arma la app lleva ?n=&x= de ESTE negocio;
// en el negocio de siempre (github.io, sin ?x) los enlaces salen EXACTAMENTE como en 3.1.77.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const read = (p) => fs.readFileSync(p, 'utf8');
const ID = 'AKfycbxPOLLOSJUAN_prueba_1234567890abcdef';
const FIJA_ID = /\/macros\/s\/([^/]+)\/exec'/.exec(read('js/config.js'))[1];

function almacen() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }
function cargar(host, ruta, search, ls) {
  const historial = [];
  const g = {
    location: { hostname: host, pathname: ruta, search: search || '', hash: '', href: 'https://' + host + ruta + (search || '') },
    localStorage: ls || almacen(), sessionStorage: almacen(), URL, URLSearchParams,
    history: { state: null, replaceState: (s, t, u) => historial.push(u) }
  };
  g.window = g; vm.createContext(g);
  vm.runInContext(read('js/config.js'), g);
  g.UI = {}; g.document = {}; g.navigator = {};
  vm.runInContext('(function(global){var UI=global.UI;' + /UI\.enlaceApp = function[\s\S]*?\/\* <<< 3\.1\.78 \*\//.exec(read('js/comun.js'))[0] + '})(window);', g);
  return { g, historial };
}

test('pantalla única: los enlaces llevan su negocio (n y x) y respetan ?, & y #', () => {
  const { g } = cargar('pedidos.iasyndigital.fyi', '/', '?n=jose&x=' + ID);
  const c = (u) => g.UI.conNegocio(u);
  assert.equal(c('https://pedidos.iasyndigital.fyi/pedir.html'), 'https://pedidos.iasyndigital.fyi/pedir.html?n=jose&x=' + ID);
  assert.equal(c('https://pedidos.iasyndigital.fyi/pedir.html?local=L1&mesa=3'), 'https://pedidos.iasyndigital.fyi/pedir.html?local=L1&mesa=3&n=jose&x=' + ID);
  assert.equal(c('https://pedidos.iasyndigital.fyi/caja.html#pedidos'), 'https://pedidos.iasyndigital.fyi/caja.html?n=jose&x=' + ID + '#pedidos');
  assert.equal(c('pedir.html?x=' + ID), 'pedir.html?x=' + ID, 'no repite x');
  assert.equal(g.UI.enlaceApp(), 'https://pedidos.iasyndigital.fyi/', 'enlaceApp igual que antes');
});

test('pantalla única con el negocio guardado en el teléfono: también lleva su negocio', () => {
  const ls = almacen(); cargar('pedidos.iasyndigital.fyi', '/', '?n=jose&x=' + ID, ls);
  const { g } = cargar('pedidos.iasyndigital.fyi', '/pedir.html', '', ls);
  assert.equal(g.APP_CONFIG.origenNegocio, 'guardado');
  assert.equal(g.UI.conNegocio('https://pedidos.iasyndigital.fyi/pedir.html?s=PED-0001-ab'), 'https://pedidos.iasyndigital.fyi/pedir.html?s=PED-0001-ab&n=jose&x=' + ID);
});

test('negocio de siempre (github.io sin ?x): los enlaces quedan IGUALES a 3.1.77', () => {
  const { g } = cargar('andagoya2025-design.github.io', '/pedidos/', '');
  assert.equal(g.APP_CONFIG.origenNegocio, 'fijo');
  for (const u of ['https://andagoya2025-design.github.io/pedidos/pedir.html', 'https://andagoya2025-design.github.io/pedidos/pedir.html?local=L2', 'https://andagoya2025-design.github.io/pedidos/driver.html'])
    assert.equal(g.UI.conNegocio(u), u);
  const { g: g2 } = cargar('andagoya2025-design.github.io', '/pedidos/', '?x=' + FIJA_ID);
  assert.equal(g2.UI.conNegocio('pedir.html'), 'pedir.html', 'su propia dirección por ?x tampoco cambia');
});

test('pantalla única sin negocio: no inventa nada', () => {
  const { g } = cargar('pedidos.iasyndigital.fyi', '/', '');
  assert.equal(g.APP_CONFIG.configurada, false);
  assert.equal(g.UI.conNegocio('pedir.html'), 'pedir.html');
});

test('iPhone: con el negocio guardado se escribe ?n=&x= en la dirección (menos en el instalador y si ya está)', () => {
  const ls = almacen(); cargar('pedidos.iasyndigital.fyi', '/', '?n=jose&x=' + ID, ls);
  const a = cargar('pedidos.iasyndigital.fyi', '/pedir.html', '', ls);
  assert.deepEqual(a.historial, ['/pedir.html?n=jose&x=' + ID]);
  const b = cargar('pedidos.iasyndigital.fyi', '/pedir.html', '?local=L1', ls);
  assert.deepEqual(b.historial, ['/pedir.html?local=L1&n=jose&x=' + ID]);
  assert.deepEqual(cargar('pedidos.iasyndigital.fyi', '/instalar.html', '', ls).historial, [], 'el instalador no se toca');
  assert.deepEqual(cargar('pedidos.iasyndigital.fyi', '/instalar', '', ls).historial, []);
  assert.deepEqual(cargar('pedidos.iasyndigital.fyi', '/', '?n=jose&x=' + ID, ls).historial, [], 'ya viene en el enlace');
  assert.deepEqual(cargar('andagoya2025-design.github.io', '/pedidos/', '').historial, [], 'github.io no se toca');
});

test('todos los enlaces que arma la app pasan por conNegocio', () => {
  const p = read('js/pedidos.js'), q = read('js/qr.js'), cm = read('js/comun.js');
  assert.match(q, /return \(UI\.conNegocio \|\| String\)\(base \+ 'pedir\.html'/, 'QR del menú, mesa y local');
  assert.match(p, /function enlaceSeguimiento\(p\) \{\n    return \(UI\.conNegocio \|\| String\)/, 'seguimiento');
  assert.match(p, /Todos tus pedidos: ' \+ \(UI\.conNegocio \|\| String\)/, 'mis pedidos');
  assert.match(p, /var url = \(UI\.conNegocio \|\| String\)\('pedir\.html'/, 'nuevo pedido');
  assert.match(cm, /enlace = UI\.conNegocio\(enlace\);/, 'acceso del personal');
  assert.doesNotMatch(read('js/licencia.js'), /conNegocio/, 'licencia sin cambios');
});

test('arreglos de la prueba: ejemplo que tarda sin error falso y «Entrando…» al ingresar', () => {
  const m = read('js/menu.js'), a = read('js/app.js');
  assert.match(m, /err\.codigo === 'TIEMPO' \|\| err\.codigo === 'RED'\) \{ UI\.aviso\('Sigue cargando el ejemplo/);
  assert.match(m, /pintarPlatos\(true\); \}, 8000\)/);
  assert.match(a, /Entrando… la primera vez puede tardar unos segundos\./);
  assert.match(a, /\.finally\(function \(\) \{ clearTimeout\(esperaIngreso\); \}\)/);
});

test('3.1.78: versión y caché nuevas', () => {
  assert.ok(read('js/config.js').includes("versionPantalla: '3.1.79',"));
  assert.ok(read('sw.js').includes("var VERSION = 'app-3.1.94-comprobante-panel';"));
});
