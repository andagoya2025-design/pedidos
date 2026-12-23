/* 3.1.91 — auditoría premium del cliente (320/390/1280): sin desborde, sin emoji, letra ≥ 13 px, toques ≥ 44 px, sin «→» en botones. Servidor simulado. */
/* (base 3.1.90) — menú guardado: visitas repetidas pintan el menú sin esperar al servidor y se actualiza detrás; versión del script visible con la forma real de la respuesta; sello de éxito sin emoji; campo de transacción sin cortarse. Servidor simulado. */
/* (base 3.1.88) — cliente premium: locales como tarjetas (nombre, dirección, estado, tiempo), versión del script en el pie, sin desborde ni errores a 360/430/1280. Servidor simulado, datos ficticios. */
/* 3.1.80 — Simulación del flujo del cliente: pedido por transferencia → pasos 1-2-3 con la tarjeta de la foto → segundo pedido.
   Datos ficticios, servidor simulado, cero escrituras reales. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const platos=[{id:'p0',categoria_id:'c0',local_id:'TODOS',nombre:'Almuerzo de prueba',descripcion:'Ficticio',precio:7,extras:[],foto_url:'',etiquetas:'',agotado:false,sugerido:false}];
const menu={config:{nombre:'MiPedido prueba',pais_codigo:'593',efectivo_permitido:'SI',efectivo_maximo:20,iva_porcentaje:0,precios_incluyen_iva:'SI',mesas:0,
  cuentas_bancarias:JSON.stringify([{banco:'Banco Pichincha',tipo:'ahorros',numero:'0000000001',titular:'Titular ficticio',documento:'',correo:'',activa:true}])},
  locales:[{id:'L',nombre:'Local ficticio uno',direccion:'Avenida Ficticia 123 y calle larga de prueba para revisar que el texto baje de línea',minimo_domicilio:0},{id:'L2',nombre:'Local ficticio dos',direccion:'Calle Norte 45',minimo_domicilio:0}],categorias:[{id:'c0',nombre:'Almuerzos',local_id:'TODOS'}],platos,zonas:[],populares:['p0'],abierto:{abierto:true}};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{const b=fs.readFileSync(p);res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
const MOCK=`
window.__peds=[];window.__subidas=0;
window.DATOS.pedir=async function(a,d,o){
 if(a==='menuPublico'){window.__llamadasMenu=(window.__llamadasMenu||0)+1;window.__scriptVersion='3.1.48';if(localStorage.getItem('__lento')){await new Promise(function(r){window.__soltar=r;});}var m=JSON.parse(${JSON.stringify(JSON.stringify(menu))});if(localStorage.getItem('__precio'))m.platos[0].precio=Number(localStorage.getItem('__precio'));return m;}
 if(a==='pagoOpciones')return {efectivo:false};
 if(a==='syncRevision')return {revision:''};
 if(a==='pedidoCotizar'||a==='pedidoPoliticaCambios')return {subtotal:7,envio:0,descuento:0,premio:0,propina:0,iva:0,total:7,detalle:[{plato_id:'p0',nombre:'Almuerzo de prueba',precio:7,cantidad:1,extras:'',total_linea:7}],firma:'f'};
 if(a==='pedidoCrear'){var n=window.__peds.length+1;var p={numero:'PED-000'+n,seguimiento:'PED-000'+n+'-k'+n,clave_seguimiento:'k'+n,estado:'Recibido',total:7,forma_pago:'transferencia',pago_verificado:false,comprobantes:0,tipo_entrega:'retiro',cuenta_pago:'',tiempo_preparacion:20,tiempo_zona:0};window.__peds.push(p);return {pedido:p,repetido:false};}
 if(a==='pedidosSeguir')return {pedidos:window.__peds.filter(function(p){return (d.s||[]).indexOf(p.seguimiento)>=0;}).map(function(p){return Object.assign({},p,{detalle:[],config_pago:{}});})};
 if(a==='pedidoConsultar'){var q=window.__peds.filter(function(p){return p.seguimiento===d.s||p.numero===d.numero;})[0];return q?Object.assign({},q,{detalle:[]}):{no_existe:true};}
 if(a==='pedidoCambiosConsultar')return {solicitudes:[]};
 if(a==='comprobanteSubir'){window.__subidas++;return {ok:true};}
 return {};
};`;



const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{23F0}\u{23F3}\u{2705}\u{274C}\u{2753}\u{2757}\u{1F000}-\u{1F2FF}]\uFE0F?/gu;
const MEDIR=()=>{const r={desborde:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,emoji:[],chico:[],toque:[],mayus:[],flecha:[]};
 const vis=e=>{const b=e.getBoundingClientRect(),cs=getComputedStyle(e);return b.width>0&&b.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&!e.closest('[hidden]')&&!e.closest('.sr-only');};
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const vistos=new Set();
 while(n=w.nextNode()){const t=n.nodeValue.trim();if(!t)continue;const e=n.parentElement;if(!e||!vis(e)||/SCRIPT|STYLE|NOSCRIPT/.test(e.tagName))continue;
  const m=t.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F0}\u{23F3}\u{2705}\u{274C}]\uFE0F?/gu);if(m)r.emoji.push(m.join('')+' «'+t.slice(0,30)+'»');
  const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<13)r.chico.push(fs+'px «'+t.slice(0,18)+'» .'+(e.className||e.tagName)+' < .'+((e.parentElement||{}).className||''));
  if(/→/.test(t))r.flecha.push(t.slice(0,30));
  const tt=getComputedStyle(e).textTransform;if(tt==='uppercase'&&/[a-záéíóú]/i.test(t)||(t.length>3&&t===t.toUpperCase()&&/[A-ZÁÉÍÓÚ]{4,}/.test(t)&&!/^[A-Z]{3}-\d/.test(t)&&!/^[\d\s.,$%:+\-A-Z]+$/.test(t.replace(/PED/,''))))r.mayus.push(t.slice(0,30));}
 document.querySelectorAll('button,a[href],[role=tab],[role=button],summary,input[type=checkbox],input[type=radio]').forEach(e=>{if(!vis(e))return;const b=e.getBoundingClientRect();const l=e.closest('label');const bb=l&&e.matches('input')?l.getBoundingClientRect():b;if(Math.min(bb.height,bb.width)<44&&bb.height<44)r.toque.push(Math.round(bb.width)+'x'+Math.round(bb.height)+' «'+(e.className||e.tagName)+'»');});
 return r;};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
const tot={};
try{for(const [ancho,alto] of [[320,700],[390,800],[1280,800]]){
 const ctx=await browser.newContext({viewport:{width:ancho,height:alto},serviceWorkers:'block'});const page=await ctx.newPage();
 await page.route('**/*',async route=>{const u=route.request().url();if(!u.startsWith(url+'/'))return route.abort();
  if(u.endsWith('/js/datos.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'js/datos.js'),'utf8')+MOCK});return route.continue();});
 const marca=async(nom)=>{await page.waitForTimeout(500);const r=await page.evaluate(MEDIR);for(const k of Object.keys(r)){const v=r[k];if(v===true||(Array.isArray(v)&&v.length)){const key=k+' | '+nom;(tot[key]=tot[key]||[]).push(ancho+':'+(Array.isArray(v)?[...new Set(v)].slice(0,6).join(' ; '):'sí'));}}};
 await page.goto(url+'/pedir.html?n=prueba',{waitUntil:'domcontentloaded'});await page.locator('.local-card').first().waitFor({timeout:15000});await marca('locales');
 await page.locator('[data-local="L"]').click();await page.locator('[data-agregar="p0"]').waitFor();await marca('menu');
 await page.locator('[data-agregar="p0"]').click();await marca('menu con plato');
 await page.locator('#barra-pedido button').first().click();await page.waitForTimeout(400);await marca('carrito');
 await page.locator('.velo button.btn:not(.secundario)').last().click().catch(()=>{});await page.waitForTimeout(500);await marca('paso 2');
 await ctx.close();}
}finally{await browser.close();server.close();}
const malos=Object.keys(tot).filter(k=>!/^emoji \| (locales|menu)/.test(k)||true);
if(malos.length){for(const k of malos)console.error(k,'=>',tot[k].join(' || '));process.exit(1);}
console.log('OK navegador-premium-3191');
})().catch(e=>{console.error(e);process.exit(1)});
