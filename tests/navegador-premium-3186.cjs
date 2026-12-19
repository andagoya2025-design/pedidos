/* 3.1.86 — lote premium: barra de avance honesta (#93), cuadros con pie fijo y error que no desaparece (#84/#89),
   iconos de línea (#71/#76), botones «Nuevo…» de tamaño normal (#90). Datos ficticios, sin servidor real. 360 / 430 / 1280 px. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/api'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{let a='';try{a=JSON.parse(b).accion;}catch(e){}setTimeout(()=>res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(a==='prueba'?{ok:true,data:{x:1}}:{ok:false,error:'sin datos',codigo:'X'})),1400);});return;}const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch(e){res.writeHead(404).end();}});
const EMOJI=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
async function recorrer(w,h,url){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
  const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
  await page.goto(url+'/pedir.html?n=prueba');await page.waitForFunction(()=>window.UI&&window.DATOS);
  await page.addStyleTag({url:url+'/css/modulos.css'});
  /* 1) barra de avance: aparece al guardar, sube sin pasar de 92 %, y solo llega a 100 % al confirmar el servidor */
  await page.evaluate(u=>{window.APP_CONFIG={configurada:true,url:u+'/api',tiempoEsperaMs:8000,versionScriptMinima:0};},url);
  const p=page.evaluate(()=>window.DATOS.pedir('prueba',{},{guardar:true}).then(r=>r));
  await page.waitForSelector('#mip-progreso:not([hidden])',{timeout:3000});await page.waitForTimeout(500);
  const mid=await page.evaluate(()=>{const e=document.getElementById('mip-progreso'),r=e.getBoundingClientRect();return {n:Number(e.getAttribute('aria-valuenow')),txt:e.innerText,ok:r.left>=0&&r.right<=innerWidth+1&&r.top>=0,rol:e.getAttribute('role')};});
  assert.ok(mid.n>0&&mid.n<=92,'avance honesto antes de confirmar ('+mid.n+' '+mid.txt+')');assert.match(mid.txt,/Guardando/);assert.ok(mid.ok,'la barra cabe en pantalla');assert.equal(mid.rol,'progressbar');
  await p;const fin=await page.evaluate(()=>({n:document.getElementById('mip-progreso').getAttribute('aria-valuenow'),t:document.getElementById('mip-progreso').innerText}));
  assert.equal(fin.n,'100');assert.match(fin.t,/Listo/);await page.waitForFunction(()=>document.getElementById('mip-progreso').hidden,null,{timeout:3000});
  /* una consulta de fondo (sinReintento) no enciende la barra */
  const q=page.evaluate(()=>window.DATOS.pedir('syncRevision',{},{sinReintento:true}).catch(()=>0));await page.waitForTimeout(700);
  assert.equal(await page.evaluate(()=>document.getElementById('mip-progreso').hidden),true,'sin barra para consultas de fondo');await q;
  /* 2) cuadro largo: pie de botones fijo y visible; el error se queda escrito dentro del cuadro */
  await page.evaluate(()=>{const largo=Array.from({length:16},(_,i)=>'<div class="campo"><label for="c'+i+'">Campo '+i+'</label><input class="entrada" id="c'+i+'" name="c'+i+'"></div>').join('');window.__v=UI.ventana({ico:'cliente',titulo:'Editar usuario',html:'<form id="f">'+largo+'</form>',botones:[{texto:'Cancelar',valor:false,clase:'secundario'},{texto:'Restablecer clave',valor:'clave',clase:'borde'},{texto:'Guardar',valor:true,antes:v=>{UI.errorEnCuadro(v,'Escriba el nombre.','c0');return false;}}]});});
  await page.locator('.ventana').waitFor();await page.waitForTimeout(250);
  const v=await page.evaluate(()=>{const R=e=>e.getBoundingClientRect(),vt=document.querySelector('.ventana'),a=vt.querySelector(':scope > .acciones');return {pie:R(a).bottom<=R(vt).bottom+1&&R(a).top>=R(vt).top,tocaFondo:Math.abs(R(vt).bottom-R(a).bottom)<=2,hs:[...a.querySelectorAll('.btn')].map(b=>Math.round(R(b).height)),dentro:[...a.querySelectorAll('.btn')].every(b=>R(b).left>=R(vt).left-1&&R(b).right<=R(vt).right+1),x:Math.round(R(vt.querySelector('.ventana-x')).width),scroll:vt.scrollHeight>vt.clientHeight+1,ov:document.documentElement.scrollWidth-innerWidth};});
  assert.ok(v.scroll,'el cuadro es largo y se desplaza');assert.ok(v.pie&&v.tocaFondo,'pie de botones fijo y visible: '+JSON.stringify(v)+JSON.stringify(await page.evaluate(()=>{const R=e=>e.getBoundingClientRect(),vt=document.querySelector('.ventana'),a=vt.querySelector(':scope > .acciones'),cs=getComputedStyle(vt);return {vb:R(vt).bottom,ab:R(a).bottom,sh:vt.scrollHeight,ch:vt.clientHeight,st:vt.scrollTop,pad:cs.paddingBottom,pos:getComputedStyle(a).position};})));v.hs.forEach(a=>assert.ok(a>=44,'botón táctil ('+a+')'));assert.ok(v.dentro,'botones dentro del cuadro');assert.ok(v.x>=40,'cerrar de 40 px o más');assert.ok(v.ov<=1,'sin desborde');
  await page.locator('.ventana .btn',{hasText:'Guardar'}).click();await page.waitForTimeout(150);
  await page.waitForTimeout(6000); // más que lo que dura un aviso rojo (5,6 s)
  const er=await page.evaluate(()=>{const e=document.querySelector('.ventana .form-error');return e&&{vis:!e.hidden&&getComputedStyle(e).display!=='none',txt:e.innerText};});
  assert.ok(er&&er.vis&&/Escriba el nombre/.test(er.txt),'el error sigue escrito dentro del cuadro');
  await page.screenshot({path:`capturas-premium/3186-cuadro-${w}.png`});
  await page.locator('.ventana-x').click();
  /* 4) iconos de línea en el menú: sin emoji de colores */
  const nav=await page.evaluate(()=>{const iconos=['🏠','🧾','🍔','🛵','💵','📡','📦','📊','⚙️','🏍️','👤'];const d=document.createElement('div');d.innerHTML=iconos.map(i=>'<span class="ico">'+UI.icoEmoji(i,20)+'</span>').join('');document.body.appendChild(d);return {svg:d.querySelectorAll('svg').length,txt:d.innerText};});
  assert.equal(nav.svg,11,'todos los iconos del menú son de línea');assert.doesNotMatch(nav.txt,EMOJI);
  assert.deepEqual(errors,[],'sin errores de página: '+errors.join(' / '));
  console.log('PASS '+w+'x'+h+': barra de avance honesta, cuadro con pie fijo, error que no desaparece, iconos de línea');
 }finally{await browser.close();}
}
(async()=>{fs.mkdirSync(path.join(root,'capturas-premium'),{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{await recorrer(360,740,url);await recorrer(430,900,url);await recorrer(1280,800,url);}finally{server.close();}})().catch(e=>{console.error(e);process.exit(1);});
