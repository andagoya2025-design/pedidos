/**
 * ============================================================
 * FAVORES — página del cliente (3.1.71). Módulo aparte.
 * Solo aparece si el negocio encendió el servicio. Si está
 * apagado (o el script es anterior a 3.1.44) no muestra nada
 * y la página queda exactamente igual. No toca pedir.js.
 * ============================================================
 */
(function (global) {
  'use strict';

  var UI = global.UI, DATOS = global.DATOS;
  var nombre = 'Favores';

  /* Sin consultas extra: se lee la configuración del menú que la página ya descarga (menuPublico).
     Por eso este archivo se carga ANTES de pedir.js; solo observa la respuesta, no la cambia. */
  function revisar(c) {
    c = c || {};
    if (c.favores_activo !== 'SI') return;
    nombre = c.favores_nombre || 'Favores';
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarEntrada); else pintarEntrada();
  }
  if (UI && DATOS && typeof DATOS.pedir === 'function') {
    var original = DATOS.pedir;
    DATOS.pedir = function (accion) {
      var p = original.apply(this, arguments);
      if (accion === 'menuPublico' && p && typeof p.then === 'function') p.then(function (r) { try { revisar(r && r.config); } catch (e) { /* nunca afecta el menú */ } }, function () {});
      return p;
    };
  }

  function pintarEntrada() {
    if (document.getElementById('fav-entrada')) return;
    var ancla = document.getElementById('btn-mi-pedido') || document.querySelector('.pedir-portada');
    if (!ancla || !ancla.parentNode) return;
    var caja = document.createElement('div');
    caja.id = 'fav-entrada';
    caja.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px auto;max-width:520px;padding:0 12px';
    caja.innerHTML = '<button type="button" class="btn" id="fav-pedir">🛵 ' + UI.esc(nombre) + ': pedir un mandado</button>' +
      '<button type="button" class="btn secundario chico" id="fav-ver">Ver mi ' + UI.esc(nombre.toLowerCase()) + '</button>';
    ancla.parentNode.insertBefore(caja, ancla.nextSibling);
    document.getElementById('fav-pedir').addEventListener('click', pedir);
    document.getElementById('fav-ver').addEventListener('click', consultar);
  }

  function opId() {
    var b = new Uint8Array(12);
    (global.crypto || global.msCrypto).getRandomValues(b);
    return 'fav-' + Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  function campo(id, etiqueta, extra) {
    return '<div class="campo"><label for="' + id + '">' + UI.esc(etiqueta) + '</label>' +
      (extra === 'area' ? '<textarea class="entrada" id="' + id + '" maxlength="300" rows="3"></textarea>' : '<input class="entrada" id="' + id + '"' + (extra || '') + '>') + '</div>';
  }

  async function pedir() {
    var op = opId(), datos = null;
    var ok = await UI.ventana({
      icono: '🛵', titulo: nombre,
      html: campo('fv-desc', '¿Qué necesitas?', 'area') + campo('fv-recoger', '¿Dónde se recoge o se compra?', ' maxlength="200"') +
        campo('fv-destino', '¿A dónde lo llevamos?', ' maxlength="200"') + campo('fv-nombre', 'Tu nombre', ' maxlength="80" autocomplete="name"') +
        campo('fv-tel', 'Tu celular', ' inputmode="tel" autocomplete="tel" maxlength="20"') +
        '<p class="ayuda">El local te confirma el precio del servicio antes de salir.</p>',
      botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: 'Enviar', valor: true, antes: function (v) {
        var d = { descripcion: v.querySelector('#fv-desc').value.trim(), recoger: v.querySelector('#fv-recoger').value.trim(), destino: v.querySelector('#fv-destino').value.trim(),
          nombre: v.querySelector('#fv-nombre').value.trim(), telefono: v.querySelector('#fv-tel').value.trim(), op_id: op };
        var falta = d.descripcion.length < 5 ? 'Cuéntanos qué necesitas.' : !d.recoger ? 'Escribe dónde se recoge.' : !d.destino ? 'Escribe a dónde se lleva.' : !d.nombre ? 'Escribe tu nombre.' : !d.telefono ? 'Escribe tu celular.' : '';
        if (falta) { UI.aviso(falta, 'error'); return false; }
        datos = d;
      } }]
    });
    if (!ok || !datos) return;
    try {
      var r = await DATOS.pedir('favorCrear', datos, { guardar: true });
      var f = r.favor || {};
      try { localStorage.setItem('mip-favor', JSON.stringify({ numero: f.numero, telefono: datos.telefono })); } catch (e) { /* sin memoria del navegador: igual funciona */ }
      await UI.ventana({ icono: '✅', titulo: 'Recibido: ' + (f.numero || ''), texto: 'Guarda este número. El local te confirmará el precio y te avisará cuando salga el motorizado.' });
    } catch (err) { UI.error('No se pudo enviar', err.message); }
  }

  async function consultar() {
    var guardado = {};
    try { guardado = JSON.parse(localStorage.getItem('mip-favor') || '{}') || {}; } catch (e) { guardado = {}; }
    var datos = null;
    var ok = await UI.ventana({
      icono: '🔎', titulo: 'Ver mi ' + nombre.toLowerCase(),
      html: campo('fv-num', 'Número (ej. FAV-0001)', ' maxlength="20" value="' + UI.esc(guardado.numero || '') + '"') +
        campo('fv-tel2', 'Tu celular', ' inputmode="tel" maxlength="20" value="' + UI.esc(guardado.telefono || '') + '"'),
      botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: 'Ver', valor: true, antes: function (v) {
        datos = { numero: v.querySelector('#fv-num').value.trim(), telefono: v.querySelector('#fv-tel2').value.trim() };
        if (!datos.numero || !datos.telefono) { UI.aviso('Escribe el número y tu celular.', 'error'); return false; }
      } }]
    });
    if (!ok || !datos) return;
    try {
      var r = await DATOS.pedir('favorConsultar', datos);
      if (!r.encontrado) return UI.error('No lo encontramos', 'Revisa el número y el celular.');
      var f = r.favor;
      await UI.ventana({ icono: '🛵', titulo: f.numero + ' · ' + f.estado,
        html: '<p>' + UI.esc(f.descripcion) + '</p>' +
          (f.tarifa !== '' ? '<p>Precio del servicio: <b>' + UI.dinero(f.tarifa) + '</b>' + (f.costo_estimado !== '' ? '<br>Compra estimada: ' + UI.dinero(f.costo_estimado) : '') + '</p>' : '<p class="ayuda">El local aún no confirma el precio.</p>') +
          (f.motorizado ? '<p>🛵 Te lo lleva: <b>' + UI.esc(f.motorizado) + '</b></p>' : '') +
          (f.nota_local ? '<p class="ayuda">' + UI.esc(f.nota_local) + '</p>' : '') });
    } catch (err) { UI.error('No se pudo consultar', err.message); }
  }

})(window);
