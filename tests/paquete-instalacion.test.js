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
