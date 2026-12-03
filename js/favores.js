/**
 * ============================================================
 * FAVORES (3.1.71) — módulo aparte del panel (dueño y cajero).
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
  var ICONO = { Recibido: '🆕', Aceptado: '✅', Asignado: '🛵', Entregado: '📦', Rechazado: '⛔', Cancelado: '✖️' };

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
      '<p class="subtitulo">Mandados que piden tus clientes: pon la tarifa, acepta y asigna un motorizado.</p><div id="fav-lista">' + UI.esqueleto(3) + '</div>';
    UI.$('#fav-actualizar', cont).addEventListener('click', function (e) { UI.trabajando(e.currentTarget, function () { return cargar(cont, ses); }); });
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
    var botones = [];
    if (f.estado === 'Recibido') botones.push(['aceptar', 'Aceptar', ''], ['rechazar', 'Rechazar', 'secundario']);
    if (f.estado === 'Aceptado') botones.push(['asignar', 'Asignar motorizado', ''], ['cancelar', 'Cancelar', 'secundario']);
    if (f.estado === 'Asignado') botones.push(['entregado', 'Entregado', ''], ['cancelar', 'Cancelar', 'secundario']);
    var tel = String(f.cliente_telefono || '').replace(/\D/g, '');
    return '<div class="tarjeta" data-favor="' + UI.esc(f.numero) + '">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><strong>' + UI.esc(f.numero) + '</strong>' +
      '<span class="etiqueta">' + (ICONO[f.estado] || '') + ' ' + UI.esc(f.estado) + '</span></div>' +
      '<p style="margin:8px 0">' + UI.esc(f.descripcion) + '</p>' +
      '<p class="ayuda" style="margin:2px 0">📍 Recoger: ' + UI.esc(f.recoger) + '</p>' +
      '<p class="ayuda" style="margin:2px 0">🏠 Llevar a: ' + UI.esc(f.destino) + '</p>' +
      '<p class="ayuda" style="margin:2px 0">👤 ' + UI.esc(f.cliente_nombre) + (tel ? ' · <a href="https://wa.me/' + tel + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</p>' +
      (f.tarifa !== '' ? '<p style="margin:6px 0 0">Tarifa: <b>' + UI.dinero(f.tarifa) + '</b>' + (f.costo_estimado !== '' ? ' · Compra estimada: ' + UI.dinero(f.costo_estimado) : '') + '</p>' : '') +
      (f.motorizado ? '<p class="ayuda" style="margin:2px 0">🛵 ' + UI.esc(f.motorizado) + '</p>' : '') +
      (botones.length ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' + botones.map(function (b) {
        return '<button type="button" class="btn chico ' + b[2] + '" data-fav="' + b[0] + '" data-id="' + UI.esc(f.id) + '">' + UI.esc(b[1]) + '</button>';
      }).join('') + '</div>' : '') + '</div>';
  }

  async function accion(tipo, f, cont, ses) {
    var datos = { id: f.id };
    if (tipo === 'aceptar') {
      var v = await UI.ventana({
        icono: '✅', titulo: 'Aceptar ' + f.numero,
        html: '<div class="campo"><label for="fav-tarifa">Tarifa del servicio</label><input class="entrada" id="fav-tarifa" inputmode="decimal" value="' + UI.esc(f.tarifa === '' ? '' : f.tarifa) + '"></div>' +
          '<div class="campo"><label for="fav-costo">Costo estimado de la compra (opcional)</label><input class="entrada" id="fav-costo" inputmode="decimal" value="' + UI.esc(f.costo_estimado === '' ? '' : f.costo_estimado) + '"></div>' +
          '<div class="campo"><label for="fav-nota">Nota para el cliente (opcional)</label><input class="entrada" id="fav-nota" maxlength="200" value="' + UI.esc(f.nota_local || '') + '"></div>',
        botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: 'Aceptar', valor: true, antes: function (vel) {
          var t = UI.$('#fav-tarifa', vel).value.replace(',', '.').trim();
          if (!(t !== '' && Number(t) >= 0)) { UI.aviso('Escriba la tarifa.', 'error'); return false; }
          datos.tarifa = t; datos.costo_estimado = UI.$('#fav-costo', vel).value.replace(',', '.').trim(); datos.nota_local = UI.$('#fav-nota', vel).value;
        } }]
      });
      if (!v) return;
      datos.estado = 'Aceptado';
    } else if (tipo === 'asignar') {
      var motos;
      try { var rm = await DATOS.pedir('motorizadosListar', { local_id: f.local_id }); motos = (rm.motorizados || rm || []).filter(function (m) { return m.activo !== false; }); }
      catch (err) { return UI.error('No se pudieron cargar los motorizados', err.message); }
      if (!motos.length) return UI.error('Sin motorizados', 'No hay motorizados activos para este local.');
      var elegido = await UI.ventana({
        icono: '🛵', titulo: 'Asignar ' + f.numero,
        html: '<div class="campo"><label for="fav-moto">Motorizado</label><select class="entrada" id="fav-moto">' + motos.map(function (m) {
          return '<option value="' + UI.esc(m.id) + '">' + UI.esc(m.nombre) + '</option>'; }).join('') + '</select></div>',
        botones: [{ texto: 'Cancelar', valor: null, clase: 'secundario' }, { texto: 'Asignar', valor: true, antes: function (vel) { datos.motorizado_id = UI.$('#fav-moto', vel).value; } }]
      });
      if (!elegido) return;
      datos.estado = 'Asignado';
    } else {
      var textos = { rechazar: ['Rechazado', '¿Rechazar este pedido?'], cancelar: ['Cancelado', '¿Cancelar este pedido?'], entregado: ['Entregado', '¿Marcar como entregado?'] };
      if (!(await UI.confirmar(f.numero, textos[tipo][1], 'Sí', tipo !== 'entregado'))) return;
      datos.estado = textos[tipo][0];
    }
    try {
      await DATOS.pedir('favorActualizar', datos, { guardar: true });
      UI.aviso(f.numero + ': ' + datos.estado + '.', 'ok');
    } catch (err) { return UI.error('No se pudo guardar', err.message); }
    if (APP.sesion === ses) cargar(cont, ses);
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
