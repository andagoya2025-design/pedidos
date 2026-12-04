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
  var nombre = 'Favores', whatsLocal = ''; // 3.1.74: WhatsApp del negocio para «llama al local»

  /* Sin consultas extra: se lee la configuración del menú que la página ya descarga (menuPublico).
     Por eso este archivo se carga ANTES de pedir.js; solo observa la respuesta, no la cambia. */
  function revisar(c) {
    c = c || {};
    if (c.favores_activo !== 'SI') return;
    nombre = c.favores_nombre || 'Favores';
    whatsLocal = String(c.whatsapp || '');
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
      '<button type="button" class="btn secundario chico" id="fav-ver">Ver mi pedido de ' + UI.esc(nombre.toLowerCase()) + '</button>';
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
      recordar(f.numero, datos.telefono, f); // 3.1.74: hasta 5 favores a la vez
      pintarEstado(); programar();
      await UI.ventana({ icono: '✅', titulo: 'Recibido: ' + (f.numero || ''), texto: 'Guarda este número. Aquí verás cómo va y te avisaremos cuando cambie (mantén la página abierta).' });
    } catch (err) { UI.error('No se pudo enviar', err.message); }
  }

  async function consultar() {
    var guardado = {};
    guardado = (lista()[0]) || {}; // 3.1.74: el último favor guardado
    var datos = null;
    var ok = await UI.ventana({
      icono: '🔎', titulo: 'Ver mi pedido de ' + nombre.toLowerCase(),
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
      recordar(f.numero, datos.telefono, f); pintarEstado(); programar(); // 3.1.74
      if (f.puede_responder) return responderPrecio(f.numero); // 3.1.74: si espera su respuesta, se le muestra el precio
      await UI.ventana({ icono: '🛵', titulo: f.numero + ' · ' + etiqueta(f.estado),
        html: '<p>' + UI.esc(f.descripcion) + '</p>' +
          (f.tarifa !== '' && f.estado !== 'Por confirmar' ? '<p>Precio del servicio: <b>' + UI.dinero(f.tarifa) + '</b>' + (f.costo_estimado !== '' ? '<br>Compra estimada: ' + UI.dinero(f.costo_estimado) : '') + '</p>' : '<p class="ayuda">El local aún no confirma el precio.</p>') +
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

  /* ===== 3.1.72: «Cómo va tu favor» — se actualiza solo cada 25 s mientras la página está abierta y hay favores abiertos.
     Avisa con timbre/voz según las preferencias de avisos del cliente (silencio = nada).
     3.1.74: hasta 5 favores a la vez (memoria «mip-favores»; el favor guardado antes en «mip-favor» se conserva), el cliente
     acepta el precio («Sí, acepto» / «No, gracias») y puede «Solicitar cancelación», igual que en los pedidos de comida. ===== */
  var PASOS = ['Recibido', 'Por confirmar', 'Aceptado', 'Asignado', 'En camino', 'Entregado'], CERRADOS = ['Entregado', 'Rechazado', 'Cancelado'], MAX = 5;
  /* 3.1.73: las frases usan el nombre que el negocio le dio al servicio (p. ej. «Tu pedido de mandados va en camino»). */
  function tuPedido() { return 'Tu pedido de ' + String(nombre || 'Favores').toLowerCase(); }
  function texto(estado) {
    var t = { 'Por confirmar': ' tiene precio. Tu precio está listo: revísalo y acéptalo.', Aceptado: ' fue aceptado.', Asignado: ' ya tiene motorizado.', 'En camino': ' va en camino.', Entregado: ' fue entregado. Gracias.', Rechazado: ' no pudo ser aceptado. Revisa los detalles.', Cancelado: ' fue cancelado. Revisa los detalles.' }[estado];
    return t ? tuPedido() + t : '';
  }
  function etiqueta(e) { return e === 'Por confirmar' ? 'Precio por aceptar' : e; }
  var segs = [], reloj = null, consultando = false, enMemoria = null; // segs: [{ numero, telefono, estado, favor }]
  function lista() {
    if (enMemoria) return enMemoria;
    var l = [];
    try { l = JSON.parse(localStorage.getItem('mip-favores') || '[]') || []; } catch (e) { l = []; }
    try { var g = JSON.parse(localStorage.getItem('mip-favor') || '{}') || {}; if (g.numero && g.telefono && !l.some(function (x) { return x.numero === g.numero; })) l.push({ numero: g.numero, telefono: g.telefono }); } catch (e) { /* nada */ }
    enMemoria = (Array.isArray(l) ? l : []).filter(function (x) { return x && x.numero && x.telefono; }).slice(0, MAX);
    return enMemoria;
  }
  function guardarLista() {
    var l = lista().slice(0, MAX);
    try { localStorage.setItem('mip-favores', JSON.stringify(l)); if (l[0]) localStorage.setItem('mip-favor', JSON.stringify(l[0])); else localStorage.removeItem('mip-favor'); } catch (e) { /* sin memoria del navegador: sigue en esta página */ }
  }
  function recordar(numero, telefono, favor) {
    if (!numero) return;
    enMemoria = [{ numero: numero, telefono: telefono }].concat(lista().filter(function (x) { return x.numero !== numero; }));
    var abiertos = enMemoria.filter(function (x) { var s = seg(x.numero); return !s || CERRADOS.indexOf(s.estado) < 0 || x.numero === numero; });
    enMemoria = abiertos.concat(enMemoria.filter(function (x) { return abiertos.indexOf(x) < 0; })).slice(0, MAX); // si hay más de 5, se va primero uno cerrado
    guardarLista();
    var s = seg(numero);
    if (!s) segs.push(s = { numero: numero, telefono: telefono, estado: '', favor: null });
    if (favor) { s.favor = favor; s.estado = favor.estado || 'Recibido'; }
    segs = enMemoria.map(function (x) { return seg(x.numero) || { numero: x.numero, telefono: x.telefono, estado: '', favor: null }; });
  }
  function olvidar(numero) {
    enMemoria = lista().filter(function (x) { return x.numero !== numero; }); guardarLista();
    segs = segs.filter(function (x) { return x.numero !== numero; });
  }
  function seg(numero) { return segs.filter(function (x) { return x.numero === numero; })[0]; }
  function abiertos() { return segs.filter(function (x) { return CERRADOS.indexOf(x.estado) < 0; }); }
  async function seguir(avisar) {
    if (!segs.length) segs = lista().map(function (x) { return { numero: x.numero, telefono: x.telefono, estado: '', favor: null }; });
    if (!segs.length || consultando) return;
    consultando = true;
    var precioListo = null;
    try {
      var pendientes = abiertos();
      for (var k = 0; k < pendientes.length; k++) {
        var s = pendientes[k];
        try {
          var r = await DATOS.pedir('favorConsultar', { numero: s.numero, telefono: s.telefono });
          if (segs.indexOf(s) < 0) continue;
          if (!r || !r.encontrado) { if (!s.favor) olvidar(s.numero); continue; }
          var antes = s.estado, previo = s.favor, f = r.favor;
          s.favor = f; s.estado = f.estado;
          var nuevoPrecio = f.puede_responder && !(previo && previo.puede_responder && String(previo.tarifa) === String(f.tarifa));
          if (nuevoPrecio && !precioListo) precioListo = s.numero;
          if (avisar && antes && (antes !== f.estado || nuevoPrecio) && texto(f.estado)) avisoCliente(texto(f.estado));
          else if (avisar && previo && previo.cancelacion === 'Pendiente' && f.cancelacion === 'Rechazada') avisoCliente(tuPedido() + ' sigue en curso: el local no aceptó la cancelación.');
        } catch (e) { /* sin señal: se reintenta en el próximo ciclo */ }
      }
      pintarEstado();
    } finally { consultando = false; programar(); }
    if (avisar && precioListo && !document.querySelector('.velo')) responderPrecio(precioListo);
  }
  function programar() {
    if (reloj) clearTimeout(reloj);
    reloj = null;
    if (!abiertos().length) return;
    reloj = setTimeout(function () { reloj = null; if (document.visibilityState === 'visible') seguir(true); else programar(); }, 25000);
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !consultando && abiertos().length) seguir(true); });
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
  /* «Precio del servicio»: como «Sí, acepto el importe» de los pedidos de comida. */
  async function responderPrecio(numero) {
    var s = seg(numero), f = s && s.favor;
    if (!f || !f.puede_responder) return;
    var r = await UI.ventana({ icono: '💵', titulo: 'Precio del servicio · ' + f.numero,
      html: '<p style="font-size:1.25em;margin:4px 0">Precio del servicio: <b>' + UI.dinero(f.tarifa) + '</b></p>' +
        (f.costo_estimado !== '' && f.costo_estimado != null ? '<p>Compra aproximada: ' + UI.dinero(f.costo_estimado) + '<br><small class="ayuda">Lo que se compra se paga según la factura.</small></p>' : '') +
        (f.nota_local ? '<p class="ayuda">' + UI.esc(f.nota_local) + '</p>' : '') + '<p class="ayuda">No se hace ningún cobro automático.</p>',
      botones: [{ texto: 'No, gracias', valor: 'no', clase: 'secundario' }, { texto: 'Sí, acepto', valor: 'si' }] });
    if (r !== 'si' && r !== 'no') return;
    try {
      var res = await DATOS.pedir('favorResponder', { numero: s.numero, telefono: s.telefono, acepta: r === 'si', tarifa: f.tarifa }, { guardar: true });
      if (res && res.favor) { s.favor = res.favor; s.estado = res.favor.estado; }
      UI.aviso(r === 'si' ? 'Listo, aceptaste el precio. Te avisamos cuando salga el motorizado.' : 'Le avisamos al local. Puede enviarte otro precio.', 'ok');
    } catch (err) { UI.error('No se registró tu respuesta', err.message || 'Intenta otra vez.'); }
    pintarEstado(); programar();
  }
  async function solicitarCancelacion(numero) {
    var s = seg(numero), f = s && s.favor, motivo = '';
    if (!f) return;
    var conMoto = f.estado === 'Asignado';
    var ok = await UI.ventana({ icono: '🙋', titulo: 'Solicitar cancelación · ' + f.numero,
      texto: conMoto ? 'Ya hay un motorizado asignado. El local revisará tu pedido y te responderá aquí.' : 'Todavía no sale nadie: se cancela de inmediato.',
      html: '<div class="campo"><label for="fv-motivo">Motivo (opcional)</label><input class="entrada" id="fv-motivo" maxlength="200"></div>',
      botones: [{ texto: 'Volver', valor: null, clase: 'secundario' }, { texto: conMoto ? 'Enviar solicitud' : 'Sí, cancelar', valor: true, antes: function (v) { motivo = v.querySelector('#fv-motivo').value.trim(); } }] });
    if (!ok) return;
    try {
      var res = await DATOS.pedir('favorCancelarSolicitar', { numero: s.numero, telefono: s.telefono, motivo: motivo }, { guardar: true });
      if (res && res.favor) { s.favor = res.favor; s.estado = res.favor.estado; }
      UI.aviso(res && res.cancelado ? tuPedido() + ' fue cancelado.' : 'Solicitud enviada. El local la revisará.', 'ok');
    } catch (err) {
      if (err && err.codigo === 'EN_CAMINO') UI.error('Ya va en camino', 'Para cancelar, llama o escribe al local.');
      else UI.error('No se pudo enviar', err.message || 'Intenta otra vez.');
    }
    pintarEstado(); programar();
  }
  function quitarEstado() { var c = document.getElementById('fav-estado'); if (c) c.remove(); }
  function tarjetaEstado(s, unico) {
    var f = s.favor || { numero: s.numero, estado: s.estado || 'Recibido', tarifa: '', motorizado: '' };
    var cerrado = CERRADOS.indexOf(f.estado) >= 0, malo = f.estado === 'Rechazado' || f.estado === 'Cancelado', i = PASOS.indexOf(f.estado), num = UI.esc(f.numero);
    var pasos = f.flujo === 2 ? PASOS : PASOS.filter(function (p) { return p !== 'Por confirmar'; }); // script 3.1.45: sin el paso nuevo
    i = pasos.indexOf(f.estado);
    var extra = '';
    if (f.puede_responder) extra += '<div class="banda" style="margin:8px 0;padding:10px">💵 Precio del servicio: <b>' + UI.dinero(f.tarifa) + '</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
      '<button type="button" class="btn chico" data-fav-si="' + num + '">Sí, acepto</button><button type="button" class="btn secundario chico" data-fav-no="' + num + '">No, gracias</button></div></div>';
    else if (f.estado === 'Por confirmar' && f.respuesta_cliente === 'No acepta') extra += '<p class="ayuda" style="margin:6px 0">No aceptaste el precio. Espera: el local puede enviarte otro.</p>';
    if (f.cancelacion === 'Pendiente' && !cerrado) extra += '<p class="ayuda" style="margin:6px 0">🙋 Pediste cancelar. Espera la respuesta del local.</p>';
    else if (f.cancelacion === 'Rechazada' && !cerrado) extra += '<p class="ayuda" style="margin:6px 0">El local no aceptó la cancelación: tu pedido sigue.</p>';
    if (f.puede_cancelar) extra += '<button type="button" class="btn borde chico" style="margin-top:6px" data-fav-cancelar="' + num + '">Solicitar cancelación</button>';
    else if (f.estado === 'En camino' && f.flujo === 2) extra += '<p class="ayuda" style="margin:6px 0">Ya va en camino. Para cancelar, llama al local.' + (whatsLocal ? ' <a href="https://wa.me/' + UI.esc(UI.digitos ? UI.digitos(whatsLocal) : whatsLocal.replace(/\D/g, '')) + '" target="_blank" rel="noopener">Escribir al local</a>' : '') + '</p>';
    return '<div data-fav-num="' + num + '"' + (unico ? '' : ' style="border-top:1px solid var(--borde,#ddd);padding-top:8px;margin-top:8px"') + '>' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>Cómo va ' + UI.esc(tuPedido().replace(/^Tu/, 'tu')) + ' · ' + num + '</b>' +
      (cerrado ? '<button type="button" class="btn secundario chico" data-fav-ocultar="' + num + '">Ocultar</button>' : '') + '</div>' +
      (malo ? '<p style="margin:10px 0">⛔ ' + UI.esc(texto(f.estado)) + '</p>' :
        '<ol style="list-style:none;padding:0;margin:10px 0">' + pasos.map(function (p, k) {
          var hecho = k <= i, ex = p === 'Aceptado' && f.tarifa !== '' && f.tarifa != null && f.estado !== 'Por confirmar' ? ' · ' + UI.dinero(f.tarifa) : p === 'Asignado' && f.motorizado ? ' · ' + UI.esc(f.motorizado) + (f.motorizado_placa ? ' (' + UI.esc(f.motorizado_placa) + ')' : '') : '';
          return '<li style="display:flex;gap:10px;align-items:center;margin:6px 0;' + (hecho ? '' : 'opacity:.45') + '"><span aria-hidden="true">' + (hecho ? '🟢' : '⚪') + '</span><span' + (k === i ? ' style="font-weight:700"' : '') + '>' + UI.esc(etiqueta(p)) + ex + '</span></li>';
        }).join('') + '</ol>') + extra +
      (f.costo_estimado !== '' && f.costo_estimado != null && !f.puede_responder ? '<p class="ayuda" style="margin:0">Compra aproximada: ' + UI.dinero(f.costo_estimado) + '</p>' : '') +
      (f.nota_local && !f.puede_responder ? '<p class="ayuda" style="margin:4px 0 0">' + UI.esc(f.nota_local) + '</p>' : '') +
      (cerrado ? '' : '<p class="ayuda" style="margin:6px 0 0">Se actualiza solo. Mantén esta página abierta para recibir el aviso.</p>') + '</div>';
  }
  function pintarEstado() {
    var entrada = document.getElementById('fav-entrada');
    if (!entrada) return;
    if (!segs.length) { quitarEstado(); return; }
    var c = document.getElementById('fav-estado');
    if (!c) { c = document.createElement('div'); c.id = 'fav-estado'; c.className = 'tarjeta'; c.style.cssText = 'max-width:520px;margin:4px auto 12px;text-align:left'; entrada.parentNode.insertBefore(c, entrada.nextSibling); }
    var ab = abiertos().length;
    c.innerHTML = (segs.length > 1 ? '<h3 style="margin:0 0 6px">Mis pedidos de ' + UI.esc(String(nombre).toLowerCase()) + (ab ? ' (' + ab + ' en curso)' : '') + '</h3>' : '') +
      segs.map(function (s) { return tarjetaEstado(s, segs.length === 1); }).join('');
    var primero = c.querySelector('[data-fav-ocultar]'); if (primero) primero.id = 'fav-ocultar';
    UI.$$('[data-fav-ocultar]', c).forEach(function (b) { b.addEventListener('click', function () { olvidar(b.getAttribute('data-fav-ocultar')); if (!segs.length) { if (reloj) clearTimeout(reloj); reloj = null; quitarEstado(); } else pintarEstado(); }); });
    UI.$$('[data-fav-si]', c).forEach(function (b) { b.addEventListener('click', function () { responderPrecio(b.getAttribute('data-fav-si')); }); });
    UI.$$('[data-fav-no]', c).forEach(function (b) { b.addEventListener('click', function () { responderPrecio(b.getAttribute('data-fav-no')); }); });
    UI.$$('[data-fav-cancelar]', c).forEach(function (b) { b.addEventListener('click', function () { solicitarCancelacion(b.getAttribute('data-fav-cancelar')); }); });
  }

})(window);
