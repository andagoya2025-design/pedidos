/* 3.1.92 — auditoría premium del panel (dueño), cajero y motorizado a 320/390/1280: sin desborde, sin emoji, letra ≥ 13 px (12 px solo en insignias), toques ≥ 44 px, sin «→» en botones. Servidor simulado, datos ficticios, cero escrituras. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const cfg={negocio_nombre:'Restaurante prueba',logo_url:'',color_primario:'#251c17',color_acento:'#992b00',moneda:'USD',ciudad:'Quito',pais_codigo:'593',zona_horaria:'America/Guayaquil',iva_porcentaje:15,precios_incluyen_iva:'SI',whatsapp:'',cuentas_bancarias:'[]'};
const ped=(n,est,extra)=>Object.assign({numero:'PED-000'+n,estado:est,cliente_nombre:'Cliente ficticio '+n,telefono:'0990000000',tipo_entrega:n%2?'domicilio':'retiro',forma_pago:n%2?'efectivo':'transferencia',pago_verificado:false,total:7.5*n,subtotal:7.5*n,local_id:'L1',creado:new Date().toISOString(),hora:'12:30',comprobantes:n%2?0:1,direccion:'Calle ficticia 123',detalle:[{nombre:'Almuerzo de prueba',cantidad:1,precio:7.5,total_linea:7.5}],seguimiento:'PED-000'+n+'-k'},extra||{});
const PEDS=[ped(1,'Recibido'),ped(2,'Preparando'),ped(3,'En camino',{motorizado_id:'M1',motorizado_nombre:'Moto ficticio'}),ped(4,'Entregado')];
const MOTOS=[{id:'M1',nombre:'Moto ficticio',telefono:'0990000001',activo:true,local_id:'L1',usuario_id:'U9',foto_url:''}];
const MENU={categorias:[{id:'C',nombre:'Platos principales',activo:true,local_id:'TODOS'}],platos:[{id:'A',nombre:'Seco de pollo',categoria_id:'C',local_id:'TODOS',precio:4,descripcion:'Prueba',foto_url:'',extras:[{nombre:'Aguacate extra',precio:.75,max_cantidad:2}],agotado:false}]};
const MOCK=`
(function(){var ROL=(window.__ROL||'dueno');
var ses={nombre:'Operador ficticio',rol:ROL,usuario_id:'U1',local_id:'L1'};
var cfg=${JSON.stringify(cfg)},PEDS=${JSON.stringify(PEDS)},MOTOS=${JSON.stringify(MOTOS)},MENU=${JSON.stringify(MENU)};
var L=[{id:'L1',nombre:'Local Norte',activo:true},{id:'L2',nombre:'Local Sur',activo:true}];
var _l=APP_MEMORIA.leer.bind(APP_MEMORIA);APP_MEMORIA.leer=function(k){return k==='token'?'t':k==='guia_oculta'?true:_l(k);};
window.DATOS.estado=async function(){return {instalado:true,config:cfg,licencia:{}};};
window.DATOS.pedir=async function(a,d,o){
 if(a==='sesion')return {sesion:ses,publico:cfg,puede_cambiar_clave:true};
 if(a==='localesListar')return {locales:L};
 if(a==='menuListar')return MENU;
 if(a==='configObtener')return {config:cfg,licencia:{}};
 if(a==='pedidosListar'||a==='pedidosNuevos'||a==='misEntregas')return {ahora:new Date().toISOString(),dia:new Date().toISOString().slice(0,10),pedidos:PEDS,entregas:PEDS.filter(function(p){return p.estado==='En camino'}),nuevos:[]};
 if(a==='motorizadosListar')return {motorizados:MOTOS};
 if(a==='usuariosListar')return {usuarios:[{id:'U9',nombre:'Moto ficticio',rol:'motorizado',activo:true,usuario:'moto1'}]};
 if(a==='cajaEstado')return {abierta:false,caja:null,movimientos:[],liquidaciones:[],motorizados:MOTOS};
 if(a==='pedidoCambiosListar')return {solicitudes:[]};
 return {};};
})();`;
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
const MEDIR=()=>{const r={desborde:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,emoji:[],chico:[],toque:[],flecha:[]};
 const vis=e=>{const b=e.getBoundingClientRect(),cs=getComputedStyle(e);return b.width>0&&b.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&!e.closest('[hidden]')&&!e.closest('.sr-only');};
 const insignia=e=>e.closest('.chip-estado,.chip-tipo,.chip-nuevo,.chip-etiqueta,.sello,.etiqueta,.badge,.insignia,.nav-btn small,.mip-avisos,.elite-kicker,[class*="chip"],[class*="insignia"]');
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){const t=n.nodeValue.trim();if(!t)continue;const e=n.parentElement;if(!e||!vis(e)||/SCRIPT|STYLE|NOSCRIPT/.test(e.tagName))continue;
  const m=t.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F0}\u{23F3}\u{2705}\u{274C}]\uFE0F?/gu);if(m)r.emoji.push(m.join('')+' «'+t.slice(0,30)+'»');
  const fs=parseFloat(getComputedStyle(e).fontSize);const min=insignia(e)?12:13;if(fs<min)r.chico.push(fs+'px «'+t.slice(0,18)+'» .'+(e.className||e.tagName));
  if(/→/.test(t)&&e.closest('button,.btn,a.btn,[role=button]'))r.flecha.push(t.slice(0,30));}
 document.querySelectorAll('button,a[href],[role=tab],[role=button],summary,input[type=checkbox],input[type=radio]').forEach(e=>{if(!vis(e))return;if(e.matches('a')&&e.closest('p,span,small,li,.ayuda,.subtitulo')&&!e.classList.contains('btn'))return;const b=e.getBoundingClientRect();const l=e.closest('label');const bb=l&&e.matches('input')?l.getBoundingClientRect():b;if(Math.min(bb.height,bb.width)<44&&bb.height<44)r.toque.push(Math.round(bb.width)+'x'+Math.round(bb.height)+' «'+(e.className||e.tagName)+'»');});
 return r;};
const CASOS=[['dueno','index.html',['inicio','pedidos','menu','motorizados','caja','inventario','reportes','config','cuenta']],['cajero','caja.html',['pedidos','caja','cuenta']],['motorizado','driver.html',['entregas','cuenta']]];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
const tot={};const errores=[];
try{for(const [ancho,alto] of [[320,700],[390,800],[1280,800]])for(const [rol,pagina,vistas] of CASOS){
 const ctx=await browser.newContext({viewport:{width:ancho,height:alto},serviceWorkers:'block'});const page=await ctx.newPage();
 page.on('pageerror',e=>errores.push(rol+' '+ancho+': '+e.message));
 await page.addInitScript('window.__ROL='+JSON.stringify(rol)+';');
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/app.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/app.js'),'utf8')});
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});return route.continue();});
 await page.goto(url+'/'+pagina+'?n=prueba',{waitUntil:'domcontentloaded'});
 await page.locator('#app').waitFor({state:'visible',timeout:15000}).catch(()=>{});
 for(const v of vistas){
  await page.evaluate(x=>{try{APP.ir(x)}catch(e){}},v);await page.waitForTimeout(700);
  const r=await page.evaluate(MEDIR);for(const k of Object.keys(r)){const val=r[k];if(val===true||(Array.isArray(val)&&val.length)){const key=k+' | '+rol+'/'+v;(tot[key]=tot[key]||[]).push(ancho+':'+(Array.isArray(val)?[...new Set(val)].slice(0,5).join(' ; '):'sí'));}}}
 await ctx.close();}
}finally{await browser.close();server.close();}
if(process.env.VER_ERRORES&&errores.length)console.error('errores de página:',[...new Set(errores)].slice(0,8));
const malos=Object.keys(tot);
if(malos.length){for(const k of malos)console.error(k,'=>',tot[k].join(' || '));process.exit(1);}
console.log('OK navegador-premium-3192');
})().catch(e=>{console.error(e);process.exit(1)});
