'use strict';
// 3.1.44 (script) — Favores fase 1 con el Codigo.gs REAL y hojas ficticias en memoria. Sin llamadas reales a Google.
// Apagado de fábrica = nada cambia; encendido: crear, consultar, listar por local, tarifa, asignar y cerrar, con frenos y permisos.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const fuente = fs.readFileSync('tests/columnas-por-nombre.test.js', 'utf8');
const base = fuente.slice(fuente.indexOf('function fmt('), fuente.indexOf('// Una «nueva ejecución»'))
  .replace("getUuid: () => '00000000-0000-4000-8000-000000000000'", "getUuid: () => require('node:crypto').randomUUID()") // ids distintos, como en Google
  .replace("APP_VERSION};')", "APP_VERSION,accionFavorCrear_,accionFavorConsultar_,accionFavoresListar_,accionFavorActualizar_,accionConfigGuardar_,leerConfig_,ACCIONES};')");
const { entorno } = new Function('require', 'assert', base + ';return {entorno};')(require, assert);
const GS = fs.readFileSync('servidor/Codigo.gs', 'utf8');
const D = { sesion: { usuario: 'jefe', rol: 'dueno', local_id: '' }, dispositivo: 'sim' };
const C1 = { sesion: { usuario: 'caja1', rol: 'cajero', local_id: 'L1' }, dispositivo: 'sim' };
const C2 = { sesion: { usuario: 'caja2', rol: 'cajero', local_id: 'L2' }, dispositivo: 'sim' };
function preparar(activo) {
  const e = entorno(GS), { api } = e, fila = (h, o) => api.HOJAS[h].map(c => o[c[0]] !== undefined ? o[c[0]] : '');
  api.agregarFilas_('locales', [fila('locales', { id: 'L1', nombre: 'Local 1', activo: true }), fila('locales', { id: 'L2', nombre: 'Local 2', activo: true })]);
  api.agregarFilas_('motorizados', [fila('motorizados', { id: 'M1', nombre: 'Pedro', activo: true, local_id: 'L1' }), fila('motorizados', { id: 'M2', nombre: 'Juan', activo: true, local_id: 'L2' }), fila('motorizados', { id: 'M9', nombre: 'Viejo', activo: false, local_id: 'TODOS' })]);
  if (activo) api.agregarFilas_('configuracion', [['favores_activo', 'SI', new Date(), 'jefe'], ['favores_nombre', 'Mandados', new Date(), 'jefe']]);
  return e;
}
let op = 0;
const pedido = (extra = {}) => ({ nombre: 'Ana', telefono: '0991234567', descripcion: 'Comprar paracetamol', recoger: 'Farmacia del centro', destino: 'Av. Siempre Viva 123', op_id: 'op-favor-' + (++op) + '-abcdef', ...extra });
const fotoHojas = e => JSON.stringify(Object.keys(e.hojas).filter(h => !['favores', 'bitacora', 'configuracion'].includes(h)).map(h => [h, e.hojas[h].datos]));

test('apagado de fábrica: el servicio no existe para el cliente y no se escribe nada', () => {
  const e = preparar(false), { api } = e;
  assert.equal(api.leerConfig_().favores_activo, 'NO');
  const antes = JSON.stringify(e.hojas);
  assert.throws(() => api.accionFavorCrear_(pedido()), x => x.codigo === 'FAVORES_APAGADO');
  assert.throws(() => api.accionFavorConsultar_({ numero: 'FAV-0001', telefono: '0991234567' }), x => x.codigo === 'FAVORES_APAGADO');
  assert.deepEqual(api.accionFavoresListar_({}, D).data, { activo: false, nombre: 'Favores', favores: [] });
  assert.throws(() => api.accionFavorActualizar_({ id: 'x', estado: 'Aceptado' }, D), x => x.codigo === 'FAVORES_APAGADO');
  assert.equal(JSON.stringify(e.hojas), antes, 'ninguna hoja cambió');
});

test('acciones nuevas registradas con los roles correctos; las de antes intactas', () => {
  const { api } = preparar(false);
  assert.equal(api.ACCIONES.favorCrear.tipo, 'publica'); assert.equal(api.ACCIONES.favorConsultar.tipo, 'publica');
  assert.deepEqual(api.ACCIONES.favoresListar.roles, ['dueno', 'cajero']); assert.deepEqual(api.ACCIONES.favorActualizar.roles, ['dueno', 'cajero']);
  assert.deepEqual(Object.keys(api.ACCIONES).filter(k => /^favor/i.test(k)), ['favorCrear', 'favorConsultar', 'favoresListar', 'favorActualizar', 'favorSali', 'favorEntregado', 'favorFotoVer', 'favorResponder', 'favorCancelarSolicitar']); // 3.1.45: +3 del motorizado
  assert.deepEqual(api.ACCIONES.pedidoCrear, { tipo: 'publica', fn: api.ACCIONES.pedidoCrear.fn });
});

test('crear: número, estado Recibido, primer local activo, nombre del servicio configurable', () => {
  const e = preparar(true), { api } = e, antes = fotoHojas(e);
  const r = api.accionFavorCrear_(pedido()).data.favor;
  assert.equal(r.numero, 'FAV-0001'); assert.equal(r.estado, 'Recibido'); assert.equal(r.tarifa, ''); assert.equal(r.motorizado, '');
  assert.equal(r.cliente_telefono, undefined, 'la respuesta pública no devuelve el celular');
  const lista = api.accionFavoresListar_({}, D).data;
  assert.equal(lista.nombre, 'Mandados'); assert.equal(lista.favores[0].local_id, 'L1'); assert.equal(lista.favores[0].cliente_telefono, '+593991234567');
  assert.equal(fotoHojas(e), antes, 'pedidos, platos, caja, inventario y demás hojas intactos');
});

test('reintento por mala señal (mismo op_id) no duplica; otro celular con ese op_id se rechaza', () => {
  const { api } = preparar(true), p = pedido();
  api.accionFavorCrear_(p);
  const otra = api.accionFavorCrear_(p).data;
  assert.equal(otra.repetido, true); assert.equal(otra.favor.numero, 'FAV-0001');
  assert.equal(api.accionFavoresListar_({}, D).data.favores.length, 1);
  assert.throws(() => api.accionFavorCrear_({ ...p, telefono: '0987654321' }), /no válida/);
});

test('datos inválidos no se guardan', () => {
  const { api } = preparar(true);
  for (const malo of [{ nombre: '' }, { descripcion: 'abc' }, { recoger: '' }, { destino: '' }, { op_id: 'x' }, { telefono: '' }, { telefono: 'abc' }, { local_id: 'L99' }])
    assert.throws(() => api.accionFavorCrear_(pedido(malo)), undefined, JSON.stringify(malo));
  assert.equal(api.accionFavoresListar_({}, D).data.favores.length, 0);
});

test('freno: más de 5 favores seguidos desde el mismo celular se bloquea', () => {
  const { api } = preparar(true);
  for (let i = 0; i < 5; i++) api.accionFavorCrear_(pedido());
  assert.throws(() => api.accionFavorCrear_(pedido()), x => x.codigo === 'FRENO');
  api.accionFavorCrear_(pedido({ telefono: '0987654321' }));
});

test('consultar: solo con número y celular correctos; sin datos internos', () => {
  const { api } = preparar(true);
  api.accionFavorCrear_(pedido());
  const ok = api.accionFavorConsultar_({ numero: 'fav-0001', telefono: '0991234567' }).data;
  assert.equal(ok.encontrado, true); assert.equal(ok.favor.estado, 'Recibido'); assert.equal(ok.favor.id, undefined); assert.equal(ok.favor.cliente_telefono, undefined);
  assert.equal(api.accionFavorConsultar_({ numero: 'FAV-0001', telefono: '0987654321' }).data.encontrado, false);
});

test('cada local ve y maneja solo lo suyo; el dueño ve todo', () => {
  const { api } = preparar(true);
  api.accionFavorCrear_(pedido({ local_id: 'L1' })); api.accionFavorCrear_(pedido({ local_id: 'L2', telefono: '0987654321' }));
  assert.equal(api.accionFavoresListar_({}, D).data.favores.length, 2);
  assert.deepEqual(api.accionFavoresListar_({}, C1).data.favores.map(f => f.local_id), ['L1']);
  assert.throws(() => api.accionFavoresListar_({ local_id: 'L2' }, C1), x => x.codigo === 'PERMISO');
  const deL2 = api.accionFavoresListar_({}, C2).data.favores[0];
  assert.throws(() => api.accionFavorActualizar_({ id: deL2.id, tarifa: 2 }, C1), x => x.codigo === 'PERMISO');
});

test('flujo completo: tarifa, aceptar, asignar, entregar; reglas de cada paso', () => {
  const { api } = preparar(true);
  const id = (api.accionFavorCrear_(pedido()), api.accionFavoresListar_({}, C1).data.favores[0].id);
  assert.throws(() => api.accionFavorActualizar_({ id, estado: 'Entregado' }, C1), x => x.codigo === 'ESTADO');
  assert.throws(() => api.accionFavorActualizar_({ id, estado: 'Aceptado' }, C1), /precio/); // 3.1.46: el precio se envía al cliente
  assert.throws(() => api.accionFavorActualizar_({ id, tarifa: -1 }, C1), /Tarifa no válido/);
  let f = api.accionFavorActualizar_({ id, estado: 'Aceptado', tarifa: '2.5', costo_estimado: 4.2, nota_local: 'Pague en efectivo' }, C1).data.favor;
  assert.equal(f.estado, 'Por confirmar'); assert.equal(f.tarifa, 2.5); assert.equal(f.costo_estimado, 4.2); // 3.1.46: espera al cliente
  assert.equal(api.ACCIONES.favorResponder.fn({ numero: 'FAV-0001', telefono: '0991234567', acepta: true }).data.favor.estado, 'Aceptado');
  assert.equal(api.accionFavorActualizar_({ id, estado: 'Aceptado' }, C1).data.repetido, true);
  assert.throws(() => api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M9' }, C1), /motorizado activo/);
  assert.throws(() => api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M2' }, C1), /no atiende/);
  f = api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M1' }, C1).data.favor;
  assert.equal(f.motorizado, 'Pedro');
  assert.equal(api.accionFavorConsultar_({ numero: 'FAV-0001', telefono: '0991234567' }).data.favor.motorizado, 'Pedro');
  api.accionFavorActualizar_({ id, estado: 'Entregado' }, C1);
  assert.throws(() => api.accionFavorActualizar_({ id, tarifa: 9 }, C1), /cerrado/);
  assert.throws(() => api.accionFavorActualizar_({ id, estado: 'Cancelado' }, C1), x => x.codigo === 'ESTADO');
});

test('configuración: solo SI o NO, y nombre de 1 a 30 letras', () => {
  const { api } = preparar(false);
  assert.throws(() => api.accionConfigGuardar_({ config: { favores_activo: 'TAL VEZ' } }, D), /no válido/);
  assert.throws(() => api.accionConfigGuardar_({ config: { favores_nombre: 'x'.repeat(31) } }, D), /Nombre del servicio/);
});

test('hoja vieja sin pestaña favores: la versión nueva la crea sola sin tocar las demás', () => {
  const e = preparar(false), { api } = e;
  delete e.hojas.favores; const antes = fotoHojas(e);
  e.props.set('HOJAS_VERSION', '3.1.43'); api.asegurarHojas_();
  assert.deepEqual(e.hojas.favores.datos[0], api.HOJAS.favores.map(c => c[0]));
  assert.equal(fotoHojas(e), antes);
});
