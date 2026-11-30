'use strict';
// 3.1.63 — Simulación de punta a punta con el Codigo.gs REAL y una hoja ficticia en memoria que parte como la hoja ACTUAL (Insumos con 11 columnas).
// Comprueba: la migración agrega solo las 3 columnas nuevas sin tocar datos; guardar con cantidad ideal; historial de costo; alerta en Reportes;
// y que compra, conteo y traspaso siguen funcionando con la hoja migrada.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const gs=fs.readFileSync(path.join(__dirname,'..','servidor','Codigo.gs'),'utf8');

function fmt(d,tz,f){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',weekday:'short'}).formatToParts(d).map(x=>[x.type,x.value]));
 const u={Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7}[p.weekday];
 return f.replace('yyyy',p.year).replace('MM',p.month).replace('dd',p.day).replace('HH',p.hour).replace('mm',p.minute).replace('ss',p.second).replace(/^H$/,String(Number(p.hour))).replace(/^u$/,String(u));
}
function entorno(){
 const hojas={},props=new Map(),cache=new Map();
 function hoja(nombre){
  const s={nombre,datos:[[]],maxCols:0,
   getLastRow(){let r=0;s.datos.forEach((f,i)=>{if(f.some(v=>v!==''&&v!==undefined))r=i+1});return r},
   getLastColumn(){return (s.datos[0]||[]).filter(v=>v!==''&&v!==undefined).length},
   getMaxColumns(){return s.maxCols},getMaxRows(){return Math.max(s.datos.length,1000)},
   insertColumnsAfter(c,n){s.maxCols+=n},
   getRange(r,c,nr,nc){nr=nr||1;nc=nc||1;const g={
     getValues(){const o=[];for(let i=0;i<nr;i++){const f=[];for(let j=0;j<nc;j++){const v=(s.datos[r-1+i]||[])[c-1+j];f.push(v===undefined?'':v)}o.push(f)}return o},
     setValues(v){for(let i=0;i<nr;i++){s.datos[r-1+i]=s.datos[r-1+i]||[];for(let j=0;j<nc;j++)s.datos[r-1+i][c-1+j]=v[i][j]}s.maxCols=Math.max(s.maxCols,c-1+nc);return g},
     setValue(v){s.datos[r-1]=s.datos[r-1]||[];s.datos[r-1][c-1]=v;s.maxCols=Math.max(s.maxCols,c);return g}};
    for(const m of ['setNumberFormat','setNumberFormats','setFontWeight','setBackground','setFontColor','setHorizontalAlignment'])g[m]=()=>g;
    return g},
   setFrozenRows(){},setColumnWidth(){},setTabColor(){},deleteRows(){},
  };
  return s;
 }
 const ss={getSheetByName:n=>hojas[n]||null,insertSheet:n=>{hojas[n]=hoja(n);return hojas[n]},getSheets:()=>Object.values(hojas)};
 const deps={
  SpreadsheetApp:{getActive:()=>ss,getActiveSpreadsheet:()=>ss,flush(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.has(k)?props.get(k):null,setProperty:(k,v)=>props.set(k,String(v)),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:k=>cache.has(k)?cache.get(k):null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
  Utilities:{formatDate:fmt,getUuid:()=>crypto.randomUUID(),parseDate:(s,tz)=>new Date(s+'T00:00:00-05:00'),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(String(s)).digest()].map(b=>b>127?b-256:b),base64Encode:b=>Buffer.from(b.map(x=>x&255)).toString('base64')},
  Logger:{log(){}},console:{log(){},error(){},warn(){}},
 };
 const api=new Function(...Object.keys(deps),gs+'\n;return {HOJAS,asegurarHojas_,accionInsumoGuardar_,accionInsumosListar_,accionInventarioMovimiento_,accionGananciaReporte_,agregarFilas_,leerTabla_,APP_VERSION};')(...Object.values(deps));
 // hojas: todas con su encabezado actual, salvo Insumos que parte con las 11 columnas de la versión instalada
 for(const n of Object.keys(api.HOJAS)){
  hojas[n]=hoja(n);let cols=api.HOJAS[n].map(c=>c[0]);
  if(n==='insumos')cols=cols.slice(0,11);
  hojas[n].datos[0]=cols;hojas[n].maxCols=cols.length;
 }
 props.set('INSTALADO','SI');props.set('HOJAS_VERSION','3.1.39');
 return {api,hojas,props};
}
const ctx={sesion:{usuario:'dueno',rol:'dueno',local_id:''},dispositivo:'sim'};
function sembrar(e){
 const {api}=e;
 api.agregarFilas_('locales',[['L1','Local 1'],['L2','Local 2']].map(f=>api.HOJAS.locales.map(c=>c[0]==='id'?f[0]:c[0]==='nombre'?f[1]:c[0]==='activo'?true:'')));
 // insumo que YA existe en la hoja vieja (11 columnas)
 e.hojas.insumos.datos[1]=['INS-1','L1','Pollo','kg',10,5,true,new Date('2026-11-01T12:00:00Z'),3.5,'Avícola Sur','593991234567'];
}
test('migración: la hoja vieja gana solo las 3 columnas nuevas y no se toca ningún dato',()=>{
 const e=entorno();sembrar(e);
 const antes=JSON.stringify(e.hojas.insumos.datos[1]);
 assert.equal(e.hojas.insumos.datos[0].length,11);
 e.api.asegurarHojas_();
 assert.deepEqual(e.hojas.insumos.datos[0].slice(11),['ideal','costo_anterior','costo_cambio'],'las 3 columnas nuevas, al final');
 assert.equal(JSON.stringify(e.hojas.insumos.datos[1]),antes,'la fila existente queda idéntica');
 assert.equal(e.props.get('HOJAS_VERSION'),e.api.APP_VERSION,'queda marcada como migrada');
 // una segunda vez no hace nada
 const cab=JSON.stringify(e.hojas.insumos.datos[0]);e.api.asegurarHojas_();assert.equal(JSON.stringify(e.hojas.insumos.datos[0]),cab);
});
test('guardar cantidad ideal y subir el costo: se recuerda el costo anterior y la fecha',()=>{
 const e=entorno();sembrar(e);e.api.asegurarHojas_();
 const base={id:'INS-1',local_id:'L1',nombre:'Pollo',unidad:'kg',minimo:5,costo:3.5,proveedor:'Avícola Sur',proveedor_tel:'0991234567',activo:true};
 // 1) solo ideal: el costo no cambió → sin historial de precio
 e.api.accionInsumoGuardar_({...base,ideal:20},ctx);
 let f=e.hojas.insumos.datos[1];
 assert.equal(f[11],20,'ideal guardado');assert.ok(f[12]===''||f[12]===undefined,'sin costo anterior todavía');assert.ok(f[13]===''||f[13]===undefined);
 // 2) sube el costo
 e.api.accionInsumoGuardar_({...base,ideal:20,costo:4},ctx);
 f=e.hojas.insumos.datos[1];
 assert.equal(f[8],4,'costo nuevo');assert.equal(f[12],3.5,'costo anterior recordado');assert.ok(f[13] instanceof Date,'fecha del cambio');
 // 3) se guarda otra vez sin cambiar el costo: el historial NO se pisa
 const fecha=f[13].getTime();e.api.accionInsumoGuardar_({...base,ideal:22,costo:4},ctx);
 f=e.hojas.insumos.datos[1];assert.equal(f[11],22);assert.equal(f[12],3.5);assert.equal(f[13].getTime(),fecha,'la fecha del cambio no se pisa');
 // 4) vaciar la cantidad ideal
 e.api.accionInsumoGuardar_({...base,ideal:'',costo:4},ctx);assert.ok(e.hojas.insumos.datos[1][11]===''||e.hojas.insumos.datos[1][11]===undefined);
 // 5) lo que ve la pantalla
 const lista=e.api.accionInsumosListar_({local_id:'TODOS'},ctx).data.insumos[0];
 assert.equal(lista.costo,4);assert.equal(lista.costo_anterior,3.5);assert.equal(lista.ideal,'');
});
test('validaciones de la cantidad ideal; insumo nuevo con ideal',()=>{
 const e=entorno();sembrar(e);e.api.asegurarHojas_();
 const nuevo={local_id:'L1',nombre:'Arroz',unidad:'kg',minimo:3,stock:2,costo:1,activo:true};
 for(const ideal of [3,2,-1,'abc'])assert.throws(()=>e.api.accionInsumoGuardar_({...nuevo,ideal},ctx),/ideal/i,'ideal '+ideal);
 assert.equal(e.hojas.insumos.datos.filter(f=>f.length&&f[2]==='Arroz').length,0,'nada se guardó con valores malos');
 e.api.accionInsumoGuardar_({...nuevo,ideal:12},ctx);
 const fila=e.hojas.insumos.datos.find(f=>f[2]==='Arroz');
 assert.equal(fila.length,14);assert.equal(fila[11],12,'ideal del insumo nuevo');
});
test('Reportes: la subida de precio aparece con los platos que usan el insumo; compra, conteo y traspaso siguen bien',()=>{
 const e=entorno();sembrar(e);e.api.asegurarHojas_();const {api}=e;
 const base={id:'INS-1',local_id:'L1',nombre:'Pollo',unidad:'kg',minimo:5,costo:3.5,proveedor:'',proveedor_tel:'',activo:true};
 api.accionInsumoGuardar_({...base,costo:4},ctx);
 const pad=(n,f)=>api.HOJAS[n].map((c,i)=>f[c[0]]===undefined?'':f[c[0]]);
 const hoy=new Date();
 api.agregarFilas_('platos',[pad('platos',{id:'P1',nombre:'Seco de pollo',precio:4})]);
 api.agregarFilas_('recetas_plato',[pad('recetas_plato',{id:'R1',plato_id:'P1',insumo_id:'INS-1',cantidad:0.25})]);
 api.agregarFilas_('pedidos',[pad('pedidos',{id:'PD1',local_id:'L1',estado:'Entregado',dia_trabajo:hoy.toISOString().slice(0,10),creado:hoy,total:8})]);
 api.agregarFilas_('pedido_detalle',[pad('pedido_detalle',{pedido_id:'PD1',plato_id:'P1',nombre:'Seco de pollo',cantidad:2,total_linea:8})]);
 const dia=hoy.toISOString().slice(0,10);
 const r=api.accionGananciaReporte_({desde:dia,hasta:dia,local_id:'TODOS'},ctx).data;
 assert.equal(r.alertas_precio.length,1,'una alerta');
 const a=r.alertas_precio[0];assert.deepEqual([a.nombre,a.anterior,a.actual,a.porcentaje,a.platos],['Pollo',3.5,4,14.3,['Seco de pollo']]);
 assert.equal(r.totales.costo,2,'el costo usa el precio nuevo: 2 platos × 0,25 kg × 4');
 // movimientos con la hoja migrada
 const mov=(d)=>api.accionInventarioMovimiento_({op_id:'op-'+Math.random().toString(36).slice(2)+'-aaaaaaaa',insumo_id:'INS-1',...d},ctx);
 mov({tipo:'compra',cantidad:5,motivo:'compra'});assert.equal(e.hojas.insumos.datos[1][4],15);
 const c=mov({tipo:'conteo',cantidad:9});assert.equal(e.hojas.insumos.datos[1][4],9);assert.equal(c.data.resultado.diferencia,-6);
 mov({tipo:'traspaso',cantidad:2,local_destino:'L2',motivo:'traspaso'});
 assert.equal(e.hojas.insumos.datos[1][4],7,'sale del origen');
 const dest=e.hojas.insumos.datos.find(f=>f[1]==='L2'&&f[2]==='Pollo');assert.ok(dest,'se crea en el destino');assert.equal(dest[4],2);assert.equal(dest[8],4,'con el costo actual');
 assert.equal(dest.length,14,'la fila nueva ya tiene las 14 columnas');
 assert.equal(e.hojas.insumos.datos[1][12],3.5,'el historial de precio sigue intacto tras los movimientos');
});
