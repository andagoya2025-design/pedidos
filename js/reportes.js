/**
 * ============================================================
 * REPORTES (dueño) — fase 5. Todo se calcula en el servidor
 * a partir de los pedidos y sus detalles (nada copiado a mano).
 * ============================================================
 */
(function (global) {
  'use strict';
  var UI = global.UI, DATOS = global.DATOS, APP = global.APP;
  var rango = null;
  var hoyNegocio = ''; // día de trabajo según el servidor (después de medianoche puede ser «ayer»)

  APP.vistas.reportes = {
    titulo: 'Reportes', icono: '📊', orden: 60, roles: ['dueno'],
    pintar: function (cont) {
      rango = rango || { desde: '', hasta: '' };
      cont.innerHTML = UI.encabezado('Reportes', APP.nombreLocal(APP.local), '<button class="btn borde chico" type="button" id="rp-exportar">⬇️ Excel</button>') +
        '<div class="filtros" id="rp-rapidos">' + [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['7', '7 días'], ['30', '30 días'], ['mes', 'Este mes']].map(function (x) {
          return '<button class="pestana" type="button" data-r="' + x[0] + '" aria-selected="false">' + x[1] + '</button>';
        }).join('') + '</div>' +
        '<details class="otras-fechas"><summary>📅 Otras fechas <span id="rp-rango"></span></summary>' +
        '<form class="fila-campos" id="rp-form"><div class="campo"><label for="rp-desde">Desde</label><input class="entrada" id="rp-desde" type="date" value="' + rango.desde + '"></div>' +
        '<div class="campo"><label for="rp-hasta">Hasta</label><input class="entrada" id="rp-hasta" type="date" value="' + rango.hasta + '"></div></form></details>' +
        '<div id="rp-ganancia"></div><div id="rp-cuerpo">' + UI.esqueleto(4) + '</div>';
      UI.$$('[data-r]', cont).forEach(function (b) {
        b.addEventListener('click', function () {
          var r = rapido(b.getAttribute('data-r'));
          UI.$('#rp-desde').value = r[0]; UI.$('#rp-hasta').value = r[1];
          UI.$$('[data-r]', cont).forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
          cargar();
        });
      });
      UI.$$('#rp-form input', cont).forEach(function (i) { i.addEventListener('change', cargar); });
      UI.$('[data-actualizar]', cont).addEventListener('click', function (e) { UI.trabajando(e.currentTarget, cargar); });
      UI.$('#rp-exportar', cont).addEventListener('click', function (e) { UI.trabajando(e.currentTarget, exportar); });
      cargar();
    }
  };

  function sumarDias(ymd, n) {
    var d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function rapido(k) {
    var hoy = hoyNegocio || UI.hoy();
    if (k === 'ayer') return [sumarDias(hoy, -1), sumarDias(hoy, -1)];
    if (k === '7') return [sumarDias(hoy, -6), hoy];
    if (k === '30') return [sumarDias(hoy, -29), hoy];
    if (k === 'mes') return [hoy.slice(0, 8) + '01', hoy];
    return [hoy, hoy];
  }

  async function cargar() {
    var c = UI.$('#rp-cuerpo');
    if (!c) return;
    rango = { desde: UI.$('#rp-desde').value, hasta: UI.$('#rp-hasta').value };
    c.innerHTML = UI.esqueleto(4);
    try {
      var r = await DATOS.pedir('reportes', { desde: rango.desde, hasta: rango.hasta, local_id: APP.local });
      hoyNegocio = r.hoy || hoyNegocio;
      rango = { desde: r.desde, hasta: r.hasta };
      if (UI.$('#rp-desde')) { UI.$('#rp-desde').value = r.desde; UI.$('#rp-hasta').value = r.hasta; }
      /* 3.1.3: se marca el período elegido y se muestra el rango */
      var marcado = false;
      UI.$$('#rp-rapidos [data-r]').forEach(function (b) { var q = rapido(b.getAttribute('data-r')), si = !marcado && q[0] === r.desde && q[1] === r.hasta; if (si) marcado = true; b.setAttribute('aria-selected', String(si)); });
      var rg = UI.$('#rp-rango'); if (rg) rg.textContent = marcado ? '' : '· ' + (r.desde === r.hasta ? r.desde : r.desde + ' a ' + r.hasta);
      if (UI.$('#rp-cuerpo')) pintar(r);
      gananciaCargar(); /* 3.1.62 */
    } catch (err) {
      if (UI.$('#rp-cuerpo')) UI.$('#rp-cuerpo').innerHTML = '<div class="banda error">⚠️ <span>' + UI.esc(err.message) + '</span></div>';
    }
  }

  /* 3.0: archivo para el contador (se abre en Excel o Google Sheets). Separador «;» y coma decimal: Excel en español. */
  async function exportar() {
    try {
      var r = await DATOS.pedir('exportar', { desde: UI.$('#rp-desde').value, hasta: UI.$('#rp-hasta').value, local_id: APP.local });
      var csv = r.filas.map(function (f) {
        return f.map(function (v) {
          if (typeof v === 'number') return v.toFixed(2).replace('.', ','); // 3.1: negativos sin apóstrofo
          var t = String(v == null ? '' : v);
          if (/^[=+\-@]/.test(t)) t = "'" + t; // nunca fórmula
          return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
        }).join(';');
      }).join('\r\n');
      var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = r.nombre + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      UI.aviso('Archivo listo: ' + (r.filas.length - 1) + ' pedidos.', 'ok');
    } catch (err) { UI.error('No se pudo exportar', err.message); }
  }

  /* >>> 3.1.62 ganancia real */
  /* Ganancia real: ventas menos el costo de los insumos de cada receta, por día y por plato; mermas y clasificación del menú. */
  var gan = null, ganOrden = 'ganancia';
  var CLASES = { estrella: ['⭐ Estrellas', 'Venden mucho y dejan buena ganancia. Protéjalas y destáquelas.'], caballo: ['🐴 Caballos de batalla', 'Venden mucho pero dejan poca ganancia. Pruebe subir el precio o ajustar la porción.'],
    acertijo: ['🧩 Acertijos', 'Dejan buena ganancia pero se piden poco. Anímelos con foto, descripción o una sugerencia del personal.'], perro: ['🐕 Perros', 'Se piden poco y dejan poca ganancia. Cambie algo o considere quitarlos.'] };
  function pct(n) { return n === null || n === undefined ? '—' : n + ' %'; }
  async function gananciaCargar() {
    var c = UI.$('#rp-ganancia');
    if (!c) return;
    c.innerHTML = '<div class="tarjeta" style="margin-bottom:14px"><h3 style="margin-top:0">💰 Ganancia real</h3>' + UI.esqueleto(2) + '</div>';
    try {
      gan = await DATOS.pedir('gananciaReporte', { desde: rango.desde, hasta: rango.hasta, local_id: APP.local });
      if (UI.$('#rp-ganancia')) gananciaPintar();
    } catch (err) {
      if (UI.$('#rp-ganancia')) UI.$('#rp-ganancia').innerHTML = '<div class="tarjeta" style="margin-bottom:14px"><h3 style="margin-top:0">💰 Ganancia real</h3><p class="ayuda" style="margin:0">No se pudo calcular la ganancia. Si acaba de actualizar la aplicación, publique también la versión nueva del servidor (script 3.1.39).<br>' + UI.esc(err.message || '') + '</p></div>';
    }
  }
  function gananciaPintar() {
    var c = UI.$('#rp-ganancia'), g = gan, t = g.totales;
    if (!c || !g) return;
    var medidos = g.platos.filter(function (x) { return x.ganancia !== null; }), sinReceta = g.platos.filter(function (x) { return x.sin_receta; }), incompletos = g.platos.filter(function (x) { return x.costo_incompleto; });
    var orden = { ganancia: function (x) { return x.ganancia; }, margen: function (x) { return x.margen; }, vendidos: function (x) { return x.vendidos; } }[ganOrden];
    var lista = g.platos.slice().sort(function (a, b) {
      var va = ganOrden === 'vendidos' ? a.vendidos : orden(a), vb = ganOrden === 'vendidos' ? b.vendidos : orden(b);
      return (vb === null ? -1e12 : vb) - (va === null ? -1e12 : va);
    });
    var html = '<div class="tarjeta" style="margin-bottom:14px"><h3 style="margin-top:0">💰 Ganancia real</h3>';
    /* 3.1.63: insumos que subieron de precio en los últimos 45 días (el servidor los manda solo si hay) */
    var sube = g.alertas_precio || [];
    if (sube.length) {
      html += '<div class="banda aviso" style="margin-bottom:10px;display:block">📈 <b>Subieron de precio</b><div style="margin-top:6px">' + sube.map(function (x) {
        return '<div style="margin:0 0 6px"><b>' + UI.esc(x.nombre) + '</b>: ' + UI.esc(UI.dinero(x.anterior)) + ' → ' + UI.esc(UI.dinero(x.actual)) + ' por ' + UI.esc(x.unidad) + ' (+' + String(x.porcentaje).replace('.', ',') + ' %)' +
          (x.platos.length ? '<div class="ayuda" style="margin:2px 0 0">Afecta: ' + UI.esc(x.platos.join(', ')) + '</div>' : '') + '</div>';
      }).join('') + '</div></div>';
    }
    if (!t.ventas) {
      html += '<p class="ayuda" style="margin:0">No hay ventas en estas fechas.</p></div>';
      c.innerHTML = html; return;
    }
    html += '<div class="cifras">' + cifra('Ventas', UI.esc(UI.dinero(t.ventas))) + cifra('Costo de insumos', UI.esc(UI.dinero(t.costo))) +
      cifra('Ganancia', signo(t.ganancia), t.ganancia < 0 ? '' : 'destacada') + cifra('Margen', UI.esc(pct(t.margen))) + '</div>';
    html += '<p class="ayuda" style="margin:8px 0 0">' + (t.cobertura === null ? '' : 'Cuenta el ' + t.cobertura + ' % de sus ventas (' + UI.esc(UI.dinero(t.ventas_cubiertas)) + ' de ' + UI.esc(UI.dinero(t.ventas)) + '): los platos sin receta o sin costo no se incluyen. ') + 'No incluye el costo de extras ni del envío.</p>';
    if (sinReceta.length || incompletos.length) {
      html += '<div class="banda aviso" style="margin-top:10px">⚠️ <span>' + (sinReceta.length ? sinReceta.length + ' plato(s) sin receta: ' + UI.esc(sinReceta.slice(0, 5).map(function (x) { return x.nombre; }).join(', ')) + (sinReceta.length > 5 ? ' y ' + (sinReceta.length - 5) + ' más' : '') + '. No descuentan inventario ni entran en la ganancia. ' : '') +
        (incompletos.length ? incompletos.length + ' plato(s) con insumos sin costo: ' + UI.esc(incompletos.slice(0, 5).map(function (x) { return x.nombre; }).join(', ')) + '. Ponga el costo en Inventario → Editar.' : '') + '</span></div>';
    }
    if (g.dias.length > 1) html += '<h4 style="margin:14px 0 6px">Ganancia por día</h4>' + barras(g.dias, function (d) { return d.dia.slice(8, 10) + '/' + d.dia.slice(5, 7); }, function (d) { return Math.max(d.ganancia, 0); }, function (d) { return UI.dinero(d.ganancia); });
    html += '<h4 style="margin:14px 0 6px">Por plato, ordenados por</h4><div class="filtros" id="gn-orden">' + [['ganancia', 'Ganancia'], ['margen', 'Margen'], ['vendidos', 'Vendidos']].map(function (x) {
      return '<button class="pestana" type="button" data-o="' + x[0] + '" aria-selected="' + (ganOrden === x[0]) + '">' + x[1] + '</button>';
    }).join('') + '</div><div class="lista" id="gn-platos">' + lista.map(function (x, n) {
      var der = x.ganancia === null ? '<span class="ayuda">' + (x.sin_receta ? 'Sin receta' : 'Falta costo') + '</span>' : '<b>' + signo(x.ganancia) + '</b>';
      return '<button class="item" type="button" data-n="' + n + '" style="width:100%;text-align:left"' + (x.sin_receta || x.ganancia === null ? ' disabled' : '') + '><div class="item-cuerpo"><div class="item-titulo">' + UI.esc(x.nombre) + '</div><div class="item-sub">' + x.vendidos + (x.vendidos === 1 ? ' vendido · ' : ' vendidos · ') + UI.esc(UI.dinero(x.ventas)) + (x.margen === null ? '' : ' · margen ' + x.margen + ' %') + '</div></div>' + der + '</button>';
    }).join('') + '</div>';
    var haycl = g.platos.some(function (x) { return x.clase; });
    html += '<h4 style="margin:14px 0 6px">Clasificación del menú</h4>' + (haycl ? Object.keys(CLASES).map(function (k) {
      var nom = g.platos.filter(function (x) { return x.clase === k; }).map(function (x) { return x.nombre; });
      return nom.length ? '<div style="margin:0 0 8px"><b>' + CLASES[k][0] + '</b> · ' + UI.esc(nom.join(', ')) + '<div class="ayuda" style="margin:2px 0 0">' + CLASES[k][1] + '</div></div>' : '';
    }).join('') : '<p class="ayuda" style="margin:0">Se necesitan al menos 4 platos con receta y costo completo, con ventas en estas fechas.</p>');
    var m = g.merma;
    html += '<h4 style="margin:14px 0 6px">Pérdidas y mermas</h4>';
    if (!m.items.length) html += '<p class="ayuda" style="margin:0">No hubo salidas ni faltantes de conteo en estas fechas.</p>';
    else {
      html += '<div class="cifras">' + cifra('Salidas (daño, consumo)', UI.esc(UI.dinero(m.salidas))) + cifra('Faltante en conteos', UI.esc(UI.dinero(m.faltante))) + '</div>';
      if (m.porcentaje_faltante !== null && m.porcentaje_faltante > 5) html += '<div class="banda error" style="margin-top:10px">📉 <span>El faltante en conteos es el ' + String(m.porcentaje_faltante).replace('.', ',') + ' % de lo que debió gastarse según las ventas. Revise porciones, desperdicio y conteos.</span></div>';
      html += '<div class="lista" style="margin-top:8px">' + m.items.map(function (x) {
        return '<div class="item" style="min-height:48px"><div class="item-cuerpo"><div class="item-titulo">' + UI.esc(x.nombre) + '</div><div class="item-sub">' + [x.salidas ? 'Salidas ' + x.salidas + ' ' + UI.esc(x.unidad) : '', x.faltante ? 'Faltante ' + x.faltante + ' ' + UI.esc(x.unidad) : '', x.sin_costo ? 'sin costo' : ''].filter(String).join(' · ') + '</div></div><b>' + UI.esc(UI.dinero(x.valor)) + '</b></div>';
      }).join('') + '</div>';
    }
    html += '<p class="ayuda" style="margin:8px 0 0">Los números usan el costo actual de cada insumo. Con costos de prueba, la ganancia sale equivocada.</p></div>';
    c.innerHTML = html;
    UI.$$('[data-o]', c).forEach(function (b) { b.addEventListener('click', function () { ganOrden = b.getAttribute('data-o'); gananciaPintar(); }); });
    UI.$$('[data-n]', c).forEach(function (b) { b.addEventListener('click', function () { if (!b.disabled) gananciaPlato(lista[Number(b.getAttribute('data-n'))]); }); });
  }
  /* Desglose de un plato: qué insumos gasta cada unidad y cuánto cuestan. */
  async function gananciaPlato(x) {
    try {
      var r = await Promise.all([DATOS.pedir('recetaListar', { plato_id: x.plato_id }), DATOS.pedir('insumosListar', { local_id: 'TODOS' })]);
      var costos = {}, porNombre = {};
      r[1].insumos.forEach(function (i) { costos[i.id] = i; if (APP.local === 'TODOS' || i.local_id === APP.local) porNombre[String(i.nombre).toLowerCase()] = i; });
      var tot = 0, filas = r[0].items.map(function (it) {
        var ins = costos[it.insumo_id] || {}; if (APP.local !== 'TODOS' && ins.local_id !== APP.local && porNombre[String(it.nombre).toLowerCase()]) ins = porNombre[String(it.nombre).toLowerCase()];
        var sub = ins.costo === '' || ins.costo == null ? null : Math.round(it.cantidad * ins.costo * 100) / 100;
        if (sub !== null) tot += sub;
        return '<tr><td>' + UI.esc(it.nombre) + ' · ' + it.cantidad + ' ' + UI.esc(it.unidad) + '</td><td style="text-align:right">' + (sub === null ? 'sin costo' : UI.esc(UI.dinero(sub))) + '</td></tr>';
      });
      var unidad = x.vendidos ? x.ventas / x.vendidos : 0;
      UI.ventana({ icono: '🧮', titulo: x.nombre, texto: 'Costo de cada unidad vendida.',
        html: '<table style="width:100%;font-size:14px"><tr><td>Precio promedio vendido</td><td style="text-align:right">' + UI.esc(UI.dinero(unidad)) + '</td></tr>' + filas.join('') +
          '<tr><td><b>Costo por plato</b></td><td style="text-align:right"><b>' + UI.esc(UI.dinero(tot)) + '</b></td></tr><tr><td><b>Ganancia por plato</b></td><td style="text-align:right"><b>' + signo(Math.round((unidad - tot) * 100) / 100) + '</b></td></tr></table>',
        botones: [{ texto: 'Cerrar', valor: null, clase: 'secundario' }] });
    } catch (err) { UI.error('No se pudo abrir', err.message); }
  }
  /* <<< 3.1.62 ganancia real */

  function barras(lista, etiqueta, valor, formato) {
    var max = Math.max.apply(null, lista.map(valor).concat([0])) || 1;
    return '<div class="barras">' + lista.map(function (x) {
      return '<div class="barra-fila"><span class="nombre" title="' + UI.esc(etiqueta(x)) + '">' + UI.esc(etiqueta(x)) + '</span><div class="barra"><span style="width:' + Math.round(valor(x) / max * 100) + '%"></span></div><span class="num">' + UI.esc(formato(x)) + '</span></div>';
    }).join('') + '</div>';
  }

  function cifra(rotulo, valor, clase) { return '<div class="cifra' + (clase ? ' ' + clase : '') + '"><div class="rotulo">' + UI.esc(rotulo) + '</div><div class="valor">' + valor + '</div></div>'; }
  function signo(n) { return '<span class="' + (n < 0 ? 'negativo' : n > 0 ? 'positivo' : '') + '">' + UI.esc(UI.dinero(n)) + '</span>'; }

  /* 3.0: comida vs envío, IVA, propinas, tipo de entrega, origen y calificaciones. */
  var NOMBRE_TIPO = { domicilio: '🛵 Domicilio', retiro: '🏪 Retiro', mesa: '🍽️ Mesa' };
  function extraHtml(r) {
    var x = r.extra;
    if (!x) return '';
    return '<div class="tarjeta" style="margin-top:14px"><h3 style="margin-top:0">🧮 Para el contador</h3><div class="cifras">' +
      cifra('Comida (sin envío)', UI.esc(UI.dinero(x.comida))) + cifra('Envíos', UI.esc(UI.dinero(x.envio))) +
      cifra('Base imponible', UI.esc(UI.dinero(x.base_iva))) + cifra('IVA ' + x.iva_porcentaje + '%', UI.esc(UI.dinero(x.iva))) +
      cifra('Propinas (de los motorizados)', UI.esc(UI.dinero(x.propinas))) + cifra('Premios de sellos', UI.esc(UI.dinero(x.premios))) +
      cifra('Deuna', UI.esc(UI.dinero(x.deuna))) + cifra('Clientes nuevos', x.clientes_nuevos) +
      '</div><p class="ayuda" style="margin:8px 0 0">El botón «⬇️ Excel» descarga cada pedido con su base e IVA. La facturación electrónica del SRI se hace aparte.</p></div>' +
      '<div class="rejilla" style="margin-top:14px">' +
      '<div class="tarjeta"><h3 style="margin-top:0">Cómo reciben</h3>' + barras(r.por_tipo.filter(function (t) { return t.pedidos; }), function (t) { return NOMBRE_TIPO[t.tipo] || t.tipo; }, function (t) { return t.pedidos; }, function (t) { return t.pedidos + ' · ' + UI.dinero(t.total); }) + '</div>' +
      '<div class="tarjeta"><h3 style="margin-top:0">De dónde llegan (QR y enlaces)</h3>' + (r.por_origen.length ? barras(r.por_origen, function (o) { return o.origen; }, function (o) { return o.pedidos; }, function (o) { return o.pedidos + ' · ' + UI.dinero(o.total); }) : '<p class="subtitulo">Sin datos.</p>') + '</div>' +
      '<div class="tarjeta"><h3 style="margin-top:0">⭐ Calificaciones</h3>' + (x.calificaciones ? '<p style="font-size:28px;font-weight:800;margin:0">' + x.estrellas_promedio + ' <span style="color:#F5B400">★</span> <small class="subtitulo">(' + x.calificaciones + ')</small></p>' +
        (r.comentarios.length ? '<div class="lista" style="margin-top:10px">' + r.comentarios.map(function (c) { return '<div class="item"><div class="item-cuerpo"><div class="item-titulo">' + '★'.repeat(c.estrellas) + ' · ' + UI.esc(c.cliente) + '</div><div class="item-sub">«' + UI.esc(c.comentario) + '» · ' + UI.esc(c.numero) + '</div></div></div>'; }).join('') + '</div>' : '')
        : '<p class="subtitulo">Aún no hay calificaciones.</p>') + '</div></div>';
  }

  function pintar(r) {
    var t = r.totales;
    var maxHora = Math.max.apply(null, r.horas.map(function (h) { return h.pedidos; }).concat([1]));
    var hayDatos = t.pedidos > 0;
    UI.$('#rp-cuerpo').innerHTML =
      '<div class="cifras">' +
      cifra('Ventas', UI.esc(UI.dinero(t.ventas)), 'destacada') + cifra('Pedidos', t.pedidos) + cifra('Ticket promedio', UI.esc(UI.dinero(t.ticket_promedio))) +
      cifra('Entrega promedio', t.minutos_entrega === null ? '—' : t.minutos_entrega + ' min') +
      cifra('Efectivo', UI.esc(UI.dinero(t.efectivo))) + cifra('Transferencias y Deuna', UI.esc(UI.dinero(t.transferencia))) + cifra('Envíos cobrados', UI.esc(UI.dinero(t.envio))) + cifra('Anulados', t.anulados) +
      '</div>' + extraHtml(r) +
      (!hayDatos ? UI.vacio('📊', 'No hay ventas en estas fechas.') :
      '<div class="rejilla" style="margin-top:14px">' +
      (r.por_local.length > 1 || APP.local === 'TODOS' ? '<div class="tarjeta"><h3 style="margin-top:0">Ventas por local</h3>' + barras(r.por_local, function (x) { return x.nombre; }, function (x) { return x.total; }, function (x) { return UI.dinero(x.total) + ' · ' + x.pedidos; }) + '</div>' : '') +
      '<div class="tarjeta"><h3 style="margin-top:0">Platos más vendidos</h3>' + barras(r.platos.slice(0, 10), function (x) { return x.nombre; }, function (x) { return x.cantidad; }, function (x) { return x.cantidad + ' u'; }) + '</div>' +
      '<div class="tarjeta"><h3 style="margin-top:0">Horas pico</h3><div class="columnas-hora" role="img" aria-label="Pedidos por hora">' + r.horas.map(function (h) {
        return '<div title="' + h.hora + ':00 · ' + h.pedidos + ' pedido(s)" style="height:' + Math.round(h.pedidos / maxHora * 100) + '%"></div>';
      }).join('') + '</div><div class="eje-hora">' + r.horas.map(function (h) { return '<span>' + (h.hora % 3 === 0 ? h.hora : '') + '</span>'; }).join('') + '</div></div>' +
      '<div class="tarjeta"><h3 style="margin-top:0">Días de la semana</h3>' + barras(r.dias, function (x) { return x.dia; }, function (x) { return x.pedidos; }, function (x) { return x.pedidos + ' · ' + UI.dinero(x.total); }) + '</div>' +
      '</div>' +
      '<div class="tarjeta" style="margin-top:14px"><h3 style="margin-top:0">Rendimiento por motorizado <button class="btn borde chico" type="button" onclick="APP.ir(\'informeMotos\')">🏍️ Informe completo</button></h3>' + (r.motorizados.length ?
        '<table class="tabla"><thead><tr><th>Motorizado</th><th class="n">Entregas</th><th class="n">Efectivo</th><th class="n">Min. promedio</th><th class="n">Diferencia</th></tr></thead><tbody>' +
        r.motorizados.map(function (m) { return '<tr><td data-r="Motorizado"><b>' + UI.esc(m.nombre) + '</b></td><td class="n" data-r="Entregas">' + m.entregas + '</td><td class="n" data-r="Efectivo">' + UI.esc(UI.dinero(m.efectivo)) + '</td><td class="n" data-r="Min. promedio">' + (m.minutos === null ? '—' : m.minutos) + '</td><td class="n" data-r="Diferencia">' + signo(m.diferencia) + '</td></tr>'; }).join('') +
        '</tbody></table>' : '<p class="subtitulo">Sin entregas a domicilio en estas fechas.</p>') + '</div>') +
      '<div class="tarjeta" style="margin-top:14px"><h3 style="margin-top:0">Diferencias de caja por cajero</h3>' + (r.cajeros.length ?
        '<table class="tabla"><thead><tr><th>Cajero</th><th class="n">Cierres</th><th class="n">Diferencia</th></tr></thead><tbody>' +
        r.cajeros.map(function (c) { return '<tr><td data-r="Cajero"><b>' + UI.esc(c.nombre) + '</b></td><td class="n" data-r="Cierres">' + c.cierres + '</td><td class="n" data-r="Diferencia">' + signo(c.diferencia) + '</td></tr>'; }).join('') +
        '</tbody></table>' : '<p class="subtitulo">No hay cierres de caja en estas fechas.</p>') + '</div>' +
      '<div class="tarjeta" style="margin-top:14px"><h3 style="margin-top:0">⛔ Anulaciones por motivo, local y responsable</h3>' +
      ((r.anulaciones || []).length ? '<div class="lista">' + r.anulaciones.map(function (a) { return '<div class="item"><div class="item-cuerpo"><b>' + UI.esc(a.motivo) + '</b><div class="item-sub">' + UI.esc(a.local) + ' · Anuló: ' + UI.esc(a.cajero) + ' · Motorizado: ' + UI.esc(a.motorizado) + '</div></div><b>' + Number(a.cantidad) + '</b></div>'; }).join('') + '</div>' : '<p class="subtitulo">No hay anulaciones en estas fechas.</p>') + '</div>' +
      '<div class="tarjeta" style="margin-top:14px"><h3 style="margin-top:0">⏱️ Tiempo real de entregas</h3><p class="ayuda">Promedio desde Recibido hasta Entregado frente a la preparación y el tiempo configurado de zona. Son estimaciones, no promesas.</p>' +
      ((r.tiempos_reales || []).length ? '<div class="lista">' + r.tiempos_reales.map(function (t) { return '<div class="item"><div class="item-cuerpo"><b>' + UI.esc(t.tipo) + ': ' + UI.esc(t.nombre) + '</b><div class="item-sub">' + Number(t.cantidad) + ' entregas · Real: ' + Number(t.real) + ' min · Configurado: ' + Number(t.previsto) + ' min</div></div></div>'; }).join('') + '</div>' : '<p class="subtitulo">Todavía no hay entregas suficientes.</p>') + '</div>';
  }
})(window);
