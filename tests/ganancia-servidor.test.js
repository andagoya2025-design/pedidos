'use strict';
// 3.1.62 — Ganancia real (servidor): ventas − costo de recetas, por plato y por día, cobertura, mermas y clasificación. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const gs=fs.readFileSync('servidor/Codigo.gs','utf8');
const a=gs.indexOf('/* >>> 3.1.63 alertas de precio */'),b=gs.indexOf('/* <<< 3.1.62 ganancia real */');
assert.ok(a>=0&&b>a);
const codigo=gs.slice(a,b);
const redondear=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
function entorno(){
 const hoy=new Date(),hace=d=>new Date(Date.now()-d*86400000);
 const ins=(id,l,n,c,extra)=>Object.assign({id,local_id:l,nombre:n,unidad:'kg',costo:c,costo_anterior:'',costo_cambio:''},extra||{});
 const T={
  pedidos:[
   {id:'PD1',local_id:'L1',estado:'Entregado',dia_trabajo:'2026-11-27'},
   {id:'PD2',local_id:'L2',estado:'Entregado',dia_trabajo:'2026-11-28'},
   {id:'PD3',local_id:'L1',estado:'Anulado',dia_trabajo:'2026-11-27'},
   {id:'PD4',local_id:'L1',estado:'Entregado',dia_trabajo:'2026-11-20'}],
  insumos:[ins('IP1','L1','Pollo',4,{costo_anterior:3.5,costo_cambio:hoy}),ins('IP2','L2','Pollo',5,{costo_anterior:4,costo_cambio:hace(10)}),ins('IA1','L1','Arroz',1,{costo_anterior:1.5,costo_cambio:hoy}),ins('IS1','L1','Sal',''),ins('IQ1','L1','Queso',3,{costo_anterior:2,costo_cambio:hace(60)}),ins('IC1','L1','Cebolla',2,{costo_anterior:2.5,costo_cambio:hoy})],
  platos:[{id:'P1',nombre:'Seco de pollo'},{id:'P2',nombre:'Encebollado'}],
  recetas_plato:[
   {plato_id:'P1',insumo_id:'IP1',cantidad:0.25},{plato_id:'P1',insumo_id:'IA1',cantidad:0.2},
   {plato_id:'P2',insumo_id:'IA1',cantidad:1},
   {plato_id:'P5',insumo_id:'IA1',cantidad:0.9},
   {plato_id:'P6',insumo_id:'IA1',cantidad:1},
   {plato_id:'P7',insumo_id:'IA1',cantidad:1.2},
   {plato_id:'P8',insumo_id:'IS1',cantidad:0.1},
   {plato_id:'P9',insumo_id:'IA1',cantidad:0}],
  pedido_detalle:[
   {pedido_id:'PD1',plato_id:'P1',nombre:'Seco de pollo',cantidad:3,total_linea:12},
   {pedido_id:'PD1',plato_id:'P3',nombre:'Churrasco',cantidad:2,total_linea:13},
   {pedido_id:'PD1',plato_id:'P2',nombre:'Encebollado',cantidad:1,total_linea:3},
   {pedido_id:'PD1',plato_id:'P5',nombre:'Jugo',cantidad:6,total_linea:6},
   {pedido_id:'PD1',plato_id:'P6',nombre:'Combo',cantidad:1,total_linea:10},
   {pedido_id:'PD1',plato_id:'P7',nombre:'Sopa',cantidad:1,total_linea:1.5},
   {pedido_id:'PD1',plato_id:'P8',nombre:'Ensalada',cantidad:1,total_linea:2},
   {pedido_id:'PD2',plato_id:'P1',nombre:'Seco de pollo',cantidad:1,total_linea:4},
   {pedido_id:'PD3',plato_id:'P1',nombre:'Seco de pollo',cantidad:10,total_linea:40},
   {pedido_id:'PD4',plato_id:'P1',nombre:'Seco de pollo',cantidad:10,total_linea:40},
   {pedido_id:'PD1',plato_id:'P9',nombre:'Cero',cantidad:0,total_linea:5}],
  movimientos_inventario:[
   {fecha:new Date('2026-11-27T15:00:00Z'),local_id:'L1',insumo_id:'IP1',tipo:'salida',cantidad:-2},
   {fecha:new Date('2026-11-27T16:00:00Z'),local_id:'L1',insumo_id:'IA1',tipo:'conteo',cantidad:-1},
   {fecha:new Date('2026-11-27T16:00:00Z'),local_id:'L1',insumo_id:'IP1',tipo:'conteo',cantidad:3},
   {fecha:new Date('2026-11-27T17:00:00Z'),local_id:'L1',insumo_id:'IP1',tipo:'venta',cantidad:-5},
   {fecha:new Date('2026-11-27T18:00:00Z'),local_id:'L2',insumo_id:'IP2',tipo:'salida',cantidad:-1},
   {fecha:new Date('2026-11-10T18:00:00Z'),local_id:'L1',insumo_id:'IP1',tipo:'salida',cantidad:-9},
   {fecha:new Date('2026-11-27T19:00:00Z'),local_id:'L1',insumo_id:'IS1',tipo:'salida',cantidad:-1}]
 };
 const dep={leerConfig_:()=>({}),diaTrabajo_:d=>d.toISOString().slice(0,10),fechaDia_:s=>new Date(s+'T00:00:00Z'),
  fallo_:(m,c)=>Object.assign(Error(m),{codigo:c}),localDeSesion_:(ctx,l)=>ctx.sesion.rol==='dueno'?(l||'TODOS'):ctx.sesion.local_id,
  leerTabla_:n=>{assert.ok(T[n],'hoja '+n);return T[n]},ymd_:v=>v instanceof Date?v.toISOString().slice(0,10):String(v),numero_:v=>Number(v)||0,redondear_:redondear,
  claveComparar_:v=>String(v||'').trim().toLowerCase()};
 const f=new Function(...Object.keys(dep),codigo+';return accionGananciaReporte_')(...Object.values(dep));
 const ctxD={sesion:{usuario:'jefe',rol:'dueno'}};
 return {T,pedir:(data,ctx=ctxD)=>f(data,ctx).data};
}
const R={desde:'2026-11-25',hasta:'2026-11-30'};
test('ganancia: totales, cobertura y días (anulados, fuera de rango, cantidad 0 y sin receta no cuentan donde no deben)',()=>{
 const d=entorno().pedir({...R,local_id:'TODOS'});
 // ventas: 12+13+3+6+10+1.5+2+4 = 51.5 ; cubiertas (con receta y costo completo): 12+3+6+10+1.5+4 = 36.5
 assert.equal(d.totales.ventas,51.5);assert.equal(d.totales.ventas_cubiertas,36.5);assert.equal(d.totales.cobertura,71);
 // costos: P1 L1 1.2×3=3.6; P1 L2 (pollo 5×.25 + arroz L1 1×.2)=1.45; P2 1; P5 .9×6=5.4; P6 1; P7 1.2 → 13.65
 assert.equal(d.totales.costo,13.65);assert.equal(d.totales.ganancia,22.85);assert.equal(d.totales.margen,63);
 assert.deepEqual(d.dias.map(x=>x.dia),['2026-11-27','2026-11-28']);
 assert.deepEqual(d.dias[0],{dia:'2026-11-27',ventas:32.5,costo:12.2,ganancia:20.3});
 assert.deepEqual(d.dias[1],{dia:'2026-11-28',ventas:4,costo:1.45,ganancia:2.55});
});
test('ganancia: cada plato por separado, el que pierde, sin receta y costo incompleto',()=>{
 const d=entorno().pedir({...R,local_id:'TODOS'}),p=n=>d.platos.find(x=>x.nombre===n);
 assert.deepEqual([p('Seco de pollo').vendidos,p('Seco de pollo').ventas,p('Seco de pollo').costo,p('Seco de pollo').ganancia,p('Seco de pollo').margen],[4,16,5.05,10.95,68]);
 assert.equal(p('Jugo').ganancia,0.6);assert.equal(p('Sopa').ganancia,0.3);
 assert.equal(p('Churrasco').sin_receta,true);assert.equal(p('Churrasco').ganancia,null);assert.equal(p('Churrasco').vendidos,2);
 assert.equal(p('Ensalada').costo_incompleto,true);assert.equal(p('Ensalada').ganancia,null);
 assert.equal(p('Cero'),undefined,'cantidad 0 no cuenta');
 // orden: mayor ganancia primero; sin ganancia al final
 const gs=d.platos.map(x=>x.ganancia);assert.equal(gs[0],10.95);assert.equal(gs.slice(-2).every(x=>x===null),true);
});
test('ganancia: plato que pierde dinero sale negativo',()=>{
 const e=entorno();e.T.recetas_plato.push({plato_id:'P4',insumo_id:'IP1',cantidad:2});e.T.pedido_detalle.push({pedido_id:'PD1',plato_id:'P4',nombre:'Plato caro',cantidad:1,total_linea:5});
 const x=e.pedir({...R,local_id:'TODOS'}).platos.find(y=>y.nombre==='Plato caro');
 assert.equal(x.ganancia,-3);assert.equal(x.margen,-60);
});
test('ganancia: estrellas, caballos, acertijos y perros',()=>{
 const d=entorno().pedir({...R,local_id:'TODOS'}),c=n=>d.platos.find(x=>x.nombre===n).clase;
 assert.equal(c('Seco de pollo'),'estrella');assert.equal(c('Jugo'),'caballo');assert.equal(c('Encebollado'),'acertijo');assert.equal(c('Combo'),'acertijo');assert.equal(c('Sopa'),'perro');
 assert.equal(c('Churrasco'),null);assert.equal(c('Ensalada'),null);
});
test('ganancia: con menos de 4 platos medibles no se clasifica',()=>{
 const e=entorno();e.T.pedido_detalle=e.T.pedido_detalle.filter(x=>['P1','P2'].includes(x.plato_id));
 assert.ok(e.pedir({...R,local_id:'TODOS'}).platos.every(x=>x.clase===null));
});
test('ganancia: filtra por local, usa el costo del insumo de ese local y limita al local del cajero',()=>{
 const e=entorno(),l2=e.pedir({...R,local_id:'L2'});
 assert.equal(l2.totales.ventas,4);assert.equal(l2.totales.costo,1.45);assert.equal(l2.platos.length,1);
 const caj=e.pedir({...R,local_id:'L2'},{sesion:{usuario:'c',rol:'cajero',local_id:'L1'}});
 assert.equal(caj.local,'L1');assert.equal(caj.totales.ventas,47.5);
});
test('ganancia: mermas = salidas y faltantes de conteo al costo del insumo; sobrantes y ventas no cuentan',()=>{
 const m=entorno().pedir({...R,local_id:'L1'}).merma;
 // pollo salida 2×4=8 ; arroz faltante 1×1=1 ; sal salida 1 sin costo=0 ; otra fecha y otro local fuera
 assert.equal(m.salidas,8);assert.equal(m.faltante,1);assert.equal(m.total,9);
 assert.equal(m.items[0].nombre,'Pollo');assert.equal(m.items[0].valor,8);assert.equal(m.items.find(x=>x.nombre==='Sal').sin_costo,true);
 // costo teórico del local L1 = 3.6+1+5.4+1+1.2 = 12.2 ; faltante 1 → 8.2 %
 assert.equal(m.costo_teorico,12.2);assert.equal(m.porcentaje_faltante,8.2);
 const todos=entorno().pedir({...R,local_id:'TODOS'}).merma;assert.equal(todos.salidas,13);
});
test('ganancia: validaciones del rango y sin ventas',()=>{
 const e=entorno();
 assert.throws(()=>e.pedir({desde:'2026-12-01',hasta:'2026-11-01'}),/posterior/);
 assert.throws(()=>e.pedir({desde:'2024-01-01',hasta:'2026-11-30'}),/hasta un año/);
 const v=e.pedir({desde:'2026-01-01',hasta:'2026-01-02',local_id:'TODOS'});
 assert.equal(v.totales.ventas,0);assert.equal(v.totales.cobertura,null);assert.equal(v.totales.margen,null);assert.deepEqual(v.platos,[]);assert.equal(v.merma.porcentaje_faltante,null);
});
test('ganancia: solo lee (no escribe) y está registrada solo para el dueño; el traspaso copia el mínimo',()=>{
 assert.doesNotMatch(codigo,/agregarFilas_|actualizarCampos_|setValue|appendRow|setProperty/);
 assert.match(gs,/gananciaReporte:\s+\{ tipo: 'dueno',\s+fn: accionGananciaReporte_ \}/);
 assert.match(gs,/fila: \[otroId, destino, ins\.nombre, ins\.unidad, cant, numero_\(ins\.minimo\), true/);
 assert.match(gs,/APP_VERSION = '3\.1\.41'/);assert.match(gs,/APP_VERSION_NUM = 30141/);
});
test('alertas de precio: solo subidas de los últimos 45 días, con los platos que usan el insumo',()=>{
 const e=entorno(),a=e.pedir({...R,local_id:'TODOS'}).alertas_precio;
 // Pollo L1 3.5→4 (+14.3 %), Pollo L2 4→5 (+25 %); Arroz bajó (no alerta); Queso hace 60 días (no); Cebolla bajó (no)
 assert.deepEqual(a.map(x=>[x.nombre,x.anterior,x.actual,x.porcentaje]),[['Pollo',4,5,25],['Pollo',3.5,4,14.3]]);
 assert.deepEqual(a[0].platos,['Seco de pollo']);assert.ok(typeof a[0].fecha==='string'&&a[0].fecha.length===10);
 const l1=e.pedir({...R,local_id:'L1'}).alertas_precio;assert.deepEqual(l1.map(x=>x.actual),[4]);
});
test('alertas de precio: sin cambios de costo no hay alertas',()=>{
 const e=entorno();e.T.insumos.forEach(i=>{i.costo_anterior='';i.costo_cambio='';});
 assert.deepEqual(e.pedir({...R,local_id:'TODOS'}).alertas_precio,[]);
});
