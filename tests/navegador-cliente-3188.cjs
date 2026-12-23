/* 3.1.88 — cliente premium: locales como tarjetas (nombre, dirección, estado, tiempo), versión del script en el pie, sin desborde ni errores a 360/430/1280. Servidor simulado, datos ficticios. */
/* 3.1.80 — Simulación del flujo del cliente: pedido por transferencia → pasos 1-2-3 con la tarjeta de la foto → segundo pedido.
   Datos ficticios, servidor simulado, cero escrituras reales. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const platos=[{id:'p0',categoria_id:'c0',local_id:'TODOS',nombre:'Almuerzo de prueba',descripcion:'Ficticio',precio:7,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:false}];
const menu={config:{nombre:'MiPedido prueba',pais_codigo:'593',efectivo_permitido:'SI',efectivo_maximo:20,iva_porcentaje:0,precios_incluyen_iva:'SI',mesas:0,
  cuentas_bancarias:JSON.stringify([{banco:'Banco Pichincha',tipo:'ahorros',numero:'0000000001',titular:'Titular ficticio',documento:'',correo:'',activa:true}])},
  version:'3.1.48',locales:[{id:'L',nombre:'Local ficticio uno',direccion:'Avenida Ficticia 123 y calle larga de prueba para revisar que el texto baje de línea',minimo_domicilio:0},{id:'L2',nombre:'Local ficticio dos',direccion:'Calle Norte 45',minimo_domicilio:0}],categorias:[{id:'c0',nombre:'Almuerzos',local_id:'TODOS'}],platos,zonas:[],populares:['p0'],abierto:{abierto:true}};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
const MOCK=`
window.__peds=[];window.__subidas=0;
window.DATOS.pedir=async function(a,d,o){
 if(a==='menuPublico')return ${JSON.stringify(menu)};
 if(a==='pagoOpciones')return {efectivo:false};
 if(a==='syncRevision')return {revision:''};
 if(a==='pedidoCotizar'||a==='pedidoPoliticaCambios')return {subtotal:7,envio:0,descuento:0,premio:0,propina:0,iva:0,total:7,detalle:[{plato_id:'p0',nombre:'Almuerzo de prueba',precio:7,cantidad:1,extras:'',total_linea:7}],firma:'f'};
 if(a==='pedidoCrear'){var n=window.__peds.length+1;var p={numero:'PED-000'+n,seguimiento:'PED-000'+n+'-k'+n,clave_seguimiento:'k'+n,estado:'Recibido',total:7,forma_pago:'transferencia',pago_verificado:false,comprobantes:0,tipo_entrega:'retiro',cuenta_pago:'',tiempo_preparacion:20,tiempo_zona:0};window.__peds.push(p);return {pedido:p,repetido:false};}
 if(a==='pedidosSeguir')return {pedidos:window.__peds.filter(function(p){return (d.s||[]).indexOf(p.seguimiento)>=0;}).map(function(p){return Object.assign({},p,{detalle:[],config_pago:{}});})};
 if(a==='pedidoConsultar'){var q=window.__peds.filter(function(p){return p.seguimiento===d.s||p.numero===d.numero;})[0];return q?Object.assign({},q,{detalle:[]}):{no_existe:true};}
 if(a==='pedidoCambiosConsultar')return {solicitudes:[]};
 if(a==='comprobanteSubir'){window.__subidas++;return {ok:true};}
 return {};
};`;


(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
try{for(const w of [360,430,1280]){
 const ctx=await browser.newContext({viewport:{width:w,height:w===1280?800:860},serviceWorkers:'block'});const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});
  return route.continue();});
 await page.goto(url+'/pedir.html?n=prueba');
 await page.locator('.local-card').first().waitFor({timeout:8000});
 const r=await page.evaluate(()=>{const c=[...document.querySelectorAll('.local-card')];return {n:c.length,
  alto:Math.min(...c.map(x=>x.getBoundingClientRect().height)),
  recorte:c.some(x=>x.scrollWidth>x.clientWidth+1),
  fuera:c.some(x=>{const b=x.getBoundingClientRect();return b.left<-1||b.right>window.innerWidth+1;}),
  texto:c.map(x=>x.textContent).join('|'),
  ico:c.every(x=>x.querySelector('.local-ico svg')&&x.querySelector('.local-flecha svg')),
  desborde:document.documentElement.scrollWidth>window.innerWidth+1,
  pie:(document.getElementById('pwa-version')||{}).textContent||''};});
 assert.equal(r.n,2,'dos tarjetas de local '+w);assert.ok(r.alto>=60,'tarjeta alta para el dedo '+w);
 assert.equal(r.recorte,false,'texto recortado '+w);assert.equal(r.fuera,false,'tarjeta fuera de pantalla '+w);assert.equal(r.desborde,false,'desborde horizontal '+w);
 assert.ok(r.ico,'iconos de línea en la tarjeta '+w);
 assert.ok(/Local ficticio uno/.test(r.texto)&&/Avenida Ficticia/.test(r.texto)&&/Abierto/.test(r.texto)&&/min aprox\./.test(r.texto),'tarjeta con nombre, dirección, estado y tiempo '+w);
 assert.ok(r.pie.includes('Versión 3.1.90')&&r.pie.includes('Script 3.1.48'),'pie con versión de pantalla y de script: '+r.pie);
 await page.locator('[data-local="L2"]').click();await page.locator('[data-agregar="p0"]').waitFor({timeout:8000});
 const m=await page.evaluate(()=>({desborde:document.documentElement.scrollWidth>window.innerWidth+1}));assert.equal(m.desborde,false,'menú con desborde '+w);
 assert.deepEqual(errs,[],'errores de página '+w);await ctx.close();console.log('PASS cliente premium '+w);}
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exit(1)});
