'use strict';
// 3.1.75 — Pantalla única (el enlace trae su negocio) + instalador de negocios premium. Datos ficticios, sin red.
// Lo importante: el negocio de siempre (github.io, sin ?x) sigue IGUAL; en la pantalla única nunca se conecta a otro negocio;
// la licencia nunca viaja en los enlaces; el instalador no dice «Error» si Google solo tarda.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const read = (p) => fs.readFileSync(p, 'utf8');
const FIJA = /'(https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec)'/.exec(read('js/config.js'))[1];
const ID_FIJA = /\/s\/([^/]+)\//.exec(FIJA)[1];
const NUEVA_ID = 'AKfycbxPOLLOSJUAN_prueba_1234567890abcdef';
const NUEVA = 'https://script.google.com/macros/s/' + NUEVA_ID + '/exec';

function almacen(roto) {
  const m = new Map();
  return { getItem: (k) => { if (roto) throw new Error('bloqueado'); return m.has(k) ? m.get(k) : null; }, setItem: (k, v) => { if (roto) throw new Error('bloqueado'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k), _m: m };
}
function cargar(host, search, ls, ss) {
  const g = { location: { hostname: host, search: search || '' }, localStorage: ls || almacen(), sessionStorage: ss || almacen(), URL, URLSearchParams };
  g.window = g; vm.createContext(g); vm.runInContext(read('js/config.js'), g); return g;
}

test('negocio de siempre (github.io, sin enlace): la misma dirección de antes, sin sesión aparte', () => {
  const c = cargar('andagoya2025-design.github.io', '').APP_CONFIG;
  assert.equal(c.url, FIJA); assert.equal(c.configurada, true); assert.equal(c.origenNegocio, 'fijo'); assert.equal(c.memoria, ''); assert.equal(c.pantallaUnica, false);
  assert.equal(c.versionPantalla, '3.1.78'); assert.equal(c.versionScriptMinima, 30129, 'funciona con scripts viejos');
});

test('github.io con ?x: solo esa pestaña usa el negocio nuevo; las apps instaladas (localStorage) no cambian', () => {
  const ls = almacen(), ss = almacen();
  const c = cargar('andagoya2025-design.github.io', '?n=PollosJuan!&x=' + NUEVA_ID, ls, ss).APP_CONFIG;
  assert.equal(c.url, NUEVA); assert.equal(c.negocio, 'pollosjuan'); assert.equal(c.origenNegocio, 'enlace'); assert.match(c.memoria, /^__AKfycbxPOLLOSJU/);
  assert.equal(ls._m.size, 0, 'nada en la memoria de las apps instaladas'); assert.ok(ss._m.has('mipedido_negocio_v1'));
  assert.equal(cargar('andagoya2025-design.github.io', '', ls, ss).APP_CONFIG.url, NUEVA, 'misma pestaña: lo recuerda');
  assert.equal(cargar('andagoya2025-design.github.io', '', ls, almacen()).APP_CONFIG.url, FIJA, 'pestaña nueva / app instalada: el negocio de siempre');
  assert.equal(cargar('andagoya2025-design.github.io', '?x=' + ID_FIJA, ls, ss).APP_CONFIG.url, FIJA, '?x del negocio de siempre: vuelve');
  assert.equal(ss._m.size, 0, 'y borra el recuerdo de la pestaña');
});

test('pantalla única: sin enlace NO se conecta a nada; con enlace lo recuerda en el teléfono', () => {
  const ls = almacen();
  const vacio = cargar('pedidos.iasyndigital.fyi', '', ls).APP_CONFIG;
  assert.equal(vacio.configurada, false); assert.equal(vacio.url, ''); assert.equal(vacio.origenNegocio, 'falta-enlace'); assert.equal(vacio.pantallaUnica, true);
  const c = cargar('pedidos.iasyndigital.fyi', '?n=pollosjuan&x=' + NUEVA_ID, ls).APP_CONFIG;
  assert.equal(c.url, NUEVA); assert.ok(ls._m.has('mipedido_negocio_v1'));
  const otraVez = cargar('pedidos.iasyndigital.fyi', '', ls).APP_CONFIG;
  assert.equal(otraVez.url, NUEVA); assert.equal(otraVez.origenNegocio, 'guardado'); assert.equal(otraVez.negocio, 'pollosjuan');
  const real = cargar('pedidos.iasyndigital.fyi', '?x=' + ID_FIJA, almacen()).APP_CONFIG;
  assert.equal(real.url, FIJA); assert.equal(real.memoria, '', 'el negocio de siempre conserva sus claves de sesión');
});

test('enlaces raros o memoria bloqueada: nunca se arma una dirección inventada', () => {
  for (const x of ['corto', 'AKfy<script>alert(1)</script>1234567890', '../../otro_sitio_1234567890abcdef', 'A'.repeat(200)]) {
    assert.equal(cargar('pedidos.iasyndigital.fyi', '?x=' + encodeURIComponent(x)).APP_CONFIG.configurada, false, x);
    assert.equal(cargar('andagoya2025-design.github.io', '?x=' + encodeURIComponent(x)).APP_CONFIG.url, FIJA, x);
  }
  const ls = almacen(); ls.setItem('mipedido_negocio_v1', '{roto');
  assert.equal(cargar('pedidos.iasyndigital.fyi', '', ls).APP_CONFIG.configurada, false);
  assert.equal(cargar('andagoya2025-design.github.io', '?x=' + NUEVA_ID, almacen(true), almacen(true)).APP_CONFIG.url, NUEVA, 'sin memoria del navegador: el enlace sirve en esa visita');
  assert.equal(cargar('andagoya2025-design.github.io', '', almacen(true), almacen(true)).APP_CONFIG.url, FIJA, 'y sin enlace, lo de siempre');
});

test('datos.js: el negocio del enlace guarda su sesión aparte (no cierra la del negocio de siempre)', () => {
  const d = read('js/datos.js');
  assert.ok(d.includes("if (global.APP_CONFIG && global.APP_CONFIG.memoria) CLAVE_MEMORIA += global.APP_CONFIG.memoria;"));
  assert.ok(d.indexOf('CLAVE_MEMORIA += global.APP_CONFIG.memoria') > d.indexOf("if(perfil==='cliente')"), 'después de la copia de memoria del cliente');
  assert.ok(d.indexOf('CLAVE_MEMORIA += global.APP_CONFIG.memoria') < d.indexOf('var MEMORIA = {'));
});

test('apps: aviso claro «Abre el enlace» solo en la pantalla única sin negocio', () => {
  assert.match(read('js/app.js'), /origenNegocio === 'falta-enlace'\) \{ \/\* 3\.1\.75/);
  assert.match(read('js/pedir.js'), /origenNegocio === 'falta-enlace'\) return bloqueo\('Abre el enlace del negocio'/);
});

test('instalador: licencia de la tienda, /exec revisada, sin «Error» si tarda, 4 enlaces sin la licencia', () => {
  const s = read('js/instalar.js'), h = read('instalar.html');
  assert.ok(s.includes("accion: 'validarLicencia', codigo: cod") && s.includes("accion: 'amarrarLicencia', codigo: cod, url_exec: url"), 'mismo contrato de la tienda');
  assert.ok(s.includes('AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg'), 'tienda IASYN');
  assert.match(h, /id="in-exec"[^>]*autocomplete="off"/); assert.ok(h.includes('data-ojo="in-clave"') && h.includes('data-ojo="in-clave2"'), 'ojito en las claves');
  assert.ok(s.includes("var q = '?n=' + encodeURIComponent(codigo) + '&x=' + encodeURIComponent(idExec(url));"));
  const enl = s.slice(s.indexOf('function enlaces('), s.indexOf('function qr('));
  assert.doesNotMatch(enl, /lic|IAS/i, 'la licencia nunca va en los enlaces');
  assert.ok(s.includes('Google sigue trabajando. No cierres esta página'), 'si tarda, revisa sola');
  assert.ok(s.includes('for (var i = 0; i < 36; i++)'), 'hasta 3 minutos revisando cada 5 s');
  assert.ok(s.includes("'Escribe el nombre del negocio.'") && s.includes('Pon al menos 6 caracteres'), 'avisos junto a cada casilla');
  assert.ok(s.includes('Este sistema ya está instalado'), 'no instala dos veces');
  assert.ok(s.includes("function habilitar() { $('#btn-instalar').disabled = !(estadoLic.resultado === 'bien' && estadoExec.ok && revisarDatos(false)); }"), 'licencia OBLIGATORIA');
  assert.ok(s.includes("if (estadoLic.resultado !== 'bien') return UI.aviso("), 'tampoco por el formulario');
  assert.ok(s.includes("estadoLic.resultado = 'instalada'") && s.includes("estadoLic.resultado = 'cerrada'"), 'licencia ya usada o cerrada: no instala');
  assert.ok(s.includes("if (r.producto_tipo && r.producto_tipo !== 'pedidos')"), 'solo licencias de MiPedido (no de clínica, tarjeta ni asistente)');
  assert.ok(!/AKfycbzI4P/.test(s + h), 'la dirección del negocio real no está en el instalador');
  assert.doesNotMatch(s + h, /demo/i);
  assert.ok(!s.includes("UI.tema('oscuro')"), 'no cambia el tema guardado de la app');
});
