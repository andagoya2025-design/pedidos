/* 3.1.80 — Simulación del flujo del cliente: pedido por transferencia → pasos 1-2-3 con la tarjeta de la foto → segundo pedido.
   Datos ficticios, servidor simulado, cero escrituras reales. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const platos=[{id:'p0',categoria_id:'c0',local_id:'L',nombre:'Almuerzo de prueba',descripcion:'Ficticio',precio:7,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:false}];
const menu={config:{nombre:'MiPedido prueba',pais_codigo:'593',efectivo_permitido:'SI',efectivo_maximo:20,iva_porcentaje:0,precios_incluyen_iva:'SI',mesas:0,
  cuentas_bancarias:JSON.stringify([{banco:'Banco Pichincha',tipo:'ahorros',numero:'0000000001',titular:'Titular ficticio',documento:'',correo:'',activa:true}])},
  locales:[{id:'L',nombre:'Local ficticio',direccion:'Dirección ficticia',minimo_domicilio:0}],categorias:[{id:'c0',nombre:'Almuerzos',local_id:'L'}],platos,zonas:[],populares:['p0'],abierto:{abierto:true}};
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
async function recorrer(w,h,url){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
 const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});
  return route.continue();});
 await page.goto(url+'/pedir.html?n=prueba');
 fs.mkdirSync('capturas-flujo',{recursive:true});
 async function pedir(k){
  await page.locator('[data-cat="c0"]').click();
  await page.locator('[data-agregar="p0"]').click();
  await page.locator('#btn-ver-pedido').click();
  if(await page.locator('[data-tipo="retiro"]').count())await page.locator('[data-tipo="retiro"]').click();
  await page.locator('#pe-nombre').fill('Cliente ficticio');await page.locator('#pe-tel').fill('0991234567');
  await page.locator('#form-entrega button[type=submit]').click();
  await page.locator('#form-pedido').waitFor();
  await page.locator('[data-forma="transferencia"]').click();
  await page.locator('#pe-privacidad').check();await page.locator('#pe-politicas').check();
  await page.locator('#form-pedido button[type=submit]').click();
  await page.getByRole('button',{name:'Confirmar y enviar'}).click();
  await page.locator('[data-exito-vigente]').waitFor({timeout:8000});
 }
 await pedir(1);
 const ex=page.locator('[data-exito-vigente]');
 const t=await ex.innerText();
 assert.match(t,/PED-0001/);assert.match(t,/Paga/);assert.match(t,/Sube la foto/);assert.match(t,/Espera/);
 assert.equal(await page.locator('.cmp-card[data-cmp="PED-0001"]').count(),1,'una sola tarjeta de foto para PED-0001 en pantalla');
 assert.match(await page.locator('.cmp-card[data-cmp="PED-0001"]').innerText(),/PED-0001|comprobante/i);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'sin desborde horizontal');
 await page.screenshot({path:`capturas-flujo/exito1-${w}.png`,fullPage:true});
 await page.locator('#btn-nuevo').click();
 await pedir(2);
 assert.match(await page.locator('[data-exito-vigente]').innerText(),/PED-0002/);
 assert.equal(await page.locator('.cmp-card[data-cmp="PED-0002"]').count(),1,'tarjeta de PED-0002 en su pantalla de éxito');
 assert.equal(await page.locator('.cmp-card[data-cmp="PED-0001"]').count()<=1,true);
 assert.equal(await page.locator('#seguimiento').isVisible(),false,'mientras se ve «Pedido enviado» el seguimiento no aparece arriba');
 assert.equal(await page.evaluate(()=>{var e=document.querySelector('[data-exito-vigente]').getBoundingClientRect().top;return e<window.innerHeight*0.6;}),true,'los pasos de pago quedan arriba, sin desplazarse');
 await page.screenshot({path:`capturas-flujo/exito2-${w}.png`,fullPage:true});
 await page.locator('#btn-seguir').click();
 await page.waitForTimeout(600);
 assert.equal(await page.locator('#seguimiento').isVisible(),true,'«Ver cómo va» muestra el seguimiento');
 const det=page.locator('[data-pedido-desplegable]');
 assert.equal(await det.count(),2,'dos pedidos activos');
 const abierto=await det.evaluateAll(l=>l.map(e=>e.hasAttribute('open')?e.getAttribute('data-pedido-desplegable'):null).filter(Boolean));
 assert.deepEqual(abierto,['PED-0002'],'solo el pedido nuevo sale abierto');
 const seg=await page.locator('#seguimiento').innerText();
 assert.match(seg,/Tienes 2 pedidos/);assert.match(seg,/Falta tu comprobante/);
 assert.equal(await page.locator('#seguimiento .cmp-card[data-cmp="PED-0001"]').count(),0,'PED-0001 cerrado no muestra tarjeta a la vista');
 await page.screenshot({path:`capturas-flujo/seguimiento-${w}.png`,fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS '+w+'px: 1 y 2 pedidos, pasos 1-2-3, tarjeta de la foto, pedido nuevo abierto, «Falta tu comprobante».');
 }finally{await browser.close();}
}
(async()=>{try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 for(const [w,h] of [[360,780],[430,900],[1280,900]])await recorrer(w,h,url);}finally{server.close();}})().catch(e=>{console.error(e);process.exit(1);});
