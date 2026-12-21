/**
 * ============================================================
 * CONFIGURACIÓN DE ESTA INSTALACIÓN — una sola línea por cliente
 * (idea tomada de iasyn-config.js de IASYN 2).
 *
 * En cada copia nueva: pegar aquí la dirección /exec del script
 * publicado de ESE cliente. Nada más se toca.
 * Si queda vacía o no es válida, la app se bloquea y avisa:
 * nunca se conecta por accidente a los datos de otro cliente.
 * ============================================================
 */
(function (global) {
  'use strict';

  /* ===== ÚNICA LÍNEA A CONFIGURAR EN CADA CLIENTE ===== */
  var URL_SCRIPT = 'https://script.google.com/macros/s/AKfycbzI4P-BPCPBWjmITTQ9eVHcK26odpjLHYpCMNCRphleF6PFpPGu3sNbtL3dn0Uo-RM/exec'; // Conexión original del negocio; requiere Apps Script 3.1.8 publicado.
  /* ===================================================== */

  function valida(url) {
    try {
      var u = new URL(String(url || '').trim());
      return u.protocol === 'https:' && u.hostname === 'script.google.com' && /\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(u.pathname);
    } catch (e) {
      return false;
    }
  }

  /* ===== 3.1.75: PANTALLA ÚNICA — el enlace trae su negocio =====
     Cada enlace o QR puede llevar ?x=<id de la /exec del negocio> (y ?n=<código corto>, solo nombre).
     · En el dominio de la pantalla única (lista de abajo) el teléfono lo RECUERDA: las apps instaladas
       abren solas ese negocio. Sin enlace ni recuerdo, NO se conecta a nada (nunca a otro negocio).
     · En cualquier otro sitio (github.io del negocio original, paquetes) todo sigue igual: sin ?x se usa
       la dirección de arriba; con ?x se usa solo en esa pestaña, sin cambiar las apps instaladas.
     · Fuera de la pantalla única, abrir ?x con la misma dirección de arriba borra el recuerdo de la pestaña. */
  var DOMINIOS_PANTALLA_UNICA = ['pedidos.iasyndigital.fyi'];
  var MEMO_NEGOCIO = 'mipedido_negocio_v1';
  var negocio = (function () {
    var r = { url: '', n: '', origen: 'fijo' }, unica = false, memo = null;
    try {
      unica = DOMINIOS_PANTALLA_UNICA.indexOf(String(global.location.hostname || '').toLowerCase()) >= 0;
      memo = unica ? global.localStorage : global.sessionStorage;
      var q = new URLSearchParams(global.location.search || '');
      var x = String(q.get('x') || '').trim(), n = String(q.get('n') || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
      var aUrl = function (id) { return /^[A-Za-z0-9_-]{20,120}$/.test(String(id || '')) ? 'https://script.google.com/macros/s/' + id + '/exec' : ''; };
      if (aUrl(x)) {
        if (!unica && aUrl(x) === String(URL_SCRIPT).trim()) { try { memo.removeItem(MEMO_NEGOCIO); } catch (e) {} }
        else { r = { url: aUrl(x), n: n, origen: 'enlace' }; try { memo.setItem(MEMO_NEGOCIO, JSON.stringify({ x: x, n: n })); } catch (e) { /* sin memoria: sirve en esta visita */ } }
      } else {
        var g = null;
        try { g = JSON.parse(memo.getItem(MEMO_NEGOCIO) || 'null'); } catch (e) { g = null; }
        if (g && aUrl(g.x)) r = { url: aUrl(g.x), n: String(g.n || ''), origen: 'guardado' };
      }
    } catch (e) { /* navegador muy viejo: se usa la dirección de arriba */ }
    r.unica = unica;
    return r;
  })();
  var URL_FINAL = negocio.url || (negocio.unica ? '' : URL_SCRIPT);
  /* >>> 3.1.78: en la pantalla única, si el negocio salió de la memoria, se escribe ?n=&x= en la dirección.
     Así «Agregar a inicio» (iPhone) guarda la app CON su negocio aunque la app instalada no comparta memoria con Safari. */
  try {
    if (negocio.unica && negocio.origen === 'guardado' && !/\/instalar(\.html)?$/.test(String(global.location.pathname || '')) && global.history && global.history.replaceState && !/[?&]x=/.test(String(global.location.search || ''))) {
      var s78 = String(global.location.search || '');
      global.history.replaceState(global.history.state, '', global.location.pathname + (s78 ? s78 + '&' : '?') + (negocio.n ? 'n=' + encodeURIComponent(negocio.n) + '&' : '') + 'x=' + negocio.url.replace(/^.*\/macros\/s\//, '').replace(/\/exec$/, '') + (global.location.hash || ''));
    }
  } catch (e) { /* sin cambio de dirección: sigue funcionando con la memoria */ }
  /* <<< 3.1.78 */

  global.APP_CONFIG = Object.freeze({
    url: valida(URL_FINAL) ? String(URL_FINAL).trim() : '',
    configurada: valida(URL_FINAL),
    negocio: negocio.n, // código corto del negocio (solo para mostrar y armar enlaces)
    origenNegocio: negocio.url ? negocio.origen : (negocio.unica ? 'falta-enlace' : 'fijo'),
    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)
    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\/s\//, '').slice(0, 16) : '', // sesión aparte por negocio
    versionPantalla: '3.1.89',
    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132
    tiempoEsperaMs: 25000
  });
})(window);
