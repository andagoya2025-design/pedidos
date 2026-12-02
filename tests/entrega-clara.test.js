const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const pedir = read('js/pedir.js');
const menu = read('js/menu.js');
const css = read('css/modulos.css');

test('sin zonas: "A domicilio" queda visible pero apagado, sin poder elegirse', () => {
  assert.match(pedir, /else tipos\.push\(\['domicilio', '🛵', 'A domicilio', 'No disponible aquí', true\]\)/);
  assert.match(pedir, /\(t\[4\] \? ' disabled aria-disabled="true"' : ' data-tipo="'/);
  assert.match(css, /\.tipo-op\.apagado\s*\{[^}]*cursor: not-allowed/);
  /* con zonas sigue igual que antes */
  assert.match(pedir, /if \(zonas\.length\) tipos\.push\(\['domicilio', '🛵', 'A domicilio', 'Te lo llevamos'\]\);/);
});

test('sin zonas: el cliente ve el aviso de solo retiro y el tipo se fuerza a retiro', () => {
  assert.match(pedir, /Este local solo recibe pedidos para retirar por ahora\./);
  assert.match(pedir, /if \(entrega\.tipo === 'domicilio' && !zonas\.length\) entrega\.tipo = 'retiro';/);
});

test('tiempo: sin pedidos programados no hay botón ni tarjeta "¿Cuándo?", solo el tiempo aproximado', () => {
  assert.match(pedir, /cfg\(\)\.permitir_programar !== 'SI' \? '<div class="tarjeta tiempo-info">⏱ <b>Tiempo aproximado:<\/b> ' \+ rangoPreparacion\(\)/);
  /* con pedidos programados, la tarjeta de elegir ventana sigue existiendo */
  assert.match(pedir, /<h3 style="margin-top:0">¿Cuándo\?<\/h3>/);
  assert.match(pedir, /data-cuando="programar"/);
  assert.match(pedir, /if \(cfg\(\)\.permitir_programar !== 'SI'\) entrega\.cuando = 'ya';/);
});

test('administrador: avisa qué locales activos no tienen zonas (solo del alcance elegido)', () => {
  const linea = menu.split('\n').find(l => l.includes('var sinZona ='));
  assert.ok(linea, 'falta el cálculo de locales sin zona');
  const sinZona = new Function('APP', 'd', linea.trim().replace('var sinZona =', 'return'));
  const locales = [
    { id: 'L1', nombre: 'Local 1', activo: true }, { id: 'L2', nombre: 'Local 2', activo: true },
    { id: 'L3', nombre: 'Local 3', activo: false }, { id: 'L4', nombre: 'Local 4', activo: true }];
  const zonas = [{ local_id: 'L1', activo: true }, { local_id: 'L4', activo: false }];
  assert.deepEqual(sinZona({ locales, local: 'TODOS' }, { zonas }).map(l => l.id), ['L2', 'L4']); /* L3 inactivo no cuenta; zona inactiva de L4 no cuenta */
  assert.equal(sinZona({ locales, local: 'TODOS' }, { zonas: [{ local_id: 'TODOS', activo: true }] }).length, 0); /* "Todos los locales" cubre a todos */
  /* con un solo local elegido, el servidor solo manda sus zonas: no se acusa a los demás */
  assert.deepEqual(sinZona({ locales, local: 'L1' }, { zonas }).map(l => l.id), []);
  assert.deepEqual(sinZona({ locales, local: 'L2' }, { zonas }).map(l => l.id), ['L2']);
});

function bloque() {
  const i = menu.indexOf('/* INICIO 3.1.66'), f = menu.indexOf('/* FIN 3.1.66');
  assert.ok(i > 0 && f > i, 'faltan las marcas del bloque 3.1.66');
  return menu.slice(i, f);
}
const esc = t => String(t == null ? '' : t);
function entorno(over) {
  const llamadas = [], avisos = [];
  const UI = Object.assign({
    esc, vacio: (i, t) => '[vacio]' + t, aviso: (t, k) => avisos.push([t, k]),
    $: () => ({ value: 'L1' }), $$: () => [{ value: 'L2' }, { value: 'L3' }],
    ventana: async o => o.botones[1].antes({}) !== false
  }, over && over.UI);
  const APP = Object.assign({ locales: [
    { id: 'L1', nombre: 'Local 1', activo: true, direccion: 'Av. A', telefono: '099', lat: -0.1, lng: -78.4 },
    { id: 'L2', nombre: 'Local 2', activo: true, direccion: '', telefono: '', lat: '', lng: '' },
    { id: 'L3', nombre: 'Local 3', activo: true }] }, over && over.APP);
  const todas = (over && over.zonas) || [
    { id: 'Z1', local_id: 'L1', nombre: 'Norte', costo: 3, minutos: 30, activo: true, lat: '', lng: '', radio_km: 0, minimo_domicilio: '' },
    { id: 'Z2', local_id: 'L1', nombre: 'Sur', costo: 4, minutos: 40, activo: true, lat: '', lng: '', radio_km: 0, minimo_domicilio: '' },
    { id: 'Z3', local_id: 'L3', nombre: 'norte ', costo: 3, minutos: 30, activo: true, lat: '', lng: '', radio_km: 0, minimo_domicilio: '' }];
  const DATOS = { pedir: async (a, d) => { llamadas.push([a, d]); if (a === 'menuListar') return { zonas: todas, platos: (over && over.platos) || [{ local_id: 'L1', activo: true }] }; if (a === 'configObtener') return { config: (over && over.config) || { negocio_nombre: 'Demo', whatsapp: '+593990000000', horario_apertura: '', horario_cierre: '' } }; if (over && over.falla && a === 'zonaGuardar') throw new Error(over.falla); return {}; } };
  let html = '', rep = 0;
  const f = new Function('UI', 'DATOS', 'APP', 'cuerpo', 'pintarZonas', bloque() + '; return { copiarZonas, pintarListo };')(UI, DATOS, APP, () => ({ set innerHTML(v) { html = v; } }), () => { rep++; });
  return { f, llamadas, avisos, get html() { return html; }, get repintado() { return rep; } };
}

test('copiar zonas: copia las del origen y no pisa las que ya existen con el mismo nombre', async () => {
  const e = entorno();
  await e.f.copiarZonas();
  const guardadas = e.llamadas.filter(l => l[0] === 'zonaGuardar').map(l => l[1]);
  /* L1 tiene Norte y Sur; a L2 se copian las dos; a L3 solo Sur (ya tiene "norte" aunque con otra mayúscula y espacio) */
  assert.deepEqual(guardadas.map(g => g.local_id + ':' + g.nombre), ['L2:Norte', 'L2:Sur', 'L3:Sur']);
  assert.ok(guardadas.every(g => g.id === '' && g.costo >= 3 && g.minutos >= 30), 'conserva costo y minutos y crea zonas nuevas');
  assert.match(e.avisos[0][0], /Zonas copiadas: 3 · ya existían: 1/);
  assert.equal(e.avisos[0][1], 'ok');
  assert.equal(e.repintado, 1);
});

test('copiar zonas: sin zonas de origen avisa y no guarda nada; un error del servidor se informa', async () => {
  const vacio = entorno({ zonas: [] });
  await vacio.f.copiarZonas();
  assert.match(vacio.avisos[0][0], /Primero crea una zona/);
  assert.equal(vacio.llamadas.filter(l => l[0] === 'zonaGuardar').length, 0);
  const malo = entorno({ falla: 'Sin conexión' });
  await malo.f.copiarZonas();
  assert.match(malo.avisos[0][0], /con error: 3 \(Sin conexión\)/);
  assert.equal(malo.avisos[0][1], 'error');
});

test('copiar zonas: si el servidor dice "Ya existe", cuenta como ya existente y no como error', async () => {
  const e = entorno({ falla: 'Ya existe la zona «Norte» en ese local.' });
  await e.f.copiarZonas();
  assert.match(e.avisos[0][0], /Zonas copiadas: 0 · ya existían: 4/);
  assert.equal(e.avisos[0][1], 'ok');
});

test('listo para vender: marca por local lo que falta y solo lee (no guarda nada)', async () => {
  const e = entorno();
  await e.f.pintarListo();
  const h = e.html;
  assert.match(h, /<b>1 de 3<\/b> locales listos/);
  assert.match(h, /Local 2[\s\S]*Sin platos activos/);
  assert.match(h, /Falta la dirección/);
  assert.match(h, /Falta marcar la ubicación/);
  assert.match(h, /Sin horario: el local figura abierto todo el día/);
  assert.match(h, /✅ WhatsApp del negocio/);
  assert.equal(e.llamadas.filter(l => !/^(menuListar|configObtener)$/.test(l[0])).length, 0, 'no escribe nada');
});

test('listo para vender: un local completo figura Listo y se cuenta', async () => {
  const e = entorno({
    APP: { locales: [{ id: 'L1', nombre: 'Local 1', activo: true, direccion: 'Av. A', telefono: '099', lat: -0.1, lng: -78.4 }] },
    zonas: [{ local_id: 'TODOS', activo: true }], platos: [{ local_id: 'TODOS', activo: true }],
    config: { negocio_nombre: 'Demo', whatsapp: '+593990000000', horario_apertura: '11:00', horario_cierre: '22:00' }
  });
  await e.f.pintarListo();
  assert.match(e.html, /<b>1 de 1<\/b> locales listos/);
  assert.match(e.html, /etiqueta ok">Listo/);
  assert.match(e.html, /Horario: 11:00 a 22:00/);
});

test('listo para vender: sin locales activos muestra el vacío', async () => {
  const e = entorno({ APP: { locales: [{ id: 'L1', nombre: 'Local 1', activo: false }] } });
  await e.f.pintarListo();
  assert.match(e.html, /\[vacio\]Aún no hay locales activos\./);
});

test('administrador: la pestaña existe solo para el dueño', () => {
  assert.match(menu, /\['listo', '✅ Listo para vender', \['dueno'\]\]/);
  assert.match(menu, /else if \(pestana === 'listo'\) await pintarListo\(\);/);
});

test('3.1.67: el seguimiento muestra el QR del pedido (retiro/mesa) solo mientras sigue activo', () => {
  const i = pedir.indexOf('function tarjetaSeguimiento');
  const f = pedir.indexOf('function repetirDe');
  assert.ok(i > 0 && f > i);
  const bloque = pedir.slice(i, f);
  assert.match(bloque, /UI\.qrUrl && UI\.tipoEntrega\(r\) !== 'domicilio' && FINALES\.indexOf\(r\.estado\) < 0 \? '<div class="qr-pedido" data-qr-seguimiento>/);
  assert.match(bloque, /UI\.qrUrl\(UI\.enlaceApp\(\) \+ '#pedidos\?ver=' \+ encodeURIComponent\(r\.numero\), 360\)/);
  assert.match(pedir, /var FINALES = \['Entregado', 'Anulado'\];/);
});

test('3.1.67: la pantalla de confirmación conserva su QR y no hay otro cambio en ella', () => {
  assert.match(pedir, /UI\.tipoEntrega\(p\) !== 'domicilio' \? '<div class="qr-pedido"><img src="' \+ UI\.esc\(qrPedido\)/);
  assert.equal(pedir.split('data-qr-seguimiento').length, 2);
});

test('3.1.67: lógica real del QR en seguimiento (domicilio no, final no, retiro y mesa sí)', () => {
  const i = pedir.indexOf('(UI.qrUrl && UI.tipoEntrega(r) !== \'domicilio\' && FINALES');
  const j = pedir.indexOf("+\n", i);
  const expr = pedir.slice(i, j);
  const UI = { tipoEntrega: p => p.tipo_entrega || (p.zona_id ? 'domicilio' : 'retiro'), esc: s => String(s), qrUrl: u => 'QR(' + u + ')', enlaceApp: () => 'https://app/' };
  const f = new Function('UI', 'FINALES', 'r', 'return ' + expr);
  const F = ['Entregado', 'Anulado'];
  const ver = r => f(UI, F, r);
  assert.match(ver({ tipo_entrega: 'retiro', estado: 'Preparando', numero: 'PED-0001' }), /data-qr-seguimiento.*#pedidos\?ver=PED-0001/);
  assert.match(ver({ tipo_entrega: 'mesa', estado: 'Recibido', numero: 'PED-0002' }), /data-qr-seguimiento/);
  assert.equal(ver({ tipo_entrega: 'domicilio', estado: 'Preparando', numero: 'PED-0003' }), '');
  assert.equal(ver({ tipo_entrega: 'retiro', estado: 'Entregado', numero: 'PED-0004' }), '');
  assert.equal(ver({ tipo_entrega: 'retiro', estado: 'Anulado', numero: 'PED-0005' }), '');
  assert.match(ver({ zona_id: '', estado: 'Recibido', numero: 'PED-0006' }), /data-qr-seguimiento/); /* sin tipo y sin zona = retiro */
});

test('3.1.67: si el generador de QR no está cargado, el seguimiento sigue funcionando (sin QR, sin error)', () => {
  const i = pedir.indexOf('(UI.qrUrl && UI.tipoEntrega(r)');
  const j = pedir.indexOf("+\n", i);
  const f = new Function('UI', 'FINALES', 'r', 'return ' + pedir.slice(i, j));
  const UI = { tipoEntrega: p => p.tipo_entrega, esc: s => String(s), enlaceApp: () => 'https://app/' };
  assert.equal(f(UI, ['Entregado', 'Anulado'], { tipo_entrega: 'retiro', estado: 'Recibido', numero: 'PED-0001' }), '');
});
