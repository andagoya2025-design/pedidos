/**
 * ============================================================
 * FAVORES (3.1.71; 3.1.72 avisos, mapa y motorizado) — módulo aparte.
 * Apagado de fábrica: si favores_activo no es SI, el menú no lo
 * muestra y nada cambia. El interruptor vive en Configuración
 * (tarjeta propia al final). No modifica ningún otro módulo.
 * ============================================================
 */
(function (global) {
  'use strict';

  var UI = global.UI, DATOS = global.DATOS, APP = global.APP;
  if (!APP || !APP.vistas) return;

  function activo() { return !!(APP.publico && APP.publico.favores_activo === 'SI'); }
  function nombre() { return (APP.publico && APP.publico.favores_nombre) || 'Favores'; }
  var ICONO = { Recibido: '🆕', 'Por confirmar': '⏳', Aceptado: '✅', Asignado: '🛵', 'En camino': '🛵', Entregado: '📦', Rechazado: '⛔', Cancelado: '✖️' };
  var vistaCont = null, vistaSes = null; // 3.1.72: para refrescar la lista cuando llega un favor nuevo
  var flujoNuevo = false, firmaVista = ''; // 3.1.74: script 3.1.46 (el cliente acepta el precio); firma que avisa cambios del cliente
  /* 3.1.72: enlace de Google Maps con el punto (si lo hay) o buscando el texto escrito por el cliente. */
  function mapa(lat, lng, texto) {
    if (lat !== '' && lat != null && lng !== '' && lng != null && isFinite(Number(lat)) && isFinite(Number(lng))) return 'https://www.google.com/maps?q=' + encodeURIComponent(lat) + ',' + encodeURIComponent(lng);
    var t = String(texto || '').trim();
    if (/^https:\/\/[^\s<>"']+$/i.test(t)) return t;
    return t ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t) : '';
  }
  function botonesMapa(f) {
    var r = mapa(f.recoger_lat, f.recoger_lng, f.recoger), d = mapa(f.lat, f.lng, f.destino);
    return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
      (r ? '<a class="btn borde chico" href="' + UI.esc(r) + '" target="_blank" rel="noopener">🗺️ Ver recogida</a>' : '') +
      (d ? '<a class="btn borde chico" href="' + UI.esc(d) + '" target="_blank" rel="noopener">🏠 Ver destino</a>' : '') + '</div>';
  }
  function verFoto(f) {
    return UI.ventana({ icono: '🧾', titulo: 'Foto de factura · ' + f.numero, html: '<div class="foto-entrega" id="fav-foto"><span class="ayuda">Cargando la foto…</span></div>',
      alAbrir: function (v) {
        DATOS.pedir('favorFotoVer', { id: f.id }).then(function (r) { var c = UI.$('#fav-foto', v); if (c && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.imagen)) c.innerHTML = '<img src="' + r.imagen + '" alt="Foto de factura ' + UI.esc(r.numero) + '">'; })
          .catch(function (e) { var c = UI.$('#fav-foto', v); if (c) c.innerHTML = '<span class="ayuda">⚠️ ' + UI.esc(e.message) + '</span>'; });
      }, botones: [{ texto: 'Cerrar', valor: null, clase: 'secundario' }] });
  }

  /* La vista solo existe para dueño y cajero cuando el servicio está encendido. */
  var vista = {
    icono: '🛍️', orden: 4,
    pintar: function (cont) { pintar(cont); }
  };
  Object.defineProperty(vista, 'titulo', { get: function () { return nombre(); } });
  Object.defineProperty(vista, 'roles', { get: function () { return activo() ? ['dueno', 'cajero'] : []; } });
  APP.vistas.favores = vista;

  async function pintar(cont) {
    var ses = APP.sesion;
    cont.innerHTML = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h1 class="titulo" style="flex:1">' + UI.esc(nombre()) + '</h1>' +
      '<button class="btn secundario chico" id="fav-actualizar" type="button">↻ Actualizar</button></div>' +
      '<p class="subtitulo">Mandados que piden tus clientes: envía el precio, espera que el cliente lo acepte y asigna un motorizado.</p><div id="fav-lista">' + UI.esqueleto(3) + '</div>';
    UI.$('#fav-actualizar', cont).addEventListener('click', function (e) { UI.trabajando(e.currentTarget, function () { return cargar(cont, ses); }); });
    vistaCont = cont; vistaSes = ses;
    await cargar(cont, ses);
  }

  async function cargar(cont, ses) {
    var caja = UI.$('#fav-lista', cont);
    if (!caja) return;
    var r;
    try { r = await DATOS.pedir('favoresListar', { local_id: APP.local }); }
    catch (err) { caja.innerHTML = UI.vacio('⚠️', 'No se pudieron cargar: ' + err.message); return; }
    if (APP.sesion !== ses) return;
    if (!r.activo) { caja.innerHTML = UI.vacio('🛍️', 'El servicio está apagado. El dueño lo enciende en Configuración.'); return; }
    flujoNuevo = r.flujo === 2; // 3.1.74: con el script 3.1.45 los botones siguen como antes
    var lista = r.favores || [];
    if (!lista.length) { caja.innerHTML = UI.vacio('🛍️', 'Todavía no hay pedidos de ' + nombre() + '.'); return; }
    caja.innerHTML = '<div class="lista">' + lista.map(tarjeta).join('') + '</div>';
    UI.$$('[data-fav]', caja).forEach(function (b) {
      b.addEventListener('click', function () {
        var f = lista.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
        if (f) accion(b.getAttribute('data-fav'), f, cont, ses);
      });
    });
  }

  function tarjeta(f) {
    var botones = [], banda = '', quien = UI.esc(String(f.cliente_nombre || 'El cliente').split(' ')[0]);
    if (flujoNuevo) { // 3.1.74: mismo flujo que los pedidos de comida: el cliente acepta el precio y puede pedir cancelar
      if (f.estado === 'Recibido') botones.push(['precio', 'Enviar precio', ''], ['rechazar', 'Rechazar', 'secundario']);
      if (f.estado === 'Por confirmar') {
        if (f.respuesta_cliente === 'No acepta') { banda = '⛔ <b>' + quien + ' no aceptó el precio.</b> Puedes enviarle otro.'; botones.push(['precio', 'Enviar otro precio', '']); }
        else banda = '⏳ Esperando que ' + quien + ' acepte el precio.';
        botones.push(['cancelar', 'Cancelar', 'secundario']);
      }
      if (f.estado === 'Aceptado') { banda = f.respuesta_cliente === 'Acepta' ? '✅ <b>' + quien + ' aceptó el precio.</b> Asigna un motorizado.' : ''; botones.push(['asignar', 'Asignar motorizado', ''], ['cancelar', 'Cancelar', 'secundario']); }
      if (f.estado === 'Asignado') botones.push(['cambiar', 'Cambiar motorizado', 'borde']);
      if (f.estado === 'Asignado' || f.estado === 'En camino') {
        if (f.cancelacion === 'Pendiente') { banda = '🙋 <b>' + quien + ' pide cancelar.</b>' + (f.motivo_cliente ? ' Motivo: ' + UI.esc(f.motivo_cliente) : ''); botones.push(['cancel_si', 'Aceptar cancelación', ''], ['cancel_no', 'Rechazar cancelación', 'secundario']); }
        else botones.push(['entregado', 'Entregado', ''], ['cancelar', 'Cancelar', 'secundario']);
      }
      if (f.estado === 'Cancelado' && f.motivo_cliente) banda = 'Motivo del cliente: ' + UI.esc(f.motivo_cliente);
    } else {
      if (f.estado === 'Recibido') botones.push(['aceptar', 'Aceptar', ''], ['rechazar', 'Rechazar', 'secundario']);
      if (f.estado === 'Aceptado') botones.push(['asignar', 'Asignar motorizado', ''], ['cancelar', 'Cancelar', 'secundario']);
      if (f.estado === 'Asignado' || f.estado === 'En camino') botones.push(['entregado', 'Entregado', ''], ['cancelar', 'Cancelar', 'secundario']);
    }
    if (f.tiene_foto) botones.push(['foto', '🧾 Foto de factura', 'borde']);
    var tel = String(f.cliente_telefono || '').replace(/\D/g, '');
    return '<div class="tarjeta" data-favor="' + UI.esc(f.numero) + '">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><strong>' + UI.esc(f.numero) + '</strong>' +
      '<span class="etiqueta">' + (ICONO[f.estado] || '') + ' ' + UI.esc(f.estado === 'Por confirmar' ? 'Esperando al cliente' : f.estado) + '</span></div>' +
      (banda ? '<div class="banda" style="margin:8px 0 0;padding:8px 10px" data-fav-banda>' + banda + '</div>' : '') +
      '<p style="margin:8px 0">' + UI.esc(f.descripcion) + '</p>' +
      '<p class="ayuda" style="margin:2px 0">📍 Recoger: ' + UI.esc(f.recoger) + '</p>' +
      '<p class="ayuda" style="margin:2px 0">🏠 Llevar a: ' + UI.esc(f.destino) + '</p>' +
      '<p class="ayuda" style="margin:2px 0">👤 ' + UI.esc(f.cliente_nombre) + (tel ? ' · <a href="https://wa.me/' + tel + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</p>' +
      (f.tarifa !== '' ? '<p style="margin:6px 0 0">Tarifa: <b>' + UI.dinero(f.tarifa) + '</b>' + (f.costo_estimado !== '' ? ' · Compra estimada: ' + UI.dinero(f.costo_estimado) : '') + '</p>' : '') +
      (f.motorizado ? '<p class="ayuda" style="margin:2px 0">🛵 ' + UI.esc(f.motorizado) + (f.motorizado_placa ? ' · ' + UI.esc(f.motorizado_placa) : '') + '</p>' : '') + botonesMapa(f) +
      (botones.length ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' + botones.map(function (b) {
        return '<button type="button" class="btn chico ' + b[2] + '" data-fav="' + b[0] + '" data-id="' + UI.esc(f.id) + '">' + UI.esc(b[1]) + '</button>';
      }).join('') + '</div>' : '') + '</div>';
  }

  async function accion(tipo, f, cont, ses) {
    var datos = { id: f.id };
    if (tipo === 'foto') return verFoto(f);
    if (tipo === 'aceptar' || tipo === 'precio') { // 3.1.74: «Enviar precio» usa la misma ventana; el cliente lo acepta
      var v = await UI.ventana({
        icono: tipo === 'precio' ? '💵' : '✅', titulo: (tipo === 'precio' ? 'Precio para ' : 'Aceptar ') + f.numero,
        texto: tipo === 'precio' ? 'El cliente verá este precio y tocará «Sí, acepto» o «No, gracias».' : '',
        html: '<div class="campo"><label for="fav-tarifa">Tarifa del servicio</label><input class="entrada" id="fav-tarifa" inputmode="decimal" value="' + UI.esc(f.tarifa === '' ? '' : f.tarifa) + '"></div>' +
          '<div class="campo"><label for="fav-costo">Costo estimado de la compra (opcional)</label><input class="entrada" id="fav-costo" inputmode="decimal" value="' + UI.esc(f.costo_estimado === '' ? '' : f.costo_estimado) + '"></div>' +
          '<div class="campo"><label for="fav-nota">Nota para el cliente (opcional)</label><input class="entrada" id="fav-nota" maxlength="200" value="' + UI.esc(f.nota_local || '') + '"></div>',
        botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: tipo === 'precio' ? 'Enviar precio' : 'Aceptar', valor: true, antes: function (vel) {
          var t = UI.$('#fav-tarifa', vel).value.replace(',', '.').trim();
          if (!(t !== '' && Number(t) >= 0)) { UI.aviso('Escriba la tarifa.', 'error'); return false; }
          datos.tarifa = t; datos.costo_estimado = UI.$('#fav-costo', vel).value.replace(',', '.').trim(); datos.nota_local = UI.$('#fav-nota', vel).value;
        } }]
      });
      if (!v) return;
      datos.estado = tipo === 'precio' ? 'Por confirmar' : 'Aceptado';
    } else if (tipo === 'asignar' || tipo === 'cambiar') {
      var motos;
      try { var rm = await DATOS.pedir('motorizadosListar', { local_id: f.local_id }); motos = (rm.motorizados || rm || []).filter(function (m) { return m.activo !== false && !(tipo === 'cambiar' && String(m.id) === String(f.motorizado_id)); }); }
      catch (err) { return UI.error('No se pudieron cargar los motorizados', err.message); }
      if (!motos.length) return UI.error('Sin motorizados', tipo === 'cambiar' ? 'No hay otro motorizado activo para este local.' : 'No hay motorizados activos para este local.');
      var elegido = await UI.ventana({
        icono: '🛵', titulo: (tipo === 'cambiar' ? 'Cambiar motorizado · ' : 'Asignar ') + f.numero,
        texto: tipo === 'cambiar' ? 'Ahora lo tiene ' + (f.motorizado || 'otro motorizado') + '. Dejará de verlo y recibirá un aviso.' : '',
        html: '<div class="campo"><label for="fav-moto">Motorizado</label><select class="entrada" id="fav-moto">' + motos.map(function (m) {
          return '<option value="' + UI.esc(m.id) + '">' + UI.esc(m.nombre) + '</option>'; }).join('') + '</select></div>',
        botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: tipo === 'cambiar' ? 'Cambiar' : 'Asignar', valor: true, antes: function (vel) { datos.motorizado_id = UI.$('#fav-moto', vel).value; } }]
      });
      if (!elegido) return;
      datos.estado = 'Asignado';
    } else if (tipo === 'cancel_no') { // 3.1.74: el local no acepta la cancelación; el favor sigue
      if (!(await UI.confirmar(f.numero, '¿Rechazar la cancelación? El pedido sigue con el motorizado y el cliente lo verá.', 'Sí, rechazar', true))) return;
      datos.cancelacion = 'rechazar';
    } else {
      var textos = { rechazar: ['Rechazado', '¿Rechazar este pedido?'], cancelar: ['Cancelado', '¿Cancelar este pedido?'], entregado: ['Entregado', '¿Marcar como entregado?'], cancel_si: ['Cancelado', '¿Aceptar la cancelación que pidió el cliente? El motorizado dejará de verlo.'] };
      if (!(await UI.confirmar(f.numero, textos[tipo][1], 'Sí', tipo !== 'entregado'))) return;
      datos.estado = textos[tipo][0];
    }
    try {
      await DATOS.pedir('favorActualizar', datos, { guardar: true });
      UI.aviso(f.numero + ': ' + ({ 'Por confirmar': 'precio enviado al cliente', Asignado: tipo === 'cambiar' ? 'motorizado cambiado' : 'Asignado' }[datos.estado] || datos.estado || 'cancelación rechazada') + '.', 'ok');
    } catch (err) { return UI.error('No se pudo guardar', err.message); }
    if (APP.sesion === ses) cargar(cont, ses);
  }

  /* ===== 3.1.72: avisos y favores del motorizado. Solo OBSERVA respuestas que la app ya pide (pedidosNuevos y misEntregas):
     no agrega consultas, no cambia la respuesta y no toca pedidos.js ni motorizados.js. Sin el campo «favores» (servicio
     apagado o script anterior a 3.1.45) no hace nada. ===== */
  var favMoto = null, asignadosMoto = null, seqMoto = 0, observador = null;
  if (DATOS && typeof DATOS.pedir === 'function') {
    var pedirOriginal = DATOS.pedir;
    DATOS.pedir = function (accionPedida) {
      var p = pedirOriginal.apply(this, arguments);
      if ((accionPedida === 'pedidosNuevos' || accionPedida === 'misEntregas' || accionPedida === 'entregaEntregado') && p && typeof p.then === 'function') {
        var ses = APP.sesion;
        p.then(function (r) {
          try {
            if (!r || !Array.isArray(r.favores) || APP.sesion !== ses) return;
            if (accionPedida === 'pedidosNuevos') { avisarLocal(r.favores); respuestasCliente(r.favores_eventos, r.favores_firma); } else recibirMoto(r.favores, accionPedida === 'misEntregas');
          } catch (e) { /* nunca afecta pedidos ni entregas */ }
        }, function () {});
      }
      return p;
    };
  }
  function avisarLocal(lista) {
    var s = APP.sesion;
    if (!s || (s.rol !== 'dueno' && s.rol !== 'cajero') || !global.MIP_AVISOS || !lista.length) return;
    if (!global.MIP_AVISOS.registrar('favor', lista.slice(0, 20).map(function (f) { return { id: String(f.id), numero: String(f.numero || ''), nombre_aviso: String(f.nombre_aviso || '') }; }))) return;
    UI.vibrar([150, 80, 150]);
    UI.aviso('🛍️ ' + nombre() + ': ' + (lista.length > 1 ? lista.length + ' pedidos nuevos.' : 'pedido nuevo.'), 'ok');
    if (APP.vistaActual === 'favores' && vistaCont && vistaSes === s && document.contains(vistaCont) && !document.querySelector('.velo')) cargar(vistaCont, vistaSes);
  }
  /* 3.1.74: lo que hizo el cliente (aceptó, no aceptó, pide cancelar, canceló) suena una sola vez, y si la firma cambia
     la lista se actualiza sola. Sin consultas extra: viene en la misma respuesta de pedidosNuevos (script 3.1.46). */
  function respuestasCliente(eventos, firma) {
    var s = APP.sesion;
    if (!s || (s.rol !== 'dueno' && s.rol !== 'cajero')) return;
    if (Array.isArray(eventos) && eventos.length && global.MIP_AVISOS) {
      if (global.MIP_AVISOS.registrar('favorCliente', eventos.slice(0, 20).map(function (x) { return { id: String(x.id), numero: String(x.numero || ''), estado: String(x.estado || ''), nombre_aviso: String(x.nombre_aviso || '') }; }))) UI.vibrar([150, 80, 150]);
    }
    if (typeof firma !== 'string') return;
    var cambio = firmaVista && firma !== firmaVista;
    firmaVista = firma;
    if (cambio && APP.vistaActual === 'favores' && vistaCont && vistaSes === s && document.contains(vistaCont) && !document.querySelector('.velo')) cargar(vistaCont, vistaSes);
  }
  global.addEventListener('app:sesion-terminada', function () { firmaVista = ''; });
  function recibirMoto(lista, avisar) {
    var s = APP.sesion;
    if (!s || s.rol !== 'motorizado') return;
    favMoto = lista;
    if (avisar && global.MIP_AVISOS) {
      var ahora = Object.create(null), nuevos = [], retirados = [];
      lista.forEach(function (f) { if (f.estado === 'Asignado' || f.estado === 'En camino') { ahora[f.id] = f; if (!asignadosMoto || !asignadosMoto[f.id]) nuevos.push({ id: f.id, numero: f.numero, cliente_nombre: f.cliente_nombre }); } });
      if (asignadosMoto) Object.keys(asignadosMoto).forEach(function (id) {
        var hoy = lista.filter(function (f) { return f.id === id; })[0];
        if (!ahora[id] && !(hoy && hoy.estado === 'Entregado')) retirados.push({ id: id + ':retiro:' + (++seqMoto), numero: asignadosMoto[id].numero });
      });
      asignadosMoto = ahora;
      if (nuevos.length) global.MIP_AVISOS.registrar('favorMoto', nuevos);
      if (retirados.length) global.MIP_AVISOS.registrar('favorRetiro', retirados, { espera: 0 });
    }
    setTimeout(pintarMoto, 0); // después de que Mis entregas se pinte
    if (!observador && global.MutationObserver) {
      observador = new MutationObserver(function () { if (favMoto && favMoto.length && UI.$('#en-cuerpo') && !UI.$('#fav-moto')) pintarMoto(); });
      observador.observe(document.body, { childList: true, subtree: true });
    }
  }
  global.addEventListener('app:sesion-terminada', function () { favMoto = null; asignadosMoto = null; var b = UI.$('#fav-moto'); if (b) b.remove(); });
  function pintarMoto() {
    var c = UI.$('#en-cuerpo'), viejo = UI.$('#fav-moto');
    if (!c || APP.vistaActual !== 'entregas' || !APP.sesion || APP.sesion.rol !== 'motorizado') return;
    var lista = favMoto || [], abiertos = lista.filter(function (f) { return f.estado !== 'Entregado'; }), hechos = lista.filter(function (f) { return f.estado === 'Entregado'; });
    if (!lista.length) { if (viejo) viejo.remove(); return; }
    var caja = document.createElement('section');
    caja.id = 'fav-moto';
    caja.innerHTML = '<h3 style="margin:6px 0 10px">🛍️ ' + UI.esc(nombre()) + ' (' + abiertos.length + ')</h3>' +
      (abiertos.length ? '<div class="lista">' + abiertos.map(tarjetaMoto).join('') + '</div>' : '') +
      (hechos.length ? '<div class="lista" style="margin-top:8px">' + hechos.map(function (f) {
        return '<div class="item"><div class="item-cuerpo"><div class="item-titulo">' + UI.esc(f.numero) + ' · ' + UI.esc(f.cliente_nombre) + '</div><div class="item-sub">Entregado ' + UI.esc(UI.hora(f.entregado)) + '</div></div>' +
          (f.tiene_foto ? '<button class="btn borde chico" type="button" data-fm="foto" data-id="' + UI.esc(f.id) + '">🧾 Foto</button>' : UI.chipEstado('Entregado')) + '</div>';
      }).join('') + '</div>' : '');
    if (viejo) viejo.replaceWith(caja);
    else { var ancla = UI.$('#banda-rastreo', c); if (ancla && ancla.parentNode === c) ancla.after(caja); else c.prepend(caja); }
    UI.$$('[data-fm]', caja).forEach(function (b) { b.addEventListener('click', function () { accionMoto(b, b.getAttribute('data-fm'), b.getAttribute('data-id')); }); });
  }
  function tarjetaMoto(f) {
    var id = UI.esc(f.id);
    var principal = f.estado === 'En camino'
      ? '<p class="ayuda" style="margin:10px 0 6px;text-align:center">Tócalo cuando el cliente ya tenga su encargo.</p><button class="btn entrega-principal" type="button" data-fm="entregado" data-id="' + id + '">📦 Marcar como entregado</button>'
      : '<button class="btn entrega-principal" type="button" data-fm="sali" data-id="' + id + '">🛵 Ya lo tengo, salí</button>';
    return '<article class="pedido" data-favor="' + UI.esc(f.numero) + '"><div class="pedido-top"><span class="pedido-num">' + UI.esc(f.numero) + '</span>' + UI.chipEstado(f.estado) + '</div>' +
      '<div class="pedido-linea" style="font-size:15px">💵 Tarifa: <b>' + (f.tarifa === '' ? '—' : UI.dinero(f.tarifa)) + '</b>' + (f.costo_estimado !== '' ? ' · compra aprox. ' + UI.dinero(f.costo_estimado) : '') + '</div>' +
      '<div class="pedido-linea" style="font-size:16px"><b style="color:var(--texto)">' + UI.esc(f.cliente_nombre) + '</b></div>' +
      '<div class="pedido-linea">📝 ' + UI.esc(f.descripcion) + '</div>' +
      '<div class="pedido-linea">📍 Recoger: ' + UI.esc(f.recoger) + '</div>' +
      '<div class="pedido-linea">🏠 Llevar a: ' + UI.esc(f.destino) + '</div>' +
      (f.nota_local ? '<div class="banda" style="margin:0;padding:8px 10px">📝 <span>' + UI.esc(f.nota_local) + '</span></div>' : '') +
      '<div class="entrega-grid">' +
      '<button class="btn secundario" type="button" data-fm="recoger" data-id="' + id + '"><span>🗺️</span>Recogida</button>' +
      '<button class="btn secundario" type="button" data-fm="destino" data-id="' + id + '"><span>🏠</span>Destino</button>' +
      '<button class="btn secundario" type="button" data-fm="llamar" data-id="' + id + '"><span>📞</span>Llamar</button>' +
      '<button class="btn secundario" type="button" data-fm="wa" data-id="' + id + '"><span>💬</span>WhatsApp</button>' +
      '</div>' + principal + '</article>';
  }
  async function refrescarMoto() { try { await DATOS.pedir('misEntregas', {}); } catch (e) { /* el siguiente ciclo de Mis entregas lo actualiza */ } }
  async function accionMoto(boton, que, id) {
    var f = (favMoto || []).filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    if (que === 'recoger' || que === 'destino') {
      var u = que === 'recoger' ? mapa(f.recoger_lat, f.recoger_lng, f.recoger) : mapa(f.lat, f.lng, f.destino);
      if (u) global.open(u, '_blank', 'noopener'); else UI.aviso('Sin dirección. Llama al cliente.', 'error');
      return;
    }
    if (que === 'llamar') { global.location.href = 'tel:+' + UI.digitos(f.cliente_telefono); return; }
    if (que === 'wa') { UI.abrirWhatsApp(f.cliente_telefono, 'Hola ' + String(f.cliente_nombre || '').split(' ')[0] + ', soy tu motorizado del ' + f.numero + ' 🛵. '); return; }
    if (que === 'foto') return verFoto(f);
    if (que === 'sali') {
      return UI.trabajando(boton, async function () {
        try { await DATOS.pedir('favorSali', { id: id }, { guardar: true }); UI.vibrar(); UI.aviso('¡Buen viaje! ' + f.numero + ' en camino.', 'ok'); }
        catch (err) { UI.error('No se guardó', err.message); }
        await refrescarMoto();
      });
    }
    if (que === 'entregado') {
      var foto = '';
      var ok = await UI.ventana({
        icono: '✅', titulo: 'Entregar ' + f.numero, texto: 'Tarifa: ' + (f.tarifa === '' ? '—' : UI.dinero(f.tarifa)) + (f.costo_estimado !== '' ? ' · compra aprox. ' + UI.dinero(f.costo_estimado) : ''),
        html: '<div class="campo"><label for="fm-foto">🧾 Foto de la factura (opcional)</label><input class="entrada" id="fm-foto" type="file" accept="image/*" capture="environment"></div><img class="foto-previa" id="fm-previa" alt="" hidden>',
        alAbrir: function (v) {
          UI.$('#fm-foto', v).addEventListener('change', async function (e) {
            try { foto = await UI.leerFoto(e.target.files[0], 1024); var pr = UI.$('#fm-previa', v); pr.src = foto; pr.hidden = !foto; }
            catch (err) { UI.aviso(err.message, 'error'); }
          });
        },
        botones: [{ texto: 'Cancelar', valor: false, clase: 'secundario' }, { texto: 'Sí, entregado', valor: true }]
      });
      if (!ok) return;
      return UI.trabajando(boton, async function () {
        var pos = await UI.ubicacion(8000);
        try {
          var r = await DATOS.pedir('favorEntregado', { id: id, foto: foto, lat: pos ? pos.lat : '', lng: pos ? pos.lng : '' }, { guardar: true });
          UI.vibrar([30, 40, 30]); UI.aviso(r && r.aviso_foto ? 'Entregado. La foto no se pudo guardar.' : '¡Favor entregado! 🎉', 'ok');
        } catch (err) { UI.error('No se guardó', err.message); }
        await refrescarMoto();
      });
    }
  }

  /* Tarjeta del interruptor al final de Configuración (solo dueño). No toca el código de Configuración. */
  var cfg = APP.vistas.config;
  if (cfg && typeof cfg.pintar === 'function') {
    var original = cfg.pintar;
    cfg.pintar = function (cont) {
      var r = original.apply(this, arguments);
      try { agregarInterruptor(cont); } catch (e) { /* la Configuración sigue igual aunque esto falle */ }
      return r;
    };
  }
  function agregarInterruptor(cont) {
    if (!APP.sesion || APP.sesion.rol !== 'dueno' || UI.$('#fav-config', cont)) return;
    var t = document.createElement('div');
    t.className = 'tarjeta'; t.id = 'fav-config'; t.style.marginTop = '18px';
    t.innerHTML = '<h3 style="margin:0 0 6px">🛍️ Servicio de favores (mandados)</h3>' +
      '<p class="ayuda" style="margin:0 0 10px">Apagado, la app se ve igual que siempre. Encendido, tus clientes pueden pedir mandados y aparece en el menú.</p>' +
      '<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" id="fav-activo"' + (activo() ? ' checked' : '') + '> Activar el servicio</label>' +
      '<div class="campo"><label for="fav-nombre">Nombre que verá el cliente</label><input class="entrada" id="fav-nombre" maxlength="30" value="' + UI.esc(nombre()) + '"></div>' +
      '<button class="btn" type="button" id="fav-guardar">Guardar</button>';
    cont.appendChild(t);
    UI.$('#fav-guardar', t).addEventListener('click', function (e) {
      var datos = { favores_activo: UI.$('#fav-activo', t).checked ? 'SI' : 'NO', favores_nombre: UI.$('#fav-nombre', t).value.trim() || 'Favores' };
      UI.trabajando(e.currentTarget, async function () {
        try {
          await DATOS.pedir('configGuardar', { config: datos }, { guardar: true });
          APP.publico.favores_activo = datos.favores_activo; APP.publico.favores_nombre = datos.favores_nombre;
          UI.aviso('Guardado. Se actualizará el menú.', 'ok');
          setTimeout(function () { global.location.reload(); }, 900);
        } catch (err) { UI.error('No se pudo guardar', err.message); }
      });
    });
  }
})(window);
