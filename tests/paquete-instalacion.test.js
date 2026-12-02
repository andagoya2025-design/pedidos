'use strict';
/* Paquete de instalación por negocio: la dirección propia se pone sola, nada del negocio original
   viaja en el paquete y el .zip es válido. No toca ningún archivo de la aplicación. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync, execSync } = require('node:child_process');

const raiz = path.join(__dirname, '..');
const P = require(path.join(raiz, 'herramientas-proveedor', 'paquete.js'));
const lista = JSON.parse(fs.readFileSync(path.join(raiz, 'paquete-archivos.json'), 'utf8'));
const leer = (r) => fs.readFileSync(path.join(raiz, r), 'utf8');
const NUEVA = 'https://script.google.com/macros/s/AKfycbxNEGOCIO_NUEVO_1234567890abcdefXYZ/exec';

test('validarExec acepta solo la /exec de Apps Script', () => {
  assert.equal(P.validarExec(' ' + NUEVA + ' '), NUEVA);
  ['', 'hola', 'http://script.google.com/macros/s/AKfycbxNEGOCIO_NUEVO_1234567890abcdefXYZ/exec',
    'https://evil.com/macros/s/AKfycbxNEGOCIO_NUEVO_1234567890abcdefXYZ/exec',
    'https://script.google.com/macros/s/AKfycbxNEGOCIO_NUEVO_1234567890abcdefXYZ/dev',
    'https://script.google.com/macros/s/corto/exec',
    NUEVA + '?x=1', NUEVA + '#a'].forEach((malo) => assert.equal(P.validarExec(malo), '', malo));
});

test('prepararConfig cambia solo la línea URL_SCRIPT y la config resultante queda válida', () => {
  const original = leer('js/config.js');
  const r = P.prepararConfig(original, NUEVA);
  assert.ok(original.includes(r.original) && r.original.length > 40, 'detecta la dirección original');
  assert.ok(!r.texto.includes(r.original), 'la dirección original ya no está');
  assert.ok(r.texto.includes(NUEVA));
  const antes = original.split('\n'), despues = r.texto.split('\n');
  assert.equal(antes.length, despues.length);
  const distintas = antes.map((l, i) => (l === despues[i] ? -1 : i)).filter((i) => i >= 0);
  assert.equal(distintas.length, 1, 'solo una línea cambia');
  const ventana = {};
  vm.runInNewContext(r.texto, { window: ventana, URL });
  assert.equal(ventana.APP_CONFIG.configurada, true);
  assert.equal(ventana.APP_CONFIG.url, NUEVA);
});

test('prepararConfig rechaza una dirección inválida y un config sin la línea', () => {
  assert.throws(() => P.prepararConfig(leer('js/config.js'), 'https://otra.com/exec'));
  assert.throws(() => P.prepararConfig('var x = 1;', NUEVA));
  const doble = "var URL_SCRIPT = 'a';\nvar URL_SCRIPT = 'b';";
  assert.throws(() => P.prepararConfig(doble, NUEVA));
});

test('la lista del paquete existe, no repite y cubre todo el sitio sin material interno', () => {
  const ficheros = execSync('git ls-files', { cwd: raiz, encoding: 'utf8' }).trim().split('\n');
  assert.equal(new Set(lista.archivos).size, lista.archivos.length);
  lista.archivos.forEach((a) => assert.ok(fs.existsSync(path.join(raiz, a)), a + ' no existe'));
  assert.ok(lista.archivos.includes(lista.config));
  assert.ok(fs.existsSync(path.join(raiz, lista.script)));
  const sitio = ficheros.filter((f) => /^(css|js|iconos|img)\//.test(f) || /^(index|instalar|pedir|driver|caja|politicas|privacidad)\.html$/.test(f) || /^manifest(-[a-z]+)?\.json$/.test(f) || f === 'sw.js');
  assert.deepEqual([...lista.archivos].sort(), sitio.sort(), 'un archivo nuevo del sitio debe agregarse a paquete-archivos.json');
  lista.archivos.forEach((a) => assert.ok(!/^(tests|docs|servidor|herramientas-proveedor|capturas|\.github)/.test(a) && !/Setup|AGENTS|README|COMERCIAL/.test(a), a));
});

test('el sitio de la lista cubre lo que guarda el service worker', () => {
  const sw = leer('sw.js');
  const bloque = /var ARCHIVOS = \[([\s\S]*?)\];/.exec(sw)[1];
  const rutas = (bloque.match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1)).filter((r) => r !== './' && !/^https?:/.test(r));
  rutas.forEach((r) => assert.ok(lista.archivos.includes(r), 'sw.js guarda ' + r + ' pero el paquete no lo trae'));
});

test('ningún archivo del paquete, salvo la config reescrita, lleva la dirección del negocio original', () => {
  const r = P.prepararConfig(leer('js/config.js'), NUEVA);
  const entradas = lista.archivos.filter((a) => a !== lista.config).map((a) => ({ ruta: a, bytes: fs.readFileSync(path.join(raiz, a)) }));
  entradas.push({ ruta: lista.config, bytes: P.aBytes(r.texto) });
  entradas.push({ ruta: 'script/Codigo.gs.txt', bytes: fs.readFileSync(path.join(raiz, lista.script)) });
  assert.deepEqual(P.buscarFuga(entradas, r.original), []);
  entradas.push({ ruta: 'js/malo.js', bytes: P.aBytes('var x="' + r.original + '"') });
  assert.deepEqual(P.buscarFuga(entradas, r.original), ['js/malo.js']);
});

test('crearZip produce un .zip válido y con el contenido exacto', () => {
  const entradas = [
    { ruta: 'js/config.js', bytes: P.aBytes('hola ñ ✓') },
    { ruta: 'iconos/binario.png', bytes: Uint8Array.from([0, 1, 2, 250, 251, 252, 255]) },
    { ruta: 'vacio.txt', bytes: new Uint8Array(0) }
  ];
  const zip = P.crearZip(entradas, new Date(2026, 11, 2, 7, 30, 0));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paquete-'));
  const archivo = path.join(dir, 'p.zip');
  fs.writeFileSync(archivo, zip);
  const py = "import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint('|'.join(sorted(z.namelist())))\nprint(z.read('js/config.js').decode('utf8'))\nprint(list(z.read('iconos/binario.png')))";
  const r = spawnSync('python3', ['-I', '-c', py, archivo], { encoding: 'utf8' });
  if (r.error) return; // sin python3 en el equipo: la prueba estructural de abajo basta
  assert.equal(r.status, 0, r.stderr);
  const [nombres, texto, bin] = r.stdout.trim().split('\n');
  assert.equal(nombres, 'iconos/binario.png|js/config.js|vacio.txt');
  assert.equal(texto, 'hola ñ ✓');
  assert.equal(bin, '[0, 1, 2, 250, 251, 252, 255]');
});

test('crearZip: encabezado, entradas y cierre correctos', () => {
  const zip = P.crearZip([{ ruta: 'a.txt', bytes: P.aBytes('abc') }]);
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  assert.equal(v.getUint32(14, true), P.crc32(P.aBytes('abc')));
  assert.equal(P.crc32(P.aBytes('123456789')), 0xCBF43926);
  assert.equal(v.getUint32(zip.length - 22, true), 0x06054b50);
  assert.equal(v.getUint16(zip.length - 12, true), 1);
});

test('el generador es una página aparte, sin indexar, y no entra en el paquete', () => {
  const html = leer('herramientas-proveedor/generador-paquete.html');
  assert.match(html, /noindex/);
  assert.match(html, /paquete\.js/);
  assert.ok(!lista.archivos.some((a) => a.startsWith('herramientas-proveedor/')));
  assert.ok(!/AKfycb/.test(html + leer('herramientas-proveedor/paquete.js')), 'sin direcciones de negocios');
});

/* ===== Mejoras del generador (2/12/2026): revisión de la /exec, sw.js marcado y LEEME claro ===== */
const MIPEDIDO_NUEVO = { ok: true, version: '3.1.42', version_num: 30142, data: { instalado: false, hojas: ['configuracion', 'locales', 'pedidos', 'motorizados', 'zonas_envio'].map((n) => ({ nombre: n, existe: false })), config: {} } };
const conInstalado = (nombre) => ({ ...MIPEDIDO_NUEVO, data: { ...MIPEDIDO_NUEVO.data, instalado: true, config: { negocio_nombre: nombre } } });

test('revisarServidor: distingue el script correcto, el de otro proyecto, uno viejo y uno ya instalado', () => {
  const op = { vigente: 30142, minima: 30129 };
  assert.equal(P.revisarServidor(MIPEDIDO_NUEVO, op).estado, 'ok');
  const inst = P.revisarServidor(conInstalado('JosephMipedido'), op);
  assert.equal(inst.estado, 'aviso'); assert.equal(inst.instalado, true); assert.equal(inst.negocio, 'JosephMipedido');
  assert.match(inst.texto, /YA está instalado para «JosephMipedido»/);
  // Script de otro proyecto (p. ej. AurosanaxMedic): responde, pero no tiene las hojas del sistema.
  const otro = { ok: true, version: '9.9', version_num: 99999, data: { hojas: [{ nombre: 'pacientes' }, { nombre: 'citas' }] } };
  assert.equal(P.revisarServidor(otro, op).estado, 'mal');
  assert.match(P.revisarServidor(otro, op).texto, /NO es el script/);
  [null, undefined, {}, 'html', { ok: false, error: 'x' }, { ok: true, data: {} }].forEach((malo) => assert.equal(P.revisarServidor(malo, op).estado, 'mal'));
  assert.equal(P.revisarServidor({ ...MIPEDIDO_NUEVO, version_num: 30120 }, op).estado, 'mal', 'más viejo que el mínimo de la pantalla');
  const viejo = P.revisarServidor({ ...MIPEDIDO_NUEVO, version_num: 30135 }, op);
  assert.equal(viejo.estado, 'aviso', 'funciona pero hay uno más nuevo'); assert.match(viejo.texto, /más nuevo/);
});

test('versionScript lee el número del Codigo.gs vigente', () => {
  assert.equal(P.versionScript(leer(lista.script)), 30142);
  assert.equal(P.versionScript('sin versión'), 0);
});

test('marcarSW cambia solo la línea VERSION, sin acumular marcas, y rechaza un sw.js raro', () => {
  const sw = leer('sw.js');
  const r = P.marcarSW(sw, new Date(2026, 11, 2, 15, 30));
  assert.match(r.version, /^app-[A-Za-z0-9._-]+-p202612021530$/);
  const a = sw.split('\n'), b = r.texto.split('\n');
  assert.equal(a.length, b.length);
  assert.equal(a.filter((l, i) => l !== b[i]).length, 1, 'solo una línea distinta');
  const otra = P.marcarSW(r.texto, new Date(2027, 0, 5, 8, 4));
  assert.match(otra.version, /-p202701050804$/); assert.ok(!/-p\d{12}-p/.test(otra.version), 'la marca se reemplaza, no se suma');
  assert.equal(otra.version.replace(/-p\d{12}$/, ''), r.version.replace(/-p\d{12}$/, ''));
  assert.throws(() => P.marcarSW('var x = 1;'));
  assert.throws(() => P.marcarSW("var VERSION = 'app-a';\nvar VERSION = 'app-b';"));
});

test('simulación: con el sw.js marcado el teléfono deja el config.js viejo y toma el nuevo', async () => {
  const fuente = leer('sw.js');
  const almacen = {};
  const cachesFalsas = {
    open: async (n) => { const c = (almacen[n] = almacen[n] || new Map()); const k = (r) => new URL(r.url || r, 'https://cliente.test/').pathname;
      return { match: async (r) => c.get(k(r)), put: async (r, v) => c.set(k(r), v), addAll: async () => {}, keys: async () => [], delete: async () => true }; },
    keys: async () => Object.keys(almacen), delete: async (n) => delete almacen[n], match: async () => undefined
  };
  const respuesta = (t) => ({ b: t, ok: true, type: 'basic', status: 200, redirected: false, headers: new Map(), clone() { return this; }, async text() { return t; }, body: t });
  function arrancar(codigo, red) {
    const oy = {};
    const self = { location: { origin: 'https://cliente.test' }, registration: { scope: 'https://cliente.test/' }, addEventListener: (t, f) => (oy[t] = f), clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting: () => {}, caches: cachesFalsas };
    vm.runInNewContext(codigo, { self, caches: cachesFalsas, URL, Promise, console, setTimeout, Headers: Map,
      Response: class { constructor(b) { Object.assign(this, respuesta(b)); } },
      fetch: async (r) => respuesta(red[new URL(r.url || r, 'https://cliente.test/').pathname] || '') });
    return oy;
  }
  async function configDelTelefono(oy) {
    let p; oy.fetch({ request: { method: 'GET', url: 'https://cliente.test/js/config.js', destination: 'script', mode: 'no-cors' }, respondWith: (x) => (p = x), waitUntil: () => {} });
    const r = await p; return r.b;
  }
  assert.equal(await configDelTelefono(arrancar(fuente, { '/js/config.js': 'VIEJA' })), 'VIEJA');
  // Problema real: solo se cambia config.js y el sw.js sigue igual -> el teléfono sigue con lo viejo.
  assert.equal(await configDelTelefono(arrancar(fuente, { '/js/config.js': 'NUEVA' })), 'VIEJA');
  // Con la mejora: sw.js marcado -> al activarse borra la caché vieja y toma el config.js nuevo.
  const oy = arrancar(P.marcarSW(fuente).texto, { '/js/config.js': 'NUEVA' });
  let w; oy.activate({ waitUntil: (x) => (w = x) }); await w;
  assert.equal(await configDelTelefono(oy), 'NUEVA');
});

test('LEEME: dice arrastrar las carpetas, no subir «script», y trae la lista y el total', () => {
  const t = P.leemeInstalacion('Pizzería', '3.1.70', lista.archivos);
  assert.match(t, /ARRASTRE las carpetas css, iconos, img, js/);
  assert.match(t, /MENOS la carpeta «script»/);
  assert.match(t, new RegExp('quedar con ' + (lista.archivos.length + 1) + ' archivos'));
  lista.archivos.forEach((a) => assert.ok(t.includes('  - ' + a), a));
  assert.match(t, /«Cualquiera»/);
  assert.doesNotMatch(t, /hoja plantilla aún no lo tiene/);
  assert.deepEqual(P.carpetasDe(lista.archivos), ['css', 'iconos', 'img', 'js']);
});

test('el generador revisa la /exec antes de crear y usa el config.js subido en los dos botones', () => {
  const html = leer('herramientas-proveedor/generador-paquete.html');
  const crear = html.slice(html.indexOf('async function crear'), html.indexOf('async function soloCorreccion'));
  const corr = html.slice(html.indexOf('async function soloCorreccion'));
  [crear, corr].forEach((f) => { assert.match(f, /configPropio\(exec\)/); assert.match(f, /revisarServidor\(exec/); assert.match(f, /marcarSW/); });
  assert.ok(crear.indexOf('revisarServidor(exec') < crear.indexOf("paso('Descarga de archivos')"), 'revisa antes de bajar archivos');
  assert.match(html, /id="aviso-subida"/);
});
