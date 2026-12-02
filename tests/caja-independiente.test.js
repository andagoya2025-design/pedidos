'use strict';
// 3.1.68 — El cajero tiene su propia app instalable (caja.html), igual que el motorizado tiene driver.html.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const scripts=h=>(h.match(/<script src="[^"]+"><\/script>/g)||[]);

test('caja.html: manifiesto propio, título propio y mismas pantallas que administración',()=>{
  const h=read('caja.html'),idx=read('index.html');
  assert.ok(h.includes('href="manifest-caja.json"')&&!h.includes('href="manifest.json"'));
  assert.ok(h.includes('<title>MiPedido Caja</title>')&&h.includes('content="MiPedido Caja"'));
  assert.deepEqual(scripts(h),scripts(idx),'mismos módulos que index.html (cada rol ve solo lo suyo)');
  assert.match(h,/id="instalar-pwa"[^>]*>Instalar Caja</);
  assert.match(h,/<body class="mip-premium-admin">/);
  assert.match(h,/css\/admin-elite\.css/);
  /* el resto de la página es idéntico a la del administrador salvo esas cuatro cosas */
  const norm=x=>x.replace(/content="(Pedidos|MiPedido Caja)"/,'C').replace(/<title>[^<]*<\/title>/,'T').replace(/href="manifest(-caja)?\.json"/,'M').replace(/<button class="btn secundario" type="button" id="instalar-pwa" hidden>Instalar Caja<\/button>/,'');
  assert.equal(norm(h),norm(idx));
});

test('manifest-caja.json: alcance propio, identificador propio, inicio dentro de su alcance',()=>{
  const m=JSON.parse(read('manifest-caja.json')),d=JSON.parse(read('manifest-driver.json'));
  assert.equal(m.name,'MiPedido Caja');assert.equal(m.short_name,'Caja');
  assert.equal(m.scope,'./caja');assert.equal(m.id,'./caja.html');assert.equal(m.start_url,'./caja.html#pedidos');
  assert.equal(m.display,'standalone');assert.deepEqual(m.icons,d.icons);
  const base='https://demo.invalid/pedidos/';
  assert.ok(new URL(m.start_url,base+'manifest-caja.json').href.startsWith(new URL(m.scope,base+'manifest-caja.json').href));
  for(const o of ['manifest.json','manifest-driver.json','manifest-cliente.json'])assert.notEqual(JSON.parse(read(o)).id,m.id);
});

function cargarDatos(ruta){
  const almacen={};
  const ls={getItem:k=>(k in almacen?almacen[k]:null),setItem:(k,v)=>{almacen[k]=String(v);},removeItem:k=>{delete almacen[k];}};
  const g={location:{pathname:ruta,href:'https://x.test'+ruta,search:'',hash:''},localStorage:ls,console,setTimeout,clearTimeout,document:{addEventListener(){},getElementById(){return null;}},navigator:{}};
  g.window=g;g.global=g;vm.createContext(g);
  try{vm.runInContext(read('js/datos.js'),g);}catch(e){}
  return {M:g.APP_MEMORIA,almacen};
}
test('la app Caja guarda su sesión en un lugar propio, separado del administrador y del motorizado',()=>{
  for(const ruta of ['/caja','/caja.html','/caja/','/pedidos/caja.html']){
    const {M,almacen}=cargarDatos(ruta);M.guardar('token','t');
    assert.ok(almacen.mipedido_caja_v2,ruta);assert.ok(!almacen.app_memoria_v1&&!almacen.mipedido_driver_v2,ruta);
    M.limpiarSesion();assert.equal(M.leer('token'),undefined);
  }
  for(const ruta of ['/','/index.html','/pedidos/','/cajas.html','/caja2.html','/micaja.html']){
    const {M,almacen}=cargarDatos(ruta);M.guardar('token','t');
    assert.ok(almacen.app_memoria_v1&&!almacen.mipedido_caja_v2,ruta);
  }
  const d=cargarDatos('/driver');d.M.guardar('x',1);assert.ok(d.almacen.mipedido_driver_v2&&!d.almacen.mipedido_caja_v2);
  const c=cargarDatos('/pedir.html');c.M.guardar('x',1);assert.ok(c.almacen.mipedido_cliente_v2&&!c.almacen.mipedido_caja_v2);
});

test('puerta de rol: caja.html solo deja entrar a cajeros; el resto de accesos no cambia',()=>{
  const linea=read('js/app.js').split('\n').find(l=>l.includes('exclusivo para cajeros'));
  assert.ok(linea,'falta la puerta de la app Caja');
  const gate=new Function('global','sesion','MEM','mostrarIngreso',linea.replace(/\/\*.*\*\//,'').trim().replace(/^if/,'if')+' return "pasa";');
  const prueba=(ruta,rol)=>{let limpio=0;const r=gate({location:{pathname:ruta}},{rol},{limpiarSesion(){limpio++;}},m=>m);return {r,limpio};};
  for(const ruta of ['/caja','/caja.html','/pedidos/caja.html','/caja/']){
    assert.equal(prueba(ruta,'cajero').r,'pasa',ruta);
    for(const rol of ['dueno','motorizado']){const x=prueba(ruta,rol);assert.equal(x.r,'Este acceso es exclusivo para cajeros.',ruta+' '+rol);assert.equal(x.limpio,1);}
  }
  for(const ruta of ['/','/index.html','/cajas.html','/driver'])for(const rol of ['dueno','cajero','motorizado'])assert.equal(prueba(ruta,rol).r,'pasa',ruta+' '+rol);
  /* la puerta del motorizado sigue intacta y antes que la de caja */
  const app=read('js/app.js');
  assert.ok(app.indexOf('exclusivo para motorizados')<app.indexOf('exclusivo para cajeros'));
  assert.ok(app.indexOf('exclusivo para cajeros')<app.indexOf("MEM.guardar('sesion', sesion)"));
});

test('el mensaje de acceso del cajero lleva el enlace de Caja; dueño y motorizado conservan el suyo',()=>{
  const src=read('js/comun.js'),i=src.indexOf('UI.enlaceApp = function'),j=src.indexOf('/* WhatsApp al número dado');
  for(const href of ['https://demo.invalid/','https://demo.invalid/pedidos/','https://demo.invalid/pedidos/index.html?x=1#pedidos']){
    const UI={};new Function('global','UI',src.slice(i,j))({location:{href}},UI);const base=UI.enlaceApp();
    for(const rol of ['cajero','Cajero','Cajero / cocina']){const t=UI.textoAcceso('Ana Paz','caja1','',rol);assert.ok(t.includes('1) Abre: '+base+'caja.html\n'),rol);assert.ok(!t.includes('driver'));}
    for(const rol of ['dueno','Dueño','']){const t=UI.textoAcceso('Ana','ana','x',rol);assert.ok(t.includes('1) Abre: '+base+'\n'));assert.ok(!t.includes('caja.html')&&!t.includes('driver'));}
    assert.ok(UI.textoAcceso('José','moto1','','Motorizado').includes('1) Abre: '+base+'driver.html\n'));
  }
});

test('sw.js: precarga la app Caja, la enfoca al tocar un aviso y no cambia lo de pedir/driver',()=>{
  const sw=read('sw.js');
  assert.match(sw,/'manifest-caja\.json'/);assert.match(sw,/'caja\.html'/);
  assert.ok(sw.includes("(pedir|driver)(\\.html)?\\/?([?#]|$)"));
  const linea=sw.split('\n').find(l=>l.includes('la app Caja se enfoca a sí misma'));
  assert.ok(linea&&linea.includes("#pedidos"));
  const re=/\/caja(\.html)?\/?$/;
  for(const p of ['/caja','/caja.html','/caja/','/pedidos/caja.html'])assert.ok(re.test(p),p);
  for(const p of ['/','/index.html','/cajas.html','/driver.html','/pedir'])assert.ok(!re.test(p),p);
  /* la rama de caja va antes de la regla general, para que esa regla no la mande a la app del administrador */
  assert.ok(sw.indexOf('la app Caja se enfoca a sí misma')<sw.indexOf("lista[i].navigate(self.registration.scope + '#pedidos')"));
});

test('instalar.js ofrece también el enlace de Caja',()=>{
  const s=read('js/instalar.js');
  assert.ok(s.includes('<a class="btn bloque" href="./caja.html">MiPedido Caja</a>'));
  assert.ok(s.includes('href="./driver.html">MiPedido Driver</a>')&&s.includes('href="./pedir.html">MiPedido Cliente</a>')&&s.includes('href="./">MiPedido Pro</a>'));
});
