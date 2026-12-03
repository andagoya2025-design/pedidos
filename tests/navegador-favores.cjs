// 3.1.71 — Favores en navegador real (iPhone/WebKit, Android y escritorio/Chromium). Solo datos ficticios; sin red.
// Apagado: ni el cliente ni el panel muestran nada nuevo (solo la tarjeta del interruptor en Configuración del dueño).
// Encendido: el cliente pide y consulta; el panel lista, acepta con tarifa y asigna; textos del cliente no inyectan HTML.
const assert=require('node:assert/strict'),fs=require('node:fs');const {chromium,webkit,devices}=require('playwright');const read=p=>fs.readFileSync(p,'utf8');
async function base(page){
 await page.route('**/*',r=>r.abort());
 await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><div class="pedir-portada">Portada</div><button id="btn-mi-pedido" hidden>Mi pedido</button><main id="contenido"></main>');
 await page.addStyleTag({content:read('css/app.css')});await page.addScriptTag({content:read('js/ui.js')});
 await page.addScriptTag({content:'window.llamadas=[];window.respuestas={};window.APP_CONFIG={configurada:true};window.DATOS={pedir:async(a,d,o)=>{llamadas.push({a,d:JSON.parse(JSON.stringify(d||{})),o});const r=respuestas[a];if(r instanceof Error)throw r;return typeof r==="function"?r(d):(r||{});}};'});
}
async function cliente(browser,device,label){
 const page=await browser.newPage(device),errors=[];page.on('pageerror',e=>errors.push(e.message));await base(page);
 await page.addScriptTag({content:read('js/favores-cliente.js')});
 // Apagado: la respuesta del menú se observa, pero la página no cambia
 const antes=await page.evaluate(()=>document.body.innerHTML);
 await page.evaluate(()=>{respuestas.menuPublico={config:{favores_activo:'NO',favores_nombre:'Mandados'}};return DATOS.pedir('menuPublico',{})});await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>document.body.innerHTML),antes,label+': apagado, la página del cliente queda idéntica');
 assert.equal(await page.evaluate(()=>llamadas.length),1,label+': sin consultas extra al servidor');
 // Script anterior (sin campos de favores): tampoco cambia nada
 await page.evaluate(()=>{respuestas.menuPublico={config:{}};return DATOS.pedir('menuPublico',{})});await page.waitForTimeout(50);
 assert.equal(await page.locator('#fav-entrada').count(),0,label+': con script viejo no aparece');
 // Encendido
 await page.evaluate(()=>{respuestas.menuPublico={config:{favores_activo:'SI',favores_nombre:'Mandados'}};return DATOS.pedir('menuPublico',{})});
 await page.locator('#fav-entrada').waitFor();assert.match(await page.locator('#fav-pedir').innerText(),/Mandados/);
 const b=await page.locator('#fav-pedir').boundingBox();assert.ok(b.height>=40,label+': botón fácil de tocar');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde horizontal');
 await page.evaluate(()=>{respuestas.favorCrear={favor:{numero:'FAV-0007',estado:'Recibido'}};});
 await page.locator('#fav-pedir').click();
 await page.getByRole('button',{name:'Enviar'}).click();await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>llamadas.filter(x=>x.a==='favorCrear').length),0,label+': incompleto no se envía');
 await page.fill('#fv-desc','Comprar paracetamol');await page.fill('#fv-recoger','Farmacia del centro');await page.fill('#fv-destino','Av. Siempre Viva 123');
 await page.fill('#fv-nombre','<img src=x onerror=window.xss=1>');await page.fill('#fv-tel','0991234567');
 await page.getByRole('button',{name:'Enviar'}).click();
 await page.getByText('Recibido: FAV-0007').waitFor();
 const c=await page.evaluate(()=>llamadas.filter(x=>x.a==='favorCrear')[0]);
 assert.match(c.d.op_id,/^fav-[0-9a-f]{24}$/);assert.equal(c.d.telefono,'0991234567');assert.equal(c.o.guardar,true);
 await page.getByRole('button',{name:'Entendido'}).click();
 // Consultar: llena solo con lo guardado y muestra estado sin inyectar HTML
 await page.evaluate(()=>{respuestas.favorConsultar={encontrado:true,favor:{numero:'FAV-0007',estado:'Asignado',descripcion:'<b onclick=1>x</b>',tarifa:2.5,costo_estimado:'',motorizado:'Pedro',nota_local:''}};});
 await page.locator('#fav-ver').click();// en esta página de prueba el navegador no permite memoria local: se escribe a mano (en el sitio real se rellena solo)
 await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==='fv-num'); // 3.1.73: la ventana pone el foco a los 30 ms; se espera para no escribir en otro campo
 await page.fill('#fv-num','FAV-0007');await page.fill('#fv-tel2','0991234567');
 await page.getByRole('button',{name:'Ver',exact:true}).click();await page.getByText('Te lo lleva').waitFor();
 assert.equal(await page.locator('.ventana b[onclick]').count(),0,label+': el texto no se convierte en HTML');
 assert.equal(await page.evaluate(()=>window.xss),undefined);
 assert.deepEqual(errors,[]);await page.close();
}
async function panel(browser,device,label){
 const page=await browser.newPage(device),errors=[];page.on('pageerror',e=>errors.push(e.message));await base(page);
 await page.addScriptTag({content:'window.APP={vistas:{config:{titulo:"Configuración",roles:["dueno"],pintar:c=>{c.innerHTML="<h1>Configuración</h1><div id=cfg-cuerpo></div>"}}},publico:{favores_activo:"NO"},sesion:{rol:"dueno",usuario:"jefe"},local:"L1"};'});
 await page.addScriptTag({content:read('js/favores.js')});
 // Apagado: el menú no lo muestra a nadie
 assert.deepEqual(await page.evaluate(()=>APP.vistas.favores.roles),[],label+': apagado no aparece en el menú');
 await page.evaluate(()=>APP.vistas.config.pintar(document.getElementById('contenido')));
 assert.equal(await page.locator('#fav-config').count(),1,label+': el dueño ve el interruptor en Configuración');
 assert.equal(await page.isChecked('#fav-activo'),false);
 await page.evaluate(()=>{APP.sesion={rol:'cajero',usuario:'caja1'};APP.vistas.config.pintar(document.getElementById('contenido'));});
 assert.equal(await page.locator('#fav-config').count(),0,label+': el cajero no ve el interruptor');
 // Encendido
 await page.evaluate(()=>{APP.sesion={rol:'dueno',usuario:'jefe'};APP.publico={favores_activo:'SI',favores_nombre:'Mandados'};});
 assert.deepEqual(await page.evaluate(()=>APP.vistas.favores.roles),['dueno','cajero']);assert.equal(await page.evaluate(()=>APP.vistas.favores.titulo),'Mandados');
 await page.evaluate(()=>{respuestas.favoresListar={activo:true,nombre:'Mandados',favores:[{id:'F1',numero:'FAV-0001',estado:'Recibido',descripcion:'<img src=x onerror=window.xss=1>',recoger:'Farmacia',destino:'Casa',cliente_nombre:'Ana',cliente_telefono:'+593991234567',tarifa:'',costo_estimado:'',nota_local:'',motorizado:'',local_id:'L1'}]};respuestas.favorActualizar={};});
 await page.evaluate(()=>APP.vistas.favores.pintar(document.getElementById('contenido')));
 await page.locator('[data-favor="FAV-0001"]').waitFor();
 assert.equal(await page.evaluate(()=>window.xss),undefined,label+': la descripción no ejecuta nada');
 assert.equal(await page.locator('a[href="https://wa.me/593991234567"]').count(),1,label+': WhatsApp del cliente');
 await page.locator('[data-fav="aceptar"]').click();
 await page.getByRole('button',{name:'Aceptar',exact:true}).last().click();await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>llamadas.filter(x=>x.a==='favorActualizar').length),0,label+': sin tarifa no acepta');
 await page.fill('#fav-tarifa','2,50');await page.getByRole('button',{name:'Aceptar',exact:true}).last().click();
 await page.waitForFunction(()=>llamadas.some(x=>x.a==='favorActualizar'));
 const u=await page.evaluate(()=>llamadas.filter(x=>x.a==='favorActualizar')[0]);
 assert.deepEqual([u.d.id,u.d.estado,u.d.tarifa],['F1','Aceptado','2.50']);assert.equal(u.o.guardar,true);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde horizontal');
 assert.deepEqual(errors,[]);await page.close();
}
(async()=>{for(const [engine,device,label] of [[webkit,devices['iPhone SE'],'iPhone SE'],[chromium,{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'Android compacto'],[chromium,{viewport:{width:1366,height:768}},'Escritorio']]){
 const browser=await engine.launch();try{await cliente(browser,device,label);await panel(browser,device,label);console.log('PASS '+label+': favores apagado sin cambios y encendido completo');}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exit(1);});
