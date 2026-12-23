/* 3.1.90 — menú guardado: visitas repetidas pintan el menú sin esperar al servidor y se actualiza detrás; versión del script visible con la forma real de la respuesta; sello de éxito sin emoji; campo de transacción sin cortarse. Servidor simulado. */
/* (base 3.1.88) — cliente premium: locales como tarjetas (nombre, dirección, estado, tiempo), versión del script en el pie, sin desborde ni errores a 360/430/1280. Servidor simulado, datos ficticios. */
/* 3.1.80 — Simulación del flujo del cliente: pedido por transferencia → pasos 1-2-3 con la tarjeta de la foto → segundo pedido.
   Datos ficticios, servidor simulado, cero escrituras reales. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const platos=[{id:'p0',categoria_id:'c0',local_id:'TODOS',nombre:'Almuerzo de prueba',descripcion:'Ficticio',precio:7,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:false}];
const menu={config:{nombre:'MiPedido prueba',pais_codigo:'593',efectivo_permitido:'SI',efectivo_maximo:20,iva_porcentaje:0,precios_incluyen_iva:'SI',mesas:0,
  cuentas_bancarias:JSON.stringify([{banco:'Banco Pichincha',tipo:'ahorros',numero:'0000000001',titular:'Titular ficticio',documento:'',correo:'',activa:true}])},
  locales:[{id:'L',nombre:'Local ficticio uno',direccion:'Avenida Ficticia 123 y calle larga de prueba para revisar que el texto baje de línea',minimo_domicilio:0},{id:'L2',nombre:'Local ficticio dos',direccion:'Calle Norte 45',minimo_domicilio:0}],categorias:[{id:'c0',nombre:'Almuerzos',local_id:'TODOS'}],platos,zonas:[],populares:['p0'],abierto:{abierto:true}};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
const MOCK=`
window.__peds=[];window.__subidas=0;
window.DATOS.pedir=async function(a,d,o){
 if(a==='menuPublico'){window.__llamadasMenu=(window.__llamadasMenu||0)+1;window.__scriptVersion='3.1.48';if(localStorage.getItem('__lento')){await new Promise(function(r){window.__soltar=r;});}var m=JSON.parse(${JSON.stringify(JSON.stringify(menu))});if(localStorage.getItem('__precio'))m.platos[0].precio=Number(localStorage.getItem('__precio'));return m;}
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
const errores=[];
try{
 for(const [ancho,alto] of [[360,780],[430,900],[1280,800]]){
  const ctx=await browser.newContext({viewport:{width:ancho,height:alto},serviceWorkers:'block'});const page=await ctx.newPage();
  page.on('pageerror',e=>errores.push(ancho+' '+e.message));
  await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
   if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});return route.continue();});
  // 1ª visita: sin menú guardado, se espera al servidor
  await page.goto(url+'/pedir.html?n=prueba&local=L',{waitUntil:'domcontentloaded'});
  await page.locator('[data-agregar="p0"]').waitFor({timeout:15000});
  const pie1=await page.evaluate(()=>document.querySelector('#pwa-version').textContent);
  assert.ok(pie1.includes('Script 3.1.48'),ancho+' pie sin versión del script (forma real): '+pie1);
  assert.ok(await page.evaluate(()=>!!localStorage.getItem('mp-menu-1')),ancho+' no guardó el menú');
  // 2ª visita: el servidor tarda; el menú debe verse igual
  await page.evaluate(()=>localStorage.setItem('__lento','1'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-agregar="p0"]').waitFor({timeout:15000});
  assert.equal(await page.evaluate(()=>window.__llamadasMenu),1,ancho+' pidió el menú');
  const sinActualizar=await page.evaluate(()=>document.body.innerText.indexOf('$7,00')>=0||document.body.innerText.indexOf('7,00')>=0);
  assert.ok(sinActualizar,ancho+' no mostró el precio guardado');
  // el servidor responde con otro precio: se actualiza solo
  await page.evaluate(()=>{localStorage.setItem('__precio','8');window.__soltar();});
  await page.waitForFunction(()=>document.body.innerText.indexOf('8,00')>=0,null,{timeout:10000});
  assert.ok(await page.evaluate(()=>document.querySelector('#pwa-version').textContent.includes('Script 3.1.48')),ancho+' pie tras actualizar');
  await ctx.close();
 }
 // placeholder del comprobante y sello de éxito sin emoji
 const ctx=await browser.newContext({viewport:{width:360,height:780},serviceWorkers:'block'});const page=await ctx.newPage();
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});return route.continue();});
 await page.goto(url+'/pedir.html?n=prueba&local=L',{waitUntil:'domcontentloaded'});
 await page.locator('[data-agregar="p0"]').waitFor({timeout:15000});
 const fuente=fs.readFileSync(path.join(root,'js/pedir.js'),'utf8');
 assert.ok(!fuente.includes('🎉'),'quedó el emoji 🎉 en la pantalla de éxito');
 assert.ok(fuente.includes('exito-sello'),'falta el sello de éxito');
 assert.ok(fs.readFileSync(path.join(root,'js/comprobante.js'),'utf8').includes('N.º de transacción (opcional)'),'placeholder corto');
 const html=fs.readFileSync(path.join(root,'pedir.html'),'utf8');
 assert.ok(html.includes('rel="preconnect" href="https://script.google.com"'),'falta preconnect al script');
 assert.ok(/fonts\.googleapis\.com\/css2[^>]*media="print"[^>]*onload=/.test(html),'la letra bloquea el pintado');
 await ctx.close();
 assert.deepEqual(errores,[],'errores de página: '+errores.join(' | '));
 console.log('OK navegador-menu-3190');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exit(1)});
