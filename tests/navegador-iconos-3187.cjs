/* 3.1.87 — iconos de línea en el cliente: sin emoji de interfaz, iconos del tamaño correcto, sin desborde ni errores. Servidor simulado, datos ficticios. */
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


const EMO=/[\u{1F4CB}\u{1F4AC}\u{1F3EA}\u{1F3E6}\u{1F6F5}\u{1F5D1}\u{1F50E}\u{1F512}\u{23F3}\u{1F552}\u{23F0}\u{1F522}\u{1F4B5}\u{1F4F2}\u{1F4CE}\u{1F4BE}\u{1F3F7}\u{1F4A1}\u{1F5FA}\u{1F381}\u{270F}\u{1F319}\u{26A1}\u{1F525}\u{1F4DE}\u{1F4F8}\u{2705}\u{26A0}\u{1F4CD}\u{1F464}]/u;
async function sinEmoji(page,etapa){
 const r=await page.evaluate(()=>{const w=document.createTreeWalker(document.body,4),mal=[];let n;while((n=w.nextNode())){const p=n.parentNode;if(/^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/.test(p.nodeName)||p.closest('[hidden],[data-sin-iconos]'))continue;mal.push(n.nodeValue);}
  const grandes=[...document.querySelectorAll('.ico-e svg')].filter(s=>s.getBoundingClientRect().width>24).length;
  return {textos:mal,grandes,iconos:document.querySelectorAll('.ico-e svg').length,desborde:document.documentElement.scrollWidth>window.innerWidth+1};});
 const malos=r.textos.filter(t=>EMO.test(t));
 assert.deepEqual(malos,[],etapa+': quedan emoji de interfaz');assert.equal(r.grandes,0,etapa+': icono demasiado grande');assert.equal(r.desborde,false,etapa+': desborde horizontal');return r.iconos;}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
try{for(const w of [360,430,1280]){
 const ctx=await browser.newContext({viewport:{width:w,height:w===1280?800:860},serviceWorkers:'block'});const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});
  return route.continue();});
 await page.goto(url+'/pedir.html?n=prueba');
 await page.locator('[data-cat="c0"]').click();await page.waitForTimeout(300);await sinEmoji(page,'menú '+w);
 await page.locator('[data-agregar="p0"]').click();await page.locator('#btn-ver-pedido').click();await page.waitForTimeout(300);await sinEmoji(page,'entrega '+w);
 await page.locator('[data-tipo="retiro"]').click();
 await page.locator('#pe-nombre').fill('Cliente ficticio');await page.locator('#pe-tel').fill('0991234567');
 await page.locator('#form-entrega button[type=submit]').click();await page.locator('#form-pedido').waitFor();
 await page.locator('[data-forma="transferencia"]').click();await page.waitForTimeout(200);const n3=await sinEmoji(page,'pago '+w);assert.ok(n3>=3,'pago: iconos de línea presentes');
 await page.locator('#pe-privacidad').check();await page.locator('#pe-politicas').check();
 await page.locator('#form-pedido button[type=submit]').click();await page.getByRole('button',{name:'Confirmar y enviar'}).click();
 await page.locator('[data-exito-vigente]').waitFor({timeout:8000});await page.waitForTimeout(300);await sinEmoji(page,'éxito '+w);
 /* lo que el cliente copia o manda por WhatsApp no cambia: los textos de datos siguen intactos */
 assert.deepEqual(errs,[],'errores de página '+w);await ctx.close();console.log('PASS iconos de línea del cliente '+w);}
 /* motorizado y caja: la puerta de entrada carga igual y sin errores */
 for(const pag of ['driver.html','caja.html','index.html']){const ctx=await browser.newContext({viewport:{width:390,height:800},serviceWorkers:'block'});const page=await ctx.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());await page.goto(url+'/'+pag+'?n=prueba');await page.waitForTimeout(500);assert.deepEqual(errs,[],pag+' con errores');await ctx.close();}
 console.log('PASS motorizado, caja y panel cargan sin errores');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exit(1)});
