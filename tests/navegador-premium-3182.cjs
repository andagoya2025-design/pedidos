/* 3.1.82 — TODO PREMIUM (pedido del dueño 18/12/2026). Datos ficticios, sin servidor real. 360 / 430 / 1280 px.
   Panel: «Ver detalle» con forma de botón, etiquetas y acciones ordenadas. Ventana «Más opciones» agrupada, iconos de un solo estilo,
   «con cuidado» al final y en rojo. Visor del comprobante: barra única, UNA sola zona con scroll, pie siempre visible, cerrar de 44 px. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch(e){res.writeHead(404).end();}});
const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const EMOJI=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const src=n=>fs.readFileSync(path.join(root,n),'utf8');
async function recorrer(w,h,url){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
  const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
  await page.goto(url+'/pedir.html?n=prueba');await page.waitForFunction(()=>window.UI&&window.COMPROBANTE&&window.DATOS);
  await page.evaluate(PNG=>{window.DATOS.pedir=async function(a){if(a==='comprobanteVer')return {imagen:PNG,numero:'PED-0001',n:0,total:1,subido:new Date().toISOString(),subio:'cliente',ref:'123456'};return {};};},PNG);
  /* 1) tipografía: espacio entre palabras definido en TODA la app (aviso naranja, conexión, pie) */
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).wordSpacing),'normal','espacio entre palabras definido en todo el cuerpo');
  /* 2) fila del panel (marcado real de pedidos.js + estilos reales) */
  const css=['css/app.css','css/modulos.css','css/admin-elite.css','css/premium-integral.css'].map(src).join('\n');
  const ps=src('js/pedidos.js');
  assert.match(ps,/class="mp-flecha-btn"/);assert.match(ps,/'Ocultar' : 'Ver detalle'/);assert.doesNotMatch(ps,/'🏦 Verificar|🙏 Pedir|'<div class="banda error">🔴|'<div class="banda error">⏰|banda aviso mp-porverificar">🏦/,'sin emojis sueltos en filas, avisos y menú del panel');
  const ico=n=>page.evaluate(n=>UI.ico(n),n);
  const fila=async ab=>'<article class="pedido fila-pedido est-f-est-recibido'+(ab?' abierta':'')+'"><div class="mp-resumen" role="button" tabindex="0"><div class="mp-c mp-estado"><span class="chip">Recibido</span></div><div class="mp-c mp-ped"><b class="pedido-num">PED-0001</b><span class="reloj">13:05 · 14 min</span><span class="mp-tipo">Domicilio</span></div><div class="mp-c mp-cli"><b>ANÍBAL</b><span>+593986535080</span></div><div class="mp-c mp-pago"><span class="mp-sello aviso">Pago por verificar</span><span class="mp-sello ok">Comprobante recibido</span><span class="mp-sello neutro">Cliente nuevo</span></div><div class="mp-c mp-total pedido-total">$10,50</div><div class="mp-c mp-principal"><button class="btn chico">'+await ico('check')+' Verificar pago</button></div><div class="mp-c mp-flecha" aria-hidden="true"><span class="mp-flecha-btn"><span>'+(ab?'Ocultar':'Ver detalle')+'</span> '+await ico(ab?'arriba':'abajo')+'</span></div></div>'+(ab?'<div class="mp-detalle"><div class="mp-col"><div class="mp-tit">LO QUE PIDIÓ</div><ul class="pedido-items"><li><b>1×</b> Almuerzo del día</li></ul></div><div class="mp-col mp-comp"><div class="mp-tit">COMPROBANTE</div><button type="button" class="mp-mini"><img alt="x" src="'+PNG+'"><span class="mp-ampliar">'+await ico('ampliar',16)+' Ampliar</span></button></div><div class="mp-col mp-acc"><div class="mp-botones"><button class="btn chico">'+await ico('recibo')+' Ver comprobante</button><button class="btn borde chico">'+await ico('chat')+' Avisar por WhatsApp</button><button class="btn borde chico">'+await ico('puntos')+' Más opciones</button></div></div></div>':'')+'</article>';
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body class="mip-premium-admin"><main id="app"><div class="banda aviso mp-porverificar"><span class="ico-banda">'+await ico('alerta')+'</span> <span><b>1 pago(s) por verificar</b> · no prepares nada hasta ver el dinero en tu cuenta.</span></div><div class="mp-filas"><div class="mp-cabeza"><span>ESTADO</span><span>PEDIDO</span><span>CLIENTE</span><span>PAGO</span><span class="der">TOTAL</span><span>ACCIÓN</span><span></span></div>'+await fila(false)+await fila(true)+'</div></main></body>');
  await page.addStyleTag({content:css});await page.waitForTimeout(150);
  const m=await page.evaluate(()=>{const R=e=>e.getBoundingClientRect();return {ov:document.documentElement.scrollWidth-innerWidth,
    btn:[...document.querySelectorAll('.mp-flecha-btn')].map(e=>{const r=R(e),p=R(e.closest('.mp-resumen'));return {h:Math.round(r.height),dentro:r.right<=p.right+1&&r.left>=p.left-1,borde:getComputedStyle(e).borderTopWidth,txt:e.innerText.trim()};}),
    sellos:[...document.querySelectorAll('.mp-sello')].map(e=>{const r=R(e),p=R(e.closest('.mp-resumen'));return {ok:r.right<=p.right+1&&r.left>=p.left-1,fs:parseFloat(getComputedStyle(e).fontSize)};}),
    botones:[...document.querySelectorAll('.mp-botones .btn')].map(e=>{const r=R(e);return {h:Math.round(r.height),dentro:r.left>=0&&r.right<=innerWidth+1,l:Math.round(r.left),r:Math.round(r.right),iw:innerWidth,t:e.innerText.trim()};}),
    accion:(()=>{const c=document.querySelector('.mp-cabeza');return c?getComputedStyle(c).gridTemplateColumns.split(' ').length:0;})(),
    iconos:document.querySelectorAll('svg.ico').length}});
  if(process.env.DEPURAR)console.log(w,await page.evaluate(()=>[...document.querySelectorAll('main,.banda,.mp-filas,.fila-pedido,.mp-resumen,.mp-detalle,.mp-col,.mp-botones')].map(e=>(e.className||e.tagName)+':'+Math.round(e.getBoundingClientRect().width)).join(' | ')));
  assert.ok(m.ov<=1,'panel sin desborde horizontal');
  m.btn.forEach(b=>{assert.ok(b.h>=40,'«Ver detalle» como botón de 40 px o más ('+b.h+')');assert.ok(b.dentro,'«'+b.txt+'» cabe dentro de la fila');assert.notEqual(b.borde,'0px','tiene borde (se nota que es un botón)');});
  m.sellos.forEach(s=>{assert.ok(s.ok,'etiqueta de pago no se corta');assert.ok(s.fs>=12.5,'etiqueta legible ('+s.fs+')');});
  m.botones.forEach(b=>{assert.ok(b.h>=40&&b.dentro,'acción del detalle táctil y dentro de la pantalla '+JSON.stringify(b)+' w='+w);});
  assert.ok(m.iconos>=8,'iconos de línea en el panel');
  await page.screenshot({path:`capturas-premium/panel-${w}.png`,fullPage:true});
  /* 3) ventana «Más opciones»: grupos, iconos de línea, lo delicado al final y en rojo */
  await page.goto(url+'/pedir.html?n=prueba');await page.waitForFunction(()=>window.UI);
  const O=[['avisar','Avisar al cliente por WhatsApp','chat','Cliente'],['ver_comprobante','Ver comprobante','recibo','Comprobante'],['mapa','Ver en el mapa · GPS del cliente','pin','Entrega'],['imprimir','Imprimir comanda','imprimir','Pedido'],['borrar_comprobante','Borrar comprobante (a pedido del cliente)','papelera','Con cuidado'],['anular','Anular pedido','anular','Con cuidado']];
  await page.evaluate(O=>{UI.ventana({ico:'recibo',clase:'ventana-menu-pedido',titulo:'PED-0001 · ANÍBAL',texto:'Creado 13:05',botones:O.map(o=>({texto:o[1],valor:o[0],ico:o[2],grupo:o[3],clase:'borde opcion-lista'+(o[3]==='Con cuidado'?' texto-peligro':'')})).concat([{texto:'Cerrar',valor:null,clase:'secundario'}])});},O);
  await page.locator('.ventana-menu-pedido').waitFor();
  const grupos=await page.locator('.vt-grupo').allInnerTexts();
  assert.deepEqual(grupos.map(x=>x.trim().toLowerCase()),['cliente','comprobante','entrega','pedido','con cuidado'],'cinco grupos en orden');
  const v=await page.evaluate(()=>{const R=e=>e.getBoundingClientRect(),vt=document.querySelector('.ventana'),x=vt.querySelector('.ventana-x');const bs=[...vt.querySelectorAll('.opcion-lista')];const peli=vt.querySelector('.texto-peligro');return {x:[Math.round(R(x).width),Math.round(R(x).height)],h:bs.map(b=>Math.round(R(b).height)),txt:bs.map(b=>b.innerText),peli:getComputedStyle(peli).color,ico:vt.querySelectorAll('.opcion-lista svg.ico').length,n:bs.length,ov:document.documentElement.scrollWidth-innerWidth,dentro:bs.every(b=>R(b).left>=0&&R(b).right<=innerWidth+1)};});
  assert.ok(v.x[0]>=44&&v.x[1]>=44,'cerrar de 44 px ('+v.x+')');assert.ok(v.h.every(a=>a===v.h[0]&&a>=44),'todas las filas del mismo alto y táctiles ('+v.h+')');
  assert.equal(v.ico,v.n,'cada opción con su icono de línea');v.txt.forEach(t=>assert.doesNotMatch(t,EMOJI,'sin emojis sueltos: '+t));
  assert.match(v.peli,/rgb\(185, 28, 28\)/,'«con cuidado» en rojo');assert.ok(v.ov<=1&&v.dentro,'menú sin desborde');
  await page.screenshot({path:`capturas-premium/menu-${w}.png`});
  await page.locator('.ventana-x').click();
  /* 4) visor del comprobante: UNA zona con scroll, barra única, pie visible, cerrar de 44 px */
  await page.evaluate(()=>{window.DATOS.pedir=async function(a){if(a==='comprobanteVer')return {imagen:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',numero:'PED-0001',n:0,total:1,subido:new Date().toISOString(),subio:'cliente',ref:'123456'};return {};};window.COMPROBANTE.ver({id:'x',numero:'PED-0001',total:10.5},0);});
  await page.locator('.cmp-barra').waitFor();await page.waitForTimeout(150);
  const vi=await page.evaluate(()=>{const R=e=>e.getBoundingClientRect(),vt=document.querySelector('.ventana-visor'),pie=vt.querySelector('.cmp-pie'),mc=vt.querySelector('.cmp-marco'),x=vt.querySelector('.ventana-x');
    return {tit:vt.querySelector('h2').innerText+' | '+vt.querySelector(':scope > p').innerText,ventScroll:vt.scrollHeight>vt.clientHeight+1,pie:R(pie).bottom<=R(vt).bottom+1&&R(pie).top>=R(vt).top,pieTxt:pie.innerText,bar:[...vt.querySelectorAll('.cmp-barra button,.cmp-barra a')].map(e=>{const r=R(e);return [Math.round(r.height),r.left>=R(vt).left-1&&r.right<=R(vt).right+1];}),
    x:[Math.round(R(x).width),Math.round(R(x).height)],ov:document.documentElement.scrollWidth-innerWidth,marcoBorde:getComputedStyle(mc).overflow,emojiTit:/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(vt.querySelector('h2').innerText),desc:getComputedStyle(vt.querySelector('.cmp-desc')).backgroundColor};});
  assert.match(vi.tit,/^Comprobante \| PED-0001 · \$?10[,.]50$/,'título «Comprobante» y debajo pedido y monto en una línea');assert.equal(vi.emojiTit,false,'título sin emoji (🧾 se ve como pergamino en Windows)');
  assert.equal(vi.ventScroll,false,'la ventana NO tiene su propia barra de desplazamiento (una sola zona con scroll)');assert.ok(vi.pie,'el pie «Subido el…» se ve siempre');assert.match(vi.pieTxt,/Subido el/);assert.match(vi.pieTxt,/123456/);
  vi.bar.forEach(b=>{assert.ok(b[0]>=44&&b[1],'botón del visor de 44 px o más y dentro de la ventana ('+b+')');});assert.ok(new Set(vi.bar.map(b=>b[0])).size===1,'todos los botones del visor del mismo alto');
  assert.ok(vi.x[0]>=44&&vi.x[1]>=44,'cerrar de 44 px');assert.ok(vi.ov<=1,'visor sin desborde horizontal');assert.match(vi.desc,/rgb\(194, 65, 12\)/,'«Descargar» es la acción principal');
  await page.locator('[data-z="+"]').click();await page.locator('[data-z="+"]').click();assert.equal((await page.locator('[data-zn]').innerText()).trim(),'120%','dos acercamientos = 120 % (pasos de 10 %)');
  await page.locator('[data-zn]').click();assert.equal((await page.locator('[data-zn]').innerText()).trim(),'100%','tocar el porcentaje vuelve a ajustar');
  await page.screenshot({path:`capturas-premium/visor-${w}.png`});
  await page.locator('[data-full]').click();assert.equal(await page.locator('[data-cmp-visor]').evaluate(e=>e.classList.contains('cmp-full')),true);await page.locator('[data-full]').click();
  assert.deepEqual(errors,[]);
  console.log('PASS '+w+'px: panel con «Ver detalle» como botón, menú agrupado sin emojis, visor con una sola zona de scroll y pie fijo.');
 }finally{await browser.close();}
}
(async()=>{try{fs.mkdirSync('capturas-premium',{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 for(const [w,h] of [[360,780],[430,900],[1280,900]])await recorrer(w,h,url);}finally{server.close();}})().catch(e=>{console.error(e);process.exit(1);});
