'use strict';
// 3.1.47 (script) — PRIVACIDAD Y LICENCIA, con el Codigo.gs REAL y hojas ficticias en memoria. Sin llamadas reales a Google.
// (1) La fecha interna de 1 año del instalador viejo ya no corta los pedidos; el interruptor manual sí.
// (2) La limpieza diaria que promete privacidad.html (GPS y fotos 30 días, clientes 2 años) se enciende sola, sin duplicarse,
//     y un fallo de Google nunca impide el ingreso.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const fuente = fs.readFileSync('tests/columnas-por-nombre.test.js', 'utf8');
let disparadores = [], fallaScriptApp = false, consultasDisparadores = 0;
const base = fuente.slice(fuente.indexOf('function fmt('), fuente.indexOf('// Una «nueva ejecución»'))
  .replace("Logger: { log() {} },", "Logger: { log() {} }, ScriptApp: SCRIPTAPP,")
  .replace("APP_VERSION};')", "APP_VERSION,APP_VERSION_NUM,estadoLicencia_,asegurarLimpieza_,instalarLimpiezaDiaria,limpiarDatosViejos,accionPedidoCrear_,accionLogin_,ACCIONES,leerConfig_};')");
assert.ok(base.includes('ScriptApp: SCRIPTAPP'), 'el entorno de prueba recibe ScriptApp');
const SCRIPTAPP = {
  getProjectTriggers: () => { consultasDisparadores++; if (fallaScriptApp) throw new Error('sin permiso'); return disparadores.map(h => ({ getHandlerFunction: () => h })); },
  newTrigger: (h) => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => { if (fallaScriptApp) throw new Error('sin permiso'); disparadores.push(h); } }) }) }) })
};
const { entorno } = new Function('require', 'assert', 'SCRIPTAPP', base + ';return {entorno};')(require, assert, SCRIPTAPP);
const GS = fs.readFileSync('servidor/Codigo.gs', 'utf8');
const reiniciar = () => { disparadores = []; fallaScriptApp = false; consultasDisparadores = 0; };
const hoy = new Date(), ymd = d => d.toISOString().slice(0, 10);
const haceDias = n => ymd(new Date(hoy.getTime() - n * 86400000)), enDias = n => ymd(new Date(hoy.getTime() + n * 86400000));

test('3.1.48: versión, TXT idéntico; el comprobante revierte a 3.1.47 y privacidad/licencia a 3.1.46 byte a byte', () => {
  const { api } = entorno(GS);
  assert.equal(api.APP_VERSION, '3.1.48'); assert.equal(api.APP_VERSION_NUM, 30148);
  assert.equal(GS, fs.readFileSync('servidor/Codigo_MiPedido_3.1.48.txt', 'utf8'));
  assert.equal(require('./proteger-comprobantes.cjs').servidor(GS), fs.readFileSync('servidor/Codigo_MiPedido_3.1.47.txt', 'utf8'));
  assert.equal(require('./proteger-privacidad-licencia.cjs').servidor(GS), fs.readFileSync('servidor/Codigo_MiPedido_3.1.46.txt', 'utf8'));
});

test('licencia interna: la fecha vencida, vacía o rara ya NO corta; el interruptor manual sí', () => {
  const { api } = entorno(GS), E = api.estadoLicencia_;
  assert.equal(E({ licencia_estado: 'activa', licencia_vence: haceDias(10) }).estado, 'activa', 'venció hace 10 días → sigue recibiendo pedidos');
  assert.equal(E({ licencia_estado: 'activa', licencia_vence: haceDias(10) }).vencida, true, 'el dato «vencida» se conserva para mostrarlo');
  assert.equal(E({ licencia_estado: 'activa', licencia_vence: '' }).estado, 'activa', 'sin fecha → activa');
  assert.equal(E({ licencia_estado: 'activa', licencia_vence: '2026-13-45' }).estado, 'activa', 'fecha rara → activa');
  assert.equal(E({ licencia_estado: 'activa', licencia_vence: enDias(300) }).estado, 'activa');
  assert.equal(E({ licencia_estado: 'suspendida', licencia_vence: enDias(300) }).estado, 'suspendida', 'interruptor manual');
  assert.equal(E({ licencia_estado: '', licencia_vence: enDias(300) }).estado, 'suspendida', 'estado vacío sigue igual que antes');
});

test('pedido de un cliente con la licencia interna vencida: ya no sale «no estamos recibiendo pedidos»', () => {
  const intentar = (filas) => { const { api } = entorno(GS); api.agregarFilas_('configuracion', filas); try { api.accionPedidoCrear_({ items: [] }, {}, true); return 'sin error'; } catch (e) { return String(e.codigo || e.code || e.message); } };
  assert.notEqual(intentar([['licencia_estado', 'activa', new Date(), 's'], ['licencia_vence', haceDias(5), new Date(), 's']]), 'LICENCIA', 'vencida hace 5 días: no bloquea');
  assert.notEqual(intentar([['licencia_estado', 'activa', new Date(), 's'], ['licencia_vence', '', new Date(), 's']]), 'LICENCIA', 'sin fecha: no bloquea');
  assert.equal(intentar([['licencia_estado', 'suspendida', new Date(), 's'], ['licencia_vence', enDias(200), new Date(), 's']]), 'LICENCIA', 'interruptor manual: sigue bloqueando');
});

test('limpieza: se enciende sola una vez, no se duplica y revisa a lo sumo cada 6 h', () => {
  reiniciar(); const { api } = entorno(GS);
  api.asegurarLimpieza_();
  assert.deepEqual(disparadores, ['limpiarDatosViejos'], 'se creó la limpieza diaria');
  const antes = consultasDisparadores; api.asegurarLimpieza_(); api.asegurarLimpieza_();
  assert.equal(consultasDisparadores, antes, 'con la marca de 6 h no vuelve a consultar a Google');
  assert.deepEqual(disparadores, ['limpiarDatosViejos'], 'no se duplica');
  const { api: api2 } = entorno(GS); api2.asegurarLimpieza_();
  assert.deepEqual(disparadores, ['limpiarDatosViejos'], 'otra ejecución con la limpieza ya creada: no duplica');
});

test('limpieza: si Google no deja crearla, el ingreso NO se rompe y se reintenta luego', () => {
  reiniciar(); fallaScriptApp = true; const { api } = entorno(GS);
  assert.doesNotThrow(() => api.asegurarLimpieza_());
  assert.deepEqual(disparadores, []);
  fallaScriptApp = false; api.asegurarLimpieza_();
  assert.deepEqual(disparadores, ['limpiarDatosViejos'], 'sin marca guardada tras el fallo: reintenta y la crea');
});

test('el instalador y el ingreso llaman a la limpieza (fuente)', () => {
  assert.match(GS, /setProperty\('INSTALADO', 'SI'\);\n    try \{ instalarLimpiezaDiaria\(\); \} catch \(e\)/);
  assert.match(GS, /  asegurarLimpieza_\(\); \/\/ 3\.1\.47[^\n]*\n  return \{ ok: true, data: \{ token: token/);
  assert.match(GS, /function limpiarDatosViejos\(\) \{\n  if \(!estaInstalado_\(\)\) return;\n  var cfg = leerConfig_\(\), dias = numero_\(cfg\.dias_guardar_rastreo\) \|\| 30;/, 'la limpieza en sí no cambió');
});

test('la limpieza cumple privacidad.html: GPS de más de 30 días se borra, el reciente se queda', () => {
  reiniciar(); const e = entorno(GS), { api } = e, borradas = [];
  e.hojas.rastreo.deleteRow = f => borradas.push(f);
  const fila = o => api.HOJAS.rastreo.map(c => o[c[0]] !== undefined ? o[c[0]] : '');
  api.agregarFilas_('rastreo', [fila({ id: 'R1', pedido_id: 'P1', fecha: new Date(Date.now() - 40 * 86400000), lat: -0.2, lng: -78.5 }),
    fila({ id: 'R2', pedido_id: 'P2', fecha: new Date(Date.now() - 2 * 86400000), lat: -0.2, lng: -78.5 })]);
  api.limpiarDatosViejos();
  assert.deepEqual(borradas, [2], 'se borra solo la fila del punto de hace 40 días');
});
