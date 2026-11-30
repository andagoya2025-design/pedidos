'use strict';
// 3.1.61: al cerrar sesión se conserva la configuración de sonido/voz/volumen y el tema; todo lo demás se borra.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function cargar(ruta,inicial){
  const almacen=Object.assign({},inicial||{});
  const ls={getItem:k=>(k in almacen?almacen[k]:null),setItem:(k,v)=>{almacen[k]=String(v);},removeItem:k=>{delete almacen[k];}};
  const g={location:{pathname:ruta,href:'https://x.test'+ruta,search:'',hash:''},localStorage:ls,console,setTimeout,clearTimeout,document:{addEventListener(){},getElementById(){return null;}},navigator:{}};
  g.window=g;g.global=g;
  vm.createContext(g);
  try{vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','datos.js'),'utf8'),g);}catch(e){/* el resto del archivo necesita más del navegador; la memoria ya está definida */}
  return {M:g.APP_MEMORIA,almacen};
}
const VOZ={tema:'oscuro',sonido_pedidos:true,modo_avisos:'ambos',volumen_voz:55,cliente_modo_avisos:'voz',cliente_volumen_voz:30};
test('cerrar sesión conserva tema, sonido, modo y volumen de voz (administración)',()=>{
  const {M,almacen}=cargar('/index.html');
  Object.keys(VOZ).forEach(k=>M.guardar(k,VOZ[k]));
  M.guardar('sesion',{usuario:'a'});M.guardar('token','secreto');M.guardar('local','L1');M.guardar('mis_pedidos',[1]);
  M.limpiarSesion();
  Object.keys(VOZ).forEach(k=>assert.deepEqual(M.leer(k),VOZ[k],k));
  ['sesion','token','local','mis_pedidos'].forEach(k=>assert.equal(M.leer(k),undefined,k+' debe borrarse'));
  assert.deepEqual(Object.keys(JSON.parse(almacen.app_memoria_v1)).sort(),Object.keys(VOZ).sort());
});
test('silencio elegido también se conserva (sonido_pedidos=false)',()=>{
  const {M}=cargar('/index.html');
  M.guardar('sonido_pedidos',false);M.guardar('token','x');
  M.limpiarSesion();
  assert.equal(M.leer('sonido_pedidos'),false);assert.equal(M.leer('token'),undefined);
});
test('motorizado: memoria propia, conserva su voz y borra la sesión',()=>{
  const {M,almacen}=cargar('/driver');
  M.guardar('modo_avisos','voz');M.guardar('volumen_voz',90);M.guardar('sesion',{u:1});
  M.limpiarSesion();
  assert.equal(M.leer('modo_avisos'),'voz');assert.equal(M.leer('volumen_voz'),90);assert.equal(M.leer('sesion'),undefined);
  assert.ok(almacen.mipedido_driver_v2&&!almacen.app_memoria_v1);
});
test('sin preferencias guardadas no se inventa nada',()=>{
  const {M,almacen}=cargar('/index.html');
  M.guardar('token','x');M.limpiarSesion();
  assert.equal(almacen.app_memoria_v1,undefined);
});
test('el servidor y el resto de claves no entran en la lista conservada',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','js','datos.js'),'utf8');
  const m=src.match(/var conservar = \[([^\]]*)\]/);assert.ok(m);
  assert.equal(m[1].replace(/['\s]/g,''),'tema,sonido_pedidos,modo_avisos,volumen_voz,cliente_modo_avisos,cliente_volumen_voz,compras_factor');
  assert.ok(!/token|sesion|local/.test(m[1]));
});
