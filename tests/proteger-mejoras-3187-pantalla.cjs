'use strict';
// 3.1.87 (pantalla): iconos de línea en cliente, motorizado y caja. Solo CSS, textos y pantalla; el script (Codigo.gs) NO cambia.
// Se revierten estos bloques exactos y cada archivo queda IDÉNTICO al de main 9f6c681 (pantalla 3.1.86); después sigue la cadena.
const assert=require('node:assert/strict');
const BLOQUES={
 ".github/workflows/antirregresion.yml": [
  [
   "\n      - name: Lote premium 3.1.86 (barra de avance, cuadros con pie fijo, iconos de línea)\n        run: node tests/navegador-premium-3186.cjs\n\n      - name: Lote 3.1.87 (iconos de línea en cliente, motorizado y caja)\n        run: node tests/navegador-iconos-3187.cjs\n\n      - name: Mejoras 3.1.81 (sugeridos, plegado, visor, panel)\n        run: node tests/navegador-mejoras-3181.cjs\n",
   "\n      - name: Lote premium 3.1.86 (barra de avance, cuadros con pie fijo, iconos de línea)\n        run: node tests/navegador-premium-3186.cjs\n\n      - name: Mejoras 3.1.81 (sugeridos, plegado, visor, panel)\n        run: node tests/navegador-mejoras-3181.cjs\n"
  ]
 ],
 "css/modulos.css": [
  [
   "/* #83 respeta movimiento reducido */\n@media (prefers-reduced-motion: reduce) { .progreso-global .pg-barra i { transition: none !important; } }\n/* <<< 3.1.86 */\n\n/* >>> 3.1.87 premium cliente, motorizado y caja */\n.ico-e{display:inline-flex;align-items:center;justify-content:center;vertical-align:-.2em;line-height:1;margin-inline:0 .15em}\n.ico-e .ico{width:min(1.15em,22px);height:min(1.15em,22px);flex:none}\nspan.ico-e{display:inline-flex!important;flex:0 0 auto!important;width:auto;min-width:0;font-weight:inherit}\nbutton .ico-e,.btn .ico-e,a.btn .ico-e{margin-inline:0 .3em}\n/* <<< 3.1.87 */\n",
   "/* #83 respeta movimiento reducido */\n@media (prefers-reduced-motion: reduce) { .progreso-global .pg-barra i { transition: none !important; } }\n/* <<< 3.1.86 */\n"
  ]
 ],
 "instalar.html": [
  [
   "    @media (max-width:340px) { .ins-qrs { grid-template-columns:1fr; } }\n  </style>\n</head>\n<body data-sin-iconos>\n  <main class=\"ins\">\n    <div class=\"ins-cuerpo\">\n      <header class=\"ins-cab\">\n",
   "    @media (max-width:340px) { .ins-qrs { grid-template-columns:1fr; } }\n  </style>\n</head>\n<body>\n  <main class=\"ins\">\n    <div class=\"ins-cuerpo\">\n      <header class=\"ins-cab\">\n"
  ]
 ],
 "js/config.js": [
  [
   "    origenNegocio: negocio.url ? negocio.origen : (negocio.unica ? 'falta-enlace' : 'fijo'),\n    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.87',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000\n  });\n",
   "    origenNegocio: negocio.url ? negocio.origen : (negocio.unica ? 'falta-enlace' : 'fijo'),\n    pantallaUnica: !!negocio.unica, // este sitio es la pantalla única (recuerda el negocio en el teléfono)\n    memoria: negocio.url && negocio.url !== String(URL_SCRIPT).trim() ? '__' + String(negocio.url).replace(/^.*\\/s\\//, '').slice(0, 16) : '', // sesión aparte por negocio\n    versionPantalla: '3.1.86',\n    versionScriptMinima: 30129, versionScriptEsperadaNum: 30148, // compatibilidad comercial; GPS por lote requiere 30132\n    tiempoEsperaMs: 25000\n  });\n"
  ]
 ],
 "js/ui.js": [
  [
   "\n  /* 3.1.82 · UN SOLO ESTILO DE ICONOS (línea, hereda el color). Reemplaza emojis sueltos en el panel y en las ventanas. */\n  var ICONOS = {\n    banco: '<path d=\"M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18\"/>',\n    numeros: '<path d=\"M9 4 7 20M17 4l-2 16M4 9h16M3.5 15h16\"/>',\n    clip: '<path d=\"m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L14 7\"/>',\n    etiqueta: '<path d=\"M3 12V4h8l10 10-8 8z\"/><circle cx=\"7.5\" cy=\"8.5\" r=\"1.2\"/>',\n    bombilla: '<path d=\"M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z\"/>',\n    mapa: '<path d=\"M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14\"/>',\n    regalo: '<path d=\"M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2 0-4-.5-4-2.3C8 3.3 9.2 3 10 3c1.6 0 2 2.2 2 4zM12 7c2 0 4-.5 4-2.3C16 3.3 14.800 3 14 3c-1.600 0-2 2.200-2 4z\"/>',\n    lapiz: '<path d=\"M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16z\"/><path d=\"m13.500 6.500 4 4\"/>',\n    luna: '<path d=\"M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z\"/>',\n    rayo: '<path d=\"M13 3 5 13.500h6L10 21l8-10.500h-6z\"/>',\n    llama: '<path d=\"M12 21c-3.500 0-6-2.400-6-5.800 0-2.600 1.600-4.200 3-5.700 1-1.100 1.600-2.400 1.400-4.500 2.900 1.200 5.100 3.700 5.300 6.400.8-.6 1.200-1.500 1.300-2.500 1.600 1.500 2 3.300 2 4.800 0 3.200-3 7.300-7 7.300z\"/>',\n    cerrar: '<path d=\"M6 6l12 12M18 6 6 18\"/>',\n    estrella: '<path d=\"m12 3 2.700 5.600 6.100.8-4.500 4.200 1.100 6-5.400-3-5.400 3 1.100-6L3.200 9.400l6.100-.8z\"/>',\n    alerta: '<path d=\"M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z\"/><path d=\"M12 9v4M12 17h.01\"/>',\n    reloj: '<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>',\n    check: '<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m8 12 3 3 5-6\"/>',\n",
   "\n  /* 3.1.82 · UN SOLO ESTILO DE ICONOS (línea, hereda el color). Reemplaza emojis sueltos en el panel y en las ventanas. */\n  var ICONOS = {\n    alerta: '<path d=\"M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z\"/><path d=\"M12 9v4M12 17h.01\"/>',\n    reloj: '<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>',\n    check: '<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m8 12 3 3 5-6\"/>',\n"
  ],
  [
   "    return o;\n  };\n\n\n  /* 3.1.87: iconos de línea también en cliente, motorizado y caja.\n   * Cambia, ya pintado, el emoji de los textos por su icono de línea (lo demás queda igual).\n   * No toca campos, mensajes de WhatsApp ni textos que se envían: solo lo que se ve en pantalla. */\n  var EXTRA = { '📋': 'pegar', '💬': 'chat', '🍽': 'platos', '✓': 'check', '✕': 'cerrar', '⏳': 'reloj', '🕒': 'reloj', '⏰': 'reloj', '⏱': 'reloj', '🔢': 'numeros',\n    '🔁': 'girar', '📎': 'clip', '💾': 'descargar', '🏷': 'etiqueta', '💡': 'bombilla', '🗺': 'mapa', '🎁': 'regalo', '✏': 'lapiz', '🌙': 'luna', '⚡': 'rayo',\n    '🔥': 'llama', '📞': 'telefono', '📸': 'camara', '🏦': 'banco', '📲': 'telefono', '⭐': 'estrella' };\n  var MAPA_ICO = {}, k0;\n  for (k0 in EMOJI_A_ICONO) MAPA_ICO[k0] = EMOJI_A_ICONO[k0];\n  for (k0 in EXTRA) MAPA_ICO[k0] = EXTRA[k0];\n  MAPA_ICO['🏦'] = 'banco'; MAPA_ICO['📲'] = 'telefono';\n  var RE_EMO = new RegExp('(' + Object.keys(MAPA_ICO).map(function (e) { return e.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&'); }).join('|') + ')\\uFE0F?', 'g');\n  var SALTAR = /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|SELECT|TITLE|SVG|NOSCRIPT|CODE|PRE)$/;\n  function iconizarNodo(t) {\n    var v = t.nodeValue;\n    if (!v || v.length > 2000) return;\n    RE_EMO.lastIndex = 0;\n    if (!RE_EMO.test(v)) return;\n    var p = t.parentNode;\n    if (!p || SALTAR.test(p.nodeName) || (p.closest && p.closest('[data-sin-iconos],[contenteditable=\"true\"]'))) return;\n    var frag = document.createDocumentFragment(), ult = 0, m;\n    RE_EMO.lastIndex = 0;\n    while ((m = RE_EMO.exec(v))) {\n      if (m.index > ult) frag.appendChild(document.createTextNode(v.slice(ult, m.index)));\n      var sp = document.createElement('span');\n      sp.className = 'ico-e'; sp.setAttribute('aria-hidden', 'true');\n      sp.innerHTML = UI.ico(MAPA_ICO[m[1]], 18);\n      frag.appendChild(sp);\n      ult = m.index + m[0].length;\n    }\n    if (ult < v.length) frag.appendChild(document.createTextNode(v.slice(ult)));\n    p.replaceChild(frag, t);\n  }\n  UI.iconizar = function (raiz) {\n    raiz = raiz || document.body;\n    if (!raiz) return;\n    if (raiz.nodeType === 3) { iconizarNodo(raiz); return; }\n    if (raiz.nodeType !== 1 || SALTAR.test(raiz.nodeName)) return;\n    var w = document.createTreeWalker(raiz, 4, null), lista = [], n;\n    while ((n = w.nextNode())) lista.push(n);\n    lista.forEach(iconizarNodo);\n  };\n  (function () {\n    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;\n    var pend = false, cola = [];\n    function vaciar() { pend = false; var c = cola; cola = []; c.forEach(function (n) { if (n.isConnected) UI.iconizar(n); }); }\n    function iniciar() {\n      if (!document.body) return;\n      UI.iconizar(document.body);\n      new MutationObserver(function (ms) {\n        ms.forEach(function (m) {\n          if (m.type === 'characterData') cola.push(m.target);\n          else m.addedNodes.forEach(function (n) { if (n.nodeType === 1 || n.nodeType === 3) cola.push(n); });\n        });\n        if (cola.length && !pend) { pend = true; (global.requestAnimationFrame || setTimeout)(vaciar); }\n      }).observe(document.body, { childList: true, subtree: true, characterData: true });\n    }\n    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();\n  })();\n\n  global.UI = UI;\n})(window);\n",
   "    return o;\n  };\n\n  global.UI = UI;\n})(window);\n"
  ]
 ],
 "sw.js": [
  [
   " * - Nunca guarda datos del negocio: los pedidos van siempre al servidor.\n * ============================================================\n */\nvar VERSION = 'app-3.1.102-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;\n\n",
   " * - Nunca guarda datos del negocio: los pedidos van siempre al servidor.\n * ============================================================\n */\nvar VERSION = 'app-3.1.101-premium';\nvar FOTOS = 'fotos-1';      // 3.1: fotos de platos (sobrevive a las actualizaciones)\nvar MAX_FOTOS = 150;\n\n"
  ]
 ]
};
module.exports.NUEVOS=[];
module.exports.BLOQUES=BLOQUES;
module.exports.revertir=function(archivo,contenido){
 if(!BLOQUES[archivo])return require('./proteger-mejoras-3186-pantalla.cjs').revertir(archivo,contenido);
 let t=Buffer.isBuffer(contenido)?contenido.toString('utf8'):contenido;
 for(const [nuevo,viejo] of BLOQUES[archivo]){assert.equal(t.split(nuevo).length-1,1,archivo+': bloque 3.1.87 esperado una sola vez');t=t.replace(nuevo,()=>viejo);}
 return require('./proteger-mejoras-3186-pantalla.cjs').revertir(archivo,Buffer.isBuffer(contenido)?Buffer.from(t,'utf8'):t); // cadena: ahora 3.1.86 → 3.1.85
};
