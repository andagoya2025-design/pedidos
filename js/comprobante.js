/* MiPedido pantalla 3.1.79 — COMPROBANTE DE PAGO (cliente y panel).
   - Se achica en el teléfono o la computadora ANTES de subir: lado mayor 1800 px, JPEG 80 % bajando hasta 58 %, guardado < 1 MB
     (típico 150–400 KB). La foto original nunca sale del equipo. Entrada máxima 12 MB; PDF máximo 1 MB.
   - Avisos premium cuando algo no sirve (PDF pesado, foto enorme, foto que no baja de 1 MB, formato no válido, archivo dañado).
   - Cliente: tarjeta «Sube tu comprobante» (elegir o arrastrar). Panel: «Subir comprobante» y «Ver comprobante».
   - El servidor lo guarda PRIVADO en el Drive del negocio (script 3.1.48). Con un script anterior se avisa y queda el WhatsApp.
   Modelo: AUROSANAX Consentimientos 1.24.0 (prepararArchivo / avisoArchivo). */
(function (global) {
  'use strict';
  var UI = global.UI, DATOS = global.DATOS;
  var LIM = { entrada: 12 * 1024 * 1024, salida: 1000000, pdf: 1000000, lado: 1800, q0: 0.8, qmin: 0.58 };
  var estado = {};          // por pedido: { prep, info, aviso, subiendo, hecho }
  var eligiendoHasta = 0;   // mientras el selector de archivos del teléfono está abierto no se redibuja el seguimiento

  function esc(s) { return UI && UI.esc ? UI.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mb(b) { var n = b / (1024 * 1024); return n >= 1 ? n.toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function errArch(tipo, f, extra) { var e = new Error(tipo); e.tipo = tipo; e.nombre = (f && f.name) || ''; e.bytes = (f && f.size) || 0; e.extra = extra || 0; return e; }

  /* Achica la foto (o acepta un PDF liviano). Devuelve { dataUrl, mime, ext, bytes, original }. */
  function preparar(f) {
    return new Promise(function (resolve, reject) {
      var nom = String((f && f.name) || ''), tipo = String((f && f.type) || '').toLowerCase();
      if (/pdf$/i.test(tipo) || /\.pdf$/i.test(nom)) {
        if (f.size > LIM.pdf) return reject(errArch('pdf', f));
        var r0 = new FileReader();
        r0.onload = function () { resolve({ dataUrl: String(r0.result), mime: 'application/pdf', ext: 'pdf', bytes: f.size, original: f.size }); };
        r0.onerror = function () { reject(errArch('leer', f)); };
        return r0.readAsDataURL(f);
      }
      if (tipo && !/^image\//.test(tipo)) return reject(errArch('formato', f));
      if (f.size > LIM.entrada) return reject(errArch('grande', f));
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, LIM.lado / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
          var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
          var q = LIM.q0, data = cv.toDataURL('image/jpeg', q);
          while ((data.length - data.indexOf(',') - 1) * 0.75 > LIM.salida && q > LIM.qmin) { q = Math.max(LIM.qmin, q - 0.06); data = cv.toDataURL('image/jpeg', q); }
          URL.revokeObjectURL(url);
          var bytes = Math.round((data.length - data.indexOf(',') - 1) * 0.75);
          if (bytes > LIM.salida) return reject(errArch('pesada', f, bytes));
          resolve({ dataUrl: data, mime: 'image/jpeg', ext: 'jpg', bytes: bytes, original: f.size });
        } catch (e) { URL.revokeObjectURL(url); reject(errArch('leer', f)); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(errArch('formato', f)); };
      img.src = url;
    });
  }

  /* Aviso premium: qué pasó, por qué y cómo arreglarlo. */
  function avisoHtml(e) {
    var nom = esc(e.nombre || 'archivo'), heic = /\.(heic|heif)$/i.test(e.nombre || '');
    var A = {
      pdf: { i: '📄', t: 'El PDF es muy pesado', s: 'Pesa ' + mb(e.bytes) + ' · el máximo es 1 MB',
        w: 'Los PDF no se pueden achicar aquí.',
        l: ['Mejor toma una <b>captura de pantalla</b> del comprobante: el sistema la achica sola.', 'Si es de tu banco, usa «Compartir» → <b>Guardar imagen</b>.'], b: 'Elegir otro archivo' },
      grande: { i: '🖼️', t: 'La foto es demasiado grande', s: 'Pesa ' + mb(e.bytes) + ' · se aceptan hasta 12 MB',
        w: 'Las fotos tan grandes (modo 50–200 MP o RAW) se cuelgan en el teléfono al prepararlas.',
        l: ['Usa la cámara en <b>modo normal</b>.', 'O haz una <b>captura de pantalla</b> del comprobante y sube esa.'], b: 'Elegir otra foto' },
      pesada: { i: '🌫️', t: 'La foto quedó pesada aun achicada', s: 'Quedó en ' + mb(e.extra) + ' · el máximo es 1 MB',
        w: 'Pasa con fotos con sombras o poca luz: ese «ruido» ocupa espacio.',
        l: ['Toma la foto con <b>buena luz</b>, sin sombra de la mano.', 'Acércate: que el <b>comprobante llene la foto</b>.', 'O mejor, una captura de pantalla.'], b: 'Tomar otra foto' },
      formato: { i: '⚠️', f: 1, t: 'Formato no válido', s: '«' + nom + '» · se aceptan JPG, PNG o PDF',
        w: heic ? 'Algunos iPhone guardan las fotos en HEIC, que este navegador no puede abrir.' : 'Este archivo no es una foto ni un PDF que podamos abrir.',
        l: heic ? ['En el iPhone: <b>Ajustes › Cámara › Formatos › «Más compatible»</b>.', 'O haz una captura de pantalla y sube esa.'] : ['Usa una <b>foto</b> (JPG o PNG) o un <b>PDF</b>.'], b: 'Elegir otro archivo' },
      leer: { i: '⚠️', f: 1, t: 'No se pudo abrir el archivo', s: '«' + nom + '»',
        w: 'El archivo puede estar dañado o todavía descargándose.',
        l: ['Vuelve a tomar la foto o a descargar el archivo.', 'Si sigue igual, prueba con otro.'], b: 'Elegir otro archivo' },
      red: { i: '⚠️', f: 1, solo: 1, t: 'No se pudo enviar', s: esc(e.mensaje || 'Revisa tu conexión'),
        w: 'Tu comprobante sigue guardado; no se perdió.',
        l: ['Toca <b>Enviar comprobante</b> otra vez o mándalo por WhatsApp.'], b: 'Entendido' }
    }[e.tipo] || null;
    if (!A) return '';
    return '<div class="cmp-aviso' + (A.f ? ' f' : '') + '" role="alert"><div class="cmp-aviso-h"><div class="cmp-aviso-i">' + A.i + '</div><div><b>' + esc(A.t) + '</b><small>' + A.s + '</small></div></div>' +
      '<div class="cmp-aviso-w"><b>¿Por qué?</b> ' + esc(A.w) + '</div><ul>' + A.l.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '<div class="cmp-aviso-b">' + (A.solo ? '<button type="button" class="p" data-cmp-aviso="ok">' + esc(A.b) + '</button>' : '<button type="button" class="p" data-cmp-aviso="otro">' + esc(A.b) + '</button><button type="button" class="s" data-cmp-aviso="ok">Entendido</button>') + '</div></div>';
  }

  function estilos() {
    if (document.getElementById('cmp-css')) return;
    var st = document.createElement('style'); st.id = 'cmp-css';
    st.textContent = [
      '.cmp-card{margin-top:12px;text-align:left;background:#fff;border:1px solid #eadfd3;border-radius:18px;padding:14px;box-shadow:0 1px 2px rgba(28,25,23,.06),0 8px 24px rgba(28,25,23,.08)}',
      '.cmp-tit{display:flex;gap:10px;align-items:center;font-weight:800;font-size:16px;color:#1c1917}.cmp-tit small{display:block;font-weight:600;font-size:13px;color:#78716c}',
      '.cmp-drop{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:10px;min-height:76px;padding:12px;border:2px dashed #d6c4b2;border-radius:14px;background:#faf6f1;text-align:center;cursor:pointer;color:#44403c;font-size:15px;line-height:1.35}',
      '.cmp-drop.arrastra,.cmp-drop:focus-within{border-color:#c2410c;background:#fff4ec}.cmp-drop.listo{border-style:solid;border-color:#16a34a;background:#f0fdf4}.cmp-drop input{position:absolute;opacity:0;width:1px;height:1px}',
      '.cmp-drop small{display:block;color:#78716c;font-size:13px}.cmp-mini{display:block;max-width:100%;max-height:150px;margin:8px auto 0;border-radius:10px;border:1px solid #eadfd3}',
      '.cmp-priv{margin:10px 0 0;font-size:13px;color:#57534e;background:#faf6f1;border-radius:10px;padding:8px 10px}',
      '.cmp-ref{width:100%;box-sizing:border-box;margin-top:10px;min-height:46px;padding:10px 12px;font-size:16px;border:1px solid #d6d3d1;border-radius:12px}',
      '.cmp-enviar{margin-top:10px;width:100%;min-height:48px;font-size:16px;font-weight:800;border:0;border-radius:14px;background:#c2410c;color:#fff;cursor:pointer}.cmp-enviar[disabled]{opacity:.45;cursor:not-allowed}',
      '.cmp-ok{margin-top:10px;padding:10px 12px;border-radius:12px;background:#f0fdf4;border:1px solid #bbf7d0;color:#14532d;font-size:14px;line-height:1.4}',
      '.cmp-aviso{margin-top:10px;background:#fff;border:1px solid #fed7aa;border-left:5px solid #c2410c;border-radius:14px;padding:12px 14px;box-shadow:0 6px 18px rgba(28,25,23,.08)}.cmp-aviso.f{border-color:#fecaca;border-left-color:#b91c1c}',
      '.cmp-aviso-h{display:flex;gap:10px;align-items:center}.cmp-aviso-i{flex:0 0 38px;height:38px;border-radius:12px;background:#fff1e6;display:flex;align-items:center;justify-content:center;font-size:19px}',
      '.cmp-aviso-h b{display:block;font-size:15px;color:#1c1917}.cmp-aviso-h small{display:block;font-size:13px;font-weight:700;color:#c2410c;margin-top:2px}',
      '.cmp-aviso-w{background:#faf6f1;border-radius:10px;padding:8px 10px;font-size:13px;color:#44403c;margin:10px 0 6px}.cmp-aviso ul{margin:4px 0 10px;padding-left:18px;font-size:13px;line-height:1.55;color:#292524}',
      '.cmp-aviso-b{display:flex;gap:8px;flex-wrap:wrap}.cmp-aviso-b button{min-height:44px;padding:0 14px;border-radius:12px;border:0;font-weight:700;font-size:14px;cursor:pointer}.cmp-aviso-b .p{background:#c2410c;color:#fff}.cmp-aviso-b .s{background:#f5ebe0;color:#7c2d12}',
      '@media(max-width:520px){.cmp-aviso-b button{flex:1 1 100%}}',
      '.cmp-visor img{display:block;max-width:100%;max-height:70vh;margin:0 auto;border-radius:12px}.cmp-visor small{display:block;margin-top:8px;color:#57534e;font-size:13px}.cmp-visor .cmp-nav{display:flex;gap:8px;justify-content:center;margin-top:10px}',
      '.cmp-barra{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;margin:0 0 10px}.cmp-barra button,.cmp-barra a{min-height:44px;min-width:44px;padding:0 14px;border-radius:12px;border:1px solid #d6d3d1;background:#fff;color:#1c1917;font:700 15px/1 inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}.cmp-zn{min-width:52px;text-align:center;font-weight:800;font-variant-numeric:tabular-nums}',
      '.cmp-marco{overflow:auto;max-height:60vh;border-radius:12px;background:#f5f5f4;text-align:center;touch-action:pan-x pan-y pinch-zoom}.cmp-marco img{display:inline-block;max-height:none;cursor:zoom-in;transition:transform .15s}',
      '[data-cmp-visor].cmp-full{position:fixed;inset:0;z-index:100000;background:#111;padding:12px;overflow:hidden}.cmp-full .cmp-marco{background:#111}.cmp-full small{color:#e7e5e4}',
      'body.exito-activo #seguimiento,body.exito-activo #btn-mi-pedido{display:none !important}',
      '.paso-flujo{display:flex;gap:10px;align-items:flex-start;text-align:left;margin:14px 0 8px;font-size:15px;line-height:1.35}',
      '.paso-flujo>span{flex:none;width:26px;height:26px;border-radius:50%;background:#C2410C;color:#fff;font-weight:800;display:grid;place-items:center;font-size:14px}',
      '.seg-guia{margin:6px 0 10px;font-size:15px;color:var(--texto-2,#5b5249)}',
      '.seg-pedido-compacto>summary em.seg-falta{grid-column:1/-1;font-style:normal;font-weight:700;color:#92400E;background:#FEF3C7;border-radius:999px;padding:6px 10px;font-size:14px;justify-self:start}',
      '.seg-pedido-compacto>summary i.seg-toca{grid-column:1/-1;font-style:normal;font-size:14px;color:var(--texto-2,#5b5249);min-height:24px}',
    ].join('\n');
    document.head.appendChild(st);
  }

  function est(num) { return (estado[num] = estado[num] || {}); }
  function ocupado() {
    if (Date.now() < eligiendoHasta) return true;
    return Object.keys(estado).some(function (k) { return estado[k].preparando || estado[k].subiendo; });
  }

  /* ---------- Cliente: tarjeta dentro del seguimiento ---------- */
  function tarjeta(r, x, opt) {
    estilos();
    var num = String(r.numero), s = String((x && x.s) || r.s || r.seguimiento || '');
    if (!s) return '';
    var e = est(num);
    return '<div class="cmp-card" data-cmp="' + esc(num) + '" data-cmp-s="' + esc(s) + '">' +
      ((opt && opt.sinTitulo && !(Number(r.comprobantes) > 0)) ? '' : '<div class="cmp-tit"><div>' + (Number(r.comprobantes) > 0 ? 'Ya recibimos tu comprobante' : 'Sube tu comprobante') + '<small>' + (Number(r.comprobantes) > 0 ? 'Lo estamos revisando. Puedes enviar otro si lo necesitas.' : 'Así verificamos tu pago más rápido') + '</small></div></div>') +
      '<label class="cmp-drop" data-cmp-drop><input type="file" accept="image/*,application/pdf" data-cmp-file aria-label="Elegir la foto del comprobante"><span data-cmp-info></span></label>' +
      '<div data-cmp-aviso-caja></div>' +
      '<div class="cmp-priv">🔒 Solo el restaurante la ve. Puedes tapar tu número de cuenta; deja visibles el monto y la fecha.</div>' +
      '<input class="cmp-ref" type="text" inputmode="numeric" maxlength="40" placeholder="Número de transacción (opcional)" data-cmp-ref value="' + esc(e.ref || '') + '" aria-label="Número de transacción, opcional">' +
      '<button type="button" class="cmp-enviar" data-cmp-enviar disabled>Enviar comprobante</button>' +
      '<div data-cmp-msg></div></div>';
  }

  function pintarTarjeta(card) {
    var num = card.getAttribute('data-cmp'), e = est(num);
    var info = card.querySelector('[data-cmp-info]'), drop = card.querySelector('[data-cmp-drop]'), caja = card.querySelector('[data-cmp-aviso-caja]');
    var btn = card.querySelector('[data-cmp-enviar]'), msg = card.querySelector('[data-cmp-msg]');
    if (e.preparando) { info.innerHTML = '⏳ Preparando la foto…'; drop.classList.remove('listo'); }
    else if (e.prep) {
      var p = e.prep;
      info.innerHTML = '✅ ' + (p.ext === 'pdf' ? 'PDF listo · ' + mb(p.bytes) : 'Foto lista · ' + mb(p.bytes) + (p.original > p.bytes * 1.2 ? ' (achicada de ' + mb(p.original) + ')' : '')) + '<small>Toca para cambiarla</small>' +
        (p.ext !== 'pdf' ? '<img class="cmp-mini" alt="Vista previa de tu comprobante" src="' + p.dataUrl + '">' : '');
      drop.classList.add('listo');
    } else { info.innerHTML = '📷 Toma una foto o elige el archivo<small>En computadora también puedes arrastrarlo aquí · JPG, PNG o PDF</small>'; drop.classList.remove('listo'); }
    caja.innerHTML = e.aviso ? avisoHtml(e.aviso) : '';
    btn.disabled = !(e.prep && !e.subiendo && !e.preparando);
    btn.textContent = e.subiendo ? 'Enviando…' : 'Enviar comprobante';
    msg.innerHTML = e.ok ? '<div class="cmp-ok" role="status">✅ <b>¡Recibimos tu comprobante!</b> Apenas confirmemos tu pago, empezamos a preparar tu pedido.</div>' : '';
    Array.prototype.forEach.call(caja.querySelectorAll('[data-cmp-aviso]'), function (b) {
      b.onclick = function () { e.aviso = null; pintarTarjeta(card); if (b.getAttribute('data-cmp-aviso') === 'otro') { var i = card.querySelector('[data-cmp-file]'); if (i) { eligiendoHasta = Date.now() + 90000; i.click(); } } };
    });
  }

  function elegir(card, f) {
    var num = card.getAttribute('data-cmp'), e = est(num);
    e.token = (e.token || 0) + 1; var tk = e.token;
    e.prep = null; e.aviso = null; e.ok = false; e.preparando = true; pintarTarjeta(card);
    return preparar(f).then(function (p) { if (tk !== e.token) return; e.prep = p; e.preparando = false; pintarTarjeta(card); })
      .catch(function (err) { if (tk !== e.token) return; e.preparando = false; e.aviso = err && err.tipo ? err : errArch('leer', f); pintarTarjeta(card); });
  }

  function enviar(card) {
    var num = card.getAttribute('data-cmp'), s = card.getAttribute('data-cmp-s'), e = est(num);
    if (!e.prep || e.subiendo) return Promise.resolve();
    var ref = (card.querySelector('[data-cmp-ref]') || {}).value || '';
    e.ref = ref; e.subiendo = true; e.aviso = null; pintarTarjeta(card);
    return DATOS.pedir('comprobanteSubir', { s: s, foto: e.prep.dataUrl, referencia: ref }).then(function () {
      e.subiendo = false; e.prep = null; e.ref = ''; e.ok = true; e.hecho = (e.hecho || 0) + 1;
      var c2 = document.querySelector('[data-cmp="' + num + '"]') || card; pintarTarjeta(c2);
      if (UI && UI.aviso) UI.aviso('Comprobante recibido. ¡Gracias!', 'ok');
      if (typeof e.alTerminar === 'function') e.alTerminar();
    }).catch(function (err) {
      e.subiendo = false;
      var m = String((err && err.message) || '');
      var viejo = /acci[oó]n no reconocida/i.test(m); /* 3.1.81: solo ese texto exacto del servidor; cualquier otro error se muestra tal cual */
      e.aviso = { tipo: 'red', mensaje: viejo ? 'El sistema del restaurante necesita actualizarse para recibir fotos. Envíalo por WhatsApp.' : (m || 'Revisa tu conexión') };
      var c2 = document.querySelector('[data-cmp="' + num + '"]') || card; pintarTarjeta(c2);
    });
  }

  /* Se llama después de dibujar el seguimiento: conecta cada tarjeta. */
  function enlazar(cont) {
    Array.prototype.forEach.call((cont || document).querySelectorAll('.cmp-card[data-cmp]'), function (card) {
      var inp = card.querySelector('[data-cmp-file]'), drop = card.querySelector('[data-cmp-drop]');
      pintarTarjeta(card);
      drop.addEventListener('click', function () { eligiendoHasta = Date.now() + 90000; });
      inp.addEventListener('change', function () { eligiendoHasta = 0; var f = inp.files && inp.files[0]; if (!f) return; elegir(card, f).then(function () { try { inp.value = ''; } catch (_e) {} }); });
      inp.addEventListener('cancel', function () { eligiendoHasta = 0; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (x) { x.preventDefault(); drop.classList.add('arrastra'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (x) { x.preventDefault(); drop.classList.remove('arrastra'); }); });
      drop.addEventListener('drop', function (x) { var f = x.dataTransfer && x.dataTransfer.files && x.dataTransfer.files[0]; if (f) elegir(card, f); });
      card.querySelector('[data-cmp-enviar]').addEventListener('click', function () { enviar(card); });
      card.querySelector('[data-cmp-ref]').addEventListener('input', function (x) { est(card.getAttribute('data-cmp')).ref = x.target.value; });
    });
  }

  /* ---------- Panel: subir el comprobante que el cliente mandó por WhatsApp ---------- */
  function subirDesdePanel(pedido, alTerminar) {
    estilos();
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    document.body.appendChild(inp);
    var limpiar = function () { eligiendoHasta = 0; if (inp.parentNode) inp.parentNode.removeChild(inp); };
    eligiendoHasta = Date.now() + 90000;
    inp.addEventListener('cancel', limpiar);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; if (!f) return limpiar();
      var k = 'panel-' + pedido.id; est(k).preparando = true;
      UI.aviso('Preparando la foto…', 'info');
      preparar(f).then(function (p) {
        est(k).preparando = false; est(k).subiendo = true;
        return DATOS.pedir('comprobanteSubirPanel', { id: pedido.id, foto: p.dataUrl }).then(function (r) {
          est(k).subiendo = false;
          UI.aviso(r && r.duplicada_en ? '⚠️ Guardado, pero esta foto ya se usó en ' + r.duplicada_en + '. Revísala antes de verificar.' : (r && r.repetido ? 'Esa foto ya estaba guardada.' : 'Comprobante guardado ✅ (' + mb(p.bytes) + ').'), r && r.duplicada_en ? 'error' : 'ok');
          if (alTerminar) alTerminar(r);
        });
      }).catch(function (err) {
        est(k).preparando = false; est(k).subiendo = false;
        if (err && err.tipo) UI.ventana({ icono: '📷', titulo: 'No se pudo preparar la foto', html: avisoHtml(err), botones: [{ texto: 'Cerrar', valor: null, clase: 'secundario' }] });
        else UI.aviso('No se guardó: ' + ((err && err.message) || 'intenta otra vez'), 'error');
      }).then(limpiar, limpiar);
    });
    inp.click();
  }

  /* ---------- Panel: ver el comprobante (cada apertura queda en la bitácora del servidor) ---------- */
  function ver(pedido, n) {
    estilos();
    var sub = (pedido.numero || '') + (Number(pedido.total) > 0 ? (pedido.numero ? ' · ' : '') + UI.dinero(pedido.total) : '');
    return UI.ventana({
      ico: 'recibo', clase: 'ventana-visor', titulo: 'Comprobante', texto: sub,
      html: '<div class="cmp-visor" data-cmp-visor><span class="ayuda">Cargando el comprobante…</span></div>',
      alAbrir: function (v) {
        var caja = v.querySelector('[data-cmp-visor]');
        function cargar(i) {
          caja.innerHTML = '<span class="ayuda">Cargando el comprobante…</span>';
          DATOS.pedir('comprobanteVer', { id: pedido.id, n: i }).then(function (r) {
            var pdf = /^data:application\/pdf/.test(r.imagen);
            /* 3.1.82: una sola barra ordenada (iconos + texto, mismo alto), una sola zona con scroll (la foto se ajusta y se arrastra),
               pie siempre visible. El archivo nunca sale de la sesión: solo se descarga si el dueño toca «Descargar». */
            var barra = '<div class="cmp-barra" role="toolbar" aria-label="Herramientas de la foto">' +
              '<button type="button" data-z="-" aria-label="Alejar">' + UI.ico('menos') + '</button>' +
              '<button type="button" class="cmp-zn" data-zn aria-live="polite" aria-label="Volver al tamaño de la ventana" title="Ajustar">100%</button>' +
              '<button type="button" data-z="+" aria-label="Acercar">' + UI.ico('mas') + '</button>' +
              '<button type="button" data-rot aria-label="Girar la foto">' + UI.ico('girar') + '<span>Girar</span></button>' +
              '<button type="button" data-full aria-label="Pantalla completa">' + UI.ico('pantalla') + '<span data-fulltxt>Pantalla</span></button>' +
              '<a class="cmp-desc" href="' + r.imagen + '" download="comprobante-' + esc(r.numero) + '.jpg" aria-label="Descargar el comprobante">' + UI.ico('descargar') + '<span>Descargar</span></a></div>';
            caja.innerHTML = (pdf ? '<a class="btn" target="_blank" rel="noopener" href="' + r.imagen + '">Abrir el PDF</a>' : barra + '<input type="range" class="cmp-rango" data-rango min="100" max="400" step="5" value="100" aria-label="Acercar o alejar la foto"><div class="cmp-marco" data-marco><img src="' + r.imagen + '" alt="Comprobante del pedido ' + esc(r.numero) + '" draggable="false"></div>') +
              '<div class="cmp-pie">' + (r.total > 1 ? 'Foto ' + (r.n + 1) + ' de ' + r.total + ' · ' : '') + (r.subido ? 'Subido el ' + esc(UI.fechaHora(r.subido)) : '') + (r.subio ? ' por ' + esc(r.subio) : '') + (r.ref ? '<br>Referencia: <b>' + esc(r.ref) + '</b>' : '') + '</div>' +
              (r.total > 1 ? '<div class="cmp-nav">' + (r.n > 0 ? '<button class="btn borde chico" type="button" data-cmp-ant>◀ Anterior</button>' : '') + (r.n < r.total - 1 ? '<button class="btn borde chico" type="button" data-cmp-sig>Siguiente ▶</button>' : '') + '</div>' : '');
            var im = caja.querySelector('[data-marco] img');
            if (im) {
              var zoom = 1, giro = 0, zn = caja.querySelector('[data-zn]'), full = caja.querySelector('[data-full]'), marco = caja.querySelector('[data-marco]'), ft = caja.querySelector('[data-fulltxt]');
              /* 3.1.83: a 100 % la foto se AJUSTA entera al marco con su proporción original (object-fit: contain, por CSS).
                 3.1.84: el zoom es FINO y relativo a ese tamaño ajustado (10 % en 10 %, barrita, rueda, pellizco, doble clic) y se centra
                 en el punto que se mira: cw/ch = tamaño de la foto ajustada; con zoom z la foto mide z·cw de ancho (así 110 % se ve apenas más grande). */
              var rango = caja.querySelector('[data-rango]');
              var ajustada = function () { var W = marco.clientWidth, H = marco.clientHeight, rr = (im.naturalWidth && im.naturalHeight) ? im.naturalWidth / im.naturalHeight : 1, cw = Math.min(W, H * rr); return { W: W, H: H, r: rr, cw: cw, ch: cw / rr }; };
              var aplicar = function () {
                var ajuste = zoom <= 1, tr = '', f = ajustada();
                marco.classList.toggle('cmp-ajuste', ajuste);
                if (ajuste) {
                  im.style.width = ''; im.style.maxWidth = '';
                  if (giro) {
                    var q = 1;
                    if (giro % 180 && im.naturalWidth && f.W) q = Math.min(f.W / f.ch, f.H / f.cw);
                    tr = 'rotate(' + giro + 'deg)' + (q !== 1 ? ' scale(' + q + ')' : '');
                  }
                } else { im.style.width = Math.round(zoom * f.cw) + 'px'; im.style.maxWidth = 'none'; if (giro) tr = 'rotate(' + giro + 'deg)'; }
                im.style.transform = tr; zn.textContent = Math.round(zoom * 100) + '%'; if (rango) rango.value = String(Math.round(zoom * 100));
              };
              /* cambia el zoom y deja bajo el cursor (o el centro) el mismo punto de la foto */
              var poner = function (z, cx, cy) {
                z = Math.max(1, Math.min(4, Math.round(z * 100) / 100));
                if (z === zoom) return;
                var mr = marco.getBoundingClientRect(), f = ajustada(), px = (cx === undefined ? mr.left + mr.width / 2 : cx), py = (cy === undefined ? mr.top + mr.height / 2 : cy), fx = 0.5, fy = 0.5;
                if (!giro) {
                  var iw, ih, il, it;
                  if (zoom <= 1) { iw = f.cw; ih = f.ch; il = mr.left + (f.W - f.cw) / 2; it = mr.top + (f.H - f.ch) / 2; }
                  else { var ir = im.getBoundingClientRect(); iw = ir.width; ih = ir.height; il = ir.left; it = ir.top; }
                  fx = Math.max(0, Math.min(1, (px - il) / iw)); fy = Math.max(0, Math.min(1, (py - it) / ih));
                }
                zoom = z; aplicar();
                if (zoom > 1) {
                  var wN = zoom * f.cw, hN = wN / f.r;
                  marco.scrollLeft = wN > f.W ? fx * wN - (px - mr.left) : 0;
                  marco.scrollTop = hN > f.H ? fy * hN - (py - mr.top) : 0;
                } else { marco.scrollLeft = 0; marco.scrollTop = 0; }
              };
              im.addEventListener('load', function () { aplicar(); });
              Array.prototype.forEach.call(caja.querySelectorAll('[data-z]'), function (b) { b.onclick = function () { poner(zoom + (b.getAttribute('data-z') === '+' ? 0.1 : -0.1)); }; });
              if (rango) rango.addEventListener('input', function () { poner(Number(rango.value) / 100); });
              zn.onclick = function () { giro = 0; if (zoom === 1) aplicar(); else poner(1); marco.scrollLeft = 0; marco.scrollTop = 0; };
              caja.querySelector('[data-rot]').onclick = function () { giro = (giro + 90) % 360; aplicar(); };
              full.onclick = function () { var on = !caja.classList.contains('cmp-full'); caja.classList.toggle('cmp-full', on); if (ft) ft.textContent = on ? 'Salir' : 'Pantalla'; full.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa'); setTimeout(aplicar, 0); };
              /* rueda del mouse: acerca/aleja de a poco donde está el cursor */
              marco.addEventListener('wheel', function (e) { e.preventDefault(); poner(zoom + (e.deltaY < 0 ? 1 : -1) * Math.min(0.25, Math.max(0.05, Math.abs(e.deltaY) / 800)), e.clientX, e.clientY); }, { passive: false });
              /* doble clic / doble toque: acerca a 200 % donde se toca; otro doble clic vuelve a ajustar */
              im.addEventListener('dblclick', function (e) { if (zoom === 1) poner(2, e.clientX, e.clientY); else poner(1); });
              /* pellizco con dos dedos */
              var pz = null, dist = function (t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); };
              marco.addEventListener('touchstart', function (e) { if (e.touches.length === 2) pz = { d: dist(e.touches), z: zoom }; }, { passive: true });
              marco.addEventListener('touchmove', function (e) { if (pz && e.touches.length === 2) { e.preventDefault(); poner(pz.z * dist(e.touches) / pz.d, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); } }, { passive: false });
              marco.addEventListener('touchend', function (e) { if (e.touches.length < 2) pz = null; }, { passive: true });
              window.addEventListener('resize', function () { if (document.contains(im)) aplicar(); });
              /* arrastrar para mover la foto cuando está acercada (con un dedo el navegador ya la mueve) */
              var arr = null;
              marco.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch' || zoom <= 1) return; arr = { x: e.clientX, y: e.clientY, l: marco.scrollLeft, t: marco.scrollTop }; marco.classList.add('arrastrando'); try { marco.setPointerCapture(e.pointerId); } catch (x) {} });
              marco.addEventListener('pointermove', function (e) { if (!arr) return; marco.scrollLeft = arr.l - (e.clientX - arr.x); marco.scrollTop = arr.t - (e.clientY - arr.y); });
              var soltar = function () { arr = null; marco.classList.remove('arrastrando'); };
              marco.addEventListener('pointerup', soltar); marco.addEventListener('pointercancel', soltar);
              aplicar();
            }
            var a = caja.querySelector('[data-cmp-ant]'), s = caja.querySelector('[data-cmp-sig]');
            if (a) a.onclick = function () { cargar(r.n - 1); }; if (s) s.onclick = function () { cargar(r.n + 1); };
          }).catch(function (e) { caja.innerHTML = '<span class="ayuda">' + UI.ico('alerta', 16) + ' ' + esc(e.message) + '</span>'; });
        }
        cargar(n === undefined ? undefined : n);
      },
      botones: [{ texto: 'Cerrar', valor: null, clase: 'secundario' }]
    });
  }

  global.COMPROBANTE = { LIM: LIM, preparar: preparar, avisoHtml: avisoHtml, tarjeta: tarjeta, enlazar: enlazar, subirDesdePanel: subirDesdePanel, ver: ver, ocupado: ocupado, mb: mb };
})(window);
