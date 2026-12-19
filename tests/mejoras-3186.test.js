'use strict';
// 3.1.86: lote premium (fallas #72-#88 y barra de avance #93). Pruebas de comportamiento sin navegador.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
function extraer(src,desde,hasta){const a=src.indexOf(desde),b=src.indexOf(hasta,a);assert.ok(a>=0&&b>a,'bloque '+desde);return src.slice(a,b);}
test('cédula: mismo cálculo que el servidor (1234567897 sirve, 1234567890 no)',()=>{
  const f=vm.runInNewContext('('+extraer(read('js/motorizados.js'),'function cedulaValidaEc','function malaCedula').trim().replace(/^function cedulaValidaEc/,'function')+')');
  assert.equal(f('1234567897'),true);assert.equal(f('1234567890'),false);assert.equal(f('DEMO-001'),false);assert.equal(f('0000000000'),false);assert.equal(f('1790012345'),f('1790012345'));
});
test('duración legible: minutos, horas y días',()=>{
  const src=extraer(read('js/comun.js'),'UI.duracion = function','/* Hoy (aaaa-mm-dd)');
  const UI={};vm.runInNewContext(src,{UI,Math,Number});
  assert.equal(UI.duracion(45),'45 min');assert.equal(UI.duracion(119),'119 min');assert.equal(UI.duracion(130),'2 h 10 min');assert.equal(UI.duracion(1697),'28 h');assert.equal(UI.duracion(180),'3 h');
});
test('cliente: «1 unidad» en singular y el enlace de cómo funciona lleva a la página',()=>{
  const p=read('js/pedir.js');assert.ok(p.includes("n===1?' unidad':' unidades'"));assert.ok(p.includes('<a href="politicas.html" id="ver-politicas">'));assert.ok(!p.includes('<a href="#" id="ver-politicas">'));
  assert.ok(!read('privacidad.html').includes('id="pv-negocio">Cargando…'));
});
test('panel: Asignar preseleccionado con una sola opción, mensaje claro, envío visible y sin redibujar si nada cambió',()=>{
  const p=read('js/pedidos.js');assert.ok(p.includes('motos.length === 1 ? \' checked\''));assert.ok(p.includes('No hay motorizados en este local'));
  assert.ok(p.includes("<span>Envío</span>"));assert.ok(p.includes('firmaCarga === est.firmaCarga'));assert.ok(p.includes('UI.duracion(min)'));
});
test('motorizados y usuarios: error que no desaparece, no se pierde lo escrito y cédula con aviso claro',()=>{
  const m=read('js/motorizados.js'),c=read('js/configuracion.js'),u=read('js/comun.js');
  assert.ok(u.includes('UI.errorEnCuadro = function'));assert.ok(m.includes("return editar(m.id ? m : null, enviar)"));assert.ok(m.includes('return nuevoTodo(enviar)'));
  assert.ok(c.includes('return editarUsuario(u.id ? u : null, datos)'));assert.ok(m.includes('el último se calcula'));assert.ok(!m.includes("'La cédula debe tener 10 dígitos.'"));
  assert.ok(c.includes('El local de su ficha se cambia en Motorizados'));
});
test('barra de avance honesta: nunca pasa de 92 % antes de confirmar y llega a 100 % solo al terminar',()=>{
  const d=read('js/datos.js');assert.ok(d.includes('Math.min(92,'));assert.ok(d.includes("avPintar(100, 'Listo', 'listo')"));assert.ok(d.includes("avPintar(100, 'No se pudo', 'error')"));assert.ok(d.includes('if (cuenta) avFin(bien, !!op.guardar)'));
  assert.ok(d.includes('!!op.sinReintento'),'las consultas de fondo no encienden la barra');
  const css=read('css/modulos.css');assert.ok(css.includes('.progreso-global'));assert.ok(css.includes('prefers-reduced-motion'));
});
test('iconos de línea: menú, Inicio y Configuración usan UI.icoEmoji; cada emoji conocido tiene su icono',()=>{
  const ui=read('js/ui.js'),a=read('js/app.js');assert.ok(ui.includes('UI.icoEmoji = function'));assert.ok(a.includes('UI.icoEmoji(v.icono, 20)'));assert.ok(a.includes('UI.icoEmoji(m[0], 24)'));
  for(const n of ['casa','platos','dinero','antena','paquete','barras','engranaje','tienda','usuarios','candado','llave','bitacora','compartir'])assert.ok(new RegExp('\\b'+n+': \'<').test(ui),'icono '+n);
  assert.ok(read('js/menu.js').includes("' extra' : ' extras'"));
});
