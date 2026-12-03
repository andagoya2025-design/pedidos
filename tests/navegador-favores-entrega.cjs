// 3.1.72 — Favores entrega 1 y 2 en navegador real (iPhone/WebKit, Android y escritorio/Chromium). Solo datos ficticios; sin red.
// Local: voz «Nuevo favor de Ana» con el motor de avisos real (una sola vez, respeta silencio, campana abre Favores).
// Motorizado: tarjeta de favor en Mis entregas, Salí / Entregado, voz al asignar y al retirar, resiste el repintado.
// Cliente: enlace de Google Maps y «Usar mi ubicación», «Cómo va tu favor» que se actualiza solo y avisa con voz.
// Sin el campo «favores» (servicio apagado o script viejo) nada cambia. Ningún texto se convierte en HTML.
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
async function local(browser,device,label){
 const header=read('index.html').match(/<header class="cabecera">[\s\S]*?<\/header>/)[0];
 const {ctx,page,errors}=await nueva(browser,device,header+'<main id="contenido"></main>');
 await page.addScriptTag({content:read('js/ui.js')});
 await page.addScriptTag({content:DATOS+VOZ+'window.APP={vistas:{},publico:{favores_activo:"SI",favores_nombre:"Mandados"},sesion:{usuario_id:"U1",usuario:"jefe",rol:"dueno"},local:"L1",ir:v=>window.dest=v};var mem={};window.APP_MEMORIA={leer:k=>mem[k],guardar:(k,v)=>mem[k]=v};window.beeps=0;UI.sonar=()=>beeps++;UI.desbloquearSonido=()=>{};UI.pedirNotificaciones=async()=>{};'});
 for(const f of ['js/qr.js','js/voz.js','js/notificaciones.js','js/favores.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{UI.sonar=()=>beeps++;document.dispatchEvent(new Event('DOMContentLoaded'));});
 await page.locator('#mip-avisos').click();await page.getByRole('button',{name:'Configurar avisos'}).click();await page.locator('#mip-modo').waitFor({state:'visible'});await page.getByRole('button',{name:'Guardar y activar audio',exact:true}).click();
 await page.evaluate(()=>MIP_AVISOS.configurar('voz',80));
 // Sin el campo «favores» (apagado o script viejo): nada
 await page.evaluate(()=>{respuestas.pedidosNuevos={ultimo:0,pedidos:[],solicitudes:[],ayudas:[]};return DATOS.pedir('pedidosNuevos',{local_id:'L1'});});await page.waitForTimeout(300);
 assert.deepEqual(await page.evaluate(()=>spoken),[],label+': sin favores no suena nada');
 // Favor nuevo: voz con el primer nombre, una sola vez aunque el vigía consulte de nuevo
 await page.evaluate(()=>{respuestas.pedidosNuevos={ultimo:0,pedidos:[],solicitudes:[],ayudas:[],favores:[{id:'F1',numero:'FAV-0001',nombre_aviso:'Ana'}]};return DATOS.pedir('pedidosNuevos',{local_id:'L1'});});
 await page.waitForFunction(()=>spoken.length===1);assert.equal(await page.evaluate(()=>spoken[0]),'Mandados: nuevo pedido de Ana.','3.1.73: con el nombre del servicio');
 await page.evaluate(()=>DATOS.pedir('pedidosNuevos',{local_id:'L1'}));await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>spoken.length),1,label+': no repite el mismo favor');
 assert.equal(await page.locator('#mip-avisos-num').innerText(),'1');
 // Silencio: no suena (pero la campana sí lo anota)
 await page.evaluate(()=>{MIP_AVISOS.configurar('silencio',80);respuestas.pedidosNuevos.favores=[{id:'F2',numero:'FAV-0002',nombre_aviso:''}];return DATOS.pedir('pedidosNuevos',{local_id:'L1'});});await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>spoken.length+beeps),1,label+': en silencio no suena');
 // Timbre + voz con pedido y favor juntos: una sola frase sin errores
 await page.evaluate(()=>{MIP_AVISOS.configurar('ambos',80);MIP_AVISOS.registrar('pedido',[{id:'P9',numero:'PED-0009',nombre_aviso:'Luis'}]);respuestas.pedidosNuevos.favores=[{id:'F3',numero:'FAV-0003',nombre_aviso:'Rosa'}];return DATOS.pedir('pedidosNuevos',{local_id:'L1'});});
 await page.waitForFunction(()=>spoken.length===2,null,{timeout:4000});
 assert.equal(await page.evaluate(()=>spoken[1]),'Nuevo pedido de Luis. Mandados: nuevo pedido de Rosa.');
 // La campana abre Favores
 await page.locator('#mip-avisos').click();await page.locator('[data-aviso="favor:F1"]').click();assert.equal(await page.evaluate(()=>dest),'favores');
 // Panel: botones de mapa (punto o texto), «En camino» y foto de factura
 await page.evaluate(()=>{respuestas.favoresListar={activo:true,nombre:'Mandados',favores:[{id:'F1',numero:'FAV-0001',estado:'En camino',descripcion:'Paracetamol',recoger:'Farmacia "del" centro',destino:'Casa <b>',recoger_lat:-0.22,recoger_lng:-78.51,lat:'',lng:'',cliente_nombre:'Ana',cliente_telefono:'+593991234567',tarifa:2.5,costo_estimado:'',nota_local:'',motorizado:'Pedro',local_id:'L1',tiene_foto:true}]};respuestas.favorFotoVer={numero:'FAV-0001',imagen:'data:image/png;base64,iVBORw0KGgo='};});
 await page.evaluate(()=>APP.vistas.favores.pintar(document.getElementById('contenido')));await page.locator('[data-favor="FAV-0001"]').waitFor();
 assert.equal(await page.locator('a:has-text("Ver recogida")').getAttribute('href'),'https://www.google.com/maps?q=-0.22,-78.51');
 assert.equal(await page.locator('a:has-text("Ver destino")').getAttribute('href'),'https://www.google.com/maps/search/?api=1&query=Casa%20%3Cb%3E');
 assert.equal(await page.locator('[data-favor] b:not(:has-text("FAV"))').filter({hasText:'Casa'}).count(),0,label+': el destino no se convierte en HTML');
 assert.equal(await page.locator('[data-fav="entregado"]').count(),1,label+': en camino el local puede cerrarlo');
 await page.locator('[data-fav="foto"]').click();await page.locator('#fav-foto img').waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde');
 assert.deepEqual(errors,[]);await ctx.close();
}
async function motorizado(browser,device,label){
 const {ctx,page,errors}=await nueva(browser,device,'<main id="contenido"><div id="en-cuerpo"><div class="tarjeta turno">Turno</div><div class="banda" id="banda-rastreo" hidden></div><h3>Por entregar (0)</h3></div></main>');
 await page.addScriptTag({content:read('js/ui.js')});
 await page.addScriptTag({content:DATOS+'window.APP={vistas:{},publico:{favores_activo:"SI",favores_nombre:"Mandados"},sesion:{usuario_id:"U9",usuario:"pedro",rol:"motorizado"},vistaActual:"entregas"};window.avisos=[];window.MIP_AVISOS={registrar:(t,i)=>{avisos.push([t,i.map(x=>x.numero)]);return true;}};'});
 for(const f of ['js/comun.js','js/qr.js','js/favores.js'])await page.addScriptTag({content:read(f)});
 const F=(e,extra)=>({id:'F1',numero:'FAV-0001',estado:e,descripcion:'<img src=x onerror=window.xss=1>',recoger:'Farmacia',destino:'Av. Amazonas',recoger_lat:'',recoger_lng:'',lat:-0.18,lng:-78.46,cliente_nombre:'Ana María',cliente_telefono:'+593991234567',tarifa:2.5,costo_estimado:5,nota_local:'',creado:'2026-12-03T10:00:00Z',en_camino:'',entregado:'',tiene_foto:false,...extra});
 // Sin campo «favores»: nada
 await page.evaluate(()=>{respuestas.misEntregas={pedidos:[]};return DATOS.pedir('misEntregas',{});});await page.waitForTimeout(100);
 assert.equal(await page.locator('#fav-moto').count(),0);assert.deepEqual(await page.evaluate(()=>avisos),[]);
 // Asignado: aparece debajo de la banda de rastreo, con voz «favor asignado»
 await page.evaluate(f=>{respuestas.misEntregas={pedidos:[],favores:[f]};return DATOS.pedir('misEntregas',{});},F('Asignado'));
 await page.locator('#fav-moto [data-favor="FAV-0001"]').waitFor();
 assert.deepEqual(await page.evaluate(()=>avisos),[['favorMoto',['FAV-0001']]]);
 assert.equal(await page.evaluate(()=>document.getElementById('banda-rastreo').nextElementSibling.id),'fav-moto');
 assert.equal(await page.evaluate(()=>window.xss),undefined,label+': la descripción no ejecuta nada');
 assert.match(await page.locator('#fav-moto').innerText(),/compra aprox\./);
 // Mis entregas se repinta (como hace motorizados.js): la tarjeta vuelve sola
 await page.evaluate(()=>{document.getElementById('en-cuerpo').innerHTML='<div class="banda" id="banda-rastreo"></div><h3>Por entregar (1)</h3>';});
 await page.locator('#fav-moto').waitFor();
 // Salí
 await page.evaluate(f=>{respuestas.favorSali={favor:f};respuestas.misEntregas={pedidos:[],favores:[f]};},F('En camino'));
 await page.locator('[data-fm="sali"]').click();await page.locator('[data-fm="entregado"]').waitFor();
 const s=await page.evaluate(()=>llamadas.find(x=>x.a==='favorSali'));assert.deepEqual(s.d,{id:'F1'});assert.equal(s.o.guardar,true);
 assert.equal(await page.evaluate(()=>avisos.length),1,label+': sin aviso repetido al pasar a en camino');
 // Entregado (sin foto)
 await page.evaluate(f=>{respuestas.favorEntregado={favor:f};respuestas.misEntregas={pedidos:[],favores:[f]};},F('Entregado',{entregado:'2026-12-03T11:00:00Z'}));
 await page.locator('[data-fm="entregado"]').click();await page.getByRole('button',{name:'Sí, entregado'}).click();
 await page.waitForFunction(()=>llamadas.some(x=>x.a==='favorEntregado'));await page.getByText('Entregado',{exact:false}).first().waitFor();
 const e=await page.evaluate(()=>llamadas.find(x=>x.a==='favorEntregado'));assert.equal(e.d.id,'F1');assert.equal(e.d.foto,'');assert.equal(e.o.guardar,true);
 await page.waitForFunction(()=>!document.querySelector('[data-fm="entregado"]'));
 // Otro favor asignado y luego retirado por el local: voz de retiro
 await page.evaluate(f=>{respuestas.misEntregas={pedidos:[],favores:[f]};return DATOS.pedir('misEntregas',{});},F('Asignado',{id:'F2',numero:'FAV-0002'}));
 await page.evaluate(()=>{respuestas.misEntregas={pedidos:[],favores:[]};return DATOS.pedir('misEntregas',{});});await page.waitForTimeout(100);
 assert.deepEqual(await page.evaluate(()=>avisos.map(a=>a[0])),['favorMoto','favorMoto','favorRetiro']);
 assert.equal(await page.locator('#fav-moto').count(),0,label+': sin favores no queda la sección');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde');
 assert.deepEqual(errors,[]);await ctx.close();
}
async function cliente(browser,device,label){
 const esperar=async(fn)=>{for(let i=0;i<100;i++){await page.clock.runFor(200);if(await page.evaluate(fn))return;}throw new Error(label+': no ocurrió '+fn+' · llamadas '+JSON.stringify(await page.evaluate(()=>llamadas.map(x=>x.a)))+' · '+(await page.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,600));}; // con reloj simulado se adelanta el reloj y se revisa
 const {ctx,page,errors}=await nueva(browser,device,'<div class="pedir-portada">Portada</div><button id="btn-mi-pedido" hidden>Mi pedido</button>');
 await page.addScriptTag({content:read('js/ui.js')});
 await page.addScriptTag({content:DATOS+VOZ+'window.APP_MEMORIA={leer:()=>undefined,guardar:()=>{}};window.MIP_CLIENTE_AVISOS={modo:()=>"voz"};window.MIP_VOZ={hablar:t=>{spoken.push(t);return true;}};'});
 for(const f of ['js/comun.js','js/favores-cliente.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{respuestas.menuPublico={config:{favores_activo:'SI',favores_nombre:'Mandados'}};return DATOS.pedir('menuPublico',{})});
 await page.locator('#fav-entrada').waitFor();
 assert.equal(await page.evaluate(()=>llamadas.length),1,label+': sin favor guardado no consulta nada');
 await page.locator('#fav-pedir').click();
 await page.waitForFunction(()=>document.activeElement&&document.activeElement.id==='fv-desc'); // la ventana pone el foco a los 30 ms: se espera para no escribir en otro campo
 await page.fill('#fv-desc','Comprar paracetamol');await page.fill('#fv-recoger','Farmacia del centro');
 // Enlace de mapa: se revisa solo al pegarlo
 await page.evaluate(()=>{respuestas.ubicacionResolver={punto:{lat:-0.2201,lng:-78.5123}};});
 await page.fill('#fv-enlace','https://maps.app.goo.gl/prueba123');await page.locator('#fv-enlace').dispatchEvent('change');
 await page.getByText('Punto encontrado').waitFor();
 // Mi ubicación
 await page.locator('#fv-gps').click();await page.getByText('Ubicación tomada').waitFor();
 await page.fill('#fv-destino','Av. Amazonas y Colón');await page.fill('#fv-nombre','Ana');await page.fill('#fv-tel','0991234567');
 await page.evaluate(()=>{respuestas.favorCrear={favor:{numero:'FAV-0007',estado:'Recibido'}};});
 await page.clock.install(); // desde aquí el reloj es simulado: se adelantan los 25 s del seguimiento sin esperar
 // (con reloj simulado los toques se envían directo: la espera de «quieto» de Playwright usa el reloj de la página)
 await page.getByRole('button',{name:'Enviar'}).dispatchEvent('click');await esperar(()=>/Recibido: FAV-0007/.test(document.body.innerText));
 const c=await page.evaluate(()=>llamadas.find(x=>x.a==='favorCrear'));
 assert.deepEqual([c.d.recoger_lat,c.d.recoger_lng,c.d.lat,c.d.lng],[-0.2201,-78.5123,-0.1807,-78.4678],label+': puntos del mapa enviados');
await page.getByRole('button',{name:'Entendido'}).dispatchEvent('click');await esperar(()=>!document.querySelector('.velo'));
 // Cómo va: se actualiza solo y avisa con voz al cambiar
 await esperar(()=>!!document.getElementById('fav-estado'));assert.match(await page.locator('#fav-estado').innerText(),/FAV-0007/);
 await page.evaluate(()=>{respuestas.favorConsultar={encontrado:true,favor:{numero:'FAV-0007',estado:'En camino',descripcion:'x',tarifa:2.5,costo_estimado:'',motorizado:'Pedro <i>',motorizado_placa:'ABC-123',nota_local:''}};});
 await page.clock.runFor(26000);await esperar(()=>spoken.length===1);
 assert.equal(await page.evaluate(()=>spoken[0]),'Tu pedido de mandados va en camino.');
 assert.match(await page.locator('#fav-estado').innerText(),/Cómo va tu pedido de mandados/);
 assert.match(await page.locator('#fav-estado').innerText(),/Pedro <i> \(ABC-123\)/);assert.equal(await page.locator('#fav-estado i').count(),0,label+': nombre como texto');
 // Entregado: deja de consultar y se puede ocultar
 await page.evaluate(()=>{respuestas.favorConsultar.favor.estado='Entregado';});
 await page.clock.runFor(26000);await esperar(()=>spoken.length===2);
 const n=await page.evaluate(()=>llamadas.filter(x=>x.a==='favorConsultar').length);
 await page.clock.runFor(120000);assert.equal(await page.evaluate(()=>llamadas.filter(x=>x.a==='favorConsultar').length),n,label+': cerrado no consulta más');
 await page.locator('#fav-ocultar').dispatchEvent('click');await page.clock.runFor(200);assert.equal(await page.locator('#fav-estado').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+': sin desborde');
 assert.deepEqual(errors,[]);await ctx.close();
}
(async()=>{for(const [engine,device,label] of [[webkit,devices['iPhone SE'],'iPhone SE'],[chromium,{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'Android compacto'],[chromium,{viewport:{width:1366,height:768}},'Escritorio']]){
 const browser=await engine.launch();try{await local(browser,device,label);await motorizado(browser,device,label);await cliente(browser,device,label);console.log('PASS '+label+': favores entrega 1 y 2 (local, motorizado y cliente)');}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exit(1);});
