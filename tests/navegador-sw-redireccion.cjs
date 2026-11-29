'use strict';
// 3.1.60 — Enlaces, QR y accesos funcionan igual en los dos alojamientos que usa la app:
//   · Cloudflare: redirige /algo.html a /algo y /index.html a /  (el enlace de WhatsApp quedaba con error en Safari).
//   · GitHub Pages: carpeta /pedidos/, sin redirecciones.
// Comprueba, con servidores locales ficticios y solo datos ficticios:
//   1) primera visita (sin service worker): la página del cliente y la del motorizado se reconocen aunque la dirección
//      llegue sin «.html» (memoria propia, no la del administrador);
//   2) con service worker activo, TODAS las pantallas abren dos veces seguidas (Chromium y WebKit) y ninguna copia
//      guardada lleva marca de redirección;
//   3) el enlace de pedido/QR que arma la app (local, mesa, origen) abre bien y la página del cliente usa su memoria.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
function servidor(modo){
  const prefijo=modo.prefijo;
  return new Promise(ok=>{
    const s=http.createServer((req,res)=>{
      const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);
      if(prefijo){
        if(p===prefijo){res.writeHead(301,{Location:prefijo+'/'+u.search});return res.end()}
        if(!p.startsWith(prefijo+'/')){res.writeHead(404);return res.end('no')}
        p=p.slice(prefijo.length);
      }
      if(modo.redirige){
        if(p==='/index.html'){res.writeHead(307,{Location:(prefijo||'')+'/'+u.search});return res.end()}
        if(/\.html$/.test(p)){res.writeHead(307,{Location:(prefijo||'')+p.replace(/\.html$/,'')+u.search});return res.end()}
      }
      if(p==='/')p='/index.html';else if(!path.extname(p))p+='.html';
      const f=path.join(process.cwd(),p);
      if(!f.startsWith(process.cwd())||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('no')}
      res.writeHead(200,{'Content-Type':tipos[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});
      fs.createReadStream(f).pipe(res);
    }).listen(0,'127.0.0.1',()=>ok(s));
  });
}
const PAGINAS=['/pedir.html?s=PED-0001-abc','/pedir.html?c=abc123','/pedir.html?local=L1&mesa=3&o=volante','/driver.html#entregas','/index.html','/instalar.html','/privacidad.html','/politicas.html'];
const sinRed=p=>p.abort();
async function claves(page){
  return page.evaluate(()=>{window.APP_MEMORIA&&window.APP_MEMORIA.guardar('prueba',1);return Object.keys(localStorage).sort()});
}
async function casoSinSW(engine,label,base,pref){
  const b=await engine.launch();
  try{
    const esperado=[['/pedir.html?s=PED-0001-abc','mipedido_cliente_v2'],['/driver.html','mipedido_driver_v2'],['/index.html','app_memoria_v1']];
    for(const [pg,clave] of esperado){
      const ctx=await b.newContext({serviceWorkers:'block'});const page=await ctx.newPage();page.setDefaultTimeout(15000);
      await page.route(/script\.google|fonts\.g|openstreetmap|qrserver/,sinRed);
      await page.goto(base+pref+pg);await page.waitForLoadState('load');
      const k=await claves(page);
      assert.deepEqual(k,[clave],label+': '+pg+' primera visita usa la memoria «'+clave+'» (ruta '+(await page.evaluate(()=>location.pathname))+', claves '+JSON.stringify(k)+')');
      await ctx.close();
    }
  }finally{await b.close()}
}
async function casoConSW(engine,label,base,pref){
  const b=await engine.launch();
  try{
    const ctx=await b.newContext({viewport:{width:390,height:800}});
    const page=await ctx.newPage();page.setDefaultTimeout(15000);
    await page.route(/script\.google|fonts\.g|openstreetmap|qrserver/,sinRed);
    await page.goto(base+pref+'/pedir.html?s=PED-0001-abc');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:15000});
    for(const pg of PAGINAS)for(let i=0;i<2;i++){
      await page.goto('about:blank');
      const r=await page.goto(base+pref+pg);
      assert.ok(r&&r.status()<400,label+': abrir '+pg+' (vez '+(i+1)+') no falla (estado '+(r&&r.status())+')');
      assert.ok(await page.evaluate(()=>document.body.innerText.length)>0,label+': '+pg+' muestra contenido');
    }
    // Enlace de pedido que arma la app (QR / compartir): abre bien y se reconoce como página del cliente.
    await page.goto(base+pref+'/index.html');
    const enlace=await page.evaluate(()=>window.UI&&window.UI.enlacePedir?window.UI.enlacePedir({local:'L1',mesa:'3',origen:'volante'}):null);
    assert.ok(enlace&&/^http:\/\/127\.0\.0\.1:\d+/.test(enlace)&&/pedir\.html\?local=L1&mesa=3&o=volante$/.test(enlace),label+': enlace de QR bien armado ('+enlace+')');
    assert.ok(enlace.indexOf(pref+'/pedir.html')>0||!pref,label+': el enlace conserva la carpeta '+pref);
    for(let i=0;i<2;i++){
      await page.goto('about:blank');
      const r=await page.goto(enlace);
      assert.ok(r&&r.status()<400,label+': el enlace del QR abre (vez '+(i+1)+')');
    }
    // Ninguna copia guardada debe tener marca de redirección.
    const marcadas=await page.evaluate(async()=>{const out=[];for(const k of await caches.keys()){if(k.indexOf('app-')!==0)continue;const c=await caches.open(k);for(const rq of await c.keys()){const r=await c.match(rq);if(r&&r.redirected)out.push(new URL(rq.url).pathname)}}return out});
    assert.deepEqual(marcadas,[],label+': copias guardadas con redirección');
  }finally{await b.close()}
}
(async()=>{
  const modos=[{n:'Cloudflare',redirige:true,prefijo:''},{n:'GitHub Pages',redirige:false,prefijo:'/pedidos'}];
  for(const m of modos){
    if(process.env.SOLO&&process.env.SOLO!==m.n)continue;
    const s=await servidor(m),base='http://127.0.0.1:'+s.address().port,pref=m.prefijo;
    try{
      for(const [motor,nombre] of [[chromium,'Chromium'],[webkit,'WebKit']]){
        const label=m.n+' / '+nombre;
        await casoSinSW(motor,label,base,pref);
        await casoConSW(motor,label,base,pref);
      }
    }finally{s.close()}
  }
  console.log('PASS Enlaces, QR y accesos: abren bien y se reconoce cliente/motorizado en Cloudflare (con redirecciones) y en GitHub Pages (carpeta), Chromium y WebKit');
})().catch(e=>{console.error(e);process.exit(1)});
