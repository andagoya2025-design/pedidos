'use strict';
// 3.1.74 — Favores igual que los pedidos de comida, en navegador real (iPhone/WebKit, Android y escritorio/Chromium). Datos ficticios, sin red.
// Panel: «Enviar precio» → «Esperando al cliente»; «Ana aceptó el precio» suena una vez y la lista se actualiza sola con la firma;
// «Ana pide cancelar» con Aceptar/Rechazar; «Cambiar motorizado» sin el actual. Con el script 3.1.45 (sin flujo 2) los botones de antes.
// Cliente: voz «Tu precio está listo», ventana «Precio del servicio» con «Sí, acepto», «Solicitar cancelación», dos favores a la vez.
const assert=require('node:assert/strict'),fs=require('node:fs');const {chromium,webkit,devices}=require('playwright');const read=p=>fs.readFileSync(p,'utf8');
const VOZ='Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{getVoices:()=>[{lang:"es-MX"}],speak:u=>{if(u.volume>0)spoken.push(u.text);setTimeout(()=>u.onend(),1)},cancel:()=>{}}});window.SpeechSynthesisUtterance=function(t){this.text=t};window.spoken=[];';
const DATOS='window.llamadas=[];window.respuestas={};window.APP_CONFIG={configurada:true,url:"ficticio"};window.DATOS={ocupado:()=>false,pedir:async(a,d,o)=>{llamadas.push({a,d:JSON.parse(JSON.stringify(d||{})),o});const r=respuestas[a];if(r instanceof Error)throw r;return typeof r==="function"?r(d):(r||{});}};';
async function nueva(browser,device,html){
 const ctx=await browser.newContext({...device,permissions:['geolocation'],geolocation:{latitude:-0.1807,longitude:-78.4678}});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Página servida en https ficticio (sin red real): la ubicación del navegador solo existe en sitios seguros, como en el sitio real.
 await page.route('**/*',r=>r.request().url()==='https://mipedido.prueba/'?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body>'+html+'</body>'}):r.abort());
 await page.goto('https://mipedido.prueba/');
 await page.addStyleTag({content:read('css/app.css')});
 return {ctx,page,errors};
}
const FAVOR=(x)=>Object.assign({id:'F1',numero:'FAV-0001',estado:'Recibido',descripcion:'Paracetamol',recoger:'Farmacia',destino:'Casa',recoger_lat:'',recoger_lng:'',lat:'',lng:'',cliente_nombre:'Ana María',cliente_telefono:'+593991234567',tarifa:'',costo_estimado:'',nota_local:'',motorizado:'',motorizado_id:'',local_id:'L1',tiene_foto:false,respuesta_cliente:'',cancelacion:'',motivo_cliente:''},x);
async function panel(browser,device,label){
 const header=read('index.html').match(/<header class="cabecera">[\s\S]*?<\/header>/)[0];
 const {ctx,page,errors}=await nueva(browser,device,header+'<main id="contenido"></main>');
 await page.addScriptTag({content:read('js/ui.js')});
 await page.addScriptTag({content:DATOS+VOZ+'window.APP={vistas:{},publico:{favores_activo:"SI",favores_nombre:"Mandados"},sesion:{usuario_id:"U1",usuario:"jefe",rol:"dueno"},local:"L1",vistaActual:"favores",ir:v=>window.dest=v};var mem={};window.APP_MEMORIA={leer:k=>mem[k],guardar:(k,v)=>mem[k]=v};window.beeps=0;UI.sonar=()=>beeps++;UI.desbloquearSonido=()=>{};UI.pedirNotificaciones=async()=>{};'});
 for(const f of ['js/qr.js','js/voz.js','js/notificaciones.js','js/favores.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{UI.sonar=()=>beeps++;document.dispatchEvent(new Event('DOMContentLoaded'));});
 await page.locator('#mip-avisos').click();await page.getByRole('button',{name:'Configurar avisos'}).click();await page.locator('#mip-modo').waitFor({state:'visible'});await page.getByRole('button',{name:'Guardar y activar audio',exact:true}).click();
 await page.evaluate(()=>MIP_AVISOS.configurar('voz',80));
 // Script 3.1.45 (sin flujo 2): los botones de siempre
 await page.evaluate(F=>{respuestas.favoresListar={activo:true,nombre:'Mandados',favores:[F]};return APP.vistas.favores.pintar(document.getElementById('contenido'));},FAVOR({}));
 await page.locator('[data-favor="FAV-0001"]').waitFor();
 assert.equal(await page.locator('[data-fav="aceptar"]').count(),1,label+': script viejo, botón «Aceptar» de antes');assert.equal(await page.locator('[data-fav="precio"]').count(),0);
 // Script 3.1.46: «Enviar precio»
 await page.evaluate(F=>{respuestas.favoresListar={activo:true,flujo:2,nombre:'Mandados',favores:[F]};return APP.vistas.favores.pintar(document.getElementById('contenido'));},FAVOR({}));
 await page.locator('[data-fav="precio"]').waitFor();assert.equal(await page.locator('[data-fav="aceptar"]').count(),0);
 await page.locator('[data-fav="precio"]').click();await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==='fav-tarifa');
 await page.fill('#fav-tarifa','3,50');await page.fill('#fav-costo','12');
 await page.evaluate(F=>{respuestas.favorActualizar={favor:F};respuestas.favoresListar.favores=[F];},FAVOR({estado:'Por confirmar',tarifa:3.5,costo_estimado:12}));
 await page.getByRole('dialog').getByRole('button',{name:'Enviar precio',exact:true}).click();
 await page.waitForFunction(()=>llamadas.some(x=>x.a==='favorActualizar'));
 const act=await page.evaluate(()=>llamadas.filter(x=>x.a==='favorActualizar')[0]);
 assert.deepEqual([act.d.estado,act.d.tarifa,act.d.costo_estimado,act.o.guardar],['Por confirmar','3.50','12',true]);
 await page.getByText('Esperando que Ana acepte el precio').waitFor();assert.match(await page.locator('[data-favor="FAV-0001"] .etiqueta').innerText(),/Esperando al cliente/);
 assert.equal(await page.locator('[data-fav="asignar"]').count(),0,label+': no se asigna antes de que el cliente acepte');
 // Primera firma (no recarga); el cliente acepta: suena una vez y la lista se actualiza sola
 await page.evaluate(()=>{respuestas.pedidosNuevos={ultimo:0,pedidos:[],solicitudes:[],ayudas:[],favores:[],favores_eventos:[],favores_firma:'1:a'};return DATOS.pedir('pedidosNuevos',{local_id:'L1'});});await page.waitForTimeout(300);
 const listados=await page.evaluate(()=>llamadas.filter(x=>x.a==='favoresListar').length);
 await page.evaluate(F=>{respuestas.favoresListar.favores=[F];respuestas.pedidosNuevos={ultimo:0,pedidos:[],solicitudes:[],ayudas:[],favores:[],favores_eventos:[{id:'F1:acepto:1',numero:'FAV-0001',estado:'acepto',nombre_aviso:'Ana'}],favores_firma:'1:b'};return DATOS.pedir('pedidosNuevos',{local_id:'L1'});},FAVOR({estado:'Aceptado',tarifa:3.5,respuesta_cliente:'Acepta'}));
 await page.waitForFunction(()=>spoken.length===1);assert.equal(await page.evaluate(()=>spoken[0]),'Mandados: Ana aceptó el precio.');
 await page.getByText('Ana aceptó el precio. Asigna un motorizado').waitFor();
 assert.equal(await page.evaluate(()=>llamadas.filter(x=>x.a==='favoresListar').length),listados+1,label+': se actualizó sola, una vez');
 await page.evaluate(()=>DATOS.pedir('pedidosNuevos',{local_id:'L1'}));await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>spoken.length),1,label+': no repite');assert.equal(await page.evaluate(()=>llamadas.filter(x=>x.a==='favoresListar').length),listados+1,label+': misma firma, no recarga');
 // Asignado: «Cambiar motorizado» sin el actual
 await page.evaluate(F=>{respuestas.favoresListar.favores=[F];respuestas.motorizadosListar={motorizados:[{id:'M1',nombre:'Pedro',activo:true},{id:'M3',nombre:'Luis',activo:true},{id:'M4',nombre:'Inactivo',activo:false}]};return APP.vistas.favores.pintar(document.getElementById('contenido'));},FAVOR({estado:'Asignado',tarifa:3.5,motorizado:'Pedro',motorizado_id:'M1',respuesta_cliente:'Acepta'}));
 await page.locator('[data-fav="cambiar"]').click();await page.locator('#fav-moto').waitFor();
 assert.deepEqual(await page.locator('#fav-moto option').allInnerTexts(),['Luis'],label+': sin el motorizado actual ni inactivos');
 await page.getByRole('dialog').getByRole('button',{name:'Cambiar',exact:true}).click();
 await page.waitForFunction(()=>llamadas.filter(x=>x.a==='favorActualizar').length===2);
 const c2=await page.evaluate(()=>llamadas.filter(x=>x.a==='favorActualizar')[1].d);assert.deepEqual([c2.estado,c2.motorizado_id],['Asignado','M3']);
 // El cliente pide cancelar: banda con motivo como texto; aceptar / rechazar
 await page.evaluate(F=>{respuestas.favoresListar.favores=[F];respuestas.pedidosNuevos={ultimo:0,pedidos:[],solicitudes:[],ayudas:[],favores:[],favores_eventos:[{id:'F1:cancelar:2',numero:'FAV-0001',estado:'cancelar',nombre_aviso:'Ana'}],favores_firma:'1:c'};return DATOS.pedir('pedidosNuevos',{local_id:'L1'});},FAVOR({estado:'Asignado',tarifa:3.5,motorizado:'Luis',motorizado_id:'M3',cancelacion:'Pendiente',motivo_cliente:'<b>me equivoqué</b>'}));
 await page.waitForFunction(()=>spoken.length===2);assert.equal(await page.evaluate(()=>spoken[1]),'Mandados: Ana pide cancelar.');
 await page.locator('[data-fav="cancel_no"]').waitFor();
 assert.equal(await page.locator('[data-fav-banda] b:has-text("me equivoqué")').count(),0,label+': el motivo no se convierte en HTML');
 assert.equal(await page.locator('[data-fav="entregado"]').count(),0,label+': mientras decide, no se marca entregado');
 await page.locator('[data-fav="cancel_no"]').click();await page.getByRole('dialog').getByRole('button',{name:'Sí, rechazar'}).click();
 await page.waitForFunction(()=>llamadas.filter(x=>x.a==='favorActualizar').length===3);
 assert.deepEqual(await page.evaluate(()=>llamadas.filter(x=>x.a==='favorActualizar')[2].d),{id:'F1',cancelacion:'rechazar'});
 await page.locator('[data-fav="cancel_si"]').click();await page.getByRole('dialog').getByRole('button',{name:'Sí',exact:true}).click();
 await page.waitForFunction(()=>llamadas.filter(x=>x.a==='favorActualizar').length===4);
 assert.equal(await page.evaluate(()=>llamadas.filter(x=>x.a==='favorActualizar')[3].d.estado),'Cancelado');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde');
 assert.deepEqual(errors,[]);await ctx.close();
}
async function cliente(browser,device,label){
 const {ctx,page,errors}=await nueva(browser,device,'<div class="pedir-portada">Portada</div><button id="btn-mi-pedido" hidden>Mi pedido</button>');
 const label2=label;
 const esperar=async(fn)=>{for(let i=0;i<100;i++){await page.clock.runFor(200);if(await page.evaluate(fn))return;}throw new Error(label2+': no ocurrió '+fn+' · '+(await page.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,500));};
 await page.addScriptTag({content:read('js/ui.js')});
 await page.addScriptTag({content:DATOS+VOZ+'window.APP_MEMORIA={leer:()=>undefined,guardar:()=>{}};window.MIP_CLIENTE_AVISOS={modo:()=>"voz"};window.MIP_VOZ={hablar:t=>{spoken.push(t);return true;}};'});
 for(const f of ['js/comun.js','js/favores-cliente.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{respuestas.menuPublico={config:{favores_activo:'SI',favores_nombre:'Mandados',whatsapp:'0990000000'}};return DATOS.pedir('menuPublico',{})});
 await page.locator('#fav-entrada').waitFor();
 assert.match(await page.locator('#fav-ver').innerText(),/Ver mi pedido de mandados/);
 // Dos favores
 for(const n of ['FAV-0007','FAV-0008']){
  await page.locator('#fav-pedir').click();await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==='fv-desc');
  await page.fill('#fv-desc','Comprar paracetamol');await page.fill('#fv-recoger','Farmacia');await page.fill('#fv-destino','Casa');await page.fill('#fv-nombre','Ana');await page.fill('#fv-tel','0991234567');
  await page.evaluate(n=>{respuestas.favorCrear={favor:{numero:n,estado:'Recibido',flujo:2,tarifa:'',costo_estimado:''}};},n);
  await page.getByRole('button',{name:'Enviar'}).click();await page.getByText('Recibido: '+n).waitFor();await page.getByRole('button',{name:'Entendido'}).click();await page.waitForFunction(()=>!document.querySelector('.velo'));
 }
 assert.match(await page.locator('#fav-estado').innerText(),/Mis pedidos de mandados \(2 en curso\)/);
 assert.equal(await page.locator('#fav-estado [data-fav-num]').count(),2);
 // El local manda precio al FAV-0007: voz y ventana «Precio del servicio»
 await page.clock.install();
 await page.evaluate(()=>{respuestas.favorConsultar=d=>({encontrado:true,favor:d.numero==='FAV-0007'?{numero:'FAV-0007',estado:'Por confirmar',flujo:2,descripcion:'x',tarifa:3.5,costo_estimado:12,nota_local:'',motorizado:'',puede_responder:true,puede_cancelar:true,respuesta_cliente:'',cancelacion:''}:{numero:'FAV-0008',estado:'Recibido',flujo:2,descripcion:'y',tarifa:'',costo_estimado:'',nota_local:'',motorizado:'',puede_responder:false,puede_cancelar:true,respuesta_cliente:'',cancelacion:''}});});
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange'))); // al volver a la página consulta enseguida (y desde aquí el reloj es simulado)
 await esperar(()=>!!document.querySelector('.velo')&&/Precio del servicio/.test(document.querySelector('.velo').innerText));
 assert.deepEqual(await page.evaluate(()=>spoken),['Tu pedido de mandados tiene precio. Tu precio está listo: revísalo y acéptalo.']);
 assert.match(await page.locator('.velo').innerText(),/\$?\s?3[,.]50/);assert.match(await page.locator('.velo').innerText(),/según la factura/);
 await page.evaluate(()=>{respuestas.favorResponder={favor:{numero:'FAV-0007',estado:'Aceptado',flujo:2,descripcion:'x',tarifa:3.5,costo_estimado:12,nota_local:'',motorizado:'',puede_responder:false,puede_cancelar:true,respuesta_cliente:'Acepta',cancelacion:''}};});
 await page.getByRole('dialog').getByRole('button',{name:'Sí, acepto'}).dispatchEvent('click');await esperar(()=>llamadas.some(x=>x.a==='favorResponder'));
 const r=await page.evaluate(()=>llamadas.find(x=>x.a==='favorResponder'));
 assert.deepEqual([r.d.numero,r.d.telefono,r.d.acepta,r.d.tarifa,r.o.guardar],['FAV-0007','0991234567',true,3.5,true]);
 await esperar(()=>!document.querySelector('.velo'));
 // Solicitar cancelación del FAV-0008 (sin motorizado: al toque)
 await page.evaluate(()=>{respuestas.favorCancelarSolicitar={cancelado:true,favor:{numero:'FAV-0008',estado:'Cancelado',flujo:2,descripcion:'y',tarifa:'',costo_estimado:'',nota_local:'',motorizado:'',puede_responder:false,puede_cancelar:false,respuesta_cliente:'',cancelacion:'Aceptada'}};});
 await page.locator('[data-fav-cancelar="FAV-0008"]').dispatchEvent('click');await esperar(()=>!!document.getElementById('fv-motivo'));
 await page.evaluate(()=>{document.getElementById('fv-motivo').value='Ya no lo necesito';});
 await page.getByRole('dialog').getByRole('button',{name:'Sí, cancelar'}).dispatchEvent('click');await esperar(()=>llamadas.some(x=>x.a==='favorCancelarSolicitar'));
 const c=await page.evaluate(()=>llamadas.find(x=>x.a==='favorCancelarSolicitar'));assert.deepEqual([c.d.numero,c.d.motivo],['FAV-0008','Ya no lo necesito']);
 await esperar(()=>/fue cancelado/.test(document.getElementById('fav-estado').innerText));
 // En camino: ya no se puede cancelar desde la app; se ofrece escribir al local
 await page.evaluate(()=>{respuestas.favorConsultar=()=>({encontrado:true,favor:{numero:'FAV-0007',estado:'En camino',flujo:2,descripcion:'x',tarifa:3.5,costo_estimado:12,nota_local:'',motorizado:'Pedro',motorizado_placa:'ABC',puede_responder:false,puede_cancelar:false,respuesta_cliente:'Acepta',cancelacion:''}});});
 await page.clock.runFor(26000);await esperar(()=>/llama al local/.test(document.getElementById('fav-estado').innerText));
 assert.equal(await page.locator('[data-fav-cancelar="FAV-0007"]').count(),0);
 assert.equal(await page.locator('#fav-estado a[href="https://wa.me/0990000000"]').count(),1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde');
 assert.deepEqual(errors,[]);await ctx.close();
}
(async()=>{for(const [engine,device,label] of [[webkit,devices['iPhone SE'],'iPhone SE'],[chromium,{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'Android compacto'],[chromium,{viewport:{width:1366,height:768}},'Escritorio']]){
 const browser=await engine.launch();try{await panel(browser,device,label);await cliente(browser,device,label);console.log('PASS '+label+': favores 3.1.46 (precio, cancelación, cambiar motorizado, varios favores)');}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exit(1);});
