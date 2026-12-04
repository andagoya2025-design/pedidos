'use strict';
// 3.1.45 (script) — Favores entrega 1 y 2 con el Codigo.gs REAL y hojas ficticias en memoria. Sin llamadas reales a Google.
// Simulación de punta a punta: cliente pide (con mapa) → aviso al local → acepta → asigna → aviso al motorizado → Salí →
// el cliente ve «En camino» con nombre y placa → Entregado con foto de factura → cerrado. Apagado = respuestas de antes.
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

test('acciones del motorizado y de la foto: registradas con los roles correctos', () => {
  const { api } = preparar(false);
  assert.deepEqual(api.ACCIONES.favorSali.roles, ['motorizado']); assert.deepEqual(api.ACCIONES.favorEntregado.roles, ['motorizado']);
  assert.deepEqual(api.ACCIONES.favorFotoVer.roles, ['dueno', 'cajero', 'motorizado']);
  assert.equal(api.APP_VERSION, '3.1.46'); // 3.1.46: precio que acepta el cliente
});

test('apagado: pedidosNuevos y misEntregas responden igual que antes (sin campo «favores») y las acciones nuevas se niegan', () => {
  const { api, A } = preparar(false);
  assert.equal('favores' in A('pedidosNuevos')({}, D).data, false);
  assert.equal('favores' in A('misEntregas')({}, M1).data, false);
  assert.throws(() => A('favorSali')({ id: 'x' }, M1), x => x.codigo === 'FAVORES_APAGADO');
  assert.throws(() => A('favorEntregado')({ id: 'x' }, M1), x => x.codigo === 'FAVORES_APAGADO');
});

test('punta a punta: aviso al local, mapa, motorizado, estados del cliente y foto de factura', () => {
  const { e, api, A } = preparar(true);
  // 1. El cliente pide con el punto de recogida (enlace de mapa ya resuelto) y su ubicación de destino.
  const f = api.accionFavorCrear_(pedido({ recoger_lat: -0.2201, recoger_lng: -78.5123, lat: -0.19, lng: -78.49 })).data.favor;
  assert.equal(f.estado, 'Recibido'); assert.equal(f.recoger_lat, undefined, 'la respuesta pública no devuelve coordenadas');
  // 2. El local recibe el aviso (una sola lectura, nombre corto) y ve el mapa en su lista.
  let avisos = A('pedidosNuevos')({}, D).data.favores;
  assert.equal(avisos.length, 1); assert.equal(avisos[0].numero, 'FAV-0001'); assert.equal(avisos[0].nombre_aviso, 'Ana');
  assert.deepEqual(Object.keys(avisos[0]).sort(), ['id', 'nombre_aviso', 'numero'], 'sin celular ni dirección en el aviso');
  assert.equal(A('pedidosNuevos')({}, C2).data.favores.length, 0, 'el cajero de otro local no recibe el aviso');
  const listado = api.accionFavoresListar_({}, C1).data.favores[0];
  assert.equal(listado.recoger_lat, -0.2201); assert.equal(listado.recoger_lng, -78.5123); assert.equal(listado.lat, -0.19); assert.equal(listado.tiene_foto, false);
  // 3. Acepta con tarifa: el aviso se apaga solo.
  api.accionFavorActualizar_({ id: listado.id, estado: 'Aceptado', tarifa: '2.5', costo_estimado: '5' }, C1); api.ACCIONES.favorResponder.fn({ numero: 'FAV-0001', telefono: '0991234567', acepta: true }); /* 3.1.46: el cliente acepta el precio */
  assert.equal(A('pedidosNuevos')({}, D).data.favores.length, 0);
  // 4. Antes de asignar, el motorizado no lo ve.
  assert.deepEqual(A('misEntregas')({}, M1).data.favores, []);
  api.accionFavorActualizar_({ id: listado.id, estado: 'Asignado', motorizado_id: 'M1' }, C1);
  // 5. El motorizado lo ve en Mis entregas (con lo necesario para ir), el otro motorizado no.
  const mio = A('misEntregas')({}, M1).data.favores;
  assert.equal(mio.length, 1); assert.equal(mio[0].estado, 'Asignado'); assert.equal(mio[0].cliente_telefono, '+593991234567'); assert.equal(mio[0].tarifa, 2.5);
  assert.equal(mio[0].recoger_lat, -0.2201); assert.equal(mio[0].motorizado, undefined);
  assert.deepEqual(A('misEntregas')({}, M2).data.favores, []);
  assert.throws(() => A('favorSali')({ id: listado.id }, M2), x => x.codigo === 'PERMISO', 'otro motorizado no puede tocarlo');
  assert.throws(() => A('favorEntregado')({ id: listado.id }, M1), x => x.codigo === 'CAMBIO', 'primero Salí');
  // 6. Salí: el cliente ve En camino, con nombre y placa.
  assert.equal(A('favorSali')({ id: listado.id }, M1).data.favor.estado, 'En camino');
  assert.equal(A('favorSali')({ id: listado.id }, M1).data.repetido, true, 'doble toque o reintento no cambia nada');
  const cli = api.accionFavorConsultar_({ numero: 'FAV-0001', telefono: '0991234567' }).data.favor;
  assert.equal(cli.estado, 'En camino'); assert.equal(cli.motorizado, 'Pedro Pérez'); assert.equal(cli.motorizado_placa, 'ABC-123'); assert.ok(cli.en_camino);
  assert.equal(cli.cliente_telefono, undefined); assert.equal(cli.id, undefined);
  // 7. Entregado con foto: si Drive falla, igual se entrega y se avisa (como en pedidos).
  const ent = A('favorEntregado')({ id: listado.id, foto: FOTO, lat: -0.19, lng: -78.49 }, M1).data;
  assert.equal(ent.favor.estado, 'Entregado'); assert.ok(ent.aviso_foto); assert.equal(ent.favor.tiene_foto, false);
  assert.equal(A('favorEntregado')({ id: listado.id }, M1).data.repetido, true);
  assert.equal(api.accionFavorConsultar_({ numero: 'FAV-0001', telefono: '0991234567' }).data.favor.estado, 'Entregado');
  assert.equal(A('misEntregas')({}, M1).data.favores[0].estado, 'Entregado', 'queda en «entregados hoy»');
  assert.throws(() => api.accionFavorActualizar_({ id: listado.id, estado: 'Cancelado' }, C1), x => x.codigo === 'ESTADO', 'cerrado no se edita');
  // 8. Las demás hojas (pedidos, caja, inventario…) no cambian.
  assert.deepEqual(e.hojas.pedidos.datos.slice(1), []); assert.deepEqual(e.hojas.caja.datos.slice(1), []);
});

test('foto de factura privada: la ven el dueño, el cajero de ese local y el motorizado asignado; nadie más', () => {
  const { e, api, A } = preparar(true);
  api.accionFavorCrear_(pedido());
  const id = api.accionFavoresListar_({}, D).data.favores[0].id;
  api.accionFavorActualizar_({ id, estado: 'Aceptado', tarifa: '2' }, D); api.ACCIONES.favorResponder.fn({ numero: 'FAV-0001', telefono: '0991234567', acepta: true }); /* 3.1.46: el cliente acepta el precio */ api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M1' }, D);
  A('favorSali')({ id }, M1); A('favorEntregado')({ id }, M1);
  assert.throws(() => A('favorFotoVer')({ id }, D), x => x.codigo === 'NO_EXISTE', 'sin foto');
  const f = api.leerTabla_('favores')[0]; api.actualizarCampos_('favores', f._fila, f, { foto_factura: 'https://drive.google.com/file/d/' + 'F'.repeat(25) + '/view' });
  assert.match(A('favorFotoVer')({ id }, D).data.imagen, /^data:image\/jpeg;base64,/);
  assert.ok(A('favorFotoVer')({ id }, C1).data.imagen); assert.ok(A('favorFotoVer')({ id }, M1).data.imagen);
  assert.throws(() => A('favorFotoVer')({ id }, C2), x => x.codigo === 'PERMISO');
  assert.throws(() => A('favorFotoVer')({ id }, M2), x => x.codigo === 'PERMISO');
  assert.equal(api.accionFavoresListar_({}, D).data.favores[0].tiene_foto, true);
  assert.equal(e.hojas.favores.datos[0].indexOf('foto_factura') > e.hojas.favores.datos[0].indexOf('op_id'), true, 'columnas nuevas al final');
});

test('cancelar en camino: el motorizado deja de verlo y ya no puede marcarlo entregado', () => {
  const { api, A } = preparar(true);
  api.accionFavorCrear_(pedido());
  const id = api.accionFavoresListar_({}, D).data.favores[0].id;
  api.accionFavorActualizar_({ id, estado: 'Aceptado', tarifa: '2' }, D); api.ACCIONES.favorResponder.fn({ numero: 'FAV-0001', telefono: '0991234567', acepta: true }); /* 3.1.46: el cliente acepta el precio */ api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M1' }, D);
  A('favorSali')({ id }, M1);
  api.accionFavorActualizar_({ id, estado: 'Cancelado' }, C1);
  assert.deepEqual(A('misEntregas')({}, M1).data.favores, []);
  assert.throws(() => A('favorEntregado')({ id }, M1), x => x.codigo === 'CAMBIO');
  assert.throws(() => A('favorSali')({ id }, M1), x => x.codigo === 'CAMBIO');
});

test('el local también puede pasar a «En camino» y a «Entregado» desde el panel; no se salta pasos', () => {
  const { api } = preparar(true);
  api.accionFavorCrear_(pedido());
  const id = api.accionFavoresListar_({}, D).data.favores[0].id;
  assert.throws(() => api.accionFavorActualizar_({ id, estado: 'En camino' }, D), x => x.codigo === 'ESTADO');
  api.accionFavorActualizar_({ id, estado: 'Aceptado', tarifa: '2' }, D); api.ACCIONES.favorResponder.fn({ numero: 'FAV-0001', telefono: '0991234567', acepta: true }); /* 3.1.46: el cliente acepta el precio */ api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M1' }, D);
  assert.equal(api.accionFavorActualizar_({ id, estado: 'En camino' }, D).data.favor.estado, 'En camino');
  assert.equal(api.accionFavorActualizar_({ id, estado: 'Entregado' }, D).data.favor.estado, 'Entregado');
});

test('coordenadas fuera de rango se descartan (no se guarda basura)', () => {
  const { api } = preparar(true);
  api.accionFavorCrear_(pedido({ recoger_lat: 999, recoger_lng: 'abc', lat: -91 }));
  const f = api.accionFavoresListar_({}, D).data.favores[0];
  assert.equal(f.recoger_lat, ''); assert.equal(f.recoger_lng, ''); assert.equal(f.lat, '');
});

test('hoja vieja de favores (3.1.44, sin columnas nuevas) y columnas movidas: se agregan al final por nombre y todo sigue', () => {
  const { e, api, A } = preparar(true);
  const viejas = api.HOJAS.favores.map(c => c[0]).slice(0, 19);
  e.hojas.favores.datos = [viejas.slice().reverse()]; e.hojas.favores.maxCols = viejas.length; api.olvidar();
  e.props.set('HOJAS_VERSION', '3.1.44'); // el script nuevo recién pegado sobre una hoja de 3.1.44
  api.asegurarHojas_(); api.olvidar();
  const titulos = e.hojas.favores.datos[0];
  assert.deepEqual(titulos.slice(0, 19), viejas.slice().reverse(), 'las columnas del dueño no se mueven');
  assert.deepEqual(titulos.slice(19, 26), ['recoger_lat', 'recoger_lng', 'en_camino', 'entregado', 'entrega_lat', 'entrega_lng', 'foto_factura']);
  assert.deepEqual(titulos.slice(26), ['respuesta_cliente', 'respondido', 'cancelacion_solicitada', 'motivo_cliente'], '3.1.46: también al final, por nombre');
  api.accionFavorCrear_(pedido({ recoger_lat: -0.1, recoger_lng: -78.4 }));
  const id = api.accionFavoresListar_({}, D).data.favores[0].id;
  api.accionFavorActualizar_({ id, estado: 'Aceptado', tarifa: '3' }, D); api.ACCIONES.favorResponder.fn({ numero: 'FAV-0001', telefono: '0991234567', acepta: true }); /* 3.1.46: el cliente acepta el precio */ api.accionFavorActualizar_({ id, estado: 'Asignado', motorizado_id: 'M1' }, D);
  A('favorSali')({ id }, M1);
  const f = api.accionFavoresListar_({}, D).data.favores[0];
  assert.equal(f.estado, 'En camino'); assert.equal(f.recoger_lat, -0.1); assert.equal(f.tarifa, 3); assert.equal(f.cliente_nombre, 'Ana María');
});

test('privacidad: la limpieza diaria borra las fotos de factura de más de 30 días y deja las recientes', () => {
  const { api, A } = preparar(true);
  for (let i = 0; i < 2; i++) api.accionFavorCrear_(pedido({ telefono: '09912345' + (60 + i) }));
  const ids = api.accionFavoresListar_({}, D).data.favores.map(f => f.id);
  const url = 'https://drive.google.com/file/d/' + 'F'.repeat(25) + '/view';
  api.leerTabla_('favores').forEach((f, i) => api.actualizarCampos_('favores', f._fila, f, { estado: 'Entregado', foto_factura: url, entregado: new Date(Date.now() - (i === 0 ? 40 : 2) * 86400000) }));
  globalThis.__papelera = 0;
  api.limpiarDatosViejos();
  const quedan = api.leerTabla_('favores').map(f => String(f.foto_factura));
  assert.equal(quedan.filter(Boolean).length, 1, 'solo queda la foto reciente'); assert.equal(globalThis.__papelera, 1, 'la vieja va a la papelera de Drive');
  assert.ok(ids.length === 2);
});
