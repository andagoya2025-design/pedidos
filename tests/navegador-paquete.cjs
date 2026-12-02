'use strict';
// Generador de paquete (herramientas-proveedor/generador-paquete.html), probado en navegador real con
// un servidor local ficticio: baja el sitio, reescribe solo js/config.js y entrega un .zip válido.
// Solo datos ficticios; ninguna llamada real a Google.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), os = require('node:os');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');

const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const NUEVA = 'https://script.google.com/macros/s/AKfycbxNEGOCIO_NUEVO_1234567890abcdefXYZ/exec';
const OTRO_PROYECTO = 'https://script.google.com/macros/s/AKfycbxOTRO_PROYECTO_1234567890abcdefXYZ/exec';
const INSTALADA = 'https://script.google.com/macros/s/AKfycbxYA_INSTALADA_1234567890abcdefXYZ/exec';
const raiz = process.cwd();

function servidor() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(raiz, p === '/' ? 'index.html' : p);
      if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
      res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}

(async () => {
  const s = await servidor();
  const base = 'http://127.0.0.1:' + s.address().port;
  const original = /'(https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec)'/.exec(fs.readFileSync(path.join(raiz, 'js/config.js'), 'utf8'))[1];
  const idOriginal = /\/s\/([^/]+)\//.exec(original)[1];
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true });
    const page = await ctx.newPage(); page.setDefaultTimeout(20000);
    // La /exec de cada negocio ficticio responde como lo haría su script (nada real de Google).
    const hojas = ['configuracion', 'locales', 'pedidos', 'motorizados', 'zonas_envio'].map((n) => ({ nombre: n, existe: false }));
    const respuestas = {
      [NUEVA]: { ok: true, version: '3.1.42', version_num: 30142, data: { instalado: false, hojas, config: {} } },
      [OTRO_PROYECTO]: { ok: true, version: '2.0', version_num: 20000, data: { hojas: [{ nombre: 'pacientes' }, { nombre: 'citas' }] } },
      [INSTALADA]: { ok: true, version: '3.1.42', version_num: 30142, data: { instalado: true, hojas, config: { negocio_nombre: 'JosephMipedido' } } }
    };
    let consultas = 0;
    await page.route(/script\.google|fonts\.g/, (r) => {
      const u = r.request().url().split('?')[0];
      if (respuestas[u]) { consultas++; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(respuestas[u]) }); }
      return r.abort();
    });
    let respuestaDialogo = false, dialogos = [];
    page.on('dialog', (d) => { dialogos.push(d.message()); respuestaDialogo ? d.accept() : d.dismiss(); });
    const texto = () => page.textContent('#revision');

    // 1) Dirección inválida: no se genera nada.
    await page.goto(base + '/herramientas-proveedor/generador-paquete.html');
    await page.fill('#in-exec', 'https://ejemplo.com/exec');
    await page.click('#btn-crear');
    assert.match(await texto(), /Falla/);

    // 2) Dirección del negocio ORIGINAL: se rechaza (evita entregar datos de otro cliente), sin consultarla.
    await page.fill('#in-exec', original);
    await page.click('#btn-crear');
    await page.waitForFunction(() => /Esa es la dirección del negocio actual/.test(document.getElementById('revision').textContent));
    assert.equal(consultas, 0, 'no se consulta la dirección del negocio actual');

    // 2b) Script de OTRO proyecto: se detiene antes de bajar archivos.
    await page.fill('#in-exec', OTRO_PROYECTO);
    await page.click('#btn-crear');
    await page.waitForFunction(() => /NO es el script/.test(document.getElementById('revision').textContent));
    assert.ok(!/Descarga de archivos/.test(await texto()), 'no se bajó nada');

    // 2c) Dirección que no responde (sin «Cualquiera» o sin publicar): se detiene con la explicación.
    await page.fill('#in-exec', 'https://script.google.com/macros/s/AKfycbxSIN_RESPUESTA_1234567890abcdefXYZ/exec');
    await page.click('#btn-crear');
    await page.waitForFunction(() => /No responde/.test(document.getElementById('revision').textContent));
    assert.match(await texto(), /«Cualquiera»/);

    // 2d) Dirección YA instalada para otro negocio: pregunta; si dice que no, se detiene.
    await page.fill('#in-exec', INSTALADA);
    await page.click('#btn-crear');
    await page.waitForFunction(() => /Detenido: la dirección pertenece a «JosephMipedido»/.test(document.getElementById('revision').textContent));
    assert.match(dialogos.pop(), /YA está instalada para «JosephMipedido»/);

    // 3) Dirección nueva y correcta: se descarga el paquete y aparece el aviso grande.
    await page.fill('#in-exec', NUEVA);
    await page.fill('#in-negocio', 'Pizzería Don Luis');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#btn-crear')]);
    assert.equal(descarga.suggestedFilename(), 'mipedido-pizzeria-don-luis.zip');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nav-paquete-'));
    const zip = path.join(dir, 'p.zip');
    await descarga.saveAs(zip);
    await page.waitForFunction(() => /Paquete listo/.test(document.getElementById('revision').textContent));
    assert.ok(!/Falla/.test(await texto()), 'sin fallas en la revisión');
    assert.match(await texto(), /listo para un negocio nuevo/);
    const lista = JSON.parse(fs.readFileSync(path.join(raiz, 'paquete-archivos.json'), 'utf8'));
    assert.ok(await page.isVisible('#aviso-subida'), 'aviso grande visible');
    const aviso = await page.textContent('#aviso-subida');
    assert.match(aviso, /Sube TAMBIÉN las carpetas css, iconos, img, js, arrastrándolas/);
    assert.match(aviso, new RegExp('quedar con ' + (lista.archivos.length + 1) + ' archivos'));
    assert.equal(await page.locator('#aviso-lista li').count(), lista.archivos.length + 1);

    const py = [
      'import zipfile,sys,json,re',
      'z=zipfile.ZipFile(sys.argv[1])',
      'assert z.testzip() is None',
      'n=z.namelist()',
      'print(len(n))',
      'cfg=z.read("js/config.js").decode("utf8")',
      'print(sys.argv[2] in cfg, sys.argv[3] in cfg)',
      'fuga=[x for x in n if x.endswith((".html",".js",".json",".css",".svg",".txt")) and sys.argv[3] in z.read(x).decode("utf8","ignore")]',
      'print(json.dumps(fuga))',
      'print("LEEME-INSTALACION.txt" in n, "script/Codigo.gs.txt" in n, "herramientas-proveedor/paquete.js" in n)',
      'print(bool(re.search(r"var VERSION = \'app-[^\']+-p[0-9]{12}\'", z.read("sw.js").decode("utf8"))))'
    ].join('\n');
    const r = spawnSync('python3', ['-I', '-c', py, zip, NUEVA, idOriginal], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const [cuantos, cfg, fuga, extras, swMarcado] = r.stdout.trim().split('\n');
    assert.equal(Number(cuantos), lista.archivos.length + 2, 'archivos del sitio + script + leeme');
    assert.equal(cfg, 'True False', 'la config trae la dirección nueva y no la original');
    assert.equal(fuga, '[]', 'ningún archivo lleva la dirección del negocio original');
    assert.equal(extras, 'True True False');
    assert.equal(swMarcado, 'True', 'sw.js con nombre de caché nuevo');

    // 4) Solo corrección: .zip con js/config.js (una sola línea distinta) y sw.js marcado.
    await page.fill('#in-exec', original);
    await page.click('#btn-config');
    await page.waitForFunction(() => /Esa es la dirección del negocio actual/.test(document.getElementById('revision').textContent));
    await page.fill('#in-exec', NUEVA);
    const [descargaCfg] = await Promise.all([page.waitForEvent('download'), page.click('#btn-config')]);
    assert.equal(descargaCfg.suggestedFilename(), 'correccion-pizzeria-don-luis.zip');
    const zipCorr = path.join(dir, 'correccion.zip');
    await descargaCfg.saveAs(zipCorr);
    const leerZip = (archivo) => {
      const q = spawnSync('python3', ['-I', '-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint(json.dumps({n:z.read(n).decode("utf8","ignore") for n in z.namelist()}))', archivo], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      assert.equal(q.status, 0, q.stderr); return JSON.parse(q.stdout);
    };
    const corr = leerZip(zipCorr);
    assert.deepEqual(Object.keys(corr).sort(), ['js/config.js', 'sw.js']);
    const nuevoCfg = corr['js/config.js'], viejoCfg = fs.readFileSync(path.join(raiz, 'js/config.js'), 'utf8');
    assert.ok(nuevoCfg.includes(NUEVA) && !nuevoCfg.includes(idOriginal), 'config.js con la dirección nueva y sin la original');
    const a1 = viejoCfg.split('\n'), a2 = nuevoCfg.split('\n');
    assert.equal(a1.length, a2.length);
    assert.equal(a1.filter((l, i) => l !== a2[i]).length, 1, 'solo una línea distinta');
    const sw0 = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8').split('\n'), sw1 = corr['sw.js'].split('\n');
    assert.equal(sw0.length, sw1.length);
    assert.equal(sw0.filter((l, i) => l !== sw1[i]).length, 1, 'sw.js: solo cambia la línea VERSION');
    assert.match(await page.textContent('#aviso-subida'), /Sube los DOS archivos/);

    // 4b) Corrección de un negocio YA instalado (el mismo): se confirma y continúa.
    respuestaDialogo = true;
    await page.fill('#in-exec', INSTALADA);
    await Promise.all([page.waitForEvent('download'), page.click('#btn-config')]);
    await page.waitForFunction(() => /Corrección lista/.test(document.getElementById('revision').textContent));
    respuestaDialogo = false;

    // 5) Con su propio config.js de la MISMA versión: se corrige ese archivo, no el del sitio.
    await page.fill('#in-exec', NUEVA);
    const propio = path.join(dir, 'config-propio.js');
    fs.writeFileSync(propio, viejoCfg.replace('tiempoEsperaMs: 25000', 'tiempoEsperaMs: 26000'));
    await page.setInputFiles('#in-archivo', propio);
    const [descargaProp] = await Promise.all([page.waitForEvent('download'), page.click('#btn-config')]);
    const zipProp = path.join(dir, 'corr-propia.zip');
    await descargaProp.saveAs(zipProp);
    const corregidoProp = leerZip(zipProp)['js/config.js'];
    assert.ok(corregidoProp.includes('tiempoEsperaMs: 26000') && corregidoProp.includes(NUEVA) && !corregidoProp.includes(idOriginal), 'corrige su archivo');

    // 5b) Su config.js de OTRA versión: la corrección se detiene (su sw.js no le corresponde)…
    const otraVer = path.join(dir, 'config-otra.js');
    fs.writeFileSync(otraVer, viejoCfg.replace("versionPantalla: '", "versionPantalla: 'PROPIA-"));
    await page.setInputFiles('#in-archivo', otraVer);
    await page.click('#btn-config');
    await page.waitForFunction(() => /use «Crear paquete completo»/.test(document.getElementById('revision').textContent));
    // …y el paquete completo SÍ usa su archivo y respeta su versión.
    const [descargaZipProp] = await Promise.all([page.waitForEvent('download'), page.click('#btn-crear')]);
    const zipCompletoProp = path.join(dir, 'completo-propio.zip');
    await descargaZipProp.saveAs(zipCompletoProp);
    const cfgCompleto = leerZip(zipCompletoProp)['js/config.js'];
    assert.ok(cfgCompleto.includes("versionPantalla: 'PROPIA-") && cfgCompleto.includes(NUEVA) && !cfgCompleto.includes(idOriginal), 'el zip usa su config y respeta su versión');

    // Un archivo sin la línea URL_SCRIPT se rechaza sin descargar nada.
    const sinLinea = path.join(dir, 'raro.js'); fs.writeFileSync(sinLinea, 'var x = 1;');
    await page.setInputFiles('#in-archivo', sinLinea);
    await page.click('#btn-config');
    await page.waitForFunction(() => /no tiene exactamente una línea URL_SCRIPT/.test(document.getElementById('revision').textContent));

    console.log('OK navegador-paquete: ' + cuantos + ' archivos en el zip, revisión de la /exec, sw.js marcado, corrección .zip, config propia, sin rastro del negocio original');
  } finally { await b.close(); s.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
