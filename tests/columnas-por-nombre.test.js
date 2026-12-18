'use strict';
// 3.1.43 (script) — Columnas por NOMBRE. Simulación con el Codigo.gs REAL y hojas ficticias en memoria.
// 1) Con las columnas en su orden normal, el resultado es IDÉNTICO byte a byte al del script 3.1.42 (mismas operaciones).
// 2) Con columnas movidas, extras del dueño, títulos repetidos o faltantes, nada se cruza y nada se graba a ciegas.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), crypto = require('node:crypto');
const GS_NUEVO = require('./proteger-comprobantes.cjs').servidor(fs.readFileSync('servidor/Codigo.gs', 'utf8')); // 3.1.48: se compara el servidor sin las columnas nuevas del comprobante (su prueba propia está en comprobantes-servidor.test.js)
const GS_VIEJO = fs.readFileSync('servidor/Codigo_MiPedido_3.1.42.txt', 'utf8');

function fmt(d, tz, f) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(d).map(x => [x.type, x.value]));
  const u = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second).replace(/^H$/, String(Number(p.hour))).replace(/^u$/, String(u));
}

function entorno(gs) {
  const hojas = {}, props = new Map(), cache = new Map(), registro = { titulos: 0 };
  function hoja(nombre) {
    const s = { nombre, datos: [[]], maxCols: 0,
      getLastRow() { let r = 0; s.datos.forEach((f, i) => { if (f && f.some(v => v !== '' && v !== undefined)) r = i + 1; }); return r; },
      getLastColumn() { let c = 0; s.datos.forEach(f => { (f || []).forEach((v, j) => { if (v !== '' && v !== undefined) c = Math.max(c, j + 1); }); }); return c; },
      getMaxColumns() { return Math.max(s.maxCols, s.getLastColumn()); }, getMaxRows() { return Math.max(s.datos.length, 1000); },
      insertColumnsAfter(c, n) { s.maxCols = Math.max(s.maxCols, c) + n; },
      getRange(r, c, nr, nc) {
        nr = nr || 1; nc = nc || 1;
        if (r === 1 && c === 1 && nr === 1) registro.titulos++;
        const g = {
          getValues() { const o = []; for (let i = 0; i < nr; i++) { const f = []; for (let j = 0; j < nc; j++) { const v = (s.datos[r - 1 + i] || [])[c - 1 + j]; f.push(v === undefined ? '' : v); } o.push(f); } return o; },
          setValues(v) { for (let i = 0; i < nr; i++) { s.datos[r - 1 + i] = s.datos[r - 1 + i] || []; for (let j = 0; j < nc; j++) s.datos[r - 1 + i][c - 1 + j] = v[i][j]; } return g; },
          setValue(v) { s.datos[r - 1] = s.datos[r - 1] || []; s.datos[r - 1][c - 1] = v; return g; },
          createTextFinder(t) {
            const hallar = () => { const out = []; for (let i = 0; i < nr; i++) { const v = (s.datos[r - 1 + i] || [])[c - 1]; if (String(v) === String(t)) out.push({ getRow: () => r + i }); } return out; };
            const f = { matchCase: () => f, matchEntireCell: () => f, findAll: hallar, findNext: () => hallar()[0] || null }; return f;
          }
        };
        for (const m of ['setNumberFormat', 'setNumberFormats', 'setFontWeight', 'setBackground', 'setFontColor', 'setHorizontalAlignment']) g[m] = () => g;
        return g;
      },
      setFrozenRows() {}, setColumnWidth() {}, setTabColor() {}, deleteRow() {}, deleteRows() {}
    };
    return s;
  }
  const ss = { getSheetByName: n => hojas[n] || null, insertSheet: n => { hojas[n] = hoja(n); return hojas[n]; }, getSheets: () => Object.values(hojas) };
  const deps = {
    SpreadsheetApp: { getActive: () => ss, getActiveSpreadsheet: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)), deleteProperty: k => props.delete(k), getProperties: () => Object.fromEntries(props) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.has(k) ? cache.get(k) : null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
    Utilities: { formatDate: fmt, getUuid: () => '00000000-0000-4000-8000-000000000000', parseDate: s => new Date(s + 'T00:00:00-05:00'), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map(b => b > 127 ? b - 256 : b), base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64') },
    Logger: { log() {} }, console: { log() {}, error() {}, warn() {} }
  };
  const api = new Function(...Object.keys(deps), gs + '\n;return {HOJAS,asegurarHojas_,agregarFilas_,leerTabla_,actualizarCampos_,accionBitacoraListar_,rastreoReciente_,corteGps_,buscarMuestraGps_,ayudasLeer_,hojaCambios_,accionInsumoGuardar_,accionInventarioMovimiento_,olvidar:typeof olvidarMapaColumnas_==="function"?olvidarMapaColumnas_:function(){},APP_VERSION};')(...Object.values(deps));
  for (const n of Object.keys(api.HOJAS)) { hojas[n] = hoja(n); hojas[n].datos[0] = api.HOJAS[n].map(c => c[0]); hojas[n].maxCols = hojas[n].datos[0].length; }
  props.set('INSTALADO', 'SI'); props.set('HOJAS_VERSION', api.APP_VERSION);
  return { api, hojas, props, registro };
}
// Una «nueva ejecución» de Apps Script: el mapa de columnas se vuelve a leer.
const nuevaEjecucion = e => e.api.olvidar();
const filaDe = (api, hoja, o) => api.HOJAS[hoja].map(c => o[c[0]] !== undefined ? o[c[0]] : '');
const objetoDeFila = (e, hoja, n) => { const t = e.hojas[hoja].datos[0], f = e.hojas[hoja].datos[n] || []; const o = {}; t.forEach((k, i) => { if (k) o[k] = f[i] === undefined ? '' : f[i]; }); return o; };
// Mueve columnas como lo haría el dueño en Google (los títulos viajan con sus datos).
function reordenar(e, hoja, nuevoOrden) {
  const sh = e.hojas[hoja], t = sh.datos[0];
  const pos = nuevoOrden.map(k => { const i = t.indexOf(k); assert.ok(i >= 0, k); return i; });
  sh.datos = sh.datos.map(f => pos.map(i => (f || [])[i] === undefined ? '' : f[i]));
  nuevaEjecucion(e);
}
const ctx = { sesion: { usuario: 'dueno', rol: 'dueno', local_id: '' }, dispositivo: 'sim' };
const fecha = new Date('2026-12-03T13:00:00Z');

// Operaciones idénticas para el script viejo y el nuevo (columnas en orden normal).
function guion(e) {
  const { api } = e;
  api.agregarFilas_('locales', [filaDe(api, 'locales', { id: 'L1', nombre: 'Local 1', activo: true })]);
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-1', telefono: '0991111111', nombre: 'Ana Pérez', pedidos: 2, total_gastado: 35.5, creado: fecha })]);
  api.agregarFilas_('platos', [filaDe(api, 'platos', { id: 'PL-1', local_id: 'L1', nombre: 'Hamburguesa', precio: 5.5, activo: true })]);
  const ana = api.leerTabla_('clientes')[0];
  api.actualizarCampos_('clientes', ana._fila, ana, { telefono: '0993333333', total_gastado: 40 });
  api.agregarFilas_('bitacora', [[fecha, 'motor', 'motorizado', 'L1', 'GPS', 'CORTE', 'GPS_CORTE:P1', '']]);
  api.agregarFilas_('rastreo', [['R-1', 'P1', 'M1', fecha, -2.1, -79.9, 8]]);
  api.accionInsumoGuardar_({ local_id: 'L1', nombre: 'Pollo', unidad: 'kg', minimo: 5, costo: 3.5, ideal: 20, activo: true }, ctx);
  return {
    clientes: api.leerTabla_('clientes'), platos: api.leerTabla_('platos'), bitacora: api.accionBitacoraListar_({ limite: 10 }).data.registros,
    rastreo: api.rastreoReciente_(5), corte: api.corteGps_({ id: 'P1' }), muestra: api.buscarMuestraGps_('R-1'), insumos: api.leerTabla_('insumos')
  };
}

test('orden normal: el script 3.1.43 graba y lee EXACTAMENTE igual que el 3.1.42', () => {
  const v = entorno(GS_VIEJO), n = entorno(GS_NUEVO);
  const rv = guion(v), rn = guion(n);
  for (const h of Object.keys(v.hojas)) {
    const limpia = d => JSON.parse(JSON.stringify(d.datos.map(f => (f || []).map(x => x instanceof Date ? 'FECHA' : x))));
    if (h === 'insumos' || h === 'movimientos_inventario') continue; // fechas e ids internos del momento: se comparan abajo por campo
    assert.deepEqual(limpia(n.hojas[h]), limpia(v.hojas[h]), 'hoja ' + h + ' idéntica');
  }
  const quitarFechas = o => JSON.parse(JSON.stringify(o, (k, x) => (k === 'costo_cambio' || k === 'creado' || k === 'actualizado' || k === 'id') ? undefined : x));
  assert.deepEqual(quitarFechas(rn.insumos), quitarFechas(rv.insumos), 'insumos con los mismos datos');
  assert.deepEqual(rn.clientes, rv.clientes); assert.deepEqual(rn.platos, rv.platos);
  const horaReal = l => l.map(r => ({ ...r, fecha: r.fecha === fecha.toISOString() ? r.fecha : 'HORA_REAL' })); // la hora del momento cambia en milésimas entre corridas
  assert.deepEqual(horaReal(rn.bitacora), horaReal(rv.bitacora)); assert.deepEqual(rn.rastreo, rv.rastreo);
  assert.equal(String(rn.corte), String(rv.corte)); assert.deepEqual(rn.muestra, rv.muestra);
});

test('clientes: mover «nombre» delante de «telefono» ya no cruza los datos (el caso de Ana)', () => {
  const e = entorno(GS_NUEVO), { api } = e;
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-1', telefono: '0991111111', nombre: 'Ana Pérez' })]);
  const t = e.hojas.clientes.datos[0].slice(); [t[1], t[2]] = [t[2], t[1]]; reordenar(e, 'clientes', t);
  const ana = api.leerTabla_('clientes')[0];
  assert.equal(ana.nombre, 'Ana Pérez'); assert.equal(ana.telefono, '0991111111');
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-2', telefono: '0992222222', nombre: 'Luis Mora' })]);
  assert.equal(objetoDeFila(e, 'clientes', 2).nombre, 'Luis Mora'); assert.equal(objetoDeFila(e, 'clientes', 2).telefono, '0992222222');
  api.actualizarCampos_('clientes', ana._fila, ana, { telefono: '0993333333' });
  assert.equal(objetoDeFila(e, 'clientes', 1).nombre, 'Ana Pérez', 'el nombre no se borra'); assert.equal(objetoDeFila(e, 'clientes', 1).telefono, '0993333333');
});

test('platos: intercambiar «precio» y «nombre» mantiene el precio como número en su columna', () => {
  const e = entorno(GS_NUEVO), { api } = e;
  api.agregarFilas_('platos', [filaDe(api, 'platos', { id: 'PL-1', nombre: 'Hamburguesa', precio: 5.5, activo: true })]);
  const t = e.hojas.platos.datos[0].slice(), a = t.indexOf('precio'), b = t.indexOf('nombre'); [t[a], t[b]] = [t[b], t[a]]; reordenar(e, 'platos', t);
  const p = api.leerTabla_('platos')[0];
  assert.equal(p.nombre, 'Hamburguesa'); assert.equal(p.precio, 5.5); assert.equal(typeof p.precio, 'number');
  api.actualizarCampos_('platos', p._fila, p, { precio: '6.25' });
  assert.equal(objetoDeFila(e, 'platos', 1).precio, 6.25); assert.equal(objetoDeFila(e, 'platos', 1).nombre, 'Hamburguesa');
});

test('TODAS las pestañas: columnas al revés + una columna extra del dueño -> grabar, leer y editar sin cruces', () => {
  const e = entorno(GS_NUEVO), { api } = e;
  for (const hoja of Object.keys(api.HOJAS)) {
    const cols = api.HOJAS[hoja];
    reordenar(e, hoja, cols.map(c => c[0]).reverse());
    // el dueño agrega una columna propia en medio, con una nota en la fila 1 de datos
    const sh = e.hojas[hoja], medio = Math.floor(sh.datos[0].length / 2);
    sh.datos.forEach(f => f.splice(medio, 0, '')); sh.datos[0][medio] = 'nota_del_dueno';
    nuevaEjecucion(e);
    // valor distinto y válido para cada campo según su tipo
    const valor = (c, k) => ({ t: 'v' + k + '-' + c[0], d: new Date(Date.UTC(2026, 11, 1 + (k % 27))), f: new Date(Date.UTC(2026, 10, 1 + (k % 27))), m: k + 0.25, n: k + 1, b: true }[c[1]] ?? ('x' + k));
    const o = {}; cols.forEach((c, k) => { o[c[0]] = valor(c, k); });
    api.agregarFilas_(hoja, [filaDe(api, hoja, o)]);
    const fila = e.hojas[hoja].getLastRow();
    e.hojas[hoja].datos[fila - 1][medio] = 'mía';
    nuevaEjecucion(e);
    const leido = api.leerTabla_(hoja).find(x => x._fila === fila);
    cols.forEach(c => {
      const a = leido[c[0]], b = o[c[0]];
      if (b instanceof Date) assert.equal(new Date(a).getTime(), b.getTime(), hoja + '.' + c[0]); else assert.equal(a, b, hoja + '.' + c[0]);
    });
    // editar un solo campo de texto: cambia solo esa celda; la nota del dueño queda intacta
    const campo = cols.find(c => c[1] === 't' && c[0] !== 'id');
    if (campo) {
      const antes = e.hojas[hoja].datos[fila - 1].slice();
      api.actualizarCampos_(hoja, fila, leido, { [campo[0]]: 'editado' });
      const despues = e.hojas[hoja].datos[fila - 1];
      const distintas = antes.map((v, i) => v !== despues[i] ? e.hojas[hoja].datos[0][i] : null).filter(Boolean);
      assert.deepEqual(distintas, [campo[0]], hoja + ': solo cambia ' + campo[0]);
      assert.equal(despues[medio], 'mía', hoja + ': columna del dueño intacta');
    }
  }
});

test('título repetido: se detiene con aviso claro y no graba nada', () => {
  const e = entorno(GS_NUEVO), { api } = e, sh = e.hojas.clientes;
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-1', nombre: 'Ana' })]);
  sh.datos[0].push('nombre'); nuevaEjecucion(e);
  const antes = JSON.stringify(sh.datos);
  assert.throws(() => api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'C', nombre: 'Ana' })]), e2 => /repetida/.test(e2.message) && e2.codigo === 'ESQUEMA');
  assert.throws(() => api.leerTabla_('clientes'), /repetida/);
  assert.equal(JSON.stringify(sh.datos), antes, 'la hoja no cambió');
});

test('título borrado: al leer queda vacío; grabar un dato en él avisa y no deja fila a medias; sin dato, graba normal', () => {
  const e = entorno(GS_NUEVO), { api } = e, sh = e.hojas.clientes;
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-1', telefono: '099', nombre: 'Ana', referencia: 'casa azul' })]);
  const i = sh.datos[0].indexOf('referencia'); sh.datos[0][i] = 'referencia_vieja'; nuevaEjecucion(e);
  assert.equal(api.leerTabla_('clientes')[0].referencia, '', 'lo que no tiene título no se inventa');
  const filas = sh.getLastRow();
  assert.throws(() => api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-2', nombre: 'Luis', referencia: 'esquina' })]), e2 => /Falta la columna "referencia"/.test(e2.message) && e2.codigo === 'ESQUEMA');
  assert.equal(sh.getLastRow(), filas, 'no quedó fila a medias');
  const ana = api.leerTabla_('clientes')[0];
  assert.throws(() => api.actualizarCampos_('clientes', ana._fila, ana, { referencia: 'otra' }), /Falta la columna "referencia"/);
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'CLI-3', nombre: 'Rosa' })]);
  assert.equal(api.leerTabla_('clientes').length, 2);
});

test('versión nueva con columnas movidas y extras: agrega SOLO las que faltan, al final, sin tocar datos', () => {
  const e = entorno(GS_NUEVO), { api } = e, sh = e.hojas.insumos;
  const todas = api.HOJAS.insumos.map(c => c[0]), viejas = todas.slice(0, 11);
  sh.datos = [viejas.slice().reverse().concat(['nota_1', 'nota_2', 'nota_3', 'nota_4'])];
  sh.datos.push(['593991234567', 'Avícola Sur', 3.5, fecha, true, 5, 10, 'kg', 'Pollo', 'L1', 'INS-1', 'a', 'b', 'c', 'd']);
  e.props.set('HOJAS_VERSION', '3.1.42'); nuevaEjecucion(e);
  const antes = JSON.stringify(sh.datos[1]);
  api.asegurarHojas_();
  assert.deepEqual(sh.datos[0].slice(15), todas.slice(11), 'solo las nuevas, al final');
  assert.equal(JSON.stringify(sh.datos[1].slice(0, 15)), antes, 'datos intactos');
  const i = api.leerTabla_('insumos')[0];
  assert.equal(i.nombre, 'Pollo'); assert.equal(i.costo, 3.5); assert.equal(i.proveedor, 'Avícola Sur');
  const cab = JSON.stringify(sh.datos[0]); e.props.set('HOJAS_VERSION', '3.1.42'); api.asegurarHojas_();
  assert.equal(JSON.stringify(sh.datos[0]), cab, 'repetir no duplica');
});

test('bitácora y rastreo movidos: lista, corte GPS, muestra GPS y ayudas siguen leyendo el campo correcto', () => {
  const e = entorno(GS_NUEVO), { api } = e;
  reordenar(e, 'bitacora', ['detalle', 'accion', 'modulo', 'fecha', 'dispositivo', 'local_id', 'rol', 'usuario']);
  reordenar(e, 'rastreo', ['precision', 'lng', 'lat', 'fecha', 'motorizado_id', 'pedido_id', 'id']);
  api.agregarFilas_('bitacora', [[fecha, 'motor', 'motorizado', 'L1', 'GPS', 'CORTE', 'GPS_CORTE:P1', '']]);
  api.agregarFilas_('bitacora', [[fecha, 'motor', 'motorizado', 'L1', 'AYUDA', 'AVISO', 'AYU-1|{"motorizado":"M1"}', '']]);
  api.agregarFilas_('rastreo', [['R-1', 'P1', 'M1', fecha, -2.1, -79.9, 8]]);
  const lista = api.accionBitacoraListar_({ limite: 5 }).data.registros;
  assert.equal(lista[1].modulo, 'GPS'); assert.equal(lista[1].detalle, 'GPS_CORTE:P1'); assert.equal(lista[0].accion, 'AVISO');
  assert.equal(api.corteGps_({ id: 'P1' }).getTime(), fecha.getTime());
  assert.deepEqual(api.buscarMuestraGps_('R-1'), { id: 'R-1', pedido_id: 'P1', motorizado_id: 'M1', fecha, lat: -2.1, lng: -79.9, precision: 8 });
  assert.equal(api.rastreoReciente_(3)[0].lat, -2.1);
  const ay = api.ayudasLeer_(); assert.equal(ay.avisos.length, 1); assert.equal(ay.avisos[0].id, 'AYU-1'); assert.equal(ay.avisos[0].motorizado, 'M1');
});

test('solicitudes de cambio: con columnas movidas se aceptan y se completan; si falta una original, se detiene', () => {
  const e = entorno(GS_NUEVO), { api } = e, sh = e.hojas.pedido_cambios;
  const todas = api.HOJAS.pedido_cambios.map(c => c[0]);
  sh.datos = [todas.slice(0, 11).reverse()]; nuevaEjecucion(e);
  api.hojaCambios_();
  assert.deepEqual(sh.datos[0].slice(11), todas.slice(11), 'agrega las nuevas al final');
  assert.doesNotThrow(() => api.hojaCambios_(), 'segunda vez sin cambios');
  sh.datos[0][0] = 'otro_titulo'; nuevaEjecucion(e);
  assert.throws(() => api.hojaCambios_(), /estructura de solicitudes no coincide/);
});

test('velocidad: los títulos de cada pestaña se leen UNA vez por ejecución', () => {
  const e = entorno(GS_NUEVO), { api } = e;
  api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'A' })]);
  nuevaEjecucion(e); e.registro.titulos = 0;
  for (let i = 0; i < 20; i++) { api.leerTabla_('clientes'); api.agregarFilas_('clientes', [filaDe(api, 'clientes', { id: 'X' + i })]); }
  assert.equal(e.registro.titulos, 1);
});
