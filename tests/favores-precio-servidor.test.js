'use strict';
// 3.1.46 (script) — Favores: el cliente acepta el precio, pide la cancelación y el local cambia de motorizado, con el Codigo.gs REAL y hojas ficticias en memoria. Sin llamadas reales a Google.
// simulado de punta a punta (incluye pantalla anterior con script nuevo, reintentos, otro local y otro celular).
// Los pedidos de comida y las demás hojas no cambian.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const fuente = fs.readFileSync('tests/columnas-por-nombre.test.js', 'utf8');
const base = fuente.slice(fuente.indexOf('function fmt('), fuente.indexOf('// Una «nueva ejecución»'))
  .replace("getUuid: () => '00000000-0000-4000-8000-000000000000'", "getUuid: () => require('node:crypto').randomUUID()")
  .replace("Logger: { log() {} },", "Logger: { log() {} }, DriveApp: { getFileById: id => { if (id !== 'F'.repeat(25)) throw new Error('no existe'); return { getBlob: () => ({ getContentType: () => 'image/jpeg', getBytes: () => [1, 2, 3] }), setTrashed: v => { globalThis.__papelera = (globalThis.__papelera || 0) + (v ? 1 : 0); } }; } },")
  .replace("APP_VERSION};')", "APP_VERSION,accionFavorCrear_,accionFavorConsultar_,accionFavoresListar_,accionFavorActualizar_,ACCIONES,leerConfig_,limpiarDatosViejos};')");
const { entorno } = new Function('require', 'assert', base + ';return {entorno};')(require, assert);
const GS = fs.readFileSync('servidor/Codigo.gs', 'utf8');
const D = { sesion: { usuario: 'jefe', rol: 'dueno', local_id: '' }, dispositivo: 'sim' };
const C1 = { sesion: { usuario: 'caja1', rol: 'cajero', local_id: 'L1' }, dispositivo: 'sim' };
const C2 = { sesion: { usuario: 'caja2', rol: 'cajero', local_id: 'L2' }, dispositivo: 'sim' };
const M1 = { sesion: { usuario: 'pedro', usuario_id: 'U1', rol: 'motorizado', local_id: 'L1' }, dispositivo: 'sim' };
const M2 = { sesion: { usuario: 'juan', usuario_id: 'U2', rol: 'motorizado', local_id: 'L2' }, dispositivo: 'sim' };
function preparar(activo) {
  const e = entorno(GS), { api } = e, fila = (h, o) => api.HOJAS[h].map(c => o[c[0]] !== undefined ? o[c[0]] : '');
  api.agregarFilas_('locales', [fila('locales', { id: 'L1', nombre: 'Local 1', activo: true }), fila('locales', { id: 'L2', nombre: 'Local 2', activo: true })]);
  api.agregarFilas_('motorizados', [fila('motorizados', { id: 'M1', nombre: 'Pedro Pérez', placa: 'ABC-123', usuario_id: 'U1', activo: true, local_id: 'L1' }),
    fila('motorizados', { id: 'M2', nombre: 'Juan', placa: 'XYZ-9', usuario_id: 'U2', activo: true, local_id: 'L2' })]);
  if (activo) api.agregarFilas_('configuracion', [['favores_activo', 'SI', new Date(), 'jefe']]);
  const A = n => (d, ctx) => api.ACCIONES[n].fn(d || {}, ctx);
  return { e, api, A };
}
let op = 0;
const pedido = (extra = {}) => ({ nombre: 'Ana María', telefono: '0991234567', descripcion: 'Comprar paracetamol', recoger: 'Farmacia del centro', destino: 'Av. Amazonas y Colón', op_id: 'op-entrega-' + (++op) + '-abcdef', ...extra });
const FOTO = 'data:image/jpeg;base64,' + Buffer.from('foto').toString('base64');

const TEL = '0991234567';
function nuevo(A, extra) { const f = A('favorCrear')(pedido(extra)).data.favor; const id = A('favoresListar')({}, D).data.favores.filter(x => x.numero === f.numero)[0].id; return { n: f.numero, id }; }
const ver = (A, n, tel = TEL) => A('favorConsultar')({ numero: n, telefono: tel }).data.favor;

test('versión 3.1.46, TXT idéntico, acciones públicas nuevas y columnas al final', () => {
  const { api } = preparar(false);
  assert.equal(api.APP_VERSION, '3.1.46');
  assert.equal(GS, fs.readFileSync('servidor/Codigo_MiPedido_3.1.46.txt', 'utf8'));
  assert.equal(api.ACCIONES.favorResponder.tipo, 'publica'); assert.equal(api.ACCIONES.favorCancelarSolicitar.tipo, 'publica');
  assert.deepEqual(api.HOJAS.favores.slice(-4).map(c => c[0]), ['respuesta_cliente', 'respondido', 'cancelacion_solicitada', 'motivo_cliente']);
  assert.deepEqual(api.HOJAS.favores.slice(0, 26).map(c => c[0]).slice(-1), ['foto_factura'], 'las columnas de antes no se movieron');
});

test('apagado: acciones nuevas se niegan y pedidosNuevos responde igual que antes', () => {
  const { A } = preparar(false);
  assert.throws(() => A('favorResponder')({ numero: 'FAV-0001', telefono: TEL, acepta: true }), x => x.codigo === 'FAVORES_APAGADO');
  assert.throws(() => A('favorCancelarSolicitar')({ numero: 'FAV-0001', telefono: TEL }), x => x.codigo === 'FAVORES_APAGADO');
  const r = A('pedidosNuevos')({}, D).data;
  assert.equal('favores' in r || 'favores_eventos' in r || 'favores_firma' in r, false);
});

test('precio: el local envía, el cliente acepta; no se asigna antes; doble toque no duplica', () => {
  const { e, A } = preparar(true), { n, id } = nuevo(A);
  assert.throws(() => A('favorActualizar')({ id, estado: 'Por confirmar' }, D), /precio/);
  assert.equal(A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '3.5', costo_estimado: '12' }, D).data.favor.estado, 'Por confirmar');
  let f = ver(A, n); assert.equal(f.puede_responder, true); assert.equal(f.tarifa, 3.5); assert.equal(f.flujo, 2);
  assert.throws(() => A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M1' }, D), /No se puede pasar/);
  assert.throws(() => A('favorResponder')({ numero: n, telefono: TEL, acepta: true, tarifa: 4 }), /precio cambió/);
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: true, tarifa: 3.5 }).data.favor.estado, 'Aceptado');
  const filas = JSON.stringify(e.hojas.favores.datos);
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: true }).data.repetido, true);
  assert.equal(JSON.stringify(e.hojas.favores.datos), filas, 'el reintento no escribe nada');
  assert.throws(() => A('favorActualizar')({ id, tarifa: '9' }, D), /ya aceptó/);
  assert.equal(A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M1' }, D).data.favor.estado, 'Asignado');
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: true }).data.repetido, true, 'reintento tardío tras asignar');
});

test('«No, gracias»: el local ve el aviso y manda otro precio; el cliente lo acepta', () => {
  const { A } = preparar(true), { n, id } = nuevo(A);
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D);
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: false }).data.favor.respuesta_cliente, 'No acepta');
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: false }).data.repetido, true);
  assert.equal(ver(A, n).puede_responder, false, 'ya respondió: espera otro precio');
  const ev = A('pedidosNuevos')({}, D).data.favores_eventos;
  assert.equal(ev.length, 1); assert.equal(ev[0].estado, 'no_acepto'); assert.equal(ev[0].nombre_aviso, 'Ana');
  const f1 = A('pedidosNuevos')({}, D).data.favores_firma;
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '4', costo_estimado: '', nota_local: 'Último precio' }, D);
  assert.notEqual(A('pedidosNuevos')({}, D).data.favores_firma, f1, 'la firma cambia y el panel se actualiza solo');
  assert.equal(A('pedidosNuevos')({}, D).data.favores_eventos.length, 0);
  const f = ver(A, n); assert.equal(f.puede_responder, true); assert.equal(f.tarifa, 4); assert.equal(f.respuesta_cliente, '');
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: true, tarifa: 4 }).data.favor.estado, 'Aceptado');
  assert.equal(A('pedidosNuevos')({}, D).data.favores_eventos[0].estado, 'acepto');
});

test('el cliente no responde: el favor sigue esperando; el local puede cancelarlo', () => {
  const { A } = preparar(true), { n, id } = nuevo(A);
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D);
  assert.equal(ver(A, n).estado, 'Por confirmar');
  assert.equal(A('favorActualizar')({ id, estado: 'Cancelado' }, D).data.favor.estado, 'Cancelado');
  assert.throws(() => A('favorResponder')({ numero: n, telefono: TEL, acepta: true }), /ya no espera/);
});

test('seguridad: otro celular no responde ni cancela; el freno corta los intentos', () => {
  const { A } = preparar(true), { n, id } = nuevo(A);
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D);
  assert.throws(() => A('favorResponder')({ numero: n, telefono: '0987654321', acepta: true }), x => x.codigo === 'NO_EXISTE');
  assert.throws(() => A('favorCancelarSolicitar')({ numero: n, telefono: '0987654321' }), x => x.codigo === 'NO_EXISTE');
  for (let i = 0; i < 9; i++) assert.throws(() => A('favorResponder')({ numero: 'FAV-9999', telefono: '0987654321', acepta: true }), x => x.codigo === 'NO_EXISTE');
  assert.throws(() => A('favorResponder')({ numero: n, telefono: '0987654321', acepta: true }), x => x.codigo === 'FRENO');
  assert.equal(ver(A, n).estado, 'Por confirmar', 'nada cambió');
});

test('cancelar sin motorizado: se cancela al toque; repetir no duplica', () => {
  for (const paso of ['Recibido', 'Por confirmar', 'Aceptado']) {
    const { A } = preparar(true), { n, id } = nuevo(A);
    if (paso !== 'Recibido') A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D);
    if (paso === 'Aceptado') A('favorResponder')({ numero: n, telefono: TEL, acepta: true });
    const r = A('favorCancelarSolicitar')({ numero: n, telefono: TEL, motivo: 'Ya no lo necesito' }).data;
    assert.equal(r.cancelado, true); assert.equal(r.favor.estado, 'Cancelado');
    assert.equal(A('favorCancelarSolicitar')({ numero: n, telefono: TEL }).data.repetido, true);
    const ev = A('pedidosNuevos')({}, D).data.favores_eventos; assert.equal(ev[0].estado, 'cancelo');
    assert.equal(A('favoresListar')({}, D).data.favores[0].motivo_cliente, 'Ya no lo necesito');
  }
});

test('cancelar con motorizado: el local acepta o rechaza; en camino «llama al local»', () => {
  const { A } = preparar(true), { n, id } = nuevo(A);
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D); A('favorResponder')({ numero: n, telefono: TEL, acepta: true });
  A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M1' }, D);
  let r = A('favorCancelarSolicitar')({ numero: n, telefono: TEL, motivo: 'Me equivoqué' }).data;
  assert.equal(r.cancelado, false); assert.equal(r.favor.cancelacion, 'Pendiente'); assert.equal(r.favor.estado, 'Asignado'); assert.equal(r.favor.puede_cancelar, false);
  assert.equal(A('favorCancelarSolicitar')({ numero: n, telefono: TEL }).data.repetido, true);
  assert.equal(A('pedidosNuevos')({}, D).data.favores_eventos[0].estado, 'cancelar');
  assert.equal(A('favorActualizar')({ id, cancelacion: 'rechazar' }, D).data.favor.cancelacion, 'Rechazada');
  assert.equal(A('favorActualizar')({ id, cancelacion: 'rechazar' }, D).data.repetido, true);
  assert.equal(ver(A, n).estado, 'Asignado'); assert.equal(A('pedidosNuevos')({}, D).data.favores_eventos.length, 0);
  A('favorCancelarSolicitar')({ numero: n, telefono: TEL });
  const c = A('favorActualizar')({ id, estado: 'Cancelado' }, D).data.favor; assert.equal(c.estado, 'Cancelado'); assert.equal(c.cancelacion, 'Aceptada');
  const b = nuevo(A, { op_id: 'op-otro-cancelar-123' });
  A('favorActualizar')({ id: b.id, estado: 'Por confirmar', tarifa: '5' }, D); A('favorResponder')({ numero: b.n, telefono: TEL, acepta: true });
  A('favorActualizar')({ id: b.id, estado: 'Asignado', motorizado_id: 'M1' }, D); A('favorSali')({ id: b.id }, M1);
  assert.throws(() => A('favorCancelarSolicitar')({ numero: b.n, telefono: TEL }), x => x.codigo === 'EN_CAMINO');
  assert.throws(() => A('favorActualizar')({ id: c.id || id, cancelacion: 'rechazar' }, D), /cerrado/);
});

test('cambiar motorizado: solo antes de «Salí», solo activos del local; el anterior deja de verlo', () => {
  const { api, A } = preparar(true), { n, id } = nuevo(A);
  api.agregarFilas_('motorizados', [api.HOJAS.motorizados.map(c => ({ id: 'M3', nombre: 'Luis', placa: 'LUI-1', usuario_id: 'U3', activo: true, local_id: 'L1' })[c[0]] ?? ''),
    api.HOJAS.motorizados.map(c => ({ id: 'M4', nombre: 'Inactivo', usuario_id: 'U4', activo: false, local_id: 'L1' })[c[0]] ?? '')]);
  const M3 = { sesion: { usuario: 'luis', usuario_id: 'U3', rol: 'motorizado', local_id: 'L1' }, dispositivo: 'sim' };
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D); A('favorResponder')({ numero: n, telefono: TEL, acepta: true });
  A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M1' }, D);
  assert.equal(A('misEntregas')({}, M1).data.favores.length, 1);
  assert.throws(() => A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M2' }, D), /no atiende/);
  assert.throws(() => A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M4' }, D), /activo/);
  const r = A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M3' }, D).data.favor;
  assert.equal(r.motorizado, 'Luis'); assert.equal(r.estado, 'Asignado');
  assert.equal(A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M3' }, D).data.repetido, true);
  assert.equal(A('misEntregas')({}, M1).data.favores.length, 0, 'Pedro ya no lo ve');
  assert.equal(A('misEntregas')({}, M3).data.favores[0].numero, n);
  assert.equal(ver(A, n).motorizado_placa, 'LUI-1');
  assert.throws(() => A('favorSali')({ id }, M1), x => x.codigo === 'PERMISO');
  A('favorSali')({ id }, M3);
  assert.throws(() => A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M1' }, D), /No se puede pasar de En camino/);
  assert.equal(A('misEntregas')({}, M3).data.favores[0].motivo_cliente, undefined, 'el motorizado no ve datos de más');
});

test('pantalla anterior (3.1.72/3.1.73) con script nuevo: «Aceptar» pasa a esperar al cliente; doble toque no rompe', () => {
  const { A } = preparar(true), { n, id } = nuevo(A);
  assert.equal(A('favorActualizar')({ id, estado: 'Aceptado', tarifa: '3' }, D).data.favor.estado, 'Por confirmar');
  assert.equal(A('favorActualizar')({ id, estado: 'Aceptado', tarifa: '3' }, D).data.repetido, true);
  assert.equal(ver(A, n).puede_responder, true);
  assert.deepEqual(A('pedidosNuevos')({}, D).data.favores, [], 'la lista vieja de avisos solo trae Recibido: la pantalla anterior no repite «nuevo pedido»');
});

test('cajero: solo su local en avisos, firma y acciones', () => {
  const { A } = preparar(true), a = nuevo(A), b = nuevo(A, { local_id: 'L2', op_id: 'op-otro-local-12345' });
  A('favorActualizar')({ id: b.id, estado: 'Por confirmar', tarifa: '5' }, C2); A('favorResponder')({ numero: b.n, telefono: TEL, acepta: false });
  assert.equal(A('pedidosNuevos')({}, C1).data.favores_eventos.length, 0);
  assert.equal(A('pedidosNuevos')({}, C2).data.favores_eventos.length, 1);
  assert.throws(() => A('favorActualizar')({ id: b.id, cancelacion: 'rechazar' }, C1), x => x.codigo === 'PERMISO');
  assert.ok(a.id);
});

test('favor creado con el script anterior (sin columnas nuevas) sigue funcionando', () => {
  const { e, api, A } = preparar(true), { n, id } = nuevo(A);
  const h = e.hojas.favores; const ancho = api.HOJAS.favores.length - 4;
  h.datos = h.datos.map(r => r.slice(0, ancho));
  const f = ver(A, n); assert.equal(f.estado, 'Recibido'); assert.equal(f.respuesta_cliente, ''); assert.equal(f.cancelacion, '');
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '2' }, D);
  assert.equal(A('favorResponder')({ numero: n, telefono: TEL, acepta: true }).data.favor.estado, 'Aceptado');
});

test('pedidos de comida, caja, inventario y demás hojas no cambian con todo el flujo de favores', () => {
  const { e, A } = preparar(true), foto = () => JSON.stringify(Object.keys(e.hojas).filter(h => !['favores', 'bitacora', 'configuracion'].includes(h)).map(h => [h, e.hojas[h].datos]));
  const antes = foto(), { n, id } = nuevo(A);
  A('favorActualizar')({ id, estado: 'Por confirmar', tarifa: '5' }, D); A('favorResponder')({ numero: n, telefono: TEL, acepta: true });
  A('favorActualizar')({ id, estado: 'Asignado', motorizado_id: 'M1' }, D); A('favorCancelarSolicitar')({ numero: n, telefono: TEL }); A('favorActualizar')({ id, cancelacion: 'rechazar' }, D);
  A('favorSali')({ id }, M1); A('favorEntregado')({ id }, M1);
  assert.equal(foto(), antes);
});
