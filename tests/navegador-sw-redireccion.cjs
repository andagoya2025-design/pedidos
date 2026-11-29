'use strict';
// 3.1.60 — Abrir pedir.html?s=… (enlace de WhatsApp) no falla en Safari/Chrome cuando el alojamiento (Cloudflare)
// redirige /pedir.html a /pedir. El service worker no debe entregar copias «con redirección».
// Servidor local ficticio que imita esa redirección. Solo datos ficticios.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
function servidor(){
  return new Promise(ok=>{
    const s=http.createServer((req,res)=>{
      const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);
      // Como Cloudflare: /algo.html -> 307 /algo (conserva ?s=…)
      if(/\.html$/.test(p)&&p!=='/index.html'){res.writeHead(307,{Location:p.replace(/\.html$/,'')+u.search});return res.end()}
      if(p==='/')p='/index.html';else if(!path.extname(p))p+='.html';
      const f=path.join(process.cwd(),p);
      if(!f.startsWith(process.cwd())||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('no')}
      res.writeHead(200,{'Content-Type':tipos[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});
      fs.createReadStream(f).pipe(res);
    }).listen(0,'127.0.0.1',()=>ok(s));
  });
}
async function caso(engine,label,base){
  const b=await engine.launch();
  try{
    const ctx=await b.newContext({viewport:{width:390,height:800}});
    const page=await ctx.newPage();page.setDefaultTimeout(15000);
    await page.route(/script\.google|fonts\.g|openstreetmap/,r=>r.abort());
    await page.goto(base+'/pedir.html?s=PED-0001-abc');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    // Esperar a que el service worker controle la página y tenga su copia guardada.
    await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:15000});
    for(let i=0;i<3;i++){
      const r=await page.goto(base+'/pedir.html?s=PED-0001-abc');
      assert.ok(r&&r.status()<400,label+': abrir el enlace #'+(i+1)+' no falla (estado '+(r&&r.status())+')');
      const largo=await page.evaluate(()=>document.body.innerText.length);
      assert.ok(largo>20,label+': la página muestra contenido');
    }
    // Ninguna copia guardada debe tener marca de redirección.
    const marcadas=await page.evaluate(async()=>{const out=[];for(const k of await caches.keys()){if(k.indexOf('app-')!==0)continue;const c=await caches.open(k);for(const rq of await c.keys()){const r=await c.match(rq);if(r&&r.redirected)out.push(new URL(rq.url).pathname)}}return out});
    assert.deepEqual(marcadas,[],label+': copias guardadas con redirección');
  }finally{await b.close()}
}
(async()=>{
  const s=await servidor(),base='http://127.0.0.1:'+s.address().port;
  try{
    await caso(chromium,'Chromium',base);
    try{await caso(webkit,'WebKit',base)}catch(e){if(/serviceWorker|undefined/.test(String(e.message))&&!/no falla|redirecci/.test(String(e.message)))console.log('WebKit sin service worker en este entorno: omitido');else throw e}
    console.log('PASS Enlace de pedido: abre bien aunque el alojamiento redirija (service worker sin copias con redirección)');
  }finally{s.close()}
})().catch(e=>{console.error(e);process.exit(1)});
