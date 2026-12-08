'use strict';
// 3.1.70 (script 3.1.42) — celular opcional del cajero, señal GPS propia y frenos de consultas públicas.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const gs = fs.readFileSync('servidor/Codigo.gs', 'utf8'), cfgjs = fs.readFileSync('js/configuracion.js', 'utf8');
const fn = (n) => { const i = gs.indexOf('function ' + n + '('); assert.ok(i >= 0, n); return gs.slice(i, gs.indexOf('\n}\n', i) + 3); };
const fallo_ = (m, c) => { const e = new Error(m); e.publico = true; e.codigo = c || 'VALIDACION'; return e; };
function cacheFalsa() { const m = new Map(); return { get: (k) => (m.has(k) ? m.get(k) : null), put: (k, v) => { m.set(k, String(v)); }, remove: (k) => m.delete(k), m }; }

test('versiones y paquete: script 3.1.46 idéntico a su TXT y, sin favores ni columnas por nombre, idéntico al 3.1.42', () => {
  assert.match(gs, /APP_VERSION = '3\.1\.46'/); assert.match(gs, /APP_VERSION_NUM = 30146/);
  assert.equal(gs, fs.readFileSync('servidor/Codigo_MiPedido_3.1.46.txt', 'utf8'));
  assert.equal(require('./proteger-columnas-nombre.cjs').servidor(gs), fs.readFileSync('servidor/Codigo_MiPedido_3.1.42.txt', 'utf8'));
  assert.match(fs.readFileSync('js/config.js', 'utf8'), /versionPantalla: '3\.1\.78'/);
});
test('celular del usuario: columna, lista, guardado opcional que conserva el valor si no se envía', () => {
  assert.match(gs, /\['ultimo_acceso', 'd'\],\s*\n\s*\/\* 3\.1\.42 \*\/ \['celular', 't'\]\],/);
  assert.match(fn('accionUsuariosListar_'), /celular: String\(r\.celular \|\| ''\)/);
  const g = fn('accionUsuarioGuardar_');
  assert.match(g, /var celular = data\.celular \? normalizarTelefono_\(data\.celular/);
  assert.match(g, /celular: Object\.prototype\.hasOwnProperty\.call\(data, 'celular'\) \? celular : String\(actual\.celular \|\| ''\)/);
  assert.match(g, /new Date\(\), '', celular\]\]/);
});
test('pantalla de usuarios: campo opcional, validación y 📲 abre WhatsApp al celular', () => {
  assert.match(cfgjs, /id="us-celular" name="celular" inputmode="tel"/);
  assert.match(cfgjs, /UI\.digitos\(datos\.celular\)\.length < 7/);
  assert.match(cfgjs, /UI\.compartirWhatsApp\(texto, u\.celular\)/);
});
test('GPS: la escritura de puntos usa señal propia y no mueve la señal general', () => {
  const marca = fn('marcarRevisionSync_');
  const entorno = (gpsSolo) => new Function('fallo_', 'var syncPendiente_=false,gpsPendiente_=false,gpsSolo_=' + gpsSolo + ';' + marca + ';return {m:marcarRevisionSync_,g:()=>gpsPendiente_,s:()=>syncPendiente_};')(fallo_);
  let e = entorno(true); e.m('rastreo'); e.m('pedidos');
  assert.equal(e.s(), false, 'GPS no mueve la señal general'); assert.equal(e.g(), true);
  e = entorno(true); e.m('pedido_cambios'); assert.equal(e.s(), true, 'otras tablas siguen moviendo la señal general');
  e = entorno(false); e.m('rastreo'); assert.equal(e.s(), true, 'fuera del GPS todo igual que antes'); assert.equal(e.g(), false);
  e = entorno(false); e.m('pedidos'); assert.equal(e.s(), true);
  const g = fn('guardarRastreoGps_');
  assert.match(g, /escritura = true; gpsSolo_ = true;/); assert.match(g, /finally \{ gpsSolo_ = false; lock\.releaseLock\(\); \}/);
  assert.match(gs, /if \(gpsPendiente_\) publicarRevisionGps_\(\);/);
  assert.match(gs, /MIPEDIDO_GPS_REV/);
});
test('GPS: el bloque de escritura solo toca rastreo y ultima_senal (nada más se silencia)', () => {
  const g = fn('guardarRastreoGps_'), i = g.indexOf('gpsSolo_ = true'), bloque = g.slice(i, g.indexOf('return resultados;', i));
  const tablas = [...bloque.matchAll(/(?:agregarFilas_|actualizarCampos_)\('(\w+)'/g)].map((x) => x[1]).sort();
  assert.deepEqual(tablas, ['pedidos', 'rastreo']);
  assert.match(bloque, /\{ ultima_senal:c\.fecha \}/);
});
test('freno de búsqueda: solo cuentan números distintos equivocados; el mismo número repetido no bloquea', () => {
  const cache = cacheFalsa();
  const E = new Function('CacheService', 'fallo_', [fn('frenoRevisar_'), fn('frenoAnotar_'), fn('frenoBuscarRevisar_'), fn('frenoBuscarFallo_')].join('\n') + ';return {rev:frenoBuscarRevisar_,fallo:frenoBuscarFallo_};')({ getScriptCache: () => cache }, fallo_);
  for (let i = 0; i < 30; i++) { E.rev('+593999'); E.fallo('+593999', 'PED-0001'); } // pedido borrado consultado una y otra vez
  assert.doesNotThrow(() => E.rev('+593999'));
  for (let i = 0; i < 10; i++) E.fallo('+593999', 'PED-90' + i); // adivinar números
  assert.throws(() => E.rev('+593999'), (e) => e.codigo === 'FRENO');
  assert.doesNotThrow(() => E.rev('+593888'), 'otro celular no se afecta'); assert.doesNotThrow(() => E.rev(''));
});
test('freno de búsqueda: conectado a consultar y calificar solo por número+celular (no por enlace propio)', () => {
  const c = fn('accionPedidoConsultar_');
  assert.match(c, /frenoBuscarRevisar_\(tel\);/); assert.match(c, /if \(!p\) \{ frenoBuscarFallo_\(tel, numero\);/);
  assert.ok(c.indexOf('var sg = ') < c.indexOf('frenoBuscarRevisar_'), 'el enlace propio (s) no pasa por el freno');
  const k = fn('accionPedidoCalificar_');
  assert.match(k, /if \(!\/\^PED-\\d\{4,\}-\[a-z0-9\]\{6,12\}\$\/i\.test\(limpiarTexto_\(data\.s, 40\)\)\) frenoBuscarRevisar_\(tel\);/);
  assert.match(k, /if \(!p && !sgC\) frenoBuscarFallo_\(tel, numero\);/);
});
test('freno de cupones: solo cuenta cupones que no existen, por celular y global; cupón válido no cuenta', () => {
  const cache = cacheFalsa(); let valido = false;
  const E = new Function('CacheService', 'fallo_', 'limpiarTexto_', 'normalizarTelefono_', 'leerConfig_', 'leerTabla_', 'cotizarLineasCreacion_', 'validarCupon316_',
    [fn('frenoRevisar_'), fn('frenoAnotar_'), fn('accionCuponValidar_')].join('\n') + ';return accionCuponValidar_;')(
    { getScriptCache: () => cache }, fallo_, (v) => String(v || ''), (t) => String(t), () => ({ pais_codigo: '593' }), () => [], () => ({ subtotal: 10 }),
    () => { if (!valido) throw fallo_('Ese cupón no está disponible.', 'CUPON'); return { descuento: 1 }; });
  const pedir = (cup, tel) => E({ local_id: 'L', cupon: cup, telefono: tel, items: [] });
  for (let i = 0; i < 8; i++) assert.throws(() => pedir('X' + i, '+593111'), (e) => e.codigo === 'CUPON');
  assert.throws(() => pedir('Y', '+593111'), (e) => e.codigo === 'FRENO', 'el celular que adivina queda frenado');
  valido = true; assert.equal(pedir('BUENO', '+593222').ok, true, 'otro celular con cupón válido sigue funcionando');
  assert.equal(cache.get('CUPT_+593222'), null, 'un cupón válido no cuenta como fallo');
});
test('toda respuesta de la señal sigue igual sin GPS', () => {
  const r = fn('accionSyncRevision_');
  assert.match(r, /data: gps \? \{ revision: revision, gps: gps \} : \{ revision: revision \}/);
});
