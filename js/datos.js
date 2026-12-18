/**
 * ============================================================
 * DATOS — la ÚNICA puerta entre la pantalla y la base de datos.
 * Hoy habla con Google Apps Script + Sheets. Si un cliente crece,
 * se cambia SOLO este archivo (Firebase/Supabase) y el resto queda igual.
 *
 * Reglas (lecciones de AUROSANAX):
 * - Nunca no-cors: siempre se lee la respuesta real del servidor.
 * - Lecturas: máx. 2 reintentos con espera. Guardados: sin reintento
 *   automático (evita duplicados); si falla, se avisa con el motivo.
 * - Si el script es más viejo que la pantalla: no se guarda nada.
 * - Memoria local en UN solo lugar, se limpia al cerrar sesión.
 * ============================================================
 */
(function (global) {
  'use strict';

  /* ---------- Memoria local: una sola clave ---------- */
  var perfil = /\/pedir(\.html)?\/?$/.test(global.location.pathname) ? 'cliente' : /\/driver(\.html)?\/?$/.test(global.location.pathname) ? 'driver' : 'admin'; /* 3.1.60: también sin .html (Cloudflare redirige /pedir.html a /pedir) */
  if (perfil === 'admin' && /\/caja(\.html)?\/?$/.test(global.location.pathname)) perfil = 'caja'; /* 3.1.68: la app Caja guarda su propia sesión, separada de la del administrador */
  var CLAVE_MEMORIA = perfil === 'admin' ? 'app_memoria_v1' : 'mipedido_'+perfil+'_v2';
  if(perfil==='cliente') { try { if(!global.localStorage.getItem(CLAVE_MEMORIA)){var anterior=JSON.parse(global.localStorage.getItem('app_memoria_v1')||'{}');var copia={};Object.keys(anterior).filter(function(k){return /^(mis_pedidos|ultimo_carrito|tema)$/.test(k);}).forEach(function(k){copia[k]=anterior[k];});global.localStorage.setItem(CLAVE_MEMORIA,JSON.stringify(copia));} }catch(e){} }
  if (global.APP_CONFIG && global.APP_CONFIG.memoria) CLAVE_MEMORIA += global.APP_CONFIG.memoria; /* 3.1.75: negocio del enlace = sesión aparte (no toca la del negocio de siempre) */
  var MEMORIA = {
    _todo: function () {
      try { return JSON.parse(global.localStorage.getItem(CLAVE_MEMORIA) || '{}') || {}; } catch (e) { return {}; }
    },
    leer: function (k) { return this._todo()[k]; },
    guardar: function (k, v) {
      var t = this._todo(); t[k] = v;
      try { global.localStorage.setItem(CLAVE_MEMORIA, JSON.stringify(t)); } catch (e) { /* modo privado: se sigue sin memoria */ }
    },
    /* Al cerrar sesión: se borra todo menos las preferencias del equipo (tema claro/oscuro, sonido/voz/volumen y la lista de compras).
       3.1.61: la voz configurada queda hasta que la persona la cambie. */
    limpiarSesion: function () {
      var conservar = ['tema', 'sonido_pedidos', 'modo_avisos', 'volumen_voz', 'cliente_modo_avisos', 'cliente_volumen_voz', 'compras_factor'], previo = this._todo(), guardado = {};
      conservar.forEach(function (k) { if (previo[k] !== undefined && previo[k] !== null && previo[k] !== '') guardado[k] = previo[k]; });
      try { global.localStorage.removeItem(CLAVE_MEMORIA); } catch (e) {}
      Object.keys(guardado).forEach(function (k) { MEMORIA.guardar(k, guardado[k]); });
    }
  };
  global.APP_MEMORIA = MEMORIA;

  function dispositivo() {
    var ua = global.navigator.userAgent || '';
    var tipo = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android' : 'Tableta Android') : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Otro';
    var instalada = (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) || global.navigator.standalone === true;
    return tipo + (instalada ? ' · app' : ' · navegador');
  }

  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* Error con mensaje claro para la persona. */
  function ErrorApp(mensaje, codigo) {
    var e = new Error(mensaje);
    e.codigo = codigo || 'ERROR';
    return e;
  }

  var scriptViejo = false;

  async function llamar(cuerpo) {
    var cfg = global.APP_CONFIG;
    if (!cfg || !cfg.configurada) throw ErrorApp('Esta instalación aún no tiene configurada la dirección del servidor.', 'SIN_CONFIG');
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, cfg.tiempoEsperaMs);
    var resp;
    try {
      resp = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // sin preflight; respuesta legible
        body: JSON.stringify(cuerpo),
        signal: ctl.signal,
        redirect: 'follow',
        cache: 'no-store'
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw ErrorApp('La conexión tardó demasiado.', 'TIEMPO');
      throw ErrorApp('Sin conexión con el servidor. Revise su internet.', 'RED');
    } finally {
      clearTimeout(t);
    }
    if (!resp.ok) throw ErrorApp('El servidor respondió con un error (' + resp.status + ').', 'HTTP');
    var json;
    try { json = await resp.json(); } catch (e) { throw ErrorApp('Respuesta no válida del servidor.', 'RESPUESTA'); }
    if (typeof json.version_num === 'number') scriptViejo = json.version_num < cfg.versionScriptMinima;
    /* >>> 3.1.79 versión del script para la línea «Pantalla · Cloud» */
    if (typeof json.version_num === 'number' && typeof window !== 'undefined' && window.APP && (window.APP.nube || {}).num !== json.version_num) {
      window.APP.nube = { num: json.version_num, version: String(json.version || '') };
      try { document.dispatchEvent(new CustomEvent('mp-nube')); } catch (e) { /* sin navegador */ }
    }
    /* <<< 3.1.79 */
    return json;
  }

  /**
   * DATOS.pedir(accion, data, { guardar: true|false })
   * Devuelve data si ok; si no, lanza Error con mensaje claro y .codigo.
   */
  var operacionesActivas = 0;
  async function pedir(accion, data, opciones) {
    operacionesActivas++;
    try { return await pedirInterno(accion,data,opciones); } finally { operacionesActivas--; }
  }
  async function pedirInterno(accion, data, opciones) {
    opciones = opciones || {};
    var guardar = !!opciones.guardar;
    if (guardar && scriptViejo) {
      throw ErrorApp('El sistema se está actualizando. No se guardó nada; intente en unos minutos.', 'ACTUALIZANDO');
    }
    var cuerpo = { accion: accion, data: data || {}, token: perfil === 'cliente' ? '' : (MEMORIA.leer('token') || ''), dispositivo: dispositivo() };
    var intentos = guardar || opciones.sinReintento ? 1 : 3;
    var ultimo;
    for (var i = 0; i < intentos; i++) {
      try {
        var r = await llamar(cuerpo);
        if (guardar && scriptViejo) throw ErrorApp('El sistema se está actualizando. Avise al dueño.', 'ACTUALIZANDO');
        if (r.ok) {
          if (global.APP_DEBUG) console.info('[datos]', accion, r.ms + ' ms (servidor)');
          return r.data || {};
        }
        var err = ErrorApp(r.error || 'No se pudo completar.', r.codigo || 'ERROR');
        if (err.codigo === 'SESION') {
          MEMORIA.limpiarSesion();
          global.dispatchEvent(new CustomEvent('app:sesion-terminada'));
        }
        throw err; // un error del servidor no se reintenta
      } catch (e) {
        ultimo = e;
        var deRed = e.codigo === 'RED' || e.codigo === 'TIEMPO' || e.codigo === 'HTTP';
        if (!deRed || i === intentos - 1) break;
        await esperar(900 * (i + 1));
      }
    }
    throw ultimo;
  }

  /* Estado público (sin sesión): instalado, nombre, colores. */
  async function estado() {
    return pedir('estado', {}, { guardar: false });
  }

  // Cada pantalla conserva su propio cursor. Una señal no sustituye la lectura autenticada.
  function crearVigiaSync() {
    var contexto = '', revision = '', ultima = 0, proximaSenal = 0, proximaCompleta = 0, ocupado = false;
    return async function (clave, cargar, intervalo, intervaloSinSenal) {
      if (ocupado) return false;
      if (clave !== contexto) { contexto = clave; revision = ''; ultima = 0; proximaSenal = 0; proximaCompleta = 0; }
      ocupado = true;
      try {
        var ahora = Date.now(), nueva = '';
        if (ahora >= proximaSenal) {
          try {
            var r = await pedir('syncRevision', {}, { sinReintento: true });
            nueva = typeof r.revision === 'string' && /^[a-zA-Z0-9-]{8,100}$/.test(r.revision) ? r.revision : '';
          } catch (e) { proximaSenal = Date.now() + (e.codigo === 'ACCION' ? 60000 : 10000); }
        }
        ahora = Date.now();
        var cambio = nueva && nueva !== revision;
        if (ahora < proximaCompleta || (!cambio && ultima && ahora - ultima < (nueva ? intervalo : (intervaloSinSenal || intervalo)))) return false;
        try {
          var ok = await cargar();
          if (ok !== true) { proximaCompleta = Date.now() + 6000; return false; }
          // Registrar la revisión ANTERIOR a la descarga: no perder cambios concurrentes.
          ultima = Date.now(); revision = nueva; proximaCompleta = 0;
          return true;
        } catch (e) { proximaCompleta = Date.now() + 6000; return false; }
      } finally { ocupado = false; }
    };
  }
  global.DATOS = {
    pedir: pedir,
    crearVigiaSync: crearVigiaSync,
    ocupado: function(){return operacionesActivas > 0;},
    estado: estado,
    scriptViejo: function () { return scriptViejo; }
  };
})(window);
