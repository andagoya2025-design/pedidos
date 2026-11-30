'use strict';
// 3.1.63 — Inventario: cantidad ideal por insumo (formulario + lista de compras) y aviso inmediato cuando un conteo difiere mucho. Datos ficticios.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium,webkit,devices}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
const base={local_id:'L1',local:'Local 1',unidad:'kg',activo:true,costo:2,proveedor:'Proveedor Uno',proveedor_tel:'0991234567'};
const INSUMOS=[
 {...base,id:'I1',nombre:'Pollo',stock:1,minimo:5,ideal:20,bajo:true},
 {...base,id:'I2',nombre:'Arroz',stock:2,minimo:3,ideal:'',bajo:true},
 {...base,id:'I3',nombre:'Papas',stock:20,minimo:5,ideal:'',bajo:false}
];
async function caso(engine,device,label){
  const browser=await engine.launch();const page=await browser.newPage({...device,serviceWorkers:'block'});page.setDefaultTimeout(8000);const errores=[];page.on('pageerror',e=>errores.push(e.message));
  await page.route('**/*',r=>r.request().url()==='https://demo.invalid/x.html'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body class="mip-premium-admin"><main id="m"></main></body>'}):r.abort());
  await page.goto('https://demo.invalid/x.html');
  for(const p of ['css/app.css','css/modulos.css','css/premium-integral.css'])await page.addStyleTag({content:read(p)});
  await page.addScriptTag({content:read('js/ui.js')});
  await page.addScriptTag({content:'var mem={};window.__envios=[];window.APP_MEMORIA={leer:function(k){return mem[k]},guardar:function(k,v){mem[k]=v}};window.APP={vistas:{},sesion:{rol:"dueno",usuario_id:"U1"},local:"L1",locales:[{id:"L1",nombre:"Local 1",activo:true}],publico:{negocio_nombre:"Restaurante Demo"},nombreLocal:function(){return "Local"}};window.APP_CONFIG={url:"https://demo.invalid/api"};window.__INS='+JSON.stringify(INSUMOS)+';window.DATOS={pedir:async function(a,d){window.__envios.push({a:a,d:d});if(a==="insumosListar")return {insumos:window.__INS,movimientos_seguros:true};if(a==="inventarioMovimiento"){var dif=Math.round((d.cantidad-window.__ANTES[d.insumo_id])*1000)/1000;return {insumos:window.__INS,resultado:{diferencia:dif,stock:d.cantidad}}}return {}}};window.__ANTES={I1:1,I2:2,I3:20};'});
  await page.addScriptTag({content:read('js/comun.js')});
  await page.addScriptTag({content:read('js/inventario.js')});
  try{
    await page.evaluate(()=>window.APP.vistas.inventario.pintar(document.getElementById('m')));
    await page.locator('.insumo').first().waitFor();
    // lista de compras: la cantidad ideal manda; sin ideal se usa el factor de siempre
    await page.locator('#btn-compras').click();await page.locator('#cf-factor').waitFor();
    const lista=async()=>page.$$eval('#cf-lista .item',els=>Object.fromEntries(els.map(e=>[e.querySelector('.item-titulo').innerText,e.querySelector('b').innerText])));
    assert.deepEqual(await lista(),{Pollo:'19 kg',Arroz:'4 kg'},label+': Pollo hasta 20 (ideal); Arroz con factor 2 (mín. 3 → 6 − 2)');
    assert.match(await page.locator('#cf-lista').innerText(),/mín\. 5 · ideal 20/,label+': muestra la cantidad ideal');
    await page.locator('#cf-factor').fill('3');await page.waitForTimeout(100);
    assert.deepEqual(await lista(),{Pollo:'19 kg',Arroz:'7 kg'},label+': el factor ya no cambia lo que tiene ideal');
    await page.locator('.ventana .btn.secundario').click();
    // formulario: campo ideal, validaciones y lo que se envía
    await page.locator('[data-id="I1"][data-mov="mas"]').click();
    await page.locator('.ventana .opcion-lista',{hasText:'Editar'}).click();
    await page.locator('#ins-ideal').waitFor();await page.waitForTimeout(120); // la ventana enfoca el primer campo a los 30 ms
    assert.equal(await page.inputValue('#ins-ideal'),'20',label+': el formulario trae la cantidad ideal guardada');
    await page.fill('#ins-ideal','4');await page.locator('.ventana .btn',{hasText:'Guardar'}).click();
    assert.match(await page.locator('.aviso-flotante').last().innerText(),/mayor que el mínimo/,label+': ideal menor o igual al mínimo no se acepta');
    assert.equal((await page.evaluate(()=>window.__envios.filter(x=>x.a==='insumoGuardar'))).length,0,label+': no se envió');
    await page.fill('#ins-ideal','abc');await page.locator('.ventana .btn',{hasText:'Guardar'}).click();
    assert.match(await page.locator('.aviso-flotante').last().innerText(),/Cantidad ideal no válida/,label+': texto raro no se acepta');
    await page.fill('#ins-ideal','25');await page.locator('.ventana .btn',{hasText:'Guardar'}).click();
    await page.waitForFunction(()=>window.__envios.some(x=>x.a==='insumoGuardar'));
    const g=await page.evaluate(()=>window.__envios.filter(x=>x.a==='insumoGuardar')[0].d);
    assert.equal(g.ideal,25,label+': se envía la cantidad ideal');assert.equal(g.minimo,5);
    // vacío = sin cantidad ideal
    await page.waitForTimeout(150);
    await page.locator('[data-id="I1"][data-mov="mas"]').click();
    await page.locator('.ventana .opcion-lista',{hasText:'Editar'}).click();await page.locator('#ins-ideal').waitFor();await page.waitForTimeout(120);
    await page.fill('#ins-ideal','');await page.locator('.ventana .btn',{hasText:'Guardar'}).click();
    await page.waitForFunction(()=>window.__envios.filter(x=>x.a==='insumoGuardar').length===2);
    assert.equal(await page.evaluate(()=>window.__envios.filter(x=>x.a==='insumoGuardar')[1].d.ideal),'',label+': vacío se envía vacío');
    // conteo: diferencia grande avisa; diferencia pequeña no
    async function contar(id,cant){
      await page.evaluate(()=>{window.__envios=[];});
      await page.locator('[data-id="'+id+'"][data-mov="mas"]').click();
      await page.locator('.ventana .opcion-lista',{hasText:'Conteo'}).click();
      await page.locator('#form-mov [name=cantidad]').waitFor();
      await page.fill('#form-mov [name=cantidad]',String(cant));
      await page.locator('.ventana .btn',{hasText:'Guardar'}).click();
      await page.waitForFunction(()=>window.__envios.some(x=>x.a==='inventarioMovimiento'));
      await page.waitForTimeout(250);
    }
    await contar('I3',10); // sistema decía 20, contó 10 → faltan 10 (50 %)
    const av=await page.$$eval('.aviso-flotante',els=>els.map(e=>e.innerText));
    assert.ok(av.some(t=>/Papas: el sistema decía 20 y contó 10 \(faltan 10 kg\)/.test(t)),label+': conteo con gran diferencia avisa → '+JSON.stringify(av));
    await page.evaluate(()=>{document.querySelectorAll('.aviso-flotante').forEach(e=>e.remove());window.__ANTES.I3=10;});
    await contar('I3',9.5); // 5 % y menos de 1 unidad
    const av2=await page.$$eval('.aviso-flotante',els=>els.map(e=>e.innerText));
    assert.ok(!av2.some(t=>/el sistema decía/.test(t)),label+': una diferencia pequeña no alarma');
    const cabe=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);assert.ok(cabe,label+': no hay desborde horizontal');
    assert.deepEqual(errores,[],label+': sin errores de consola');
  }finally{await browser.close()}
}
(async()=>{
  const lista=[[webkit,devices['iPhone SE'],'iphone-se'],[webkit,devices['iPhone 13'],'iphone-13'],[chromium,{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'android'],[chromium,{viewport:{width:1366,height:768}},'escritorio']];
  for(const [e,d,l] of lista){await caso(e,d,l);console.log('IDEAL '+l+' OK (cantidad ideal, lista de compras, validaciones, aviso de conteo)');}
})().catch(e=>{console.error(e);process.exit(1)});
