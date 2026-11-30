'use strict';
// 3.1.62/63 — Reportes: «Ganancia real» (por periodo y por plato, mermas, clasificación) y qué pasa si el servidor aún no la tiene. Datos ficticios.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium,webkit,devices}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
const GAN={desde:'2026-11-25',hasta:'2026-11-28',local:'TODOS',
 totales:{ventas:51.5,ventas_cubiertas:36.5,cobertura:71,costo:13.65,ganancia:22.85,margen:63},
 dias:[{dia:'2026-11-27',ventas:32.5,costo:12.2,ganancia:20.3},{dia:'2026-11-28',ventas:4,costo:1.45,ganancia:2.55}],
 platos:[
  {plato_id:'P1',nombre:'Seco de pollo',vendidos:4,ventas:16,sin_receta:false,costo_incompleto:false,costo:5.05,ganancia:10.95,margen:68,clase:'estrella'},
  {plato_id:'P6',nombre:'Combo',vendidos:1,ventas:10,sin_receta:false,costo_incompleto:false,costo:1,ganancia:9,margen:90,clase:'acertijo'},
  {plato_id:'P2',nombre:'Encebollado',vendidos:1,ventas:3,sin_receta:false,costo_incompleto:false,costo:1,ganancia:2,margen:67,clase:'acertijo'},
  {plato_id:'P5',nombre:'Jugo',vendidos:6,ventas:6,sin_receta:false,costo_incompleto:false,costo:5.4,ganancia:0.6,margen:10,clase:'caballo'},
  {plato_id:'P7',nombre:'Sopa',vendidos:1,ventas:1.5,sin_receta:false,costo_incompleto:false,costo:1.2,ganancia:0.3,margen:20,clase:'perro'},
  {plato_id:'P4',nombre:'Plato caro',vendidos:1,ventas:5,sin_receta:false,costo_incompleto:false,costo:8,ganancia:-3,margen:-60,clase:null},
  {plato_id:'P8',nombre:'Ensalada',vendidos:1,ventas:2,sin_receta:false,costo_incompleto:true,costo:null,ganancia:null,margen:null,clase:null},
  {plato_id:'P3',nombre:'Churrasco',vendidos:2,ventas:13,sin_receta:true,costo_incompleto:false,costo:null,ganancia:null,margen:null,clase:null}],
 alertas_precio:[{nombre:'Pollo',unidad:'kg',anterior:3.5,actual:4,porcentaje:14.3,fecha:'2026-11-28',platos:['Seco de pollo']}],
 merma:{total:9,salidas:8,faltante:1,costo_teorico:12.2,porcentaje_faltante:8.2,items:[{nombre:'Pollo',unidad:'kg',salidas:2,faltante:0,valor:8,sin_costo:false},{nombre:'Arroz',unidad:'kg',salidas:0,faltante:1,valor:1,sin_costo:false}]}};
const REP={desde:'2026-11-25',hasta:'2026-11-28',hoy:'2026-11-28',totales:{pedidos:0,ventas:0,ticket_promedio:0,minutos_entrega:null,efectivo:0,transferencia:0,envio:0,anulados:0},horas:[],dias:[],platos:[],por_local:[],motorizados:[],cajeros:[]};
async function caso(engine,device,label){
  const browser=await engine.launch();const page=await browser.newPage({...device,serviceWorkers:'block'});page.setDefaultTimeout(8000);const errores=[];page.on('pageerror',e=>errores.push(e.message));
  await page.route('**/*',r=>r.request().url()==='https://demo.invalid/x.html'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body class="mip-premium-admin"><main id="m"></main></body>'}):r.abort());
  await page.goto('https://demo.invalid/x.html');
  for(const p of ['css/app.css','css/modulos.css','css/premium-integral.css'])await page.addStyleTag({content:read(p)});
  await page.addScriptTag({content:read('js/ui.js')});
  await page.addScriptTag({content:'window.__GAN='+JSON.stringify(GAN)+';window.__REP='+JSON.stringify(REP)+';window.__llamadas=[];window.__falla=false;window.APP={vistas:{},sesion:{rol:"dueno"},local:"TODOS",locales:[{id:"L1",nombre:"Local 1",activo:true}],nombreLocal:function(){return "Todos"}};window.DATOS={pedir:async function(a,d){window.__llamadas.push({a:a,d:d});if(a==="reportes")return window.__REP;if(a==="gananciaReporte"){if(window.__falla)throw new Error("Acción no disponible");return window.__GAN;}if(a==="recetaListar")return {items:[{insumo_id:"IP1",nombre:"Pollo",unidad:"kg",cantidad:0.25},{insumo_id:"IA1",nombre:"Arroz",unidad:"kg",cantidad:0.2}]};if(a==="insumosListar")return {insumos:[{id:"IP1",local_id:"L1",nombre:"Pollo",costo:4},{id:"IA1",local_id:"L1",nombre:"Arroz",costo:1}]};return {};}};'});
  await page.addScriptTag({content:read('js/comun.js')});
  await page.addScriptTag({content:read('js/reportes.js')});
  try{
    await page.evaluate(()=>window.APP.vistas.reportes.pintar(document.getElementById('m')));
    await page.locator('#rp-ganancia .cifras').first().waitFor();
    const txt=()=>page.locator('#rp-ganancia').innerText();
    let t=await txt();
    assert.match(t,/Ganancia real/,label+': título');assert.match(t,/Ventas[\s\S]*51[.,]50/,label+': ventas');assert.match(t,/Costo de insumos[\s\S]*13[.,]65/,label+': costo');assert.match(t,/Ganancia[\s\S]*22[.,]85/,label+': ganancia');assert.match(t,/63 %/,label+': margen');
    assert.match(t,/Cuenta el 71 % de sus ventas/,label+': dice cuánto de las ventas está cubierto');
    assert.match(t,/Subieron de precio[\s\S]*Pollo[\s\S]*3[.,]50[\s\S]*4[.,]00[\s\S]*\+14,3 %[\s\S]*Afecta: Seco de pollo/,label+': avisa los insumos que subieron de precio y qué platos afectan');
    assert.match(t,/1 plato\(s\) sin receta: Churrasco/,label+': avisa los platos sin receta');assert.match(t,/1 plato\(s\) con insumos sin costo: Ensalada/,label+': avisa los platos sin costo');
    const llam=await page.evaluate(()=>window.__llamadas.filter(x=>x.a==='gananciaReporte'));
    assert.equal(llam.length,1,label+': una consulta');assert.deepEqual(llam[0].d,{desde:'2026-11-25',hasta:'2026-11-28',local_id:'TODOS'},label+': pide el mismo periodo del reporte');
    assert.match(await page.locator('#rp-cuerpo').innerText(),/No hay ventas en estas fechas/,label+': el resto de Reportes sigue igual');
    assert.equal(await page.locator('#rp-ganancia .barras .barra-fila').count(),2,label+': ganancia por día (2 días)');
    const orden=()=>page.$$eval('#gn-platos > .item .item-titulo',els=>els.map(e=>e.innerText));
    assert.deepEqual(await orden(),['Seco de pollo','Combo','Encebollado','Jugo','Sopa','Plato caro','Ensalada','Churrasco'],label+': por ganancia; sin dato al final; el que pierde sale antes que los sin dato');
    assert.match(await page.locator('#gn-platos > .item',{hasText:'Plato caro'}).innerText(),/-\s*\$?\s*3[.,]00|\$-3[.,]00|-3[.,]00/,label+': el plato que pierde sale negativo');
    assert.equal(await page.locator('#gn-platos > .item',{hasText:'Churrasco'}).isDisabled(),true,label+': sin receta no se abre');
    await page.locator('[data-o="margen"]').click();
    assert.deepEqual((await orden()).slice(0,3),['Combo','Seco de pollo','Encebollado'],label+': ordena por margen');
    await page.locator('[data-o="vendidos"]').click();
    assert.deepEqual((await orden()).slice(0,2),['Jugo','Seco de pollo'],label+': ordena por vendidos');
    t=await txt();
    assert.match(t,/Estrellas[\s\S]*Seco de pollo/);assert.match(t,/Caballos de batalla[\s\S]*Jugo/);assert.match(t,/Acertijos[\s\S]*Combo, Encebollado/);assert.match(t,/Perros[\s\S]*Sopa/,label+': clasificación del menú');
    assert.match(t,/Pérdidas y mermas/);assert.match(t,/8,2 % de lo que debió gastarse/,label+': avisa faltante mayor a 5 %');assert.match(t,/Pollo[\s\S]*Salidas 2 kg/);assert.match(t,/Arroz[\s\S]*Faltante 1 kg/);
    await page.locator('#gn-platos > .item',{hasText:'Seco de pollo'}).click();
    await page.locator('.ventana').waitFor();
    const ven=await page.locator('.ventana').innerText();
    assert.match(ven,/Pollo · 0\.25 kg[\s\S]*1[.,]00/,label+': desglose por insumo');assert.match(ven,/Costo por plato[\s\S]*1[.,]20/,label+': costo por plato');assert.match(ven,/Ganancia por plato[\s\S]*2[.,]80/,label+': ganancia por plato');
    await page.locator('.ventana .btn').click();
    const cabe=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);assert.ok(cabe,label+': no hay desborde horizontal');
    // el servidor todavía sin publicar: el resto de Reportes sigue sirviendo
    await page.evaluate(()=>{window.__falla=true;});
    await page.evaluate(()=>window.APP.vistas.reportes.pintar(document.getElementById('m')));
    await page.locator('#rp-ganancia .ayuda').waitFor();
    assert.match(await txt(),/publique también la versión nueva del servidor \(script 3\.1\.39\)/,label+': explica qué falta');
    assert.match(await page.locator('#rp-cuerpo').innerText(),/No hay ventas en estas fechas/,label+': Reportes sigue funcionando sin la ganancia');
    // sin ventas
    await page.evaluate(()=>{window.__falla=false;window.__GAN=Object.assign({},window.__GAN,{totales:{ventas:0,ventas_cubiertas:0,cobertura:null,costo:0,ganancia:0,margen:null},dias:[],platos:[]});});
    await page.evaluate(()=>window.APP.vistas.reportes.pintar(document.getElementById('m')));
    await page.locator('#rp-ganancia p.ayuda').waitFor();
    assert.match(await txt(),/No hay ventas en estas fechas/,label+': sin ventas');
    assert.deepEqual(errores,[],label+': sin errores de consola');
  }finally{await browser.close()}
}
(async()=>{
  const lista=[[webkit,devices['iPhone SE'],'iphone-se'],[webkit,devices['iPhone 13'],'iphone-13'],[chromium,{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'android'],[chromium,{viewport:{width:1366,height:768}},'escritorio']];
  for(const [e,d,l] of lista){await caso(e,d,l);console.log('GANANCIA '+l+' OK (totales, cobertura, por plato, orden, clasificación, mermas, desglose, servidor sin publicar)');}
})().catch(e=>{console.error(e);process.exitCode=1});
