/**
 * ============================================================
 * UI — ventanas premium, avisos, formatos y protección doble clic.
 * Regla: NUNCA alert() ni confirm() (congelan la pantalla).
 * ============================================================
 */
(function (global) {
  'use strict';

  var UI = {};

  /* ---------- Texto seguro (todo lo que se pinta pasa por aquí) ---------- */
  UI.esc = function (v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  UI.$ = function (sel, raiz) { return (raiz || document).querySelector(sel); };
  UI.$$ = function (sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); };

  /* ---------- Formatos (zona horaria del negocio) ---------- */
  UI.zona = 'America/Guayaquil';
  UI.moneda = 'USD';

  UI.dinero = function (n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    try {
      return new Intl.NumberFormat('es-EC', { style: 'currency', currency: UI.moneda, minimumFractionDigits: 2 }).format(v);
    } catch (e) {
      return UI.moneda + ' ' + v.toFixed(2);
    }
  };

  UI.fechaHora = function (iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    try {
      return new Intl.DateTimeFormat('es-EC', { timeZone: UI.zona, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: UI.hora12 ? UI.hora12() : false }).format(d);
    } catch (e) {
      return d.toLocaleString();
    }
  };

  UI.iniciales = function (nombre) {
    var p = String(nombre || '?').trim().split(/\s+/).filter(function (w) { return !/^(el|la|los|las|de|del|y)$/i.test(w); });
    if (!p.length) p = ['?'];
    return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase();
  };

  /* ---------- Colores del negocio ---------- */
  function hexARgb(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
  }

  UI.aplicarMarca = function (pub) {
    pub = pub || {};
    var raiz = document.documentElement;
    var acento = hexARgb(pub.color_acento);
    if (acento) {
      raiz.style.setProperty('--acento', pub.color_acento);
      raiz.style.setProperty('--acento-suave', 'rgba(' + acento.join(',') + ',.14)');
    }
    if (hexARgb(pub.color_primario)) raiz.style.setProperty('--primario', pub.color_primario);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && pub.color_primario) meta.setAttribute('content', pub.color_primario);
    if (pub.negocio_nombre) document.title = pub.negocio_nombre;
    UI.nombreNegocio = String(pub.negocio_nombre || '').trim().slice(0, 60); // 3.1.73: para la voz de prueba (sin nombre fijo del producto)
    if (pub.moneda) UI.moneda = pub.moneda;
    UI.$$('[data-marca-nombre]').forEach(function (el) { el.textContent = pub.negocio_nombre || ''; });
    UI.$$('[data-marca-logo]').forEach(function (el) {
      el.innerHTML = '';
      if (pub.logo_url) {
        var img = new Image();
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.onerror = function () { el.textContent = UI.iniciales(pub.negocio_nombre); };
        img.src = pub.logo_url;
        el.appendChild(img);
      } else {
        el.textContent = UI.iniciales(pub.negocio_nombre);
      }
    });
  };

  /* ---------- Tema claro / oscuro (recordado en este equipo) ---------- */
  UI.tema = function (valor) {
    var t = valor || (global.APP_MEMORIA && global.APP_MEMORIA.leer('tema')) ||
      (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
    document.documentElement.setAttribute('data-tema', t);
    if (valor && global.APP_MEMORIA) global.APP_MEMORIA.guardar('tema', valor);
    return t;
  };

  /* ---------- Avisos flotantes ---------- */
  UI.aviso = function (texto, tipo) {
    var cont = UI.$('.avisos');
    if (!cont) {
      cont = document.createElement('div');
      cont.className = 'avisos';
      cont.setAttribute('role', 'status');
      cont.setAttribute('aria-live', 'polite');
      document.body.appendChild(cont);
    }
    var el = document.createElement('div');
    tipo = tipo === 'exito' ? 'ok' : tipo;
    el.className = 'aviso-flotante aviso-premium ' + (tipo || '');
    var error = tipo === 'error', exito = tipo === 'ok';
    var ruta = error ? '<path d="M12 8v4m0 4h.01"/><circle cx="12" cy="12" r="9"/>' : exito ? '<path d="m8 12 3 3 5-6"/><circle cx="12" cy="12" r="9"/>' : '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>';
    el.innerHTML = '<span class="aviso-premium-icono" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ruta+'</svg></span><span class="aviso-premium-texto"><strong>'+(error?'Atención':exito?'Operación confirmada':'Información')+'</strong><span>'+UI.esc(texto)+'</span></span>';
    cont.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, tipo === 'error' ? 5200 : 3000);
    setTimeout(function () { el.remove(); }, tipo === 'error' ? 5600 : 3400);
  };

  /* 3.1.82 · UN SOLO ESTILO DE ICONOS (línea, hereda el color). Reemplaza emojis sueltos en el panel y en las ventanas. */
  var ICONOS = {
    imagen: '<rect x="3" y="4" width="18" height="16" rx="2.500"/><circle cx="9" cy="10" r="1.800"/><path d="m21 16-5-5L6 20"/>',
    banco: '<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    numeros: '<path d="M9 4 7 20M17 4l-2 16M4 9h16M3.5 15h16"/>',
    clip: '<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L14 7"/>',
    etiqueta: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
    bombilla: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    mapa: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
    regalo: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2 0-4-.5-4-2.3C8 3.3 9.2 3 10 3c1.6 0 2 2.2 2 4zM12 7c2 0 4-.5 4-2.3C16 3.3 14.800 3 14 3c-1.600 0-2 2.200-2 4z"/>',
    lapiz: '<path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16z"/><path d="m13.500 6.500 4 4"/>',
    luna: '<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>',
    rayo: '<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>',
    llama: '<path d="M12 21c-3.500 0-6-2.400-6-5.800 0-2.600 1.600-4.200 3-5.700 1-1.100 1.600-2.400 1.400-4.500 2.900 1.200 5.100 3.700 5.300 6.400.8-.6 1.200-1.500 1.300-2.500 1.600 1.500 2 3.300 2 4.800 0 3.200-3 7.300-7 7.300z"/>',
    hoja: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19c2-5 5-8 9-10"/>',
    vaso: '<path d="M6 4h12l-1.500 16h-9zM7 9h10"/>',
    cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
    estrella: '<path d="m12 3 2.700 5.600 6.100.8-4.500 4.200 1.100 6-5.400-3-5.400 3 1.100-6L3.200 9.400l6.100-.8z"/>',
    alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flecha: '<path d="m9 6 6 6-6 6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    recibo: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.7 7L4 20l1.1-4.7A8 8 0 1 1 21 12z"/>',
    telefono: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    papelera: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    moto: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-8H8M14 9h3l2 5"/>',
    volver: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    imprimir: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
    anular: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    menos: '<path d="M5 12h14"/>',
    girar: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
    pantalla: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    descargar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    ampliar: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M11 8v6M8 11h6"/>',
    pegar: '<path d="M9 4h6v3H9zM7 6H5v15h14V6h-2"/>',
    puntos: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    abajo: '<path d="m6 9 6 6 6-6"/>',
    arriba: '<path d="m6 15 6-6 6 6"/>',
    cliente: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    campana: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    lupa: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    /* 3.1.86: iconos de línea para el menú, el Inicio y Configuración */
    casa: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10M10 20v-5h4v5"/>',
    platos: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2.5 5-2.5 8H17v10"/>',
    dinero: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
    antena: '<circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.7 4.7a10.4 10.4 0 0 0 0 14.6M19.3 4.7a10.4 10.4 0 0 1 0 14.6"/>',
    paquete: '<path d="M12 3 4 7v10l8 4 8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/>',
    barras: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    engranaje: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    tienda: '<path d="M4 9 5.5 4h13L20 9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5 12v8h14v-8"/>',
    usuarios: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    llave: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
    bitacora: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
    compartir: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>'
  };
  /* emojis que ya usaban las ventanas → mismo icono de línea (las demás ventanas quedan como estaban) */
  var EMOJI_A_ICONO = { '🧾': 'recibo', '📝': 'recibo', '🔔': 'campana', '🔎': 'lupa', '🛵': 'moto', '↩': 'volver', '🗑': 'papelera', '📍': 'pin', '⛔': 'anular', '🏦': 'check', '📲': 'check', '⚠': 'alerta', '✅': 'check',
    '🏠': 'casa', '🍔': 'platos', '💵': 'dinero', '📡': 'antena', '📦': 'paquete', '📊': 'barras', '⚙': 'engranaje', '🏍': 'moto', '👤': 'cliente', '🏪': 'tienda', '👥': 'usuarios', '🔒': 'candado', '🔑': 'llave', '📜': 'bitacora', '📤': 'compartir' };
  /* 3.1.86: emoji -> icono de línea; si no hay equivalente se deja el texto como estaba. */
  UI.icoEmoji = function (e, tam) {
    var k = String(e || '').replace(/\uFE0F/g, '').trim();
    return EMOJI_A_ICONO[k] ? UI.ico(EMOJI_A_ICONO[k], tam || 20) : UI.esc(e);
  };
  UI.ico = function (nombre, tam) {
    var t = tam || 18;
    return '<svg class="ico" viewBox="0 0 24 24" width="' + t + '" height="' + t + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONOS[nombre] || ICONOS.recibo) + '</svg>';
  };

  /* ---------- Ventana premium ----------
   * UI.ventana({ icono, titulo, texto, html, botones:[{texto, valor, clase}], cerrable })
   * Devuelve una promesa con el valor del botón (o null si se cierra).
   */
  UI.ventana = function (op) {
    op = op || {};
    if (!op.ico && op.icono && EMOJI_A_ICONO[String(op.icono).replace(/\uFE0F/g, '')]) op.ico = EMOJI_A_ICONO[String(op.icono).replace(/\uFE0F/g, '')];
    return new Promise(function (resolver) {
      var velo = document.createElement('div');
      velo.className = 'velo';
      var botones = op.botones || [{ texto: 'Entendido', valor: true }];
      velo.innerHTML =
        '<div class="ventana' + (op.clase ? ' ' + UI.esc(op.clase) : '') + '" role="dialog" aria-modal="true" aria-labelledby="vt-titulo">' +
        (op.sinCerrar || (op.cerrable === false && !op.antesCerrar) ? '' : '<button type="button" class="ventana-x" data-x aria-label="Cerrar">✕</button>') + // 3.1.5: siempre hay cómo salir
        (op.icono && !op.ico ? '<div class="ventana-ico" aria-hidden="true">' + UI.esc(op.icono) + '</div>' : '') +
        '<h2 id="vt-titulo">' + (op.ico ? '<span class="vt-ico">' + UI.ico(op.ico, 22) + '</span>' : '') + '<span class="vt-tit">' + UI.esc(op.titulo || '') + '</span></h2>' +
        (op.texto ? '<p>' + UI.esc(op.texto) + '</p>' : '') +
        (op.html || '') +
        '<div class="acciones">' + (function () {
          var ultimo = '';
          return botones.map(function (b, i) {
            var cab = '';
            if (b.grupo && b.grupo !== ultimo) { ultimo = b.grupo; cab = '<div class="vt-grupo" role="presentation">' + UI.esc(b.grupo) + '</div>'; }
            return cab + '<button type="button" class="btn ' + UI.esc(b.clase || '') + '" data-i="' + i + '">' + (b.ico ? '<span class="vt-bico">' + UI.ico(b.ico, 20) + '</span><span class="vt-btxt">' + UI.esc(b.texto) + '</span>' : UI.esc(b.texto)) + '</button>';
          }).join('');
        })() + '</div></div>';

      var anterior = document.activeElement;
      /* 3.1.5: en ventanas de edición (con formulario y botón de guardar), salir sin guardar pide un segundo toque */
      var editable = !op.antesCerrar && botones.some(function (b) { return b.antes; });
      var sucio = false, avisado = false;
      function puedeSalir() {
        if (op.antesCerrar) return op.antesCerrar(velo) !== false;
        if (editable && sucio && !avisado) { avisado = true; UI.aviso('Tiene cambios sin guardar. Toque «Guardar», o vuelva a tocar ✕ / «Cancelar» para salir sin guardar.', 'error'); return false; }
        return true;
      }
      function cerrar(valor) {
        document.removeEventListener('keydown', teclado);
        velo.remove();
        if (anterior && anterior.focus) anterior.focus();
        resolver(valor);
      }
      function teclado(ev) { if (ev.key === 'Escape' && op.cerrable !== false && puedeSalir()) cerrar(null); }

      velo.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-x]')) { // 3.1.5: la ✕ avisa antes si hay cambios sin guardar
          if (!puedeSalir()) return;
          return cerrar(null);
        }
        var b = ev.target.closest('[data-i]');
        if (b) {
          var def = botones[Number(b.getAttribute('data-i'))];
          if (!def.antes && (def.valor === false || def.valor === null) && editable && !puedeSalir()) return; // «Cancelar»
          if (def.antes) {
            var r = def.antes(velo);
            if (r === false) return; // validación del formulario falló: la ventana sigue abierta
          }
          cerrar(def.valor);
        } else if (ev.target === velo && op.cerrable !== false && !editable) {
          cerrar(null); // 3.1.5: las ventanas de edición no se cierran por un toque accidental afuera
        }
      });
      document.addEventListener('keydown', teclado);
      velo.addEventListener('input', function (ev) { if (ev.target.closest('input, select, textarea')) { sucio = true; avisado = false; } });
      velo.addEventListener('change', function (ev) { if (ev.target.closest('input, select, textarea') && ev.target.type !== 'file') { sucio = true; avisado = false; } });
      document.body.appendChild(velo);
      var foco = velo.querySelector('input, select, textarea') || velo.querySelector('.btn');
      if (foco) setTimeout(function () { foco.focus(); }, 30);
      if (op.alAbrir) op.alAbrir(velo, cerrar); // 3.1: alAbrir puede cerrar con un valor
    });
  };

  UI.confirmar = function (titulo, texto, siTexto, peligro) {
    return UI.ventana({
      icono: peligro ? '⚠️' : '❓', titulo: titulo, texto: texto,
      botones: [{ texto: 'Cancelar', valor: false, clase: 'secundario' }, { texto: siTexto || 'Sí, continuar', valor: true, clase: peligro ? 'peligro' : '' }]
    });
  };

  UI.error = function (titulo, texto) {
    return UI.ventana({ icono: '⚠️', titulo: titulo || 'No se pudo completar', texto: texto || '', botones: [{ texto: 'Entendido', valor: true }] });
  };

  /* ---------- Protección doble clic ----------
   * UI.trabajando(boton, async fn): bloquea el botón mientras trabaja.
   */
  UI.trabajando = async function (boton, fn) {
    if (boton && boton.getAttribute('aria-busy') === 'true') return undefined;
    if (boton) boton.setAttribute('aria-busy', 'true');
    try {
      return await fn();
    } finally {
      if (boton) boton.removeAttribute('aria-busy');
    }
  };

  UI.esqueleto = function (n) {
    var h = '';
    for (var i = 0; i < (n || 3); i++) h += '<div class="esqueleto" aria-hidden="true"></div>';
    return '<div class="lista" aria-busy="true">' + h + '</div>';
  };

  UI.vacio = function (icono, texto) {
    return '<div class="vacio"><div class="ico" aria-hidden="true">' + UI.esc(icono) + '</div><div>' + UI.esc(texto) + '</div></div>';
  };

  /* Lee un formulario como objeto { name: valor } */
  UI.leerFormulario = function (raiz) {
    var o = {};
    UI.$$('[name]', raiz).forEach(function (el) {
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else o[el.name] = String(el.value || '').trim();
    });
    return o;
  };


  /* 3.1.87: iconos de línea también en cliente, motorizado y caja.
   * Cambia, ya pintado, el emoji de los textos por su icono de línea (lo demás queda igual).
   * No toca campos, mensajes de WhatsApp ni textos que se envían: solo lo que se ve en pantalla. */
  var EXTRA = { '📋': 'pegar', '💬': 'chat', '🍽': 'platos', '✓': 'check', '✕': 'cerrar', '⏳': 'reloj', '🕒': 'reloj', '⏰': 'reloj', '⏱': 'reloj', '🔢': 'numeros',
    '🔁': 'girar', '📎': 'clip', '💾': 'descargar', '🏷': 'etiqueta', '💡': 'bombilla', '🗺': 'mapa', '🎁': 'regalo', '✏': 'lapiz', '🌙': 'luna', '⚡': 'rayo',
    '🔥': 'llama', '📞': 'telefono', '📸': 'camara', '🏦': 'banco', '📲': 'telefono', '⭐': 'estrella',
    /* 3.1.91 */ '📷': 'camara', '🌱': 'hoja', '🥤': 'vaso', '👇': '', '🙌': '', '🙋': '',
    /* 3.1.92 */ '📱': 'pantalla', '🗂': 'bitacora', '🎟': 'etiqueta', '🔗': 'enlace', '✨': 'estrella', '📅': 'reloj', '💳': 'dinero', '🛍': 'tienda', '🚪': 'volver', '👨\u200d🍳': 'platos' };
  var MAPA_ICO = {}, k0;
  for (k0 in EMOJI_A_ICONO) MAPA_ICO[k0] = EMOJI_A_ICONO[k0];
  for (k0 in EXTRA) MAPA_ICO[k0] = EXTRA[k0];
  MAPA_ICO['🏦'] = 'banco'; MAPA_ICO['📲'] = 'telefono';
  var RE_EMO = new RegExp('(' + Object.keys(MAPA_ICO).map(function (e) { return e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\uFE0F?', 'g');
  var SALTAR = /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|SELECT|TITLE|SVG|NOSCRIPT|CODE|PRE)$/;
  function iconizarNodo(t) {
    var v = t.nodeValue;
    if (!v || v.length > 2000) return;
    RE_EMO.lastIndex = 0;
    if (!RE_EMO.test(v)) return;
    var p = t.parentNode;
    if (!p || SALTAR.test(p.nodeName) || (p.closest && p.closest('[data-sin-iconos],[contenteditable="true"]'))) return;
    var frag = document.createDocumentFragment(), ult = 0, m;
    RE_EMO.lastIndex = 0;
    while ((m = RE_EMO.exec(v))) {
      if (m.index > ult) frag.appendChild(document.createTextNode(v.slice(ult, m.index)));
      var sp = document.createElement('span');
      sp.className = 'ico-e'; sp.setAttribute('aria-hidden', 'true');
      if (MAPA_ICO[m[1]]) { sp.innerHTML = UI.ico(MAPA_ICO[m[1]], 18); frag.appendChild(sp); }
      ult = m.index + m[0].length;
    }
    if (ult < v.length) frag.appendChild(document.createTextNode(v.slice(ult)));
    p.replaceChild(frag, t);
  }
  UI.iconizar = function (raiz) {
    raiz = raiz || document.body;
    if (!raiz) return;
    if (raiz.nodeType === 3) { iconizarNodo(raiz); return; }
    if (raiz.nodeType !== 1 || SALTAR.test(raiz.nodeName)) return;
    var w = document.createTreeWalker(raiz, 4, null), lista = [], n;
    while ((n = w.nextNode())) lista.push(n);
    lista.forEach(iconizarNodo);
  };
  (function () {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    var pend = false, cola = [];
    function vaciar() { pend = false; var c = cola; cola = []; c.forEach(function (n) { if (n.isConnected) UI.iconizar(n); }); }
    function iniciar() {
      if (!document.body) return;
      UI.iconizar(document.body);
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          if (m.type === 'characterData') cola.push(m.target);
          else m.addedNodes.forEach(function (n) { if (n.nodeType === 1 || n.nodeType === 3) cola.push(n); });
        });
        if (cola.length && !pend) { pend = true; (global.requestAnimationFrame || setTimeout)(vaciar); }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  })();

  global.UI = UI;
})(window);
