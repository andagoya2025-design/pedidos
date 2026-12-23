/* 3.1.81 — Simulación de las mejoras del dueño (18/12/2026). Datos ficticios, servidor simulado, cero escrituras reales.
   Cliente: «¿Le agregas algo?» con − cantidad + (quitar hasta 0), pedido activo plegado, «Pedido enviado» sin repetidos.
   Visor del comprobante: acercar, alejar, girar, pantalla completa, descargar. Panel: «Ver detalle», acciones sin repetir.
   Se corre a 360, 430 y 1280 px (mismo código para celular y computador). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const platos=[
 {id:'p0',categoria_id:'c0',local_id:'L',nombre:'Almuerzo de prueba',descripcion:'Ficticio',precio:7,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:false},
 {id:'p1',categoria_id:'c0',local_id:'L',nombre:'Jugo ficticio',descripcion:'',precio:1.5,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:true},
 {id:'p2',categoria_id:'c0',local_id:'L',nombre:'Cola ficticia',descripcion:'',precio:1,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:true}];
const menu={config:{nombre:'MiPedido prueba',pais_codigo:'593',efectivo_permitido:'SI',efectivo_maximo:50,iva_porcentaje:0,precios_incluyen_iva:'SI',mesas:0,
  cuentas_bancarias:JSON.stringify([{banco:'Banco Pichincha',tipo:'ahorros',numero:'0000000001',titular:'Titular ficticio',documento:'',correo:'',activa:true}])},
  locales:[{id:'L',nombre:'Local ficticio',direccion:'Dirección ficticia',minimo_domicilio:0}],categorias:[{id:'c0',nombre:'Almuerzos',local_id:'L'}],platos,zonas:[],populares:['p0'],abierto:{abierto:true}};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch(e){res.writeHead(404).end();}});
const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const MOCK=`
window.__peds=[];window.__cot=null;
window.DATOS.pedir=async function(a,d,o){
 if(a==='menuPublico')return ${JSON.stringify(menu)};
 if(a==='pagoOpciones')return {efectivo:false};
 if(a==='syncRevision')return {revision:''};
 if(a==='pedidoCotizar'||a==='pedidoPoliticaCambios'){window.__cot=d;var its=(d.items||[]),det=its.map(function(i){var pl=${JSON.stringify(platos)}.filter(function(p){return p.id===i.plato_id;})[0];return {plato_id:i.plato_id,nombre:pl.nombre,precio:pl.precio,cantidad:i.cantidad,extras:'',total_linea:pl.precio*i.cantidad};}),t=det.reduce(function(s,x){return s+x.total_linea;},0);return {subtotal:t,envio:0,descuento:0,premio:0,propina:0,iva:0,total:t,detalle:det,firma:'f'};}
 if(a==='pedidoCrear'){var n=window.__peds.length+1;var t=(window.__cot&&window.__cot.items||[]).reduce(function(s,i){var pl=${JSON.stringify(platos)}.filter(function(p){return p.id===i.plato_id;})[0];return s+pl.precio*i.cantidad;},0);var p={numero:'PED-000'+n,seguimiento:'PED-000'+n+'-k'+n,clave_seguimiento:'k'+n,estado:'Recibido',total:t,forma_pago:'transferencia',pago_verificado:false,comprobantes:0,tipo_entrega:'retiro',cliente_nombre:'Cliente ficticio',creado:new Date().toISOString()};window.__peds.push(p);return {pedido:p};}
 if(a==='pedidosSeguir')return {pedidos:window.__peds.filter(function(p){return (d.s||[]).indexOf(p.seguimiento)>=0;}).map(function(p){return Object.assign({},p,{detalle:[],config_pago:{}});})};
 if(a==='pedidoConsultar'){var q=window.__peds.filter(function(p){return p.seguimiento===d.s||p.numero===d.numero;})[0];return q?Object.assign({},q,{detalle:[]}):{no_existe:true};}
 if(a==='pedidoCambiosConsultar')return {solicitudes:[]};
 if(a==='comprobanteVer')return {imagen:'${PNG}',numero:'PED-0001',n:0,total:1,subido:new Date().toISOString(),subio:'cliente',ref:'123456'};
 if(a==='comprobanteSubir')return {ok:true};
 return {};
};`;
async function pagina(browser,w,h,url){
 const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});
  return route.continue();});
 await page.goto(url+'/pedir.html?n=prueba');
 return {page,errors};
}
const sinDesborde=p=>p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
async function recorrer(w,h,url){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
 const {page,errors}=await pagina(browser,w,h,url);
 fs.mkdirSync('capturas-mejoras',{recursive:true});
 /* ---------- 1) «¿Le agregas algo?»: − cantidad + ---------- */
 await page.locator('[data-cat="c0"]').click();
 await page.locator('[data-agregar="p0"]').click();
 await page.locator('#btn-ver-pedido').click();
 await page.locator('.sugeridos').waitFor();
 const j=page.locator('.sugerido[data-s="p1"]'),c=page.locator('.sugerido[data-s="p2"]');
 assert.equal(await j.locator('[data-s-menos]').count(),0,'sin agregar: no hay botón de restar');
 assert.match(await j.innerText(),/Agregar/);
 await j.locator('[data-s-mas]').click();await j.locator('[data-s-mas]').click();await j.locator('[data-s-mas]').click();
 assert.equal((await j.locator('.sug-n').innerText()).trim(),'3','3 toques en + = 3');
 assert.match(await j.locator('.sug-precio').innerText(),/3 × .*4[,.]50/,'subtotal 3 × 1,50 = 4,50');
 await j.locator('[data-s-menos]').click();
 assert.equal((await j.locator('.sug-n').innerText()).trim(),'2','− baja uno');
 await j.locator('[data-s-menos]').click();await j.locator('[data-s-menos]').click();
 assert.equal(await j.locator('.sug-n').count(),0,'al llegar a 0 el producto queda quitado');
 assert.match(await j.innerText(),/Agregar/,'vuelve «Agregar»');
 assert.equal(await page.locator('#sug-total').isHidden(),true,'sin productos no hay total agregado');
 await j.locator('[data-s-mas]').click();await j.locator('[data-s-mas]').click();await c.locator('[data-s-mas]').click();
 assert.match(await page.locator('#sug-total').innerText(),/4[,.]00/,'total agregado: 2 × 1,50 + 1 × 1,00 = 4,00');
 const cajas=await page.locator('.sug-b,.sug-agregar').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];}));
 cajas.forEach(([a,b])=>assert.ok(a>=40&&b>=40,'botones del cuadro tocables ('+a+'×'+b+')'));
 assert.equal(await sinDesborde(page),true,'sin desborde horizontal en el cuadro');
 await page.screenshot({path:`capturas-mejoras/sugeridos-${w}.png`});
 await page.getByRole('button',{name:'Continuar',exact:true}).click();
 await page.locator('#pe-nombre').waitFor();
 /* ---------- 2) pedido completo (transferencia) → «Pedido enviado» ---------- */
 if(await page.locator('[data-tipo="retiro"]').count())await page.locator('[data-tipo="retiro"]').click();
 await page.locator('#pe-nombre').fill('Cliente ficticio');await page.locator('#pe-tel').fill('0991234567');
 await page.locator('#form-entrega button[type=submit]').click();
 await page.locator('#form-pedido').waitFor();
 const lineas=await page.locator('.preenvio-linea').allInnerTexts();
 assert.ok(lineas.some(t=>/Almuerzo/.test(t)&&!/con extras/.test(t)),'«c/u» sin «con extras» cuando no hay extras');
 await page.locator('[data-forma="transferencia"]').click();
 assert.equal(await page.locator('#pe-aplicar').getAttribute('aria-label')!==null,true,'botón de cupón con nombre accesible');
 const casilla=await page.locator('#pe-privacidad').evaluate(e=>{const r=e.closest('label').getBoundingClientRect();return r.height;});
 assert.ok(casilla>=44,'casilla de privacidad tocable ('+casilla+'px)');
 await page.locator('#pe-privacidad').check();await page.locator('#pe-politicas').check();
 await page.locator('#form-pedido button[type=submit]').click();
 await page.getByRole('button',{name:'Confirmar y enviar'}).click();
 await page.locator('[data-exito-vigente]').waitFor({timeout:8000});
 const cot=await page.evaluate(()=>JSON.stringify(window.__cot.items.map(i=>[i.plato_id,i.cantidad])));
 assert.equal(cot,JSON.stringify([['p0',1],['p1',2],['p2',1]]),'el pedido lleva exactamente lo elegido (1 almuerzo, 2 jugos, 1 cola)');
 const ex=page.locator('[data-exito-vigente]'),tx=await ex.innerText();
 /* 3.1.91: la cámara ahora es un icono de línea (sin emoji); sigue habiendo una sola indicación de foto */
 assert.equal((tx.match(/📷/g)||[]).length,0,'sin emoji de cámara');
 assert.equal((tx.match(/Toma una foto o elige el archivo/g)||[]).length,1,'una sola indicación de la foto');
 assert.equal((tx.match(/Sube tu comprobante/g)||[]).length,0,'sin título repetido «Sube tu comprobante»');
 assert.equal((tx.match(/WhatsApp/g)||[]).length<=1,true,'WhatsApp no se repite');
 assert.match(tx,/Puedes tapar tu número de cuenta/);assert.doesNotMatch(tx,/Solo el restaurante ve esta foto\. Si quieres/);
 assert.equal(await sinDesborde(page),true,'sin desborde en «Pedido enviado»');
 await page.screenshot({path:`capturas-mejoras/exito-${w}.png`,fullPage:true});
 /* ---------- 3) pedido activo plegado al hacer otro pedido ---------- */
 await page.locator('#btn-nuevo').click();
 await page.locator('[data-cat="c0"]').waitFor();
 const pl=page.locator('#seg-plegable');
 assert.equal(await pl.count(),1,'existe el bloque plegable de pedidos activos');
 assert.equal(await pl.evaluate(e=>e.open),false,'plegado por defecto: no tapa el menú');
 assert.match(await pl.innerText(),/Toca para ver tu pedido/);assert.match(await pl.innerText(),/PED-0001/);
 const alto=await page.evaluate(()=>{const r=document.querySelector('[data-cat="c0"]').getBoundingClientRect();return [r.top,window.innerHeight];});
 assert.ok(alto[0]<alto[1]*0.85,'el menú se ve sin bajar mucho ('+Math.round(alto[0])+' de '+alto[1]+')');
 await pl.locator('summary').click();
 assert.equal(await pl.evaluate(e=>e.open),true,'un toque lo abre');
 await page.waitForFunction(()=>/Toca para cerrar/.test(document.querySelector('#seg-plegable > summary').innerText),null,{timeout:3000});
 await pl.locator('summary').click();
 assert.equal(await pl.evaluate(e=>e.open),false,'otro toque lo cierra');
 assert.equal(await sinDesborde(page),true,'sin desborde con el bloque plegable');
 await page.screenshot({path:`capturas-mejoras/plegado-${w}.png`});
 /* ---------- 4) visor del comprobante con herramientas ---------- */
 await page.evaluate(()=>{window.COMPROBANTE.ver({id:'x',numero:'PED-0001'},0);});
 await page.locator('.cmp-barra').waitFor();
 const ancho0=await page.locator('.cmp-marco img').evaluate(e=>{const b=e.getBoundingClientRect(),r=e.naturalWidth/e.naturalHeight;return Math.min(b.width,b.height*r);}); /* 3.1.84: a 100 % el img es el marco y la foto se ajusta dentro (contain) */
 await page.locator('[data-z="+"]').click();await page.locator('[data-z="+"]').click();
 assert.equal((await page.locator('[data-zn]').innerText()).trim(),'120%','dos acercamientos = 120 % (3.1.84: pasos de 10 %)');
 const ancho1=await page.locator('.cmp-marco img').evaluate(e=>e.getBoundingClientRect().width);
 assert.ok(ancho1>ancho0*1.15,'la foto crece al acercar (3.1.84: +20 %) ('+Math.round(ancho0)+'→'+Math.round(ancho1)+')');
 await page.locator('[data-z="-"]').click();await page.locator('[data-z="-"]').click();await page.locator('[data-z="-"]').click();
 assert.equal((await page.locator('[data-zn]').innerText()).trim(),'100%','no baja de 100%');
 await page.locator('[data-rot]').click();
 assert.match(await page.locator('.cmp-marco img').getAttribute('style'),/rotate\(90deg\)/,'gira 90°');
 await page.locator('[data-full]').click();
 assert.equal(await page.locator('[data-cmp-visor]').evaluate(e=>e.classList.contains('cmp-full')),true,'pantalla completa');
 const bar=await page.locator('.cmp-barra button,.cmp-barra a').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),r.left>=0&&r.right<=window.innerWidth+1];}));
 bar.forEach(([a,b,dentro])=>{assert.ok(b>=44,'botón del visor de 44 px o más ('+b+')');assert.equal(dentro,true,'botón del visor dentro de la pantalla');});
 assert.equal(await page.locator('.cmp-barra a[download]').count(),1,'hay descarga');
 assert.equal(await sinDesborde(page),true,'sin desborde en el visor');
 await page.screenshot({path:`capturas-mejoras/visor-${w}.png`});
 assert.deepEqual(errors,[]);
 /* ---------- 5) panel: «Ver detalle», datos en filas, acciones sin repetir (estilos reales) ---------- */
 const src=fs.readFileSync(path.join(root,'js/pedidos.js'),'utf8');
 assert.match(src,/'Ocultar' : 'Ver detalle'/);assert.match(src,/class="mp-dato"/);
 assert.doesNotMatch(src,/accionesDet \+= '<button class="btn chico" type="button" data-accion="verificar"/,'«Verificar pago» no se repite en el detalle');
 const css=['css/app.css','css/modulos.css','css/admin-elite.css','css/premium-integral.css'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
 const fila=(ab)=>'<article class="pedido fila-pedido est-f-est-recibido'+(ab?' abierta':'')+'"><div class="mp-resumen" role="button" tabindex="0"><div class="mp-c mp-estado"><span class="chip">Recibido</span></div><div class="mp-c mp-ped"><b class="pedido-num">PED-0001</b><span class="reloj">10:46 · 27 min · Domicilio</span></div><div class="mp-c mp-cli"><b>Cliente ficticio</b><span>+593 99 123 4567</span></div><div class="mp-c mp-pago"><span class="mp-sello aviso">Pago por verificar</span><span class="mp-sello ok">Comprobante recibido</span><span class="mp-sello neutro">Cliente nuevo</span></div><div class="mp-c mp-total pedido-total">$16,50</div><div class="mp-c mp-principal"><button class="btn chico">Verificar pago</button></div><div class="mp-c mp-flecha" aria-hidden="true"><span>'+(ab?'Ocultar':'Ver detalle')+'</span> <i>'+(ab?'▴':'▾')+'</i></div></div>'+(ab?'<div class="mp-detalle"><div class="mp-col"><div class="mp-tit">LO QUE PIDIÓ</div><ul class="pedido-items"><li><b>1×</b> Almuerzo del día</li></ul><div class="mp-dato"><span>Propina</span><b>$0,50</b></div><div class="mp-dato"><span>Entrega</span><b>Ubicación por mapa</b><small>GPS del cliente</small></div><div class="mp-dato"><span>Dijo que pagó a</span><b>Banco Pichincha · 0000000001</b></div></div><div class="mp-col mp-comp"><div class="mp-tit">COMPROBANTE</div><div class="mp-mini"><small>Foto</small></div></div><div class="mp-col mp-acc"><div class="mp-botones"><button class="btn chico">Ver comprobante</button><button class="btn borde chico">Avisar por WhatsApp</button><button class="btn secundario chico">Más opciones</button></div></div></div>':'')+'</article>';
 await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body class="mip-premium-admin"><main id="app"><div class="mp-filas"><div class="mp-cabeza"><span>ESTADO</span><span>PEDIDO</span><span>CLIENTE</span><span>PAGO</span><span class="der">TOTAL</span><span>ACCIÓN</span><span></span></div>'+fila(false)+fila(true)+'</div></main></body>');
 await page.addStyleTag({content:css});await page.waitForTimeout(150);
 const m=await page.evaluate(()=>({ov:document.documentElement.scrollWidth-innerWidth,sellos:[...document.querySelectorAll('.mp-sello')].map(e=>{const r=e.getBoundingClientRect(),p=e.closest('.mp-resumen').getBoundingClientRect();return r.right<=p.right+1&&r.left>=p.left-1;}),flecha:[...document.querySelectorAll('.mp-flecha')].map(e=>{const r=e.getBoundingClientRect(),p=e.closest('.mp-resumen').getBoundingClientRect();return [e.scrollWidth<=e.clientWidth+1,r.right<=p.right+1,r.height>=24];})}));
 assert.ok(m.ov<=1,'panel sin desborde horizontal');
 assert.ok(m.sellos.every(Boolean),'ningún sello («Comprobante recibido») se corta por el borde');
 m.flecha.forEach(f=>assert.ok(f[0]&&f[1],'«Ver detalle ▾» cabe completo'));
 const ws=await page.evaluate(()=>getComputedStyle(document.querySelector('.mp-sello')).wordSpacing);
 assert.notEqual(ws,'normal','espacio entre palabras definido en el panel');
 await page.screenshot({path:`capturas-mejoras/panel-${w}.png`,fullPage:true});
 console.log('PASS '+w+'px: sugeridos − cantidad +, pedido plegado, pantalla de la foto sin repetidos, visor con herramientas, panel «Ver detalle».');
 }finally{await browser.close();}
}
(async()=>{try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 for(const [w,h] of [[360,780],[430,900],[1280,900]])await recorrer(w,h,url);}finally{server.close();}})().catch(e=>{console.error(e);process.exit(1);});
