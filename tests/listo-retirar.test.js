'use strict';
// 3.1.69 — «Listo para retirar» (retiro y mesa): el local avisa que el pedido está listo y el cliente lo ve. No hay estado nuevo.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const gs = fs.readFileSync('servidor/Codigo.gs', 'utf8'), pd = fs.readFileSync('js/pedidos.js', 'utf8'), pc = fs.readFileSync('js/pedir.js', 'utf8');
const fn = (src, nombre) => { const i = src.indexOf('function ' + nombre + '('); assert.ok(i >= 0, nombre); return src.slice(i, src.indexOf('\n}\n', i) + 3); };

test('servidor: columna listo, acción para dueño y cajero (versión actual en listo-retirar)', () => {
  assert.match(gs, /\['listo', 'd'\]/);
  assert.match(gs, /pedidoListo:\s+\{ tipo: 'sesion',\s+roles: \['dueno', 'cajero'\], fn: accionPedidoListo_ \}/);
  assert.match(gs, /APP_VERSION = '3\.1\.4[12345678]'/); assert.match(gs, /APP_VERSION_NUM = 3014[12345678]/);
  assert.equal(require('./proteger-gps-limites.cjs').servidor(gs), fs.readFileSync('servidor/Codigo_MiPedido_3.1.41.txt', 'utf8'));
});
test('servidor: solo Preparando, solo retiro/mesa, respeta cambios pendientes y pago, no repite, deja bitácora', () => {
  const f = fn(gs, 'accionPedidoListo_');
  assert.match(f, /String\(p\.estado\) !== 'Preparando'/);
  assert.match(f, /tipoEntrega_\(p\) === 'domicilio'/);
  assert.match(f, /CAMBIO_PENDIENTE/); assert.match(f, /exigirPagoVerificado_\(p\)/);
  assert.match(f, /p\.listo instanceof Date/); assert.match(f, /bitacora_\(ctx\.sesion, 'PEDIDOS', 'LISTO'/);
  assert.match(f, /candado_\(\)/); assert.match(f, /desde/);
  assert.doesNotMatch(f, /estado: 'Listo'/, 'no crea un estado nuevo');
});
test('servidor: el cliente recibe la hora «listo» y el estado sigue siendo Preparando', () => {
  assert.match(gs, /entregado: iso_\(p\.entregado\), listo: iso_\(p\.listo\)/);
  assert.match(gs, /ESTADOS\s*=\s*\['Recibido', 'Preparando', 'En camino', 'Entregado', 'Anulado'\]|var ESTADOS/);
});
test('administrador: botón «Listo para retirar» solo en retiro/mesa, luego constancia + entregar, y mensaje de WhatsApp', () => {
  assert.match(pd, /data-accion="listo"/);
  assert.match(pd, /if \(p\.estado === 'Preparando' && !dom\) principal = \(p\.listo/);
  assert.match(pd, /que === 'listo'\) return guardar\(boton, 'pedidoListo', \{ id: id, desde: p\.estado \}/);
  assert.match(pd, /ya está listo! ✅/);
  assert.match(pd, /esperando que lo/);
});
test('cliente: 4 pasos en retiro/mesa, aviso verde «listo», el QR sigue visible hasta entregar', () => {
  assert.match(pc, /pasos = \['Recibido', 'Preparando', 'Listo', 'Entregado'\]/);
  assert.match(pc, /listoYa \? 2 :/);
  assert.match(pc, /data-listo-retirar/); assert.match(pc, /Pasa a retirarlo y muestra tu código QR/);
  assert.match(pc, /r\.estado !== 'Entregado' && !listoYa/);
  assert.match(pc, /FINALES\.indexOf\(r\.estado\) < 0 \? '<div class="qr-pedido" data-qr-seguimiento>/);
  assert.match(pc, /var PASOS_SEG = \['Recibido', 'Preparando', 'En camino', 'Entregado'\]/, 'domicilio no cambia');
});
test('simulación del seguimiento: domicilio igual; retiro Preparando sin/con listo; Entregado', () => {
  const m = pc.match(/function tarjetaSeguimiento\(r, x, solicitudes\) \{([\s\S]*?)var digital/); assert.ok(m);
  const correr = (r) => { let pasos, nombreFin, i; const tipo = r.tipo_entrega; const PASOS_SEG = ['Recibido', 'Preparando', 'En camino', 'Entregado'];
    new Function('r', 'PASOS_SEG', 'out', m[1] + ';out.pasos=pasos;out.i=i;out.listoYa=typeof listoYa!=="undefined"?listoYa:false;')(r, PASOS_SEG, (pasos = {}, pasos)); return pasos; };
  assert.deepEqual(correr({ tipo_entrega: 'domicilio', estado: 'En camino' }).pasos, ['Recibido', 'Preparando', 'En camino', 'Entregado']);
  let o = correr({ tipo_entrega: 'retiro', estado: 'Preparando' }); assert.equal(o.i, 1); assert.equal(o.listoYa, false);
  o = correr({ tipo_entrega: 'retiro', estado: 'Preparando', listo: '2026-12-01T10:00:00Z' }); assert.equal(o.i, 2); assert.equal(o.listoYa, true);
  o = correr({ tipo_entrega: 'mesa', estado: 'Entregado' }); assert.equal(o.i, 3);
  o = correr({ tipo_entrega: 'retiro', estado: 'Anulado' }); assert.equal(o.i, -1);
});

/* Comportamiento real de accionPedidoListo_ con dependencias simuladas. */
function servidor(p, extra) {
  const escrituras = [], bit = [];
  const deps = Object.assign({
    candado_: () => ({ releaseLock() {} }),
    buscarPedido_: () => p,
    tipoEntrega_: (x) => String(x.tipo_entrega || '') || (x.zona_id ? 'domicilio' : 'retiro'),
    SpreadsheetApp: { getActive: () => ({ getSheetByName: () => ({}) }) },
    cambiosPedido_: () => [],
    exigirPagoVerificado_: () => {},
    actualizarCampos_: (h, f, act, c) => { escrituras.push(c); Object.assign(p, c); },
    bitacora_: (...a) => bit.push(a),
    pedidoSalida_: (x) => ({ numero: x.numero, listo: x.listo || '' }),
    fallo_: (m, c) => { const e = new Error(m); e.codigo = c; return e; },
  }, extra || {});
  const f = new Function(...Object.keys(deps), fn(gs, 'accionPedidoListo_') + ';return accionPedidoListo_;')(...Object.values(deps));
  return { f, escrituras, bit, ctx: { sesion: { usuario: 'l1c01', rol: 'cajero' }, dispositivo: 't' } };
}
test('servidor (simulado): marca listo en retiro Preparando, deja bitácora y no cambia el estado', () => {
  const p = { id: 'P1', numero: 'PED-1', estado: 'Preparando', tipo_entrega: 'retiro', _fila: 2 }; const s = servidor(p);
  const r = s.f({ id: 'P1', desde: 'Preparando' }, s.ctx);
  assert.equal(r.ok, true); assert.ok(p.listo instanceof Date); assert.equal(p.estado, 'Preparando');
  assert.deepEqual(Object.keys(s.escrituras[0]), ['listo']); assert.equal(s.bit.length, 1); assert.equal(s.bit[0][2], 'LISTO');
});
test('servidor (simulado): mesa también; domicilio, otro estado y estado cambiado se rechazan', () => {
  let p = { id: 'P1', numero: 'PED-1', estado: 'Preparando', tipo_entrega: 'mesa', _fila: 2 }; let s = servidor(p);
  assert.equal(s.f({ id: 'P1' }, s.ctx).ok, true);
  p = { id: 'P1', numero: 'PED-1', estado: 'Preparando', zona_id: 'Z1', _fila: 2 }; s = servidor(p);
  assert.throws(() => s.f({ id: 'P1' }, s.ctx), /domicilio/); assert.equal(s.escrituras.length, 0);
  p = { id: 'P1', numero: 'PED-1', estado: 'Recibido', tipo_entrega: 'retiro', _fila: 2 }; s = servidor(p);
  assert.throws(() => s.f({ id: 'P1' }, s.ctx), /Preparando/);
  p = { id: 'P1', numero: 'PED-1', estado: 'Entregado', tipo_entrega: 'retiro', _fila: 2 }; s = servidor(p);
  assert.throws(() => s.f({ id: 'P1', desde: 'Preparando' }, s.ctx), /cambió/);
});
test('servidor (simulado): doble toque no repite; cambio pendiente y pago sin verificar bloquean', () => {
  let p = { id: 'P1', numero: 'PED-1', estado: 'Preparando', tipo_entrega: 'retiro', listo: new Date(0), _fila: 2 }; let s = servidor(p);
  assert.equal(s.f({ id: 'P1' }, s.ctx).ok, true); assert.equal(s.escrituras.length, 0); assert.equal(s.bit.length, 0);
  p = { id: 'P1', numero: 'PED-1', estado: 'Preparando', tipo_entrega: 'retiro', _fila: 2 };
  s = servidor(p, { cambiosPedido_: () => [{ pedido_id: 'P1', estado: 'Pendiente' }] });
  assert.throws(() => s.f({ id: 'P1' }, s.ctx), (e) => e.codigo === 'CAMBIO_PENDIENTE'); assert.equal(s.escrituras.length, 0);
  p = { id: 'P1', numero: 'PED-1', estado: 'Preparando', tipo_entrega: 'retiro', _fila: 2 };
  s = servidor(p, { exigirPagoVerificado_: () => { throw new Error('Primero verifique el pago'); } });
  assert.throws(() => s.f({ id: 'P1' }, s.ctx), /verifique el pago/); assert.equal(s.escrituras.length, 0);
});
