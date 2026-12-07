'use strict';
// 3.1.75 — Instalador de negocios y pantalla única en navegador real (iPhone/WebKit, Android y escritorio/Chromium).
// Todo ficticio: el sitio se sirve desde el disco en direcciones https inventadas y cada /exec responde como su script.
// Caso lento real (IASYN 2, 05/12): Google corta la respuesta de «instalar» pero sí termina → la página NO dice «Error»,
// revisa sola y llega a «Listo» con 4 QR. La licencia nunca va en los enlaces. El negocio de siempre no se toca.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium, webkit, devices } = require('playwright');
const raiz = process.cwd();
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const FIJA = /'(https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec)'/.exec(fs.readFileSync('js/config.js', 'utf8'))[1];
const ID_FIJA = /\/s\/([^/]+)\//.exec(FIJA)[1];
const ID_NUEVA = 'AKfycbxPOLLOSJUAN_prueba_1234567890abcdef';
const NUEVA = 'https://script.google.com/macros/s/' + ID_NUEVA + '/exec';
const OTRO = 'https://script.google.com/macros/s/AKfycbxOTRO_SISTEMA_1234567890abcdefXYZ/exec';
const YA = 'https://script.google.com/macros/s/AKfycbxYA_INSTALADA_1234567890abcdefXYZ/exec';
const TIENDA = 'https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec';
const LIC = 'IAS-261206-7K2PQ';
const SITIOS = { 'https://andagoya2025-design.github.io/pedidos/': 'github', 'https://pedidos.iasyndigital.fyi/': 'unica' };

async function nuevo(browser, device) {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errores = [], llamadas = [], licencias = []; // 3.1.77: consultas de licencia a la tienda
  page.on('pageerror', (e) => errores.push(e.message));
  const hojas = ['configuracion', 'locales', 'pedidos', 'usuarios', 'favores'].map((n) => ({ nombre: n, existe: false }));
  const estado = { [NUEVA]: false };
  await ctx.route('**/*', async (r) => {
    const req = r.request(), url = req.url(), sinQ = url.split('?')[0];
    const sitio = Object.keys(SITIOS).find((b) => url.startsWith(b));
    if (sitio) {
      let rel = decodeURIComponent(sinQ.slice(sitio.length)) || 'index.html';
      if (!path.extname(rel)) rel += '.html';
      const f = path.join(raiz, rel);
      if (!f.startsWith(raiz) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' });
      return r.fulfill({ status: 200, contentType: tipos[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    }
    if (/^https:\/\/script\.google\.com\//.test(url)) {
      let c = {}; try { c = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (sinQ === TIENDA && req.method() === 'GET' && new URL(url).searchParams.get('accion') === 'licencia') { licencias.push(new URL(url).searchParams.get('exec')); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, estado: 'no_existe' }) }); } // 3.1.77: la licencia se pregunta a la tienda (aparte de los datos del negocio)
      llamadas.push({ exec: sinQ, accion: c.accion, c });
      const ok = (b) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(b) });
      if (sinQ === TIENDA) {
        if (c.accion === 'validarLicencia' && c.codigo === 'IAS-261206-CLIN1') return ok({ ok: true, producto: 'IASYN Médico', producto_tipo: 'clinica', cliente: 'Consultorio', vence: '2027-12-06', instalada: false });
        if (c.accion === 'validarLicencia') return ok({ ok: true, producto: 'MiPedido', producto_tipo: 'pedidos', cliente: 'Pollos Juan', vence: '2027-12-06', instalada: false });
        if (c.accion === 'amarrarLicencia') return ok({ ok: true });
        return ok({ ok: false, mensaje: 'acción no prevista' });
      }
      if (sinQ === OTRO) return ok({ ok: true, version: '2.0', version_num: 20000, data: { hojas: [{ nombre: 'pacientes' }] } });
      if (sinQ === YA) return ok({ ok: true, version: '3.1.46', version_num: 30146, data: { instalado: true, hojas: hojas.map((h) => ({ ...h, existe: true })), config: { negocio_nombre: 'Pizzería Ya Instalada' } } });
      if (sinQ === FIJA) return ok({ ok: true, version: '3.1.46', version_num: 30146, data: { instalado: true, hojas: hojas.map((h) => ({ ...h, existe: true })), config: { negocio_nombre: 'Negocio de siempre' } } });
      if (sinQ === NUEVA) {
        if (c.accion === 'estado') return ok({ ok: true, version: '3.1.46', version_num: 30146, data: { instalado: estado[NUEVA], hojas: hojas.map((h) => ({ ...h, existe: estado[NUEVA] })), config: estado[NUEVA] ? { negocio_nombre: 'Pollos Juan' } : {} } });
        if (c.accion === 'instalar') { estado[NUEVA] = true; return r.abort('timedout'); } // Google termina, pero la respuesta se corta
        return ok({ ok: false, codigo: 'PRUEBA', error: 'Respuesta de prueba.' });
      }
      return r.abort();
    }
    return r.abort(); // fuentes, QR externos: nada sale a internet
  });
  return { ctx, page, errores, llamadas, licencias };
}

async function instalador(browser, device, etiqueta) {
  const { ctx, page, errores, llamadas } = await nuevo(browser, device);
  page.setDefaultTimeout(20000);
  await page.goto('https://andagoya2025-design.github.io/pedidos/instalar.html?lic=' + LIC);
  await page.waitForFunction(() => /Licencia válida/.test(document.querySelector('#msg-lic').textContent));
  assert.equal(await page.inputValue('#in-exec'), '', etiqueta + ': nunca se autocompleta la hoja del negocio de siempre');
  const pegar = async (v) => { await page.fill('#in-exec', v); };
  const msgExec = () => page.textContent('#msg-exec');
  await pegar('https://ejemplo.com/exec'); await page.waitForFunction(() => /no es una dirección/.test(document.querySelector('#msg-exec').textContent));
  await pegar(OTRO); await page.waitForFunction(() => /otro sistema/.test(document.querySelector('#msg-exec').textContent));
  await pegar(YA); await page.waitForFunction(() => /ya está instalado/.test(document.querySelector('#msg-exec').textContent));
  assert.ok(await page.isDisabled('#btn-instalar'));
  await pegar(NUEVA + '  '); await page.waitForFunction(() => /Conectada · versión 3\.1\.46/.test(document.querySelector('#msg-exec').textContent));
  assert.match(await msgExec(), /lista para instalar/);
  await page.fill('#in-negocio', 'Pollos Juán');
  assert.equal(await page.inputValue('#in-codigo'), 'pollosjuan', 'código corto sale solo del nombre');
  await page.fill('#in-nombre', 'Juan Pérez'); await page.fill('#in-usuario', 'Juan');
  await page.fill('#in-clave', 'abc'); await page.locator('#in-clave').blur();
  await page.waitForFunction(() => /al menos 6/.test(document.querySelector('#msg-clave').textContent));
  assert.ok(await page.isDisabled('#btn-instalar'), 'clave corta: no deja instalar');
  await page.click('[data-ojo="in-clave"]'); assert.equal(await page.getAttribute('#in-clave', 'type'), 'text', 'ojito');
  await page.fill('#in-clave', 'clave123'); await page.fill('#in-clave2', 'clave123'); await page.locator('#in-clave2').blur();
  await page.waitForFunction(() => !document.querySelector('#btn-instalar').disabled);
  await page.click('#btn-instalar');
  await page.getByRole('button', { name: 'Sí, instalar' }).click();
  await page.locator('#listo').waitFor({ state: 'visible', timeout: 30000 });
  assert.doesNotMatch(await page.textContent('#avance'), /Error/, etiqueta + ': si Google tarda no se dice «Error»');
  assert.match(await page.textContent('#listo-titulo'), /Pollos Juán ya funciona/);
  const pasos = await page.textContent('#pasos');
  for (const t of ['✅ Conexión con la hoja', '✅ Hojas del sistema', '✅ 5 locales', '✅ Usuario dueño', '✅ Licencia']) assert.ok(pasos.includes(t), etiqueta + ': ' + t);
  const qrs = await page.$$eval('#qrs img', (xs) => xs.map((x) => decodeURIComponent(x.src)));
  assert.equal(qrs.length, 4);
  for (const q of qrs) { assert.ok(q.includes('?n=pollosjuan&x=' + ID_NUEVA), q); assert.ok(!q.includes('IAS-'), 'la licencia nunca va en el QR'); }
  assert.ok(qrs.some((q) => q.includes('caja.html?')) && qrs.some((q) => q.includes('driver.html?')) && qrs.some((q) => q.includes('pedir.html?')));
  const wa = decodeURIComponent(await page.getAttribute('#btn-whatsapp', 'href'));
  assert.ok(wa.startsWith('https://wa.me/?text=') && !wa.includes('IAS-') && (wa.match(/x=AKfycbxPOLLOSJUAN/g) || []).length === 4);
  const inst = llamadas.filter((x) => x.accion === 'instalar');
  assert.equal(inst.length, 1, 'se pide instalar una sola vez'); assert.equal(inst[0].exec, NUEVA);
  assert.deepEqual(Object.keys(inst[0].c.data).sort(), ['clave', 'negocio_nombre', 'nombre', 'usuario']); assert.equal(inst[0].c.data.usuario, 'juan');
  const am = llamadas.find((x) => x.accion === 'amarrarLicencia');
  assert.equal(am.c.codigo, LIC); assert.equal(am.c.url_exec, NUEVA);
  assert.ok(!llamadas.some((x) => x.exec === FIJA && x.accion !== 'estado'), 'al negocio de siempre solo se le pregunta el estado');
  assert.deepEqual(errores, []);
  await ctx.close();
}

async function sinLicencia(browser, device, etiqueta) {
  const { ctx, page, llamadas } = await nuevo(browser, device);
  page.setDefaultTimeout(20000);
  await page.goto('https://andagoya2025-design.github.io/pedidos/instalar.html');
  await page.waitForFunction(() => /Pega el código de licencia/.test(document.querySelector('#msg-lic').textContent));
  await page.fill('#in-exec', NUEVA); await page.waitForFunction(() => /Conectada/.test(document.querySelector('#msg-exec').textContent));
  await page.fill('#in-negocio', 'Sin Licencia'); await page.fill('#in-nombre', 'Ana'); await page.fill('#in-usuario', 'ana');
  await page.fill('#in-clave', 'clave123'); await page.fill('#in-clave2', 'clave123'); await page.locator('#in-clave2').blur();
  await page.waitForTimeout(300);
  assert.ok(await page.isDisabled('#btn-instalar'), etiqueta + ': sin licencia NO se puede instalar');
  await page.fill('#in-lic', 'IAS-261206-CLIN1');
  await page.waitForFunction(() => /otro producto \(IASYN Médico\)/.test(document.querySelector('#msg-lic').textContent));
  assert.ok(await page.isDisabled('#btn-instalar'), etiqueta + ': licencia de clínica NO instala MiPedido');
  await page.evaluate(() => document.querySelector('#form-instalar').requestSubmit());
  await page.waitForTimeout(300);
  assert.equal(llamadas.filter((x) => x.accion === 'instalar').length, 0, etiqueta + ': ni forzando el formulario');
  await ctx.close();
}

async function pantallaUnica(browser, device, etiqueta) {
  const { ctx, page, errores, llamadas, licencias } = await nuevo(browser, device);
  page.setDefaultTimeout(20000);
  // 1) Pantalla única sin enlace: no habla con ninguna hoja.
  await page.goto('https://pedidos.iasyndigital.fyi/pedir.html');
  await page.getByText('Abre el enlace del negocio').waitFor();
  await page.goto('https://pedidos.iasyndigital.fyi/');
  await page.getByText('Abre el enlace de tu negocio').waitFor();
  assert.equal(llamadas.length, 0, etiqueta + ': sin enlace no se conecta a nada');
  // 2) Con el enlace del QR: habla con SU hoja y lo recuerda (como una app instalada).
  await page.goto('https://pedidos.iasyndigital.fyi/pedir.html?n=pollosjuan&x=' + ID_NUEVA);
  await page.waitForFunction(() => window.APP_CONFIG && window.APP_CONFIG.origenNegocio === 'enlace');
  await page.waitForTimeout(300);
  const p2 = await page.context().newPage();
  await p2.goto('https://pedidos.iasyndigital.fyi/pedir.html');
  assert.equal(await p2.evaluate(() => window.APP_CONFIG.url), NUEVA, 'otra vez sin enlace: lo recuerda');
  await p2.waitForTimeout(500);
  assert.ok(llamadas.length > 0 && llamadas.every((x) => x.exec === NUEVA), etiqueta + ': solo su hoja');
  assert.ok(licencias.length > 0 && licencias.every((x) => x === NUEVA), etiqueta + ': la licencia se pregunta con SU /exec'); // 3.1.77
  // 3) github.io: el negocio de siempre no cambia; el enlace solo vale en esa pestaña y con sesión aparte.
  const g = await page.context().newPage();
  await g.goto('https://andagoya2025-design.github.io/pedidos/?x=' + ID_NUEVA);
  const cfg = await g.evaluate(() => ({ url: APP_CONFIG.url, memoria: APP_CONFIG.memoria, ls: localStorage.getItem('mipedido_negocio_v1') }));
  assert.equal(cfg.url, NUEVA); assert.ok(cfg.memoria.startsWith('__')); assert.equal(cfg.ls, null, 'no toca las apps instaladas');
  await g.evaluate(() => APP_MEMORIA.guardar('prueba', 1));
  assert.ok(await g.evaluate((m) => localStorage.getItem('app_memoria_v1' + m) !== null && localStorage.getItem('app_memoria_v1') === null, cfg.memoria), 'sesión aparte');
  const h = await page.context().newPage();
  await h.goto('https://andagoya2025-design.github.io/pedidos/');
  assert.equal(await h.evaluate(() => APP_CONFIG.url), FIJA, etiqueta + ': pestaña nueva = negocio de siempre');
  assert.deepEqual(errores, []);
  await ctx.close();
}

(async () => {
  const ruta = process.env.NAV_CHROME;
  const motores = ruta ? [['Chromium', chromium, { executablePath: ruta }]] : [['Chromium', chromium, {}], ['WebKit', webkit, {}]];
  for (const [nombre, motor, op] of motores) {
    const b = await motor.launch(op);
    try {
      const equipos = nombre === 'WebKit' ? [['iPhone', devices['iPhone 13']]] : [['Android', devices['Pixel 7']], ['Escritorio', { viewport: { width: 1280, height: 860 } }]];
      for (const [e, d] of equipos) {
        await instalador(b, d, nombre + '/' + e);
        await sinLicencia(b, d, nombre + '/' + e);
        await pantallaUnica(b, d, nombre + '/' + e);
        console.log('✔ ' + nombre + ' · ' + e + ': instalador (lento sin «Error», 4 QR sin licencia) y pantalla única');
      }
    } finally { await b.close(); }
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
