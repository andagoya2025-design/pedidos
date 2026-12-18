'use strict';
// 3.1.48 (script) — COMPROBANTE DE PAGO con el Codigo.gs REAL, hojas y Drive ficticios en memoria. Sin llamadas reales a Google.
// Cliente sube (privado, <1 MB, carpetas y nombre), repetida no duplica, límites, panel adjunta, abrir deja bitácora,
// borrar con motivo, plazo configurable, y nada se filtra en las respuestas.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), crypto = require('node:crypto');
const fuente = fs.readFileSync('tests/columnas-por-nombre.test.js', 'utf8');
const base = "const crypto = require('node:crypto');" + fuente.slice(fuente.indexOf('function fmt('), fuente.indexOf('// Una «nueva ejecución»'))
  .replace("getUuid: () => '00000000-0000-4000-8000-000000000000'", "getUuid: () => require('node:crypto').randomUUID()")
  .replace("base64Encode:", "base64Decode: s => [...Buffer.from(s, 'base64')].map(b => b > 127 ? b - 256 : b), newBlob: (b, t, n) => ({ bytes: b, tipo: t, nombre: n }), base64Encode:")
  .replace("Logger: { log() {} },", "Logger: { log() {} }, DriveApp: globalThis.__drive,")
  .replace('return { api, hojas, props, registro };', 'return { api, hojas, props, registro, cache };')
  .replace("APP_VERSION};')", "APP_VERSION,APP_VERSION_NUM,ACCIONES,leerConfig_,limpiarDatosViejos,pedidoSalida_};')");

function nuevoDrive() {
  let n = 0; const archivos = {}, carpetas = {}, compartidos = [];
  const carpeta = (nombre, padre) => {
    const c = { id: 'FOLDER' + (++n).toString().padStart(20, '0'), nombre, padre, hijas: [], archivos: [],
      getId() { return c.id; }, getFoldersByName(x) { const h = c.hijas.filter(k => k.nombre === x); let i = 0; return { hasNext: () => i < h.length, next: () => h[i++] }; },
      createFolder(x) { const k = carpeta(x, c); c.hijas.push(k); return k; },
      createFile(blob) { const f = { id: 'FILE' + (++n).toString().padStart(22, '0'), blob, papelera: false, getId() { return f.id; }, getBlob() { return { getContentType: () => blob.tipo, getBytes: () => blob.bytes }; }, setTrashed(v) { f.papelera = !!v; }, setSharing() { compartidos.push(f.id); } }; archivos[f.id] = f; c.archivos.push(f); return f; } };
    carpetas[c.id] = c; return c;
  };
  return { archivos, carpetas, compartidos, createFolder: nombre => carpeta(nombre, null), getFolderById: id => { if (!carpetas[id]) throw new Error('no'); return carpetas[id]; }, getFileById: id => { if (id === 'HOJA') throw new Error('sin hoja'); if (!archivos[id]) throw new Error('no existe'); return archivos[id]; } };
}
function preparar() {
  globalThis.__drive = nuevoDrive();
  const drive = globalThis.__drive;
  const { entorno } = new Function('require', 'assert', base + ';return {entorno};')(require, assert);
  const e = entorno(fs.readFileSync('servidor/Codigo.gs', 'utf8')), api = e.api;
  const fila = (h, o) => api.HOJAS[h].map(c => o[c[0]] !== undefined ? o[c[0]] : '');
  api.agregarFilas_('locales', [fila('locales', { id: 'L1', nombre: 'Local 1', activo: true }), fila('locales', { id: 'L2', nombre: 'Local 2', activo: true })]);
  const pedido = (o) => fila('pedidos', Object.assign({ id: 'P1', numero: 'PED-0001', local_id: 'L1', cliente_nombre: 'Aníbal Velasco', telefono: '0991234567', forma_pago: 'transferencia', total: 7, estado: 'Recibido', clave_seguimiento: 'abc123xy', creado: new Date(), dia_trabajo: new Date() }, o));
  api.agregarFilas_('pedidos', [pedido({}), pedido({ id: 'P2', numero: 'PED-0002', clave_seguimiento: 'zzz999aa' }), pedido({ id: 'P3', numero: 'PED-0003', clave_seguimiento: 'efe000bb', forma_pago: 'efectivo' })]);
  const A = n => (d, ctx) => api.ACCIONES[n].fn(d || {}, ctx);
  const leer = id => api.leerTabla_('pedidos').filter(p => String(p.id) === id)[0];
  return { e, api, A, drive, leer, pedido, fila };
}
const D = { sesion: { usuario: 'jefe', rol: 'dueno', local_id: '' }, dispositivo: 'sim' };
const C1 = { sesion: { usuario: 'caja1', rol: 'cajero', local_id: 'L1' }, dispositivo: 'sim' };
const C2 = { sesion: { usuario: 'caja2', rol: 'cajero', local_id: 'L2' }, dispositivo: 'sim' };
const jpg = (txt, relleno = 400) => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from(txt), Buffer.alloc(relleno, 7)]).toString('base64');
const S1 = 'PED-0001-abc123xy', S2 = 'PED-0002-zzz999aa';
const hoyEC = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][Number(hoyEC.slice(5, 7)) - 1];

test('3.1.48: versión, acciones registradas con sus roles y columnas nuevas al final de pedidos', () => {
  const { api } = preparar();
  assert.equal(api.APP_VERSION, '3.1.48'); assert.equal(api.APP_VERSION_NUM, 30148);
  assert.equal(api.ACCIONES.comprobanteSubir.tipo, 'publica');
  assert.deepEqual(api.ACCIONES.comprobanteSubirPanel.roles, ['dueno', 'cajero']);
  assert.deepEqual(api.ACCIONES.comprobanteVer.roles, ['dueno', 'cajero']); // el motorizado NO ve comprobantes
  assert.equal(api.ACCIONES.comprobanteBorrar.tipo, 'dueno');
  const nombres = api.HOJAS.pedidos.map(c => c[0]);
  ['comprobante_ids', 'comprobante_hashes', 'comprobante_subido', 'comprobante_subio', 'comprobante_ref', 'pago_verificado_por'].forEach(c => assert.ok(nombres.indexOf(c) > nombres.indexOf('listo'), c + ' va después de «listo»'));
});

test('cliente sube: guardado PRIVADO, en Comprobantes/año/mes, con el nombre pedido; la segunda foto termina en « · 2»', () => {
  const { A, drive, leer } = preparar();
  const r = A('comprobanteSubir')({ s: S1, foto: jpg('uno'), referencia: ' 123456789 ' });
  assert.equal(r.ok, true); assert.equal(r.data.comprobantes, 1); assert.equal(r.data.repetido, false);
  assert.equal(drive.compartidos.length, 0, 'nunca se comparte con enlace');
  const raiz = Object.values(drive.carpetas).filter(c => c.nombre === 'MiPedido · Comprobantes')[0];
  assert.ok(raiz, 'carpeta raíz'); const anio = raiz.hijas[0], mes = anio.hijas[0];
  assert.equal(anio.nombre, hoyEC.slice(0, 4)); assert.equal(mes.nombre, hoyEC.slice(5, 7) + ' · ' + MES);
  assert.equal(mes.archivos[0].blob.nombre, hoyEC + ' · PED-0001 · Aníbal Velasco · $7,00.jpg');
  A('comprobanteSubir')({ s: S1, foto: jpg('dos') });
  assert.equal(mes.archivos[1].blob.nombre, hoyEC + ' · PED-0001 · Aníbal Velasco · $7,00 · 2.jpg', 'la anterior no se sobrescribe');
  assert.equal(mes.archivos.length, 2);
  const p = leer('P1');
  assert.equal(String(p.comprobante_ids).split(',').length, 2); assert.equal(p.comprobante_subio, 'cliente'); assert.ok(p.comprobante_subido instanceof Date); assert.equal(p.comprobante_ref, '123456789');
  assert.notEqual(p.pago_verificado, true, 'subir NO es verificar');
});

test('la misma foto dos veces no se duplica; PDF y PNG valen; más de 1 MB, formato raro y archivo vacío se rechazan', () => {
  const { A, drive, leer } = preparar();
  A('comprobanteSubir')({ s: S1, foto: jpg('igual') });
  const otra = A('comprobanteSubir')({ s: S1, foto: jpg('igual') });
  assert.equal(otra.data.repetido, true); assert.equal(Object.keys(drive.archivos).length, 1);
  assert.equal(A('comprobanteSubir')({ s: S1, foto: 'data:application/pdf;base64,' + Buffer.alloc(900, 1).toString('base64') }).data.comprobantes, 2);
  assert.equal(A('comprobanteSubir')({ s: S1, foto: 'data:image/png;base64,' + Buffer.alloc(900, 2).toString('base64') }).data.comprobantes, 3);
  assert.throws(() => A('comprobanteSubir')({ s: S1, foto: jpg('grande', 1048576) }), /1 MB/);
  assert.throws(() => A('comprobanteSubir')({ s: S1, foto: 'data:image/gif;base64,AAAA' }), /no es válido/);
  assert.throws(() => A('comprobanteSubir')({ s: S1, foto: 'data:image/jpeg;base64,' + Buffer.alloc(50, 1).toString('base64') }), /vacío o dañado/);
  assert.equal(String(leer('P1').comprobante_ids).split(',').length, 3);
});

test('reglas: clave mala, efectivo, pedido ya verificado, tope de 5 fotos y freno de intentos', () => {
  const { A, leer, api } = preparar();
  assert.throws(() => A('comprobanteSubir')({ s: 'PED-0001-malaclave', foto: jpg('x') }), /No encontramos/);
  assert.throws(() => A('comprobanteSubir')({ s: 'PED-0003-efe000bb', foto: jpg('x') }), /transferencia ni Deuna/);
  for (let i = 1; i <= 5; i++) A('comprobanteSubir')({ s: S1, foto: jpg('f' + i) });
  assert.throws(() => A('comprobanteSubir')({ s: S1, foto: jpg('f6') }), /ya tiene 5 comprobantes/);
  const { A: B, api: api2 } = preparar();
  const p = api2.leerTabla_('pedidos').filter(x => x.id === 'P2')[0]; api2.actualizarCampos_('pedidos', p._fila, p, { pago_verificado: true });
  assert.throws(() => B('comprobanteSubir')({ s: S2, foto: jpg('v') }), /ya está verificado/);
  const { A: F } = preparar();
  for (let i = 1; i <= 8; i++) F('comprobanteSubir')({ s: S2, foto: jpg('n') }); // la misma foto cuenta como intento
  assert.throws(() => F('comprobanteSubir')({ s: S2, foto: jpg('n9') }), /varias fotos/);
});

test('panel: dueño/cajero adjuntan (queda quién), la foto usada en otro pedido avisa, y abrir deja bitácora; otro local no', () => {
  const { A, leer, api } = preparar();
  const r = A('comprobanteSubirPanel')({ id: 'P1', foto: jpg('wa') }, C1);
  assert.equal(r.data.pedido.comprobantes, 1); assert.equal(r.data.duplicada_en, '');
  assert.equal(leer('P1').comprobante_subio, 'caja1 (cajero)');
  const dup = A('comprobanteSubirPanel')({ id: 'P2', foto: jpg('wa') }, D);
  assert.equal(dup.data.duplicada_en, 'PED-0001', 'aviso: la misma foto ya se usó en otro pedido');
  assert.throws(() => A('comprobanteSubirPanel')({ id: 'P1', foto: jpg('otra') }, C2), /no es de su local/);
  assert.throws(() => A('comprobanteVer')({ id: 'P1' }, C2), /no es de su local/);
  const ver = A('comprobanteVer')({ id: 'P1' }, C1);
  assert.match(ver.data.imagen, /^data:image\/jpeg;base64,/); assert.equal(ver.data.subio, 'caja1 (cajero)'); assert.equal(ver.data.total, 1);
  const bit = api.leerTabla_('bitacora').filter(b => b.modulo === 'COMPROBANTES');
  assert.ok(bit.some(b => b.accion === 'VER' && b.usuario === 'caja1' && /PED-0001/.test(b.detalle)), 'quién abrió y cuándo');
  assert.ok(bit.some(b => b.accion === 'SUBIR' && /ya usada en PED-0001/.test(b.detalle)));
  assert.throws(() => A('comprobanteVer')({ id: 'P3' }, D), /no tiene comprobante/);
});

test('verificar guarda quién; las respuestas del panel y del cliente NO traen ids ni huellas del archivo', () => {
  const { A, api, leer } = preparar();
  A('comprobanteSubir')({ s: S1, foto: jpg('x1') });
  const v = A('pedidoPagoVerificar')({ id: 'P1' }, C1);
  assert.equal(leer('P1').pago_verificado_por, 'caja1'); assert.equal(v.data.pedido.pago_verificado_por, 'caja1');
  const sal = JSON.stringify(api.pedidoSalida_(leer('P1')));
  assert.equal(/comprobante_ids|comprobante_hashes|FILE0/.test(sal), false); assert.match(sal, /"comprobantes":1/);
  assert.equal(/FILE0|comprobante_hashes/.test(JSON.stringify(A('pedidosSeguir')({ s: S1 }))), false);
});

test('borrar: solo el dueño, con motivo (mínimo 5 letras); manda a la papelera y deja bitácora; vuelve a poder subir', () => {
  const { A, drive, leer, api } = preparar();
  A('comprobanteSubir')({ s: S1, foto: jpg('b1') }); A('comprobanteSubir')({ s: S1, foto: jpg('b2') });
  assert.equal(api.ACCIONES.comprobanteBorrar.tipo, 'dueno');
  assert.throws(() => A('comprobanteBorrar')({ id: 'P1', motivo: 'no' }, D), /motivo/);
  const r = A('comprobanteBorrar')({ id: 'P1', motivo: 'El cliente lo pidió por WhatsApp' }, D);
  assert.equal(r.data.pedido.comprobantes, 0); assert.equal(Object.values(drive.archivos).every(f => f.papelera), true);
  const p = leer('P1'); assert.equal(p.comprobante_ids, ''); assert.equal(p.comprobante_hashes, '');
  assert.ok(api.leerTabla_('bitacora').some(b => b.accion === 'BORRAR' && /2 foto\(s\) · motivo: El cliente lo pidió/.test(b.detalle)));
  assert.equal(A('comprobanteSubir')({ s: S1, foto: jpg('b1') }).data.comprobantes, 1);
});

test('plazo configurable: vacío conserva siempre; con días borra solo los más viejos', () => {
  const { e, A, drive, leer, api } = preparar();
  A('comprobanteSubir')({ s: S1, foto: jpg('r1') }); A('comprobanteSubir')({ s: S2, foto: jpg('r2') });
  let p = leer('P1'); api.actualizarCampos_('pedidos', p._fila, p, { comprobante_subido: new Date(Date.now() - 400 * 86400000) });
  api.limpiarDatosViejos();
  assert.equal(Object.values(drive.archivos).some(f => f.papelera), false, 'sin plazo no se borra nada');
  api.agregarFilas_('configuracion', [['comprobante_dias_guardar', '30', new Date(), 'jefe']]); e.cache.delete('CONFIG');
  api.limpiarDatosViejos();
  assert.equal(String(leer('P1').comprobante_ids), '', 'el de hace 400 días se borra');
  assert.notEqual(String(leer('P2').comprobante_ids), '', 'el reciente se conserva');
  assert.equal(Object.values(drive.archivos).filter(f => f.papelera).length, 1);
  assert.ok(api.leerTabla_('bitacora').some(b => b.accion === 'LIMPIEZA_COMPROBANTES'));
});
