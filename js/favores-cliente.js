/**
 * ============================================================
 * FAVORES — página del cliente (3.1.71; 3.1.72 mapa y seguimiento). Módulo aparte.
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
    seguir(false); // 3.1.72: si hay un favor guardado y abierto, se muestra cómo va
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
    var op = opId(), datos = null, puntos = { recoger: null, destino: null }; // 3.1.72: puntos del mapa (opcionales)
    var ok = await UI.ventana({
      icono: '🛵', titulo: nombre,
      html: campo('fv-desc', '¿Qué necesitas?', 'area') + campo('fv-recoger', '¿Dónde se recoge o se compra?', ' maxlength="200"') +
        '<div class="campo"><label for="fv-enlace">Enlace de Google Maps del lugar (opcional)</label><div style="display:flex;gap:6px">' +
        '<input class="entrada" id="fv-enlace" inputmode="url" maxlength="400" placeholder="https://maps.app.goo.gl/…" style="flex:1;min-width:0">' +
        '<button type="button" class="btn secundario chico" id="fv-pegar">📋 Pegar</button></div><small class="ayuda" id="fv-enlace-estado"></small></div>' +
        campo('fv-destino', '¿A dónde lo llevamos?', ' maxlength="200"') +
        '<button type="button" class="btn secundario chico" id="fv-gps" style="margin:-4px 0 4px">📍 Usar mi ubicación</button><small class="ayuda" id="fv-gps-estado" style="display:block;margin-bottom:10px"></small>' +
        campo('fv-nombre', 'Tu nombre', ' maxlength="80" autocomplete="name"') +
        campo('fv-tel', 'Tu celular', ' inputmode="tel" autocomplete="tel" maxlength="20"') +
        '<p class="ayuda">El local te confirma el precio del servicio antes de salir.</p>',
      alAbrir: function (v) { prepararMapa(v, puntos); },
      botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: 'Enviar', valor: true, antes: function (v) {
        var d = { descripcion: v.querySelector('#fv-desc').value.trim(), recoger: v.querySelector('#fv-recoger').value.trim(), destino: v.querySelector('#fv-destino').value.trim(),
          nombre: v.querySelector('#fv-nombre').value.trim(), telefono: v.querySelector('#fv-tel').value.trim(), op_id: op };
        if (puntos.recoger) { d.recoger_lat = puntos.recoger.lat; d.recoger_lng = puntos.recoger.lng; }
        if (puntos.destino) { d.lat = puntos.destino.lat; d.lng = puntos.destino.lng; }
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
      seguimiento = { numero: f.numero, telefono: datos.telefono, estado: f.estado || 'Recibido', favor: f };
      pintarEstado(); programar();
      await UI.ventana({ icono: '✅', titulo: 'Recibido: ' + (f.numero || ''), texto: 'Guarda este número. Aquí verás cómo va y te avisaremos cuando cambie (mantén la página abierta).' });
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
      try { localStorage.setItem('mip-favor', JSON.stringify({ numero: f.numero, telefono: datos.telefono })); } catch (e) { /* sin memoria: igual funciona */ }
      seguimiento = { numero: f.numero, telefono: datos.telefono, estado: f.estado, favor: f }; pintarEstado(); programar();
      await UI.ventana({ icono: '🛵', titulo: f.numero + ' · ' + f.estado,
        html: '<p>' + UI.esc(f.descripcion) + '</p>' +
          (f.tarifa !== '' ? '<p>Precio del servicio: <b>' + UI.dinero(f.tarifa) + '</b>' + (f.costo_estimado !== '' ? '<br>Compra estimada: ' + UI.dinero(f.costo_estimado) : '') + '</p>' : '<p class="ayuda">El local aún no confirma el precio.</p>') +
          (f.motorizado ? '<p>🛵 Te lo lleva: <b>' + UI.esc(f.motorizado) + '</b>' + (f.motorizado_placa ? ' · placa ' + UI.esc(f.motorizado_placa) : '') + '</p>' : '') +
          (f.nota_local ? '<p class="ayuda">' + UI.esc(f.nota_local) + '</p>' : '') });
    } catch (err) { UI.error('No se pudo consultar', err.message); }
  }

  /* ===== 3.1.72: mapa en el formulario ===== */
  function prepararMapa(v, puntos) {
    var enlace = v.querySelector('#fv-enlace'), estE = v.querySelector('#fv-enlace-estado'), estG = v.querySelector('#fv-gps-estado'), turno = 0;
    async function revisar() {
      var t = enlace.value.trim(), mio = ++turno;
      puntos.recoger = null; estE.textContent = '';
      if (!t) return;
      if (!/^https:\/\//i.test(t)) { estE.textContent = 'Pega el enlace completo (empieza con https://).'; return; }
      estE.textContent = 'Buscando el punto…';
      try {
        var r = await DATOS.pedir('ubicacionResolver', { enlace: t, disp_id: UI.dispId() });
        if (mio !== turno) return;
        if (r && r.punto && isFinite(r.punto.lat) && isFinite(r.punto.lng)) { puntos.recoger = { lat: r.punto.lat, lng: r.punto.lng }; estE.textContent = '✓ Punto encontrado en el mapa.'; }
        else estE.textContent = 'No se encontró el punto. No pasa nada: el motorizado usará la dirección escrita.';
      } catch (e) { if (mio === turno) estE.textContent = 'No se pudo revisar el enlace. Puedes enviar igual.'; }
    }
    enlace.addEventListener('change', revisar);
    enlace.addEventListener('paste', function () { setTimeout(revisar, 0); });
    v.querySelector('#fv-pegar').addEventListener('click', async function () {
      try { var t = await global.navigator.clipboard.readText(); if (t) { enlace.value = t.trim().slice(0, 400); revisar(); return; } } catch (e) { /* sin permiso: se pega a mano */ }
      enlace.focus(); estE.textContent = 'Mantén presionado aquí y elige «Pegar».';
    });
    v.querySelector('#fv-gps').addEventListener('click', async function (e) {
      var b = e.currentTarget; b.disabled = true; estG.textContent = 'Buscando tu ubicación…';
      var pos = await UI.ubicacion(12000);
      b.disabled = false;
      if (pos) { puntos.destino = { lat: pos.lat, lng: pos.lng }; estG.textContent = '✓ Ubicación tomada. Igual escribe tu dirección o una referencia.'; }
      else { puntos.destino = null; estG.textContent = UI.errorUbicacion === 'permiso' ? 'Permite la ubicación en tu navegador para usarla.' : 'No se pudo tomar la ubicación. Escribe tu dirección.'; }
    });
  }

  /* ===== 3.1.72: «Cómo va tu favor» — se actualiza solo cada 25 s mientras la página está abierta y el favor sigue abierto.
     Avisa con timbre/voz según las preferencias de avisos del cliente (silencio = nada). ===== */
  var PASOS = ['Recibido', 'Aceptado', 'Asignado', 'En camino', 'Entregado'], CERRADOS = ['Entregado', 'Rechazado', 'Cancelado'];
  /* 3.1.73: las frases usan el nombre que el negocio le dio al servicio (p. ej. «Tu pedido de mandados va en camino»). */
  function tuPedido() { return 'Tu pedido de ' + String(nombre || 'Favores').toLowerCase(); }
  function texto(estado) {
    var t = { Aceptado: ' fue aceptado.', Asignado: ' ya tiene motorizado.', 'En camino': ' va en camino.', Entregado: ' fue entregado. Gracias.', Rechazado: ' no pudo ser aceptado. Revisa los detalles.', Cancelado: ' fue cancelado. Revisa los detalles.' }[estado];
    return t ? tuPedido() + t : '';
  }
  var seguimiento = null, reloj = null, consultando = false;
  function guardado() { try { var g = JSON.parse(localStorage.getItem('mip-favor') || '{}') || {}; return g.numero && g.telefono ? g : null; } catch (e) { return null; } }
  async function seguir(avisar) {
    if (!seguimiento) { var g = guardado(); if (!g) return; seguimiento = { numero: g.numero, telefono: g.telefono, estado: '', favor: null }; }
    if (consultando) return;
    consultando = true;
    try {
      var r = await DATOS.pedir('favorConsultar', { numero: seguimiento.numero, telefono: seguimiento.telefono });
      if (!seguimiento) return;
      if (!r || !r.encontrado) { if (!seguimiento.favor) { seguimiento = null; quitarEstado(); } return; }
      var antes = seguimiento.estado, f = r.favor;
      seguimiento.favor = f; seguimiento.estado = f.estado;
      pintarEstado();
      if (avisar && antes && antes !== f.estado && texto(f.estado)) avisoCliente(texto(f.estado));
    } catch (e) { /* sin señal: se reintenta en el próximo ciclo */ }
    finally { consultando = false; programar(); }
  }
  function programar() {
    if (reloj) clearTimeout(reloj);
    reloj = null;
    if (!seguimiento || CERRADOS.indexOf(seguimiento.estado) >= 0) return;
    reloj = setTimeout(function () { reloj = null; if (document.visibilityState === 'visible') seguir(true); else programar(); }, 25000);
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && seguimiento && !consultando && CERRADOS.indexOf(seguimiento.estado) < 0) seguir(true); });
  function avisoCliente(texto) {
    UI.aviso('🛵 ' + texto, 'ok');
    var A = global.MIP_CLIENTE_AVISOS, MEM = global.APP_MEMORIA, m = A && A.modo ? A.modo() : 'sonido';
    if (m === 'silencio') return;
    var vol = MEM && typeof MEM.leer('cliente_volumen_voz') === 'number' ? Math.max(0, Math.min(100, MEM.leer('cliente_volumen_voz'))) : 80;
    function beep() { if (UI.sonar) UI.sonar(); }
    if (m === 'sonido' || m === 'ambos') beep();
    if ((m === 'voz' || m === 'ambos') && global.MIP_VOZ) setTimeout(function () { global.MIP_VOZ.hablar(texto, { volumen: vol / 100, fallo: function () { if (m === 'voz') beep(); } }); }, m === 'ambos' ? 650 : 0);
    else if (m === 'voz') beep();
  }
  function quitarEstado() { var c = document.getElementById('fav-estado'); if (c) c.remove(); }
  function pintarEstado() {
    var entrada = document.getElementById('fav-entrada');
    if (!entrada || !seguimiento) return;
    var c = document.getElementById('fav-estado');
    if (!c) { c = document.createElement('div'); c.id = 'fav-estado'; c.className = 'tarjeta'; c.style.cssText = 'max-width:520px;margin:4px auto 12px;text-align:left'; entrada.parentNode.insertBefore(c, entrada.nextSibling); }
    var f = seguimiento.favor || { numero: seguimiento.numero, estado: seguimiento.estado || 'Recibido', tarifa: '', motorizado: '' };
    var cerrado = CERRADOS.indexOf(f.estado) >= 0, malo = f.estado === 'Rechazado' || f.estado === 'Cancelado', i = PASOS.indexOf(f.estado);
    c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>Cómo va ' + UI.esc(tuPedido().replace(/^Tu/, 'tu')) + ' · ' + UI.esc(f.numero) + '</b>' +
      (cerrado ? '<button type="button" class="btn secundario chico" id="fav-ocultar">Ocultar</button>' : '') + '</div>' +
      (malo ? '<p style="margin:10px 0">⛔ ' + UI.esc(texto(f.estado)) + '</p>' :
        '<ol style="list-style:none;padding:0;margin:10px 0">' + PASOS.map(function (p, k) {
          var hecho = k <= i, extra = p === 'Aceptado' && f.tarifa !== '' && f.tarifa != null ? ' · ' + UI.dinero(f.tarifa) : p === 'Asignado' && f.motorizado ? ' · ' + UI.esc(f.motorizado) + (f.motorizado_placa ? ' (' + UI.esc(f.motorizado_placa) + ')' : '') : '';
          return '<li style="display:flex;gap:10px;align-items:center;margin:6px 0;' + (hecho ? '' : 'opacity:.45') + '"><span aria-hidden="true">' + (hecho ? '🟢' : '⚪') + '</span><span' + (k === i ? ' style="font-weight:700"' : '') + '>' + UI.esc(p) + extra + '</span></li>';
        }).join('') + '</ol>') +
      (f.costo_estimado !== '' && f.costo_estimado != null ? '<p class="ayuda" style="margin:0">Compra estimada: ' + UI.dinero(f.costo_estimado) + '</p>' : '') +
      (f.nota_local ? '<p class="ayuda" style="margin:4px 0 0">' + UI.esc(f.nota_local) + '</p>' : '') +
      (cerrado ? '' : '<p class="ayuda" style="margin:6px 0 0">Se actualiza solo. Mantén esta página abierta para recibir el aviso.</p>');
    var o = document.getElementById('fav-ocultar');
    if (o) o.addEventListener('click', function () { try { localStorage.removeItem('mip-favor'); } catch (e) { /* nada */ } seguimiento = null; if (reloj) clearTimeout(reloj); reloj = null; quitarEstado(); });
  }

})(window);
