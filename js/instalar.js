/**
 * ============================================================
 * INSTALADOR DE NEGOCIOS (3.1.75) — solo lo usa el proveedor.
 * 1) Licencia IAS-… de la tienda, OBLIGATORIA (validarLicencia; si la
 *    tienda no responde, reintenta sola y no instala sin licencia).  2) Dirección /exec del negocio:
 *    se revisa al pegarla (versión, «ya instalado», otro sistema).
 * 3) Datos del dueño con avisos junto a cada casilla.  4) Barra de
 *    avance: si Google tarda NO dice «Error», verifica solo.
 * 5) Revisión final ✅/❌ y pantalla «Listo» con 4 enlaces + QR
 *    (dueño, caja, motorizado, cliente) que llevan ?n=&x= del negocio.
 * La licencia NUNCA va en los enlaces ni en los QR.
 * Habla directo con la /exec pegada (no con la de js/config.js), así
 * nunca toca el negocio de siempre.
 * ============================================================
 */
(function (global) {
  'use strict';
  var UI = global.UI, CFG = global.APP_CONFIG;
  var TIENDA = 'https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec';
  var FORMATO_LIC = /^IAS-\d{6}-[A-Z0-9]{4,8}$/;
  var MINIMO = (CFG && CFG.versionScriptMinima) || 30129;
  var $ = function (s) { return document.querySelector(s); };
  var estadoExec = { url: '', ok: false, version: '', datos: null };
  var estadoLic = { codigo: '', resultado: '' };
  var turnoExec = 0, turnoLic = 0, codigoTocado = false, reintentoLic = null, reintentos = 0;

  /* ---------- utilidades ---------- */
  function msg(id, tipo, texto) { var el = $('#msg-' + id); if (!el) return; el.className = 'ins-msg ' + (tipo || ''); el.textContent = texto || ''; }
  function marcar(id, tipo) { var el = $('#in-' + id); if (el) { el.classList.remove('bien', 'mal'); if (tipo) el.classList.add(tipo); } }
  function idExec(url) { var m = /\/macros\/s\/([A-Za-z0-9_-]{20,120})\/exec$/.exec(String(url || '')); return m ? m[1] : ''; }
  function limpiarExec(v) {
    var t = String(v || '').trim().replace(/\s+/g, '');
    var m = /^https:\/\/script\.google\.com\/(?:a\/[^/]+\/)?macros\/s\/([A-Za-z0-9_-]{20,120})\/(?:exec|dev)/.exec(t);
    return m ? 'https://script.google.com/macros/s/' + m[1] + '/exec' : '';
  }
  function codigoDe(nombre) {
    return String(nombre || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 40);
  }
  async function enviar(url, cuerpo, ms) {
    var ctl = global.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 20000);
    try {
      var r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo), redirect: 'follow', cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (!r.ok) return { red: true, http: r.status };
      try { return await r.json(); } catch (e) { return { raro: true }; }
    } catch (e) {
      return { red: true, tiempo: !!(e && e.name === 'AbortError') };
    } finally { clearTimeout(t); }
  }
  function alScript(url, accion, data, ms) { return enviar(url, { accion: accion, data: data || {}, token: '', dispositivo: 'Instalador' }, ms); }
  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- 1) Licencia (OBLIGATORIA: sin un código creado en tu panel no se instala nada) ---------- */
  async function revisarLicencia(esReintento) {
    var cod = String($('#in-lic').value || '').toUpperCase().replace(/\s+/g, '');
    var turno = ++turnoLic;
    clearTimeout(reintentoLic); if (!esReintento) reintentos = 0;
    estadoLic = { codigo: cod, resultado: '' };
    marcar('lic', ''); habilitar();
    if (!cod) return msg('lic', 'espera', 'Pega el código de licencia. Lo creas en tu panel › 🔑 Licencias.');
    if (!FORMATO_LIC.test(cod)) { marcar('lic', 'mal'); estadoLic.resultado = 'formato'; return msg('lic', 'aviso', 'Revisa el código. Es así: IAS-261206-7K2PQ'); }
    msg('lic', 'espera', '⏳ Revisando la licencia en IASYN…');
    var r = await enviar(TIENDA, { accion: 'validarLicencia', codigo: cod }, 15000);
    if (turno !== turnoLic) return;
    if (r.red || r.raro) {
      estadoLic.resultado = 'sin_tienda';
      if (reintentos < 8) { reintentos++; reintentoLic = setTimeout(function () { revisarLicencia(true); }, 15000); }
      return msg('lic', 'aviso', 'La tienda IASYN no respondió. Vuelvo a intentar sola en unos segundos; sin licencia revisada no se instala.');
    }
    if (r.ok !== true) { marcar('lic', 'mal'); estadoLic.resultado = 'mal'; return msg('lic', 'mal', '❌ ' + (r.mensaje || 'Licencia no válida.') + ' Revísala en tu panel › 🔑 Licencias.'); }
    if (r.producto_tipo && r.producto_tipo !== 'pedidos') { marcar('lic', 'mal'); estadoLic.resultado = 'otro'; return msg('lic', 'mal', '⛔ Esta licencia es de otro producto (' + (r.producto || r.producto_tipo) + '). Crea una de MiPedido en tu panel › 🔑 Licencias.'); }
    if (r.instalada === true) { marcar('lic', 'mal'); estadoLic.resultado = 'instalada'; return msg('lic', 'mal', '⛔ Esta licencia ya está instalada en otro negocio. Usa otra, o en tu panel toca «♻ Liberar instalación».'); }
    if (r.color === 'rojo' || r.estado === 'cerrada') { marcar('lic', 'mal'); estadoLic.resultado = 'cerrada'; return msg('lic', 'mal', '⛔ Esta licencia está cerrada o vencida. Renuévala en tu panel.'); }
    estadoLic.resultado = 'bien';
    marcar('lic', 'bien');
    msg('lic', 'bien', '✅ Licencia válida' + (r.cliente ? ' · ' + r.cliente : '') + (r.vence ? ' · vence ' + r.vence : ''));
    habilitar();
  }

  /* ---------- 2) Dirección /exec ---------- */
  async function revisarExec() {
    var url = limpiarExec($('#in-exec').value);
    var turno = ++turnoExec;
    estadoExec = { url: url, ok: false, version: '', datos: null };
    $('#diagnostico').classList.add('ins-oculto');
    marcar('exec', ''); habilitar();
    if (!String($('#in-exec').value || '').trim()) return msg('exec', '', '');
    if (!url) { marcar('exec', 'mal'); return msg('exec', 'mal', 'Esa no es una dirección de Google Apps Script. Debe terminar en /exec.'); }
    msg('exec', 'espera', '⏳ Revisando la hoja…');
    var r = await alScript(url, 'estado', {}, 20000);
    if (turno !== turnoExec) return;
    if (r.red) { marcar('exec', 'mal'); return msg('exec', 'mal', r.tiempo ? 'Google tardó mucho en responder. Toca la casilla y vuelve a pegarla.' : 'No responde. Revisa que esté implementada como «Aplicación web» con acceso «Cualquiera».'); }
    var d = r && r.data;
    var esNuestro = r && r.ok === true && d && Array.isArray(d.hojas) && d.hojas.some(function (h) { return h && h.nombre === 'pedidos'; }) && d.hojas.some(function (h) { return h && h.nombre === 'configuracion'; });
    if (!esNuestro) { marcar('exec', 'mal'); return msg('exec', 'mal', '⛔ Esa dirección es de otro sistema, no de MiPedido. Revisa que la hoja sea copia del MIPEDIDO-MAESTRO.'); }
    if (typeof r.version_num === 'number' && r.version_num < MINIMO) { marcar('exec', 'mal'); return msg('exec', 'mal', 'El script de esa hoja es viejo (' + (r.version || '?') + '). Copia otra vez del maestro o pega el script nuevo.'); }
    if (d.instalado) {
      marcar('exec', 'mal');
      msg('exec', 'aviso', '⚠ Este sistema ya está instalado' + (d.config && d.config.negocio_nombre ? ': «' + d.config.negocio_nombre + '»' : '') + '. No se puede instalar dos veces.');
      return mostrarYaInstalado(url, d);
    }
    estadoExec = { url: url, ok: true, version: r.version || '', datos: d };
    marcar('exec', 'bien');
    msg('exec', 'bien', '✅ Conectada · versión ' + (r.version || '?') + ' · lista para instalar');
    habilitar();
  }
  function mostrarYaInstalado(url, d) {
    var caja = $('#diagnostico');
    var q = '?x=' + encodeURIComponent(idExec(url));
    caja.innerHTML = '<h2>✅ Ya instalado' + (d.config && d.config.negocio_nombre ? ': ' + UI.esc(d.config.negocio_nombre) : '') + '</h2>' +
      (CFG && url === CFG.url && CFG.origenNegocio === 'fijo' ? enlacesInstalado() : /* el negocio de este sitio: los enlaces de siempre */
      '<p class="ins-nota" style="margin-top:0">Abre sus apps con estos enlaces:</p>' +
      [['./', 'Administrar (dueño)'], ['caja.html', 'Caja'], ['driver.html', 'Motorizado'], ['pedir.html', 'Cliente']].map(function (e) { return '<a class="ins-btn borde" href="' + UI.esc(e[0] + q) + '">' + e[1] + '</a>'; }).join(''));
    caja.classList.remove('ins-oculto');
  }
  /* Instalación de siempre (js/config.js del negocio ya puesto): mismos enlaces de antes. */
  function enlacesInstalado() {
    return '<div class="acciones"><a class="btn bloque" href="./">MiPedido Pro</a><a class="btn bloque" href="./pedir.html">MiPedido Cliente</a><a class="btn bloque" href="./driver.html">MiPedido Driver</a><a class="btn bloque" href="./caja.html">MiPedido Caja</a><p>Instalación existente: conserve la base y la URL /exec. Haga respaldo antes de actualizar.</p></div>';
  }

  /* ---------- 3) Datos (avisos junto a cada casilla) ---------- */
  function datosForm() {
    return {
      negocio_nombre: String($('#in-negocio').value || '').trim(),
      codigo: codigoDe($('#in-codigo').value),
      nombre: String($('#in-nombre').value || '').trim(),
      usuario: String($('#in-usuario').value || '').trim().toLowerCase(),
      clave: String($('#in-clave').value || ''),
      clave2: String($('#in-clave2').value || '')
    };
  }
  function revisarDatos(mostrar) {
    var d = datosForm(), malos = 0;
    function campo(id, problema, bien) {
      var tocado = mostrar || $('#in-' + id).dataset.tocado === '1';
      if (problema) { malos++; if (tocado) { marcar(id, 'mal'); msg(id, 'aviso', '⚠ ' + problema); } else { marcar(id, ''); msg(id, '', ''); } }
      else { marcar(id, String($('#in-' + id).value || '') ? 'bien' : ''); msg(id, bien ? 'bien' : '', bien || ''); }
    }
    campo('negocio', !d.negocio_nombre ? 'Escribe el nombre del negocio.' : '');
    campo('codigo', d.codigo.length < 3 ? 'Mínimo 3 letras o números, sin espacios (ej. pollosjuan).' : '', d.codigo ? 'Los enlaces quedarán así: …?n=' + d.codigo : '');
    campo('nombre', !d.nombre ? 'Escribe el nombre del dueño.' : '');
    campo('usuario', !/^[a-z0-9._-]{3,30}$/.test(d.usuario) ? 'De 3 a 30 letras o números, sin espacios (ej. juan).' : '');
    campo('clave', d.clave.length < 6 ? 'Pon al menos 6 caracteres (mejor con un número).' : '', d.clave && !/\d/.test(d.clave) ? 'Sirve. Más segura si le agregas un número.' : '');
    campo('clave2', !d.clave2 || d.clave2 !== d.clave ? 'Las dos claves deben ser iguales.' : '');
    return malos === 0;
  }
  function habilitar() { $('#btn-instalar').disabled = !(estadoLic.resultado === 'bien' && estadoExec.ok && revisarDatos(false)); }

  /* ---------- 4) Instalar con barra de avance ---------- */
  var PASOS = [['conexion', 'Conexión con la hoja'], ['hojas', 'Hojas del sistema'], ['locales', '5 locales'], ['dueno', 'Usuario dueño'], ['licencia', 'Licencia']];
  function pintarPasos(estado) {
    $('#pasos').innerHTML = PASOS.map(function (p) {
      var e = estado[p[0]] || ['⬜', ''];
      return '<li>' + e[0] + ' ' + UI.esc(p[1]) + (e[1] ? ' <small style="color:var(--i-suave)">· ' + UI.esc(e[1]) + '</small>' : '') + '</li>';
    }).join('');
  }
  function avance(pct, texto) { $('#barra').style.width = Math.max(0, Math.min(100, pct)) + '%'; msg('avance', 'espera', texto); }

  async function instalar(ev) {
    ev.preventDefault();
    if (estadoLic.resultado !== 'bien') return UI.aviso('Primero pega un código de licencia válido (paso 1).', 'error');
    if (!revisarDatos(true) || !estadoExec.ok) return UI.aviso('Revisa los avisos en amarillo antes de instalar.', 'error');
    var d = datosForm(), url = estadoExec.url;
    var si = await UI.confirmar('¿Instalar «' + d.negocio_nombre + '»?', 'Se crean las hojas, los locales y el dueño en la hoja de ese negocio. Se hace una sola vez.', 'Sí, instalar');
    if (!si) return;
    $('#form-instalar').classList.add('ins-oculto'); $('#paso-licencia').classList.add('ins-oculto'); $('#paso-exec').classList.add('ins-oculto');
    $('#avance').classList.remove('ins-oculto');
    var est = { conexion: ['✅', 'versión ' + estadoExec.version] }; pintarPasos(est);
    avance(15, 'Creando las hojas, los locales y el dueño… (Google tarda 1 o 2 minutos)');
    var subir = setInterval(function () { var w = parseFloat($('#barra').style.width) || 15; if (w < 80) avance(w + 3, $('#msg-avance').textContent); }, 2500);
    var r = await alScript(url, 'instalar', { negocio_nombre: d.negocio_nombre, nombre: d.nombre, usuario: d.usuario, clave: d.clave }, 150000);
    clearInterval(subir);
    if (!r.red && r.ok !== true && r.codigo !== 'YA_INSTALADO') {
      avance(0, '');
      $('#avance').classList.add('ins-oculto');
      $('#form-instalar').classList.remove('ins-oculto'); $('#paso-licencia').classList.remove('ins-oculto'); $('#paso-exec').classList.remove('ins-oculto');
      return UI.error('No se instaló', (r.error || 'Google no aceptó los datos.') + ' Corrige y vuelve a tocar «Instalar».');
    }
    /* Revisión: si Google tardó o se cortó, NO es error: se pregunta a la hoja hasta que diga «instalado». */
    var e = null;
    for (var i = 0; i < 36; i++) {
      if (r.red || i > 0) avance(Math.min(92, 80 + i), 'Google sigue trabajando. No cierres esta página; reviso sola cada 5 segundos…');
      var s = await alScript(url, 'estado', {}, 20000);
      if (s && s.ok === true && s.data && s.data.instalado) { e = s.data; break; }
      await esperar(5000);
    }
    if (!e) {
      avance(92, '');
      est.hojas = ['❌', 'no se pudo confirmar']; pintarPasos(est);
      return UI.error('No pude confirmar la instalación', 'Google no respondió a tiempo. Abre esta página otra vez y pega la misma dirección: si dice «ya instalado», salió bien.');
    }
    var hojas = e.hojas || [], faltan = hojas.filter(function (h) { return !h.existe; }).length;
    est.hojas = faltan ? ['⚠', 'faltan ' + faltan + '; se crean solas al entrar'] : ['✅', hojas.length + ' hojas'];
    est.locales = ['✅', 'Local 1 a Local 5'];
    est.dueno = ['✅', '«' + d.usuario + '»'];
    pintarPasos(est); avance(95, 'Amarrando la licencia…');
    est.licencia = await amarrar(url, e);
    pintarPasos(est); avance(100, '✅ Instalación completa');
    mostrarListo(d, url);
  }
  async function amarrar(url, e) {
    var cod = estadoLic.codigo;
    var j = await enviar(TIENDA, { accion: 'amarrarLicencia', codigo: cod, url_exec: url, gmail: '', version: String(estadoExec.version || '') }, 15000);
    if (j && j.ok === true) return ['✅', cod];
    if (j && !j.red && !j.raro) return ['⚠', (j.mensaje || 'no se amarró') + ' · el negocio sí quedó instalado'];
    return ['⚠', 'la tienda no respondió · el negocio sí quedó instalado'];
  }

  /* ---------- 5) Listo: 4 enlaces + QR ---------- */
  function enlaces(codigo, url) {
    var base = String(global.location.href).split('#')[0].split('?')[0].replace(/[^/]*$/, '');
    var q = '?n=' + encodeURIComponent(codigo) + '&x=' + encodeURIComponent(idExec(url));
    return [
      { quien: '👑 Dueño', para: 'Administrar', enlace: base + q },
      { quien: '💵 Caja', para: 'caja1 … caja5', enlace: base + 'caja.html' + q },
      { quien: '🛵 Motorizado', para: 'Mis entregas', enlace: base + 'driver.html' + q },
      { quien: '🙋 Cliente', para: 'Hacer pedido', enlace: base + 'pedir.html' + q }
    ];
  }
  function qr(texto) { return 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&ecc=M&format=png&data=' + encodeURIComponent(texto); }
  function copiar(texto) {
    try { if (global.navigator.clipboard) return global.navigator.clipboard.writeText(texto).then(function () { UI.aviso('Enlace copiado.', 'ok'); }); } catch (e) {}
    var t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); UI.aviso('Enlace copiado.', 'ok'); } catch (e) { UI.aviso('Mantén presionado el enlace para copiarlo.'); }
    t.remove();
  }
  function mostrarListo(d, url) {
    var lista = enlaces(d.codigo, url);
    $('#listo-titulo').textContent = '¡Listo! ' + d.negocio_nombre + ' ya funciona';
    $('#qrs').innerHTML = lista.map(function (e, i) {
      return '<div class="ins-qr"><b>' + UI.esc(e.quien) + '</b><img src="' + UI.esc(qr(e.enlace)) + '" alt="Código QR: ' + UI.esc(e.quien) + '" loading="lazy"><small>' + UI.esc(e.para) + '</small><button type="button" data-copiar="' + i + '">Copiar enlace</button></div>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-copiar]'), function (b) { b.addEventListener('click', function () { copiar(lista[+b.getAttribute('data-copiar')].enlace); }); });
    var texto = '*' + d.negocio_nombre + '* · tus apps de pedidos\n\n' + lista.map(function (e) { return e.quien + ' (' + e.para + '):\n' + e.enlace; }).join('\n\n');
    $('#btn-whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(texto);
    $('#btn-entrar').href = lista[0].enlace;
    if (!(CFG && CFG.pantallaUnica)) msg('listo', 'aviso', 'Estos enlaces ya sirven para probar en el navegador. Para que las apps instaladas en los teléfonos recuerden este negocio, se abren desde el dominio de la pantalla única.');
    $('#avance').classList.add('ins-oculto');
    $('#listo').classList.remove('ins-oculto');
    global.scrollTo(0, 0);
  }

  /* ---------- arranque ---------- */
  async function arrancar() {
    document.documentElement.setAttribute('data-tema', 'oscuro'); // sin guardar preferencia: no toca el tema de la app
    var q = new URLSearchParams(global.location.search || '');
    var lic = String(q.get('lic') || '').toUpperCase();
    if (lic) $('#in-lic').value = lic;
    revisarLicencia();
    var x = String(q.get('x') || '');
    if (/^[A-Za-z0-9_-]{20,120}$/.test(x)) { $('#in-exec').value = 'https://script.google.com/macros/s/' + x + '/exec'; return revisarExec(); }
    /* Paquete por negocio (js/config.js propio, aún sin instalar): se pone sola su dirección, como antes. */
    if (CFG && CFG.configurada && CFG.origenNegocio === 'fijo') {
      var r = await alScript(CFG.url, 'estado', {}, 20000);
      if (r && r.ok === true && r.data && Array.isArray(r.data.hojas) && !r.data.instalado) { $('#in-exec').value = CFG.url; return revisarExec(); }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var tLic = null, tExec = null;
    $('#in-lic').addEventListener('input', function () { clearTimeout(tLic); tLic = setTimeout(revisarLicencia, 500); });
    $('#in-exec').addEventListener('input', function () { clearTimeout(tExec); tExec = setTimeout(revisarExec, 400); });
    $('#in-negocio').addEventListener('input', function () { if (!codigoTocado) $('#in-codigo').value = codigoDe(this.value); });
    $('#in-codigo').addEventListener('input', function () { codigoTocado = true; });
    $('#in-codigo').addEventListener('blur', function () { this.value = codigoDe(this.value); });
    Array.prototype.forEach.call(document.querySelectorAll('#form-instalar .ins-in'), function (el) {
      el.addEventListener('blur', function () { el.dataset.tocado = '1'; habilitar(); });
      el.addEventListener('input', habilitar);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ojo]'), function (b) {
      b.addEventListener('click', function () { var i = document.getElementById(b.getAttribute('data-ojo')); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? '👁' : '🙈'; });
    });
    $('#form-instalar').addEventListener('submit', instalar);
    arrancar();
  });
})(window);
