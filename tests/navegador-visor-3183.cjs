/* 3.1.83/3.1.84 — La foto del comprobante en el visor NO se deforma ni se recorta: a 100 % se ve entera con su proporción original
   (foto vertical y horizontal; 360/430/1366), con zoom conserva la proporción, y al girar sigue entera. Datos ficticios, sin escrituras reales. */
'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}let b;try{b=fs.readFileSync(p);}catch(e){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'}).end(b);});
(async()=>{
  await new Promise(r=>server.listen(0,r));const url='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  const casos=[[360,740],[430,900],[1366,700]],fotos=[[600,900],[900,600]];
  try{
    for(const [w,h] of casos)for(const [nw,nh] of fotos){
      const ctx=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});const page=await ctx.newPage();
      await page.goto(url+'/pedir.html?n=prueba');await page.waitForFunction(()=>window.UI&&window.COMPROBANTE&&window.DATOS);
      await page.evaluate(([nw,nh])=>{const c=document.createElement('canvas');c.width=nw;c.height=nh;const x=c.getContext('2d');x.fillStyle='#c00';x.fillRect(0,0,nw,nh);x.fillStyle='#fff';x.beginPath();x.arc(nw/2,nh/2,nw/4,0,7);x.fill();const d=c.toDataURL('image/jpeg');
        window.DATOS.pedir=async a=>a==='comprobanteVer'?{imagen:d,numero:'PED-0001',n:0,total:1,subido:new Date().toISOString(),subio:'cliente',ref:'1'}:{};window.COMPROBANTE.ver({id:'x',numero:'PED-0001',total:10.5},0);},[nw,nh]);
      await page.waitForFunction(()=>{const i=document.querySelector('.cmp-marco img');return i&&i.complete&&i.naturalWidth>0;});await page.waitForTimeout(200);
      const med=()=>page.evaluate(()=>{const im=document.querySelector('.cmp-marco img'),m=document.querySelector('.cmp-marco'),R=e=>e.getBoundingClientRect(),b=R(im),f=R(m),r=im.naturalWidth/im.naturalHeight,cs=getComputedStyle(im);
        const ow=im.offsetWidth,oh=im.offsetHeight,cw=Math.min(ow,oh*r),ch=cw/r;const mt=cs.transform==='none'?[1,0,0,1]:cs.transform.match(/[-\d.e]+/g).map(Number);
        return {r,of:cs.objectFit,bw:b.width,bh:b.height,fw:f.width,fh:f.height,dentro:b.left>=f.left-1&&b.right<=f.right+1&&b.top>=f.top-1&&b.bottom<=f.bottom+1,sv:m.scrollHeight>m.clientHeight+1,sh:m.scrollWidth>m.clientWidth+1,cw,ch,esc:Math.hypot(mt[0],mt[1]),ov:document.documentElement.scrollWidth-innerWidth};});
      const t=`${nw}x${nh} @${w}`;
      let m=await med();
      assert.equal(m.of,'contain',t+': object-fit contain (nunca fill)');
      assert.ok(m.dentro&&!m.sv&&!m.sh,t+': foto entera, sin barras ni recorte '+JSON.stringify(m));
      assert.ok(m.cw<=m.fw+1&&m.ch<=m.fh+1,t+': contenido dentro del marco');
      assert.ok(m.ov<=1,t+': sin desborde horizontal');
      assert.ok(m.fh>=200,t+': marco de al menos 200 px de alto ('+Math.round(m.fh)+')');
      /* zoom FINO (3.1.84): un «+» = 110 % (apenas más grande), barrita, rueda y doble clic; conserva la proporción */
      assert.equal(await page.locator('[data-rango]').count(),1,t+': hay barrita de zoom');
      const cw0=m.cw;
      await page.locator('[data-z="+"]').click();await page.waitForTimeout(150);
      assert.equal((await page.locator('[data-zn]').innerText()).trim(),'110%',t+': un «+» sube de 100 a 110 %');
      m=await med();assert.ok(Math.abs(m.bw/cw0-1.1)<0.03,t+': a 110 % la foto mide ~1,1× la ajustada ('+(m.bw/cw0).toFixed(3)+')');
      assert.ok(Math.abs(m.bw/m.bh-m.r)<0.02,t+': a 110 % conserva la proporción');
      await page.locator('[data-zn]').click();await page.waitForTimeout(100);
      await page.locator('[data-rango]').evaluate(el=>{el.value='400';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForTimeout(150);
      m=await med();assert.equal((await page.locator('[data-zn]').innerText()).trim(),'400%',t+': la barrita llega a 400 %');
      assert.ok(Math.abs(m.bw/m.bh-m.r)<0.02,t+': con zoom conserva la proporción '+(m.bw/m.bh).toFixed(3)+' vs '+m.r.toFixed(3));
      assert.ok(m.bw>m.fw,t+': con zoom la foto es mayor que el marco (se arrastra)');
      await page.locator('[data-zn]').click();await page.waitForTimeout(100);
      /* rueda: acerca de a poco (nunca salta) */
      const mc=await page.locator('.cmp-marco').boundingBox();await page.mouse.move(mc.x+mc.width/2,mc.y+mc.height/2);await page.mouse.wheel(0,-120);await page.waitForTimeout(150);
      const zr=parseInt(await page.locator('[data-zn]').innerText(),10);assert.ok(zr>100&&zr<=130,t+': una vuelta de rueda acerca de a poco ('+zr+' %)');
      await page.locator('[data-zn]').click();await page.waitForTimeout(100);
      /* doble clic: 200 % y el punto tocado se queda bajo el cursor (cuando hay desplazamiento) */
      m=await med();const fr=await page.locator('.cmp-marco').boundingBox(),cl=fr.x+(m.fw-m.cw)/2,ct=fr.y+(m.fh-m.ch)/2,px=cl+0.6*m.cw,py=ct+0.6*m.ch;
      await page.mouse.dblclick(px,py);await page.waitForTimeout(200);
      assert.equal((await page.locator('[data-zn]').innerText()).trim(),'200%',t+': doble clic = 200 %');
      if(2*m.cw>m.fw+4&&2*m.ch>m.fh+4){const ir=await page.locator('.cmp-marco img').boundingBox();assert.ok(Math.abs((px-ir.x)/ir.width-0.6)<0.04&&Math.abs((py-ir.y)/ir.height-0.6)<0.04,t+': el punto tocado queda bajo el cursor');}
      await page.locator('[data-zn]').click();await page.waitForTimeout(150);m=await med();assert.ok(m.dentro&&!m.sv,t+': tocar el porcentaje vuelve a ajustar');
      /* girar 90°: sigue entera */
      await page.locator('[data-rot]').click();await page.waitForTimeout(250);m=await med();
      const rotW=m.ch*m.esc,rotH=m.cw*m.esc;assert.ok(rotW<=m.fw+2&&rotH<=m.fh+2,t+': girada sigue entera '+JSON.stringify({rotW,rotH,fw:m.fw,fh:m.fh}));
      /* pantalla completa: entera */
      await page.locator('[data-rot]').click();await page.locator('[data-rot]').click();await page.locator('[data-rot]').click();
      await page.locator('[data-full]').click();await page.waitForTimeout(250);m=await med();assert.ok(m.dentro&&!m.sv&&m.of==='contain',t+': pantalla completa entera');
      const barra=await page.evaluate(()=>[...document.querySelectorAll('.cmp-barra > *')].map(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1;}));assert.ok(barra.length===6&&barra.every(Boolean),t+': en pantalla completa los 6 botones caben en la pantalla '+JSON.stringify(barra));
      await page.screenshot({path:`capturas-visor/visor-${nw}x${nh}-${w}.png`});
      await ctx.close();
    }
    console.log('PASS visor 3.1.83: foto vertical y horizontal enteras, sin deformar, con zoom/giro/pantalla completa a 360, 430 y 1366.');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
