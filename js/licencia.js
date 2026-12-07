/**
 * ============================================================
 * IASYN · LICENCIA AL USAR 1.0 (07/12/2026, pedido del dueño)
 * Igual que IASYN Médico: la app pregunta a la TIENDA IASYN cómo está
 * su licencia, buscándola por la dirección /exec de este negocio
 * (la tienda la guardó al instalar con el código IAS).
 *   🟢 al día ......... no se ve nada.
 *   🟡🟠 por vencer ... aviso abajo + WhatsApp (solo el negocio lo ve).
 *   🔴 pausada/vencida  pantalla «Tu licencia está pausada» (negocio)
 *                      o «no disponible por el momento» (público).
 * Sin internet o si la tienda no responde: se usa lo último que se supo.
 * Instalaciones sin licencia amarrada (estado no_existe): NO se bloquea nada.
 * Nunca borra ni toca datos: los datos siguen en el Google Drive del negocio.
 * Uso: <script src="js/licencia.js" data-rol="negocio|publico" data-producto="MiPedido"></script>
 *      después de definir la /exec (lee data-exec, o window.APP_CONFIG.url, o IASYNLicencia.iniciar({...})).
 * ============================================================
 */
(function (g) {
  'use strict';
  var TIENDA = 'https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec';
  var CADA_MS = 6 * 3600 * 1000, ESPERA_MS = 15000, VERSION_MOD = '1.0';
  var EXEC_OK = /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,120})\/exec$/;
  var yo = document.currentScript, iniciado = false, opc = {};

  function guardar(k, v) { try { g.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function leer(k) { try { return JSON.parse(g.localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function borrar(k) { try { g.localStorage.removeItem(k); } catch (e) {} }
  function txt(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function wa(num, texto) { var d = String(num || '').replace(/\D/g, ''); if (/^0\d{9}$/.test(d)) d = '593' + d.slice(1); return d ? 'https://wa.me/' + d + '?text=' + encodeURIComponent(texto) : ''; }

  function estilos() {
    if (document.getElementById('iasynLicCss')) return;
    var s = document.createElement('style'); s.id = 'iasynLicCss';
    s.textContent =
      '#iasynLicPausa{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(10,12,20,.94);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
      '#iasynLicPausa .il-caja{width:100%;max-width:420px;background:#fff;color:#1d2230;border-radius:22px;padding:28px 22px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.45)}' +
      '#iasynLicPausa .il-ico{font-size:44px;line-height:1;margin-bottom:10px}' +
      '#iasynLicPausa h2{margin:0 0 10px;font-size:1.35rem;line-height:1.25}' +
      '#iasynLicPausa p{margin:0 0 14px;font-size:1rem;line-height:1.45;color:#4a5164;overflow-wrap:anywhere}' +
      '#iasynLicPausa .il-nota{font-size:.88rem;color:#6b7285;margin:12px 0 0}' +
      '.il-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border-radius:14px;border:0;font-weight:700;font-size:1rem;text-decoration:none;cursor:pointer;background:#25d366;color:#fff;width:100%;box-sizing:border-box}' +
      '.il-btn.il-sec{background:#eef0f5;color:#1d2230;margin-top:8px}' +
      '#iasynLicAviso{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:2147482000;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 14px;border-radius:16px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:.95rem;line-height:1.35;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:620px;margin:0 auto}' +
      '#iasynLicAviso.amarillo{background:#fff6d6;color:#5a4300;border:1px solid #f0d47a}#iasynLicAviso.naranja{background:#ffe6d1;color:#6a2f00;border:1px solid #f4a96b}' +
      '#iasynLicAviso span{flex:1 1 180px;min-width:0;overflow-wrap:anywhere}' +
      '#iasynLicAviso a{flex:none;min-height:40px;padding:0 14px;border-radius:12px;background:#25d366;color:#fff;font-weight:700;text-decoration:none;display:inline-flex;align-items:center}' +
      '#iasynLicAviso button{flex:none;width:40px;height:40px;border:0;border-radius:50%;background:rgba(0,0,0,.08);color:inherit;font-size:18px;cursor:pointer}';
    (document.head || document.documentElement).appendChild(s);
  }

  function quitar(id) { var e = document.getElementById(id); if (e) e.remove(); }

  function pintar(r) {
    var cuerpo = document.body; if (!cuerpo) { document.addEventListener('DOMContentLoaded', function () { pintar(r); }); return; }
    quitar('iasynLicPausa'); quitar('iasynLicAviso');
    if (!r || !r.estado || r.estado === 'vigente' || r.estado === 'no_existe') return;
    estilos();
    var prod = opc.producto || 'mi sistema';
    var enlace = wa(r.whatsapp, 'Hola IASYN 👋 Quiero renovar mi licencia de ' + prod + (r.codigo ? ' (' + r.codigo + ')' : '') + '.');
    if (r.estado === 'cerrada') {
      var d = document.createElement('div'); d.id = 'iasynLicPausa'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true');
      if (opc.rol === 'publico') {
        d.innerHTML = '<div class="il-caja"><div class="il-ico">🕒</div><h2>No disponible por el momento</h2><p>Este servicio está en pausa. Vuelve a intentarlo más tarde.</p></div>';
      } else {
        d.innerHTML = '<div class="il-caja"><div class="il-ico">🔒</div><h2>Tu licencia está pausada</h2><p>' + txt(r.mensaje || 'Escríbenos para activarla.') + '</p>' +
          (enlace ? '<a class="il-btn" href="' + txt(enlace) + '" target="_blank" rel="noopener">💬 Escribir a IASYN por WhatsApp</a>' : '') +
          '<button type="button" class="il-btn il-sec" id="iasynLicOtraVez">↻ Ya la renové, revisar otra vez</button>' +
          '<p class="il-nota">Tus datos están a salvo en tu Google Drive. No se borró nada.</p></div>';
      }
      cuerpo.appendChild(d);
      var b = document.getElementById('iasynLicOtraVez'); if (b) b.onclick = function () { b.textContent = 'Revisando…'; consultar(true); };
      return;
    }
    if (opc.rol === 'publico') return; /* los avisos de vencimiento solo los ve el negocio */
    var hoy = new Date().toISOString().slice(0, 10), kc = 'iasyn_lic_cerrado_' + (opc.id || '');
    if (leer(kc) === hoy + r.estado) return;
    var a = document.createElement('div'); a.id = 'iasynLicAviso'; a.className = r.color || 'amarillo'; a.setAttribute('role', 'status');
    a.innerHTML = '<span>⏳ ' + txt(r.mensaje || 'Tu licencia vence pronto.') + '</span>' + (enlace ? '<a href="' + txt(enlace) + '" target="_blank" rel="noopener">Renovar</a>' : '') + '<button type="button" aria-label="Cerrar">✕</button>';
    cuerpo.appendChild(a);
    a.querySelector('button').onclick = function () { guardar(kc, hoy + r.estado); quitar('iasynLicAviso'); };
  }

  function consultar(forzar) {
    var k = 'iasyn_lic_' + opc.id, ult = leer(k);
    if (!forzar && ult && Date.now() - (ult.t || 0) < 30 * 60 * 1000) return Promise.resolve(ult); /* como mucho 1 consulta cada 30 min */
    var ctl = g.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, ESPERA_MS);
    var url = TIENDA + '?accion=licencia&exec=' + encodeURIComponent(opc.exec) + '&version=' + encodeURIComponent(String(opc.version || '').slice(0, 30));
    return fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow', signal: ctl ? ctl.signal : undefined })
      .then(function (x) { if (!x.ok) throw new Error('http'); return x.json(); })
      .then(function (j) {
        if (!j || typeof j !== 'object' || !j.estado) throw new Error('raro');
        if (j.estado === 'no_existe') { borrar(k); pintar(null); return null; } /* sin licencia amarrada: no se bloquea */
        var r = { estado: j.estado, color: j.color, mensaje: j.mensaje, dias: j.dias, whatsapp: j.whatsapp, codigo: j.codigo, t: Date.now() };
        guardar(k, r); pintar(r); return r;
      })
      .catch(function () { if (ult) pintar(ult); return ult; }) /* sin internet: lo último que se supo */
      .then(function (r) { clearTimeout(tm); return r; });
  }

  function iniciar(o) {
    if (iniciado) return; o = o || {};
    var exec = String(o.exec || '').trim(), m = EXEC_OK.exec(exec);
    if (!m) return; /* sin dirección válida (pantalla sin negocio): nada que revisar */
    iniciado = true;
    opc = { exec: exec, id: m[1].slice(0, 24), rol: o.rol === 'publico' ? 'publico' : 'negocio', producto: o.producto || '', version: o.version || '' };
    var ult = leer('iasyn_lic_' + opc.id); if (ult) pintar(ult); /* al instante, sin esperar la red */
    consultar(false);
    setInterval(function () { consultar(true); }, CADA_MS);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') consultar(false); });
  }

  g.IASYNLicencia = { iniciar: iniciar, revisar: function () { return consultar(true); }, version: VERSION_MOD };

  /* arranque automático desde los data-* del <script> */
  try {
    var ds = (yo && yo.dataset) || {};
    if (ds.auto !== 'no') {
      var exec = ds.exec || (g.APP_CONFIG && g.APP_CONFIG.url) || '';
      var ver = ds.version || (g.APP_CONFIG && g.APP_CONFIG.versionPantalla) || '';
      iniciar({ exec: exec, rol: ds.rol, producto: ds.producto, version: ver });
    }
  } catch (e) {}
})(window);
