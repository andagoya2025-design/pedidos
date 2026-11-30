'use strict';
// 3.1.61 — Inventario: aviso claro de stock negativo y lista de compras configurable («comprar hasta X veces el mínimo»). Datos ficticios.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium,webkit,devices}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
const base={local_id:'L1',local:'Local 1',unidad:'kg',activo:true,costo:2,proveedor:'Proveedor Uno',proveedor_tel:'0991234567'};
const INSUMOS=[
 {...base,id:'I1',nombre:'Pollo',stock:1,minimo:5,bajo:true},
 {...base,id:'I2',nombre:'Arroz',stock:-2,minimo:3,bajo:true},
 {...base,id:'I3',nombre:'Sal',stock:0,minimo:0,bajo:true},
 {...base,id:'I4',nombre:'Papas',stock:20,minimo:5,bajo:false}
];
async function caso(engine,device,label){
  const browser=await engine.launch();const page=await browser.newPage({...device,serviceWorkers:'block'});page.setDefaultTimeout(8000);const errores=[];page.on('pageerror',e=>errores.push(e.message));
  await page.addInitScript(()=>{window.__abiertos=[];window.open=u=>{window.__abiertos.push(u);return null};});
  await page.route('**/*',r=>r.request().url()==='https://demo.invalid/x.html'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body class="mip-premium-admin"><main id="m"></main></body>'}):r.abort());
  await page.goto('https://demo.invalid/x.html');
  for(const p of ['css/app.css','css/modulos.css','css/premium-integral.css'])await page.addStyleTag({content:read(p)});
  await page.addScriptTag({content:read('js/ui.js')});
  await page.addScriptTag({content:'var mem={};window.APP_MEMORIA={leer:function(k){return mem[k]},guardar:function(k,v){mem[k]=v}};window.APP={vistas:{},sesion:{rol:"dueno"},local:"L1",locales:[{id:"L1",nombre:"Local 1",activo:true}],publico:{negocio_nombre:"Restaurante Demo"},nombreLocal:function(){return "Local"}};window.DATOS={pedir:async function(a,d){if(a==="insumosListar")return {insumos:'+JSON.stringify(INSUMOS)+',movimientos_seguros:true};return {}}};'});
  await page.addScriptTag({content:read('js/comun.js')});
  await page.addScriptTag({content:read('js/inventario.js')});
  try{
    await page.evaluate(()=>window.APP.vistas.inventario.pintar(document.getElementById('m')));
    await page.locator('.insumo').first().waitFor();
    const tarjetas=await page.$$eval('.insumo',els=>els.map(e=>({n:e.querySelector('.item-titulo').innerText,neg:!!e.querySelector('.aviso-negativo'),t:e.innerText})));
    assert.equal(tarjetas.length,4,label+': 4 insumos');
    assert.deepEqual(tarjetas.filter(t=>t.neg).map(t=>t.n),['Arroz'],label+': solo el insumo con stock negativo muestra el aviso');
    assert.match(tarjetas.find(t=>t.neg).t,/Revise: hay menos de lo que dice el sistema\. Haga un conteo\./,label+': texto claro');
    await page.locator('#btn-compras').click();
    await page.locator('#cf-factor').waitFor();
    const lista=async()=>page.$$eval('#cf-lista .item',els=>Object.fromEntries(els.map(e=>[e.querySelector('.item-titulo').innerText,e.querySelector('b').innerText])));
    assert.equal(await page.inputValue('#cf-factor'),'2',label+': por defecto, el doble del mínimo');
    assert.deepEqual(await lista(),{Pollo:'9 kg',Arroz:'8 kg',Sal:'1 kg'},label+': con factor 2 las cantidades son las de siempre');
    assert.match(await page.locator('#cf-lista').innerText(),/Sin mínimo: se sugiere 1\. Ponga un mínimo en Editar insumo\./,label+': explica el caso de mínimo 0');
    assert.equal((await page.locator('#cf-lista').innerText()).match(/Sin mínimo/g).length,1,label+': la explicación solo sale en el insumo sin mínimo');
    await page.locator('#cf-factor').fill('3');await page.waitForTimeout(100);
    assert.deepEqual(await lista(),{Pollo:'14 kg',Arroz:'11 kg',Sal:'1 kg'},label+': con factor 3 se recalcula al instante');
    assert.equal(await page.evaluate(()=>mem.compras_factor),3,label+': se recuerda en el equipo');
    await page.locator('#cf-factor').fill('1,5');await page.waitForTimeout(100);
    assert.deepEqual(await lista(),{Pollo:'7 kg',Arroz:'7 kg',Sal:'1 kg'},label+': acepta coma decimal');
    await page.locator('#cf-factor').fill('abc');await page.waitForTimeout(100);
    assert.match(await page.locator('#cf-error').innerText(),/entre 1 y 10/,label+': número no válido avisa');
    assert.deepEqual(await lista(),{Pollo:'7 kg',Arroz:'7 kg',Sal:'1 kg'},label+': no cambia la lista con un valor no válido');
    assert.equal(await page.evaluate(()=>mem.compras_factor),1.5,label+': no guarda un valor no válido');
    await page.locator('#cf-factor').fill('99');await page.waitForTimeout(100);
    assert.match(await page.locator('#cf-error').innerText(),/entre 1 y 10/,label+': fuera de rango avisa');
    await page.locator('#cf-factor').fill('3');await page.waitForTimeout(100);
    assert.equal(await page.locator('#cf-error').innerText(),'',label+': el aviso se borra al corregir');
    await page.locator('#cf-lista [data-wa]').first().click();
    const abierto=await page.evaluate(()=>window.__abiertos.join(' '));
    const texto=decodeURIComponent(abierto);
    assert.match(texto,/Pollo: 14 kg/,label+': WhatsApp lleva la cantidad nueva');assert.match(texto,/Arroz: 11 kg/);assert.match(texto,/Restaurante Demo/);
    const cabe=await page.evaluate(()=>{const v=document.querySelector('.ventana').getBoundingClientRect();return v.left>=0&&v.right<=innerWidth});
    assert.ok(cabe,label+': la ventana cabe en la pantalla');
    assert.deepEqual(errores,[],label+': sin errores de consola');
  }finally{await browser.close()}
}
(async()=>{
  const lista=[[webkit,devices['iPhone SE'],'iphone-se'],[webkit,devices['iPhone 13'],'iphone-13'],[chromium,{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'android'],[chromium,{viewport:{width:1366,height:768}},'escritorio']];
  for(const [e,d,l] of lista){await caso(e,d,l);console.log('COMPRAS '+l+' OK (stock negativo, factor configurable, mínimo 0, WhatsApp)');}
})().catch(e=>{console.error(e);process.exitCode=1});
