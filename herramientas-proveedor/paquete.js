/**
 * ============================================================
 * PAQUETE DE INSTALACIÓN — funciones puras (sin pantalla)
 * Sirven al generador del proveedor (generador-paquete.html) y a las
 * pruebas. No guardan ni envían nada: todo ocurre en el navegador.
 *
 *  - validarExec: acepta solo una dirección /exec de Apps Script.
 *  - prepararConfig: cambia SOLO la línea URL_SCRIPT de js/config.js.
 *  - buscarFuga: avisa si la dirección del negocio original aparece
 *    en otro archivo del paquete (nunca debe pasar).
 *  - crearZip: arma un .zip simple (sin compresión) con CRC32.
 * ============================================================
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.PAQUETE = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PATRON_EXEC = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
  var LINEA_URL = /^(\s*var\s+URL_SCRIPT\s*=\s*)'[^']*'(\s*;)(.*)$/m;

  function validarExec(texto) {
    var t = String(texto || '').trim();
    try {
      var u = new URL(t);
      if (u.protocol === 'https:' && u.hostname === 'script.google.com' && !u.search && !u.hash && PATRON_EXEC.test(t)) return t;
    } catch (e) { /* no es una dirección */ }
    return '';
  }

  function leerUrlConfig(textoConfig) {
    var m = LINEA_URL.exec(String(textoConfig || ''));
    if (!m) return null;
    var c = /'([^']*)'/.exec(m[0]);
    return c ? c[1] : '';
  }

  function prepararConfig(textoConfig, exec) {
    var url = validarExec(exec);
    if (!url) throw new Error('La dirección debe ser la /exec de Apps Script (https://script.google.com/macros/s/…/exec).');
    var texto = String(textoConfig || '');
    var cuantas = (texto.match(new RegExp(LINEA_URL.source, 'gm')) || []).length;
    if (cuantas !== 1) throw new Error('js/config.js no tiene exactamente una línea URL_SCRIPT. No se genera el paquete.');
    var original = leerUrlConfig(texto);
    var nuevo = texto.replace(LINEA_URL, function (_t, antes, despues) {
      return antes + "'" + url + "'" + despues + ' // Conexión propia de este negocio.';
    });
    return { texto: nuevo, original: original || '', url: url };
  }

  function aBytes(texto) {
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(texto) : Buffer.from(texto, 'utf8');
  }

  function aTexto(bytes) {
    return typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8').decode(bytes) : Buffer.from(bytes).toString('utf8');
  }

  /* Revisa todos los archivos de texto del paquete (menos js/config.js ya reescrito). */
  function buscarFuga(entradas, urlOriginal) {
    var idOriginal = (/\/macros\/s\/([A-Za-z0-9_-]{20,})\//.exec(String(urlOriginal || '')) || [])[1];
    if (!idOriginal) return [];
    return entradas.filter(function (e) {
      if (!/\.(html|js|json|css|svg|txt|md|gs)$/i.test(e.ruta)) return false;
      return aTexto(e.bytes).indexOf(idOriginal) >= 0;
    }).map(function (e) { return e.ruta; });
  }

  var TABLA = null;
  function crc32(bytes) {
    if (!TABLA) {
      TABLA = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        TABLA[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = TABLA[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function fechaDos(fecha) {
    var d = fecha || new Date();
    var hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dia = (Math.max(d.getFullYear() - 1980, 0) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { hora: hora & 0xFFFF, dia: dia & 0xFFFF };
  }

  /* entradas: [{ ruta: 'js/app.js', bytes: Uint8Array }] → Uint8Array del .zip */
  function crearZip(entradas, fecha) {
    var f = fechaDos(fecha), trozos = [], central = [], desplazamiento = 0;
    function u16(n) { return [n & 0xFF, (n >>> 8) & 0xFF]; }
    function u32(n) { return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; }
    entradas.forEach(function (e) {
      var nombre = aBytes(e.ruta), datos = e.bytes, crc = crc32(datos);
      var local = [0x50, 0x4B, 0x03, 0x04].concat(u16(20), u16(0x0800), u16(0), u16(f.hora), u16(f.dia), u32(crc), u32(datos.length), u32(datos.length), u16(nombre.length), u16(0));
      trozos.push(Uint8Array.from(local), nombre, datos);
      var ficha = [0x50, 0x4B, 0x01, 0x02].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(f.hora), u16(f.dia), u32(crc), u32(datos.length), u32(datos.length), u16(nombre.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(desplazamiento));
      central.push(Uint8Array.from(ficha), nombre);
      desplazamiento += local.length + nombre.length + datos.length;
    });
    var tamCentral = central.reduce(function (s, p) { return s + p.length; }, 0);
    var fin = [0x50, 0x4B, 0x05, 0x06].concat(u16(0), u16(0), u16(entradas.length), u16(entradas.length), u32(tamCentral), u32(desplazamiento), u16(0));
    var todo = trozos.concat(central, [Uint8Array.from(fin)]);
    var total = todo.reduce(function (s, p) { return s + p.length; }, 0), salida = new Uint8Array(total), pos = 0;
    todo.forEach(function (p) { salida.set(p, pos); pos += p.length; });
    return salida;
  }

  /* Las carpetas que hay que subir arrastrándolas (de la lista del paquete). */
  function carpetasDe(archivos) {
    var vistas = {};
    (archivos || []).forEach(function (a) { var i = a.indexOf('/'); if (i > 0) vistas[a.slice(0, i)] = true; });
    return Object.keys(vistas).sort();
  }

  /* archivos: lista del sitio (paquete-archivos.json). Se suben los del sitio + este LEEME. */
  function leemeInstalacion(negocio, version, archivos) {
    var lista = archivos || [];
    var carpetas = carpetasDe(lista);
    var total = lista.length ? lista.length + 1 : 0;
    return [
      'MiPedido — paquete de instalación' + (negocio ? ' · ' + negocio : ''),
      'Versión de pantalla: ' + (version || ''),
      '',
      'ESTE PAQUETE YA TRAE LA DIRECCIÓN DEL NEGOCIO. No hay que editar ningún archivo.',
      '',
      '1. Descomprima este .zip.',
      '2. Suba al alojamiento todo lo que hay aquí, MENOS la carpeta «script».',
      '   GitHub: Add file > Upload files y ARRASTRE las carpetas ' + carpetas.join(', ') + ' y los archivos sueltos.',
      '   No use «choose your files»: así se pierden las carpetas y la página sale en blanco.',
      '   Cloudflare Pages: arrastre la carpeta descomprimida completa.',
      total ? '3. Compruebe: el sitio debe quedar con ' + total + ' archivos (lista al final).' : '3. Compruebe que se subieron todas las carpetas.',
      '4. Abra el sitio > «Abrir el instalador» > revise el diagnóstico > nombre del negocio, dueño, usuario y clave.',
      '',
      'La carpeta «script» trae el código del servidor (Codigo.gs) vigente. Es el que se pega en el Apps Script de la hoja de ESTE negocio.',
      'Cada negocio debe tener su propia hoja de Google y su propio script publicado (acceso: «Cualquiera»).',
      '',
      lista.length ? 'ARCHIVOS QUE DEBEN QUEDAR EN EL SITIO (' + total + '):' : '',
      lista.length ? lista.concat(['LEEME-INSTALACION.txt']).map(function (a) { return '  - ' + a; }).join('\n') : ''
    ].join('\n').replace(/\n+$/, '') + '\n';
  }

  /* Pone un nombre de caché nuevo en sw.js para que los teléfonos que ya usan la app
     dejen su copia vieja y bajen la nueva (sobre todo js/config.js). Solo cambia esa línea. */
  var LINEA_SW = /^(\s*var\s+VERSION\s*=\s*)'(app-[A-Za-z0-9._-]+?)(?:-p\d{12})?'(\s*;.*)$/m;
  function marcarSW(textoSW, fecha) {
    var texto = String(textoSW || '');
    var cuantas = (texto.match(new RegExp(LINEA_SW.source, 'gm')) || []).length;
    if (cuantas !== 1) throw new Error('sw.js no tiene exactamente una línea VERSION. No se genera el paquete.');
    var d = fecha || new Date();
    var dos = function (n) { return (n < 10 ? '0' : '') + n; };
    var marca = '-p' + d.getFullYear() + dos(d.getMonth() + 1) + dos(d.getDate()) + dos(d.getHours()) + dos(d.getMinutes());
    var version = '';
    var nuevo = texto.replace(LINEA_SW, function (_t, antes, base, despues) {
      version = base + marca;
      return antes + "'" + version + "'" + despues;
    });
    return { texto: nuevo, version: version };
  }

  /* Lee la versión numérica de un Codigo.gs (APP_VERSION_NUM). */
  function versionScript(textoGs) {
    var m = /var\s+APP_VERSION_NUM\s*=\s*(\d+)/.exec(String(textoGs || ''));
    return m ? Number(m[1]) : 0;
  }

  /* Interpreta lo que devuelve la /exec al abrirla (accion estado).
     opciones: { vigente: número del script del paquete, minima: número mínimo de la pantalla }
     Devuelve { estado: 'ok' | 'aviso' | 'mal', texto, instalado, negocio }. */
  function revisarServidor(respuesta, opciones) {
    var o = opciones || {}, r = respuesta;
    var hojas = r && r.data && Array.isArray(r.data.hojas) ? r.data.hojas.map(function (h) { return h && h.nombre; }) : [];
    var esMiPedido = r && r.ok === true && typeof r.version_num === 'number' &&
      ['pedidos', 'motorizados', 'zonas_envio', 'configuracion'].every(function (n) { return hojas.indexOf(n) >= 0; });
    if (!esMiPedido) {
      return { estado: 'mal', instalado: false, negocio: '', texto: 'Esa dirección responde, pero NO es el script de este sistema (¿se pegó el de otro proyecto?). Pegue el Codigo.gs del paquete y publique de nuevo.' };
    }
    var instalado = !!r.data.instalado;
    var negocio = instalado && r.data.config ? String(r.data.config.negocio_nombre || '').trim() : '';
    var v = r.version ? ' ' + r.version : '';
    if (o.minima && r.version_num < o.minima) {
      return { estado: 'mal', instalado: instalado, negocio: negocio, texto: 'El script' + v + ' es demasiado viejo para esta pantalla. Pegue el Codigo.gs del paquete y publique una «Nueva versión».' };
    }
    if (o.vigente && r.version_num < o.vigente) {
      return { estado: 'aviso', instalado: instalado, negocio: negocio, texto: 'Responde el script' + v + ', pero hay uno más nuevo en el paquete. Conviene pegarlo y publicar una «Nueva versión».' + (instalado ? ' Ya instalado para «' + (negocio || 'sin nombre') + '».' : '') };
    }
    if (instalado) {
      return { estado: 'aviso', instalado: true, negocio: negocio, texto: 'Script' + v + ' correcto, pero YA está instalado para «' + (negocio || 'sin nombre') + '».' };
    }
    return { estado: 'ok', instalado: false, negocio: '', texto: 'Script' + v + ' correcto y sin instalar: listo para un negocio nuevo.' };
  }

  return { validarExec: validarExec, leerUrlConfig: leerUrlConfig, prepararConfig: prepararConfig, buscarFuga: buscarFuga, crearZip: crearZip, crc32: crc32, aBytes: aBytes, aTexto: aTexto, leemeInstalacion: leemeInstalacion, carpetasDe: carpetasDe, marcarSW: marcarSW, versionScript: versionScript, revisarServidor: revisarServidor };
});
