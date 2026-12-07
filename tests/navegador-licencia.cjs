'use strict';
// 3.1.77 — Licencia al usar (pedido del dueño de IASYN, 07/12/2026).
// Con servidor local y SOLO datos ficticios (la tienda y el script del negocio se simulan con page.route):
//   1) al día → no se ve nada; 2) por vencer → aviso con «Renovar» solo en pantallas del negocio;
//   3) pausada → «Tu licencia está pausada» (negocio) / «No disponible por el momento» (cliente);
//   4) sin licencia amarrada (no_existe) → nada; 5) sin internet → usa lo último que se supo;
//   6) 320 px sin desborde; 7) la consulta va a la tienda con exec= de ESTE negocio y nunca con datos del cliente.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require('playwright');
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
function servidor(){return new Promise(ok=>{const s=http.createServer((req,res)=>{const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';const f=path.join(process.cwd(),p);if(!f.startsWith(process.cwd())||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('no')}res.writeHead(200,{'Content-Type':tipos[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(f).pipe(res)}).listen(0,'127.0.0.1',()=>ok(s))})}
const cfg=fs.readFileSync('js/config.js','utf8');const EXEC=/var URL_SCRIPT = '([^']+)'/.exec(cfg)[1];
const TIENDA=/var TIENDA = '([^']+)'/.exec(fs.readFileSync('js/licencia.js','utf8'))[1];
const R={
  vigente:{ok:true,codigo:'IAS-261207-AAAAA',estado:'vigente',color:'verde',dias:200,mensaje:'Licencia al día.',whatsapp:'593999999999'},
  aviso:{ok:true,codigo:'IAS-261207-AAAAA',estado:'aviso',color:'amarillo',dias:5,mensaje:'Tu licencia vence en 5 días. Renuévala para seguir sin pausas.',whatsapp:'593999999999'},
  cerrada:{ok:true,codigo:'IAS-261207-AAAAA',estado:'cerrada',color:'rojo',dias:-10,mensaje:'Tu licencia está en pausa. Escríbenos para activarla.',whatsapp:'593999999999'},
  no_existe:{ok:false,estado:'no_existe',mensaje:'No encontramos esa licencia.'}
};
async function lanzar(tipo){
  if(tipo==='webkit'){try{return await pw.webkit.launch()}catch(e){return null}}
  try{return await pw.chromium.launch()}catch(e){return pw.chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome'})}
}
(async()=>{
  const s=await servidor(),base='http://127.0.0.1:'+s.address().port;let ok=0;
  for(const tipo of ['chromium','webkit']){
    const nav=await lanzar(tipo);if(!nav){console.log('· '+tipo+' no disponible aquí (la CI lo instala)');continue}
    async function abrir(pagina,estado,{ancho=390,red=true,ctx}={}){
      const c=ctx||await nav.newContext({viewport:{width:ancho,height:800},serviceWorkers:'block'});const page=await c.newPage();const errores=[],consultas=[];
      page.on('pageerror',e=>errores.push(String(e)));
      await page.route('**/script.google.com/**',route=>{const u=route.request().url();
        if(u.startsWith(TIENDA)){consultas.push(u);if(!red||!estado)return route.abort();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(R[estado])})}
        return route.abort();});
      await page.goto(base+pagina);await page.waitForTimeout(900);
      return {c,page,errores,consultas};
    }
    const vis=(p,sel)=>p.locator(sel).count();
    // 1) al día
    for(const pg of ['/index.html','/caja.html','/driver.html','/pedir.html']){const {c,page,errores,consultas}=await abrir(pg,'vigente');
      assert.equal(await vis(page,'#iasynLicPausa'),0,pg);assert.equal(await vis(page,'#iasynLicAviso'),0,pg);
      assert.equal(consultas.length,1,'una consulta '+pg);const q=new URL(consultas[0]);assert.equal(q.searchParams.get('accion'),'licencia');assert.equal(q.searchParams.get('exec'),EXEC);assert.equal(q.searchParams.get('version'),'3.1.77');
      assert.deepEqual([...q.searchParams.keys()].sort(),['accion','exec','version'],'nada más viaja');
      assert.deepEqual(errores.filter(e=>/licencia|IASYNLic/i.test(e)),[],pg);await c.close();ok++}
    // 2) por vencer
    {const {c,page}=await abrir('/index.html','aviso');assert.equal(await vis(page,'#iasynLicAviso'),1);assert.match(await page.textContent('#iasynLicAviso'),/vence en 5 días/);
      assert.match(await page.getAttribute('#iasynLicAviso a','href'),/^https:\/\/wa\.me\/593999999999\?text=/);
      await page.click('#iasynLicAviso button');assert.equal(await vis(page,'#iasynLicAviso'),0,'se cierra');
      await page.reload();await page.waitForTimeout(700);assert.equal(await vis(page,'#iasynLicAviso'),0,'cerrado por hoy');await c.close();ok++}
    {const {c,page}=await abrir('/pedir.html','aviso');assert.equal(await vis(page,'#iasynLicAviso'),0,'el cliente no ve avisos de licencia');await c.close();ok++}
    // 3) pausada
    for(const ancho of [320,390,1280]){const {c,page}=await abrir('/index.html','cerrada',{ancho});
      assert.equal(await vis(page,'#iasynLicPausa'),1);const t=await page.textContent('#iasynLicPausa');assert.match(t,/Tu licencia está pausada/);assert.match(t,/a salvo en tu Google Drive/);
      const caja=await page.locator('#iasynLicPausa .il-caja').boundingBox();assert.ok(caja.width<=ancho&&caja.x>=0,'sin desborde '+ancho);
      await c.close();ok++}
    {const {c,page}=await abrir('/pedir.html','cerrada',{ancho:320});const t=await page.textContent('#iasynLicPausa');assert.match(t,/No disponible por el momento/);assert.doesNotMatch(t,/licencia/i,'al cliente no se le habla de licencias');await c.close();ok++}
    {const {c,page}=await abrir('/driver.html','cerrada');assert.equal(await vis(page,'#iasynLicPausa'),1);await c.close();ok++}
    // 4) sin licencia amarrada
    {const {c,page}=await abrir('/index.html','no_existe');assert.equal(await vis(page,'#iasynLicPausa'),0);assert.equal(await vis(page,'#iasynLicAviso'),0);await c.close();ok++}
    // 5) sin internet: recuerda la pausa; y al renovar, «revisar otra vez» la quita
    {const ctx=await nav.newContext({viewport:{width:390,height:800},serviceWorkers:'block'});
      let a=await abrir('/index.html','cerrada',{ctx});await a.page.close();
      a=await abrir('/index.html','cerrada',{ctx,red:false});assert.equal(await vis(a.page,'#iasynLicPausa'),1,'recuerda pausada sin internet');await a.page.close();
      const b=await abrir('/index.html','vigente',{ctx});assert.equal(await vis(b.page,'#iasynLicPausa'),1,'antes de 30 min usa lo guardado');
      await b.page.click('#iasynLicOtraVez');await b.page.waitForTimeout(600);assert.equal(await vis(b.page,'#iasynLicPausa'),0,'renovada: se quita');
      await ctx.close();ok++}
    {const ctx=await nav.newContext({serviceWorkers:'block'});const a=await abrir('/index.html',null,{ctx,red:false});assert.equal(await vis(a.page,'#iasynLicPausa'),0,'sin internet y sin nada guardado: no bloquea');await ctx.close();ok++}
    await nav.close();console.log('✔ '+tipo);
  }
  s.close();console.log('Licencia al usar: '+ok+' comprobaciones correctas');
})().catch(e=>{console.error(e);process.exit(1)});
