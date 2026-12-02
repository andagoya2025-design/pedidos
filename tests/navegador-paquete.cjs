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
    await page.route(/script\.google|fonts\.g/, (r) => r.abort());

    // 1) Dirección inválida: no se genera nada.
    await page.goto(base + '/herramientas-proveedor/generador-paquete.html');
    await page.fill('#in-exec', 'https://ejemplo.com/exec');
    await page.click('#btn-crear');
    assert.match(await page.textContent('#revision'), /Falla/);

    // 2) Dirección del negocio ORIGINAL: se rechaza (evita entregar datos de otro cliente).
    await page.fill('#in-exec', original);
    await page.click('#btn-crear');
    await page.waitForFunction(() => /Esa es la dirección del negocio actual/.test(document.getElementById('revision').textContent));

    // 3) Dirección nueva: se descarga el paquete.
    await page.fill('#in-exec', NUEVA);
    await page.fill('#in-negocio', 'Pizzería Don Luis');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#btn-crear')]);
    assert.equal(descarga.suggestedFilename(), 'mipedido-pizzeria-don-luis.zip');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nav-paquete-'));
    const zip = path.join(dir, 'p.zip');
    await descarga.saveAs(zip);
    await page.waitForFunction(() => /Paquete listo/.test(document.getElementById('revision').textContent));
    assert.ok(!/Falla/.test(await page.textContent('#revision')), 'sin fallas en la revisión');

    const lista = JSON.parse(fs.readFileSync(path.join(raiz, 'paquete-archivos.json'), 'utf8'));
    const py = [
      'import zipfile,sys,json',
      'z=zipfile.ZipFile(sys.argv[1])',
      'assert z.testzip() is None',
      'n=z.namelist()',
      'print(len(n))',
      'cfg=z.read("js/config.js").decode("utf8")',
      'print(sys.argv[2] in cfg, sys.argv[3] in cfg)',
      'fuga=[x for x in n if x.endswith((".html",".js",".json",".css",".svg",".txt")) and sys.argv[3] in z.read(x).decode("utf8","ignore")]',
      'print(json.dumps(fuga))',
      'print("LEEME-INSTALACION.txt" in n, "script/Codigo.gs.txt" in n, "herramientas-proveedor/paquete.js" in n)'
    ].join('\n');
    const r = spawnSync('python3', ['-I', '-c', py, zip, NUEVA, idOriginal], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const [cuantos, cfg, fuga, extras] = r.stdout.trim().split('\n');
    assert.equal(Number(cuantos), lista.archivos.length + 2, 'archivos del sitio + script + leeme');
    assert.equal(cfg, 'True False', 'la config trae la dirección nueva y no la original');
    assert.equal(fuga, '[]', 'ningún archivo lleva la dirección del negocio original');
    assert.equal(extras, 'True True False');
    // 4) Solo js/config.js: un único archivo, con la dirección nueva y solo esa línea distinta.
    await page.fill('#in-exec', original);
    await page.click('#btn-config');
    await page.waitForFunction(() => /Esa es la dirección del negocio actual/.test(document.getElementById('revision').textContent));
    await page.fill('#in-exec', NUEVA);
    const [descargaCfg] = await Promise.all([page.waitForEvent('download'), page.click('#btn-config')]);
    assert.equal(descargaCfg.suggestedFilename(), 'config.js');
    const archivoCfg = path.join(dir, 'config.js');
    await descargaCfg.saveAs(archivoCfg);
    const nuevoCfg = fs.readFileSync(archivoCfg, 'utf8'), viejoCfg = fs.readFileSync(path.join(raiz, 'js/config.js'), 'utf8');
    assert.ok(nuevoCfg.includes(NUEVA) && !nuevoCfg.includes(idOriginal), 'config.js con la dirección nueva y sin la original');
    const a1 = viejoCfg.split('\n'), a2 = nuevoCfg.split('\n');
    assert.equal(a1.length, a2.length);
    assert.equal(a1.filter((l, i) => l !== a2[i]).length, 1, 'solo una línea distinta');

    // 5) Con su propio config.js (otra versión): se corrige ese archivo, no el del sitio.
    const propio = path.join(dir, 'config-propio.js');
    fs.writeFileSync(propio, viejoCfg.replace("versionPantalla: '", "versionPantalla: 'PROPIA-"));
    await page.setInputFiles('#in-archivo', propio);
    const [descargaProp] = await Promise.all([page.waitForEvent('download'), page.click('#btn-config')]);
    const archivoProp = path.join(dir, 'config-corregido.js');
    await descargaProp.saveAs(archivoProp);
    const corregidoProp = fs.readFileSync(archivoProp, 'utf8');
    assert.ok(corregidoProp.includes("versionPantalla: 'PROPIA-") && corregidoProp.includes(NUEVA) && !corregidoProp.includes(idOriginal), 'corrige su archivo y respeta su versión');
    // Un archivo sin la línea URL_SCRIPT se rechaza sin descargar nada.
    const sinLinea = path.join(dir, 'raro.js'); fs.writeFileSync(sinLinea, 'var x = 1;');
    await page.setInputFiles('#in-archivo', sinLinea);
    await page.click('#btn-config');
    await page.waitForFunction(() => /no tiene exactamente una línea URL_SCRIPT/.test(document.getElementById('revision').textContent));

    console.log('OK navegador-paquete: ' + cuantos + ' archivos en el zip, config propia, sin rastro del negocio original');
  } finally { await b.close(); s.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
