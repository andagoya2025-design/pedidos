/* Centro de avisos local: consume eventos ya consultados por la aplicación. */
(function(g){
 'use strict';
 var APP=g.APP,UI=g.UI,MEM=g.APP_MEMORIA,contexto='',lista=[],vistos=Object.create(null),asignados=null,asignacionSeq=0,atrasados=Object.create(null),generacion=0,timers=[],cerrarDialogo=null,loteAudio=null,salidasUltimas=Object.create(null),salidaSeq=0,pendientes=Object.create(null),revocados=Object.create(null);
 var tipos={salidaAdmin:{titulo:'Confirmación enviada',roles:['dueno','cajero'],vista:'pedidos'},salidaMoto:{titulo:'Confirmación enviada',roles:['motorizado'],vista:'entregas'},pedido:{titulo:'Nuevo pedido',voz:'Atención, nuevo pedido recibido.',roles:['dueno','cajero'],vista:'pedidos'},solicitud:{titulo:'Solicitud de modificación',voz:'Atención, tiene una actualización de modificación de pedido.',roles:['dueno','cajero'],vista:'pedidos'},atraso:{titulo:'Pedido sin atender',voz:'Atención, tiene un pedido pendiente de atender.',roles:['dueno','cajero'],vista:'pedidos'},entrega:{titulo:'Nueva entrega asignada',voz:'Atención, tiene una nueva entrega asignada.',roles:['motorizado'],vista:'entregas'},retiro:{titulo:'Asignación actualizada',voz:'Atención, una entrega ya no está en tus asignaciones.',roles:['motorizado'],vista:'entregas'},cambioEntrega:{titulo:'Modificación de entrega',voz:'Atención, revisa una modificación en tu entrega.',roles:['motorizado'],vista:'entregas'},cambioResuelto:{titulo:'Actualización de entrega',voz:'Atención, una modificación de entrega fue actualizada.',roles:['motorizado'],vista:'entregas'},ayuda:{titulo:'Ayuda del motorizado',voz:'Atención, un motorizado pide ayuda.',roles:['dueno','cajero'],vista:'monitoreo'}};
 function scope(){var s=APP.sesion;return s?String(s.usuario_id||s.usuario)+'|'+s.rol+'|'+String(APP.local||s.local_id||'')+'|'+String(g.APP_CONFIG.url||''):'';}
 function reset(conservarPreparacion){limpiarAyudas();if(cerrarDialogo){var cerrar=cerrarDialogo;cerrarDialogo=null;cerrar(null);}generacion++;timers.forEach(function(t){g.clearTimeout(t);});timers=[];loteAudio=null;if(g.MIP_VOZ)g.MIP_VOZ.limpiar(conservarPreparacion===true);lista=[];vistos=Object.create(null);asignados=null;asignacionSeq=0;atrasados=Object.create(null);salidasUltimas=Object.create(null);salidaSeq=0;pendientes=Object.create(null);revocados=Object.create(null);contexto='';pintar();}
 function sync(){var k=scope();if(k!==contexto){reset(!contexto&&!!k);contexto=k;}pintarVoz();return k;}
 function modo(){if(MEM.leer('sonido_pedidos')===false)return 'silencio';var v=MEM.leer('modo_avisos');return ['sonido','voz','ambos'].indexOf(v)>=0?v:'sonido';}
 function volumen(){var v=MEM.leer('volumen_voz');return typeof v==='number'?Math.max(0,Math.min(100,v)):80;}
 function configurar(m,v){if(['sonido','voz','ambos','silencio'].indexOf(m)<0)return;v=Math.max(0,Math.min(100,Number(v)||0));if(m===modo()&&v===volumen())return;MEM.guardar('sonido_pedidos',m!=='silencio');MEM.guardar('modo_avisos',m==='silencio'?'sonido':m);MEM.guardar('volumen_voz',Math.max(0,Math.min(100,Number(v)||0)));generacion++;timers.forEach(function(t){g.clearTimeout(t);});timers=[];loteAudio=null;if(g.MIP_VOZ)g.MIP_VOZ.limpiar();pintarVoz();}
 function primerNombre(v){var x=String(v||'').trim().split(/\s+/)[0]||'';return /^[\p{L}\p{M}][\p{L}\p{M}'’-]{0,23}$/u.test(x)?x:'';}
 function fraseAvisos(tipo,items){var cantidad=items.length,nombres=items.map(function(x){return x.nombre;}).filter(Boolean),n=nombres[0],conNombres=cantidad<=3&&nombres.length===cantidad,listaNombres=nombres.length===2?nombres.join(' y '):nombres.slice(0,-1).join(', ')+' y '+nombres[nombres.length-1];
  if(tipo==='ayuda')return cantidad===1?(n?'Atención, '+n+' pide ayuda.':tipos[tipo].voz):'Atención, '+cantidad+' motorizados piden ayuda.';
  if(tipo==='pedido')return cantidad===1?(n?'Nuevo pedido de '+n+'.':tipos[tipo].voz):'Atención, '+cantidad+' nuevos pedidos'+(conNombres?' de '+listaNombres:' recibidos')+'.';
  if(tipo==='solicitud'||tipo==='aceptacion'){var aceptada=tipo==='aceptacion';return cantidad===1?(n?n+(aceptada?' aceptó la modificación.':' solicita modificar su pedido.'):(aceptada?'Una modificación fue aceptada.':tipos.solicitud.voz)):'Atención, '+cantidad+(aceptada?' modificaciones aceptadas':' solicitudes de modificación')+(conNombres?' de '+listaNombres:'')+'.';}
  if(tipo==='entrega')return cantidad===1?(n?'Nueva entrega para '+n+'.':tipos[tipo].voz):'Atención, '+cantidad+' nuevas entregas asignadas'+(conNombres?' para '+listaNombres:'')+'.';
  if(cantidad===1)return tipos[tipo].voz;var etiquetas={atraso:'pedidos pendientes de atender',retiro:'asignaciones actualizadas',cambioEntrega:'modificaciones de entrega',cambioResuelto:'actualizaciones de entrega'};return 'Atención, '+cantidad+' '+etiquetas[tipo]+'.';
 }
 function clasificar(tipo,x){return tipo==='solicitud'&&x.estado==='Confirmada cliente'?'aceptacion':tipo;}
 function fraseLote(grupos){var claves=Object.keys(grupos);if(claves.length===1)return fraseAvisos(claves[0],grupos[claves[0]]);var etiquetas={pedido:['nuevo pedido','nuevos pedidos'],ayuda:['alerta de ayuda','alertas de ayuda'],solicitud:['solicitud de modificación','solicitudes de modificación'],aceptacion:['modificación aceptada','modificaciones aceptadas'],atraso:['pedido pendiente','pedidos pendientes'],entrega:['nueva entrega','nuevas entregas'],retiro:['asignación actualizada','asignaciones actualizadas'],cambioEntrega:['modificación de entrega','modificaciones de entrega'],cambioResuelto:['actualización de entrega','actualizaciones de entrega']};var partes=claves.map(function(k){var l=grupos[k].length;return l+' '+etiquetas[k][l===1?0:1];});return 'Atención, '+partes.join(', ')+'.';}
 function sonar(tipo,espera,prueba,items){
  var s=APP.sesion,k=scope(),gen=generacion,m=modo();if(!s||m==='silencio')return;
  function valido(){return APP.sesion===s&&scope()===k&&gen===generacion&&modo()!=='silencio';}
  function despues(ms,fn){var t=g.setTimeout(function(){timers=timers.filter(function(x){return x!==t;});if(valido())fn();},ms);timers.push(t);}
  function pitido(){if(valido())UI.sonar();}
  if(prueba){if(m==='sonido'||!g.MIP_VOZ){pitido();return;}g.MIP_VOZ.hablar('Prueba de voz'+(UI.nombreNegocio?' de '+UI.nombreNegocio:'')+'.',{volumen:volumen()/100,valido:valido,fallo:pitido,fin:function(){if(m==='ambos')pitido();}});return;}
  items=items||[];var grupos=Object.create(null);items.forEach(function(x){var t=clasificar(tipo,x);(grupos[t]||(grupos[t]=[])).push(x);});
  function vigentes(gs){var r=Object.create(null);Object.keys(gs).forEach(function(t){var xs=gs[t].filter(function(x){return !revocados[x.key];});if(xs.length)r[t]=xs;});return r;}
  function hay(gs){return valido()&&Object.keys(vigentes(gs)).length>0;}
  function emitir(gs,fallo){if(!hay(gs))return;if(!g.MIP_VOZ){if(fallo)fallo();return;}g.MIP_VOZ.hablar(fraseLote(vigentes(gs)),{textoActual:function(){return fraseLote(vigentes(gs));},volumen:volumen()/100,valido:function(){return hay(gs);},fallo:fallo||function(){}});}
  // Ventana natural del timbre: agrupar todos los eventos detectados sin añadir latencia a la voz.
  if(m==='ambos'&&!espera){if(loteAudio&&loteAudio.gen===gen){Object.keys(grupos).forEach(function(t){loteAudio.grupos[t]=(loteAudio.grupos[t]||[]).concat(grupos[t]);});return;}
   var lote={gen:gen,grupos:grupos};loteAudio=lote;despues(0,function(){if(hay(lote.grupos))pitido();});despues(650,function(){if(loteAudio===lote)loteAudio=null;emitir(lote.grupos);});return;}
  var intervalos=m==='ambos'?[0]:tipo==='atraso'||tipos[tipo].vista==='entregas'||prueba?[0]:tipo==='solicitud'?[0,250,500]:[0,850,1700];
  if(m==='sonido'||m==='ambos')intervalos.forEach(function(ms){despues(ms+(espera||0),function(){if(hay(grupos))pitido();});});
  if(m==='voz'||m==='ambos'){
   var hablar=function(){emitir(grupos,function(){if(m==='voz'&&hay(grupos))pitido();});};
   if(prueba&&m==='voz')hablar();else despues((espera||0)+(m==='ambos'?Math.max.apply(null,intervalos)+650:0),hablar);
  }
 }
 function pintar(){var b=document.getElementById('mip-avisos'),n=document.getElementById('mip-avisos-num');if(!b||!n)return;var c=lista.filter(function(x){return !x.leido;}).length;n.textContent=String(Math.min(c,99))+(c>99?'+':'');n.hidden=!c;b.setAttribute('aria-label','Notificaciones'+(c?', '+c+' sin leer':''));}
 function registrar(tipo,items,op){
  sync();op=op||{};var t=tipos[tipo],s=APP.sesion;if(!contexto||!t||!s||t.roles.indexOf(s.rol)<0)return false;
  var nuevos=[];(items||[]).forEach(function(p){var id=String(p.id||'');if(!id)return;var key=tipo+':'+id+(tipo==='solicitud'?':'+String(p.estado||''):'');if(vistos[key])return;vistos[key]=true;nuevos.push({key:key,tipo:tipo,numero:String(p.numero||'').slice(0,30),nombre:primerNombre(p.nombre_aviso||p.cliente_nombre),estado:String(p.estado||''),mensaje:tipo==='salidaAdmin'||tipo==='salidaMoto'?String(p.mensaje||'').slice(0,120):'',fecha:Date.now(),leido:false});});
  if(!nuevos.length)return false;nuevos.forEach(function(x){if(['pedido','atraso','solicitud'].indexOf(x.tipo)>=0)pendientes[x.key]=x;});lista=nuevos.reverse().concat(lista).slice(0,100);pintar();if(op.audio!==false)sonar(tipo,op.espera||0,false,nuevos.slice().reverse());return true;
 }
 function retirarPendientes(noVigente){var cambio=false;Object.keys(pendientes).forEach(function(k){if(noVigente(pendientes[k])){revocados[k]=true;delete pendientes[k];cambio=true;}});if(cambio){lista=lista.filter(function(x){return !revocados[x.key];});pintar();}}
 // Solo una respuesta completa y autenticada del local puede invalidar avisos.
 function reconciliarPendientes(pedidos,solicitudes){sync();var s=APP.sesion;if(!s||['dueno','cajero'].indexOf(s.rol)<0||!Array.isArray(pedidos)||!Array.isArray(solicitudes))return;var activos=new Set(pedidos.map(function(p){return String(p.id); })),cambios=new Set(solicitudes.map(function(p){return 'solicitud:'+String(p.id)+':'+String(p.estado||'');}));retirarPendientes(function(x){return x.tipo==='solicitud'?!cambios.has(x.key):!activos.has(x.key.slice(x.tipo.length+1));});}
 function entregas(pedidos){sync();if(!APP.sesion||APP.sesion.rol!=='motorizado'||!Array.isArray(pedidos))return;var ahora=Object.create(null),finales=Object.create(null),nuevos=[],retirados=[],cambios=[],resueltos=[];pedidos.forEach(function(p){if(!p||!p.id)return;var id=String(p.id);if(p.estado==='Entregado'||p.estado==='Anulado'){finales[id]=p.estado;return;}if(['Recibido','Preparando','En camino'].indexOf(p.estado)<0)return;ahora[id]={numero:p.numero,bloqueo:p.cambios_pendientes===true};var anterior=asignados&&asignados[id];function item(){return {id:id+':evento:'+ ++asignacionSeq,numero:p.numero,cliente_nombre:p.cliente_nombre};}if(!anterior)nuevos.push(item());else if(anterior.bloqueo!==ahora[id].bloqueo){(ahora[id].bloqueo?cambios:resueltos).push(item());}});if(asignados)Object.keys(asignados).forEach(function(id){if(!ahora[id]&&finales[id]!=='Entregado')retirados.push({id:id+':retiro:'+ ++asignacionSeq,numero:asignados[id].numero});});asignados=ahora;if(nuevos.length)registrar('entrega',nuevos);if(retirados.length)registrar('retiro',retirados,{espera:0});if(cambios.length)registrar('cambioEntrega',cambios,{espera:0});if(resueltos.length)registrar('cambioResuelto',resueltos,{espera:0});}
 // Confirmación local posterior a escritura exitosa. Sin nuevas consultas.
 function audioSalida(texto){
  var s=APP.sesion,k=scope(),gen=generacion,m=modo();if(!s||m==='silencio')return;
  function valido(){return APP.sesion===s&&scope()===k&&gen===generacion&&modo()!=='silencio';}
  function beep(){if(valido())UI.sonar();}
  function voz(){if(!valido())return;if(!g.MIP_VOZ){if(m==='voz')beep();return;}g.MIP_VOZ.hablar(texto,{volumen:volumen()/100,valido:valido,fallo:function(){if(m==='voz')beep();}});}
  if(m==='sonido'||m==='ambos')beep();if(m==='voz')voz();if(m==='ambos'){var t=g.setTimeout(function(){timers=timers.filter(function(x){return x!==t;});voz();},650);timers.push(t);}
 }
 function capturarSalida(accion,datos,previo){
  sync();var s=APP.sesion,k=contexto,rol=s&&s.rol,admin=rol==='dueno'||rol==='cajero',moto=rol==='motorizado';
  datos=Object.assign({},datos);previo=Object.assign({},previo);var id=String(datos.id||'');
  return function(r){try{
   if(!s||APP.sesion!==s||scope()!==k||!r||r.repetido===true||r.repetida===true)return false;
   var p=r.pedido,numero=String(previo.numero||''),mensaje='',firma='',familia=accion;
   if(admin&&['pedidoEstado','pedidoAsignar','pedidoPagoVerificar','pedidoRegresar','pedidoAnular','pedidoUbicacion'].indexOf(accion)>=0){
    if(!p||!id||String(p.id)!==id)return false;numero=String(p.numero||numero);
    if(accion==='pedidoEstado'){
     if(p.estado!==datos.a||datos.desde===datos.a)return false;
     mensaje={'Preparando':'Pedido en preparación.','En camino':'Pedido en camino.','Entregado':'Pedido entregado correctamente.'}[p.estado];firma=String(p[{Preparando:'preparando','En camino':'en_camino',Entregado:'entregado'}[p.estado]]||p.estado);familia+=':'+p.estado;
    }else if(accion==='pedidoAsignar'){if(String(p.motorizado_id)!==String(datos.motorizado_id)||String(previo.motorizado_id||'')===String(p.motorizado_id))return false;mensaje='Entrega asignada correctamente.';firma=String(p.motorizado_id);}
    else if(accion==='pedidoPagoVerificar'){if(p.pago_verificado!==datos.verificado)return false;mensaje=datos.verificado?'Pago verificado correctamente.':'Verificación de pago retirada.';firma=String(p.pago_verificado)+':'+String(p.pago_verificado_fecha||'');}
    else if(accion==='pedidoRegresar'){if(p.estado!=='Preparando')return false;mensaje='Regreso del pedido registrado.';firma=String(previo.en_camino||previo.estado||'');}
    else if(accion==='pedidoAnular'){if(p.estado!=='Anulado')return false;mensaje='Pedido anulado correctamente.';firma=String(p.anulado||'Anulado');}
    else if(accion==='pedidoUbicacion'){mensaje='Ubicación guardada correctamente.';firma=String(p.ubicacion_enlace||'')+':'+String(p.lat||'')+':'+String(p.lng||'');}
   }else if(admin&&['pedidoCambioProponer','pedidoCambioResolver','pedidoCambioAplicar'].indexOf(accion)>=0){
    if(!id||String(r.id)!==id)return false;
    if(accion==='pedidoCambioProponer'){if(r.estado!=='Cotizada'||!r.cotizacion||!r.cotizacion.id)return false;mensaje='Propuesta enviada al cliente.';firma=String(r.cotizacion.id);}
    else if(accion==='pedidoCambioAplicar'){if(r.estado!=='Aplicada'||r.aplicado!==true)return false;mensaje='Modificación aplicada correctamente.';firma=String(datos.cotizacion_id||id);}
    else {if(r.estado!==datos.decision||r.aplicado!==false)return false;mensaje=r.estado==='Rechazada'?'Solicitud rechazada.':'Respuesta enviada al cliente.';firma=String(r.estado);}
   }else if(moto&&['entregaSali','entregaEntregado'].indexOf(accion)>=0){
    if(accion==='entregaEntregado'&&Array.isArray(r.pedidos))p=r.pedidos.find(function(x){return String(x.id)===id;});
    var esperado=accion==='entregaSali'?'En camino':'Entregado';if(!p||!id||String(p.id)!==id||p.estado!==esperado)return false;
    numero=String(p.numero||numero);mensaje=accion==='entregaSali'?'Salida registrada. Buen viaje.':'Entrega registrada correctamente.';firma=String(p[accion==='entregaSali'?'en_camino':'entregado']||esperado);
   }else if(moto&&['turnoIniciar','turnoTerminar'].indexOf(accion)>=0){
    if(!r.motorizado||!r.motorizado.id||!Object.prototype.hasOwnProperty.call(r,'turno'))return false;
    id=String(r.motorizado.id);familia='turno';if(accion==='turnoIniciar'){if(!r.turno||previo.id||previo.inicio)return false;mensaje='Turno iniciado correctamente.';firma='inicio:'+String(r.turno.id||r.turno.inicio||'');}else{if(r.turno||!previo.id&&!previo.inicio)return false;mensaje='Turno terminado correctamente.';firma='fin:'+String(previo.id||previo.inicio);}
   }else return false;
   if(!mensaje||!id)return false;
   var clave=familia+':'+id;if(salidasUltimas[clave]===firma)return false;
   salidasUltimas[clave]=firma;if(admin&&(accion==='pedidoAnular'||accion==='pedidoCambioAplicar'&&previo.tipo==='cancelar'))retirarPendientes(function(x){return (x.tipo==='pedido'||x.tipo==='atraso')&&accion==='pedidoAnular'?x.key===x.tipo+':'+id:!!numero&&x.numero===numero;});var tipo=admin?'salidaAdmin':'salidaMoto';
   if(!registrar(tipo,[{id:'salida-'+ ++salidaSeq,numero:numero,mensaje:mensaje}],{audio:false}))return false;
   audioSalida(mensaje);return true;
  }catch(e){return false;}};
 }
 function pendientesAtrasados(pedidos){sync();var nuevos=[];(pedidos||[]).forEach(function(p){if(!atrasados[p.id]){atrasados[p.id]=true;nuevos.push(p);}});return nuevos;}
 function eliminar(ids){sync();if(!APP.sesion)return;if(!Array.isArray(ids))return;var claves=new Set(ids);lista=lista.filter(function(x){return !claves.has(x.key);});pintar();}
 async function abrir(){
  sync();if(!APP.sesion)return;var s=APP.sesion,k=contexto;
  var rows=lista.map(function(x){return '<div class="mip-aviso-grupo"><button class="mip-aviso-fila" type="button" data-aviso="'+UI.esc(x.key)+'"><span><b>'+UI.esc(x.mensaje||tipos[x.tipo].titulo)+'</b><small>'+UI.esc(x.numero||'')+' · '+UI.esc(UI.fechaHora(new Date(x.fecha).toISOString()))+'</small></span><span>'+(!x.leido?'●':'›')+'</span></button><button type="button" class="mip-aviso-borrar" data-borrar-aviso="'+UI.esc(x.key)+'" aria-label="Eliminar aviso de '+UI.esc(x.numero||'pedido')+'"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></svg></button></div>';}).join('');
  await UI.ventana({titulo:'Centro de notificaciones',icono:'🔔',texto:'Avisos de este turno y local. Toca un aviso para abrir su módulo.',html:'<div class="mip-aviso-lista">'+(rows||'<p class="ayuda">No hay avisos registrados en este turno.</p>')+'</div><button type="button" class="btn borde bloque" id="mip-avisos-leer">Marcar todos como leídos</button><button type="button" class="btn borde bloque mip-aviso-vaciar" id="mip-avisos-vaciar">Eliminar todas las notificaciones</button>',alAbrir:function(v,cerrar){cerrarDialogo=cerrar;var vaciar=UI.$('#mip-avisos-vaciar',v);function botones(){vaciar.disabled=!lista.length;}botones();UI.$$('[data-borrar-aviso]',v).forEach(function(b){b.onclick=function(){if(APP.sesion!==s||scope()!==k)return;eliminar([b.getAttribute('data-borrar-aviso')]);b.closest('.mip-aviso-grupo').remove();if(!UI.$('[data-aviso]',v))UI.$('.mip-aviso-lista',v).textContent='No hay avisos en esta vista.';botones();};});vaciar.onclick=function(){if(APP.sesion!==s||scope()!==k)return;cerrar('vaciar');};UI.$('#mip-avisos-leer',v).onclick=function(){if(APP.sesion!==s||scope()!==k)return;lista.forEach(function(x){x.leido=true;});pintar();UI.$$('[data-aviso]',v).forEach(function(b){b.lastElementChild.textContent='›';});};UI.$$('[data-aviso]',v).forEach(function(b){b.onclick=function(){if(APP.sesion!==s||scope()!==k)return;var x=lista.find(function(x){return x.key===b.getAttribute('data-aviso');});if(!x)return;x.leido=true;pintar();b.lastElementChild.textContent='›';var dest=tipos[x.tipo].vista;if(x.tipo!=='solicitud'&&dest==='pedidos'&&/^PED-\d+$/i.test(x.numero))dest+='?ver='+encodeURIComponent(x.numero);cerrar('cerrar');APP.ir(dest);};});},botones:[{texto:'Configurar avisos',valor:'config',clase:'borde'},{texto:'Cerrar',valor:'cerrar',clase:'secundario',antes:function(){return true;}}]}).then(function(r){cerrarDialogo=null;if(APP.sesion!==s||scope()!==k)return;if(r==='config')return ajustes();if(r==='vaciar'){var ids=lista.map(function(x){return x.key;});return UI.confirmar('¿Eliminar todas las notificaciones?','Solo se borrarán los avisos escritos de este equipo. Los pedidos y el sonido no cambian.','Sí, eliminar',true).then(function(ok){if(APP.sesion!==s||scope()!==k)return;if(ok)eliminar(ids);return abrir();});}});
 }
 function vozElegida(){return ['voz','ambos'].indexOf(modo())>=0;}
 function pintarVoz(){var b=document.getElementById('mip-activar-voz');if(!b)return;var s=APP.sesion,e=g.MIP_VOZ&&g.MIP_VOZ.estado?g.MIP_VOZ.estado():'no disponible';b.hidden=!(s&&['dueno','cajero','motorizado'].indexOf(s.rol)>=0&&vozElegida()&&e==='pendiente');}
 function activarVoz(){if(vozElegida()&&g.MIP_VOZ&&g.MIP_VOZ.activar)g.MIP_VOZ.activar();pintarVoz();}
 function prepararIngreso(){if(modo()!=='silencio'&&UI.desbloquearSonido)UI.desbloquearSonido();activarVoz();}
 function estadoVoz(){var e=g.MIP_VOZ&&g.MIP_VOZ.estado?g.MIP_VOZ.estado():'no disponible';return e==='reproducida'?'Voz reproducida en esta apertura.':e==='preparada'?'Motor de voz preparado; comprueba que se escucha.':e==='pendiente'?'Voz pendiente de comprobar en esta apertura.':'Voz no disponible: se usará el timbre de respaldo.';}
 async function ajustes(){
  sync();var s=APP.sesion,k=contexto;if(!s)return;UI.desbloquearSonido();var m=modo(),v=volumen(),valores={sonido:'Solo timbre',voz:'Solo voz',ambos:'Timbre + voz',silencio:'Silencio'};
  var r=await UI.ventana({titulo:'Sonido y voz',icono:'🔊',texto:'Preferencias de este equipo y sesión. Mantén la app abierta. La voz depende de las opciones en español del dispositivo.',html:'<div class="campo"><label for="mip-modo">Modo de alerta</label><select class="entrada" id="mip-modo">'+Object.keys(valores).map(function(x){return '<option value="'+x+'"'+(x===m?' selected':'')+'>'+valores[x]+'</option>';}).join('')+'</select></div><div class="campo"><label for="mip-vol">Volumen de voz</label><input id="mip-vol" type="range" min="0" max="100" value="'+v+'"><span class="ayuda">El timbre conserva su volumen original.</span></div><p class="ayuda">'+estadoVoz()+'</p>',botones:[{texto:'Probar',valor:'prueba',clase:'borde',antes:probar},{texto:'Guardar y activar audio',valor:'guardar',antes:guardarActivar},{texto:'Permitir avisos visuales (opcional)',valor:'notif',clase:'borde'},{texto:'Cancelar',valor:null,clase:'secundario'}]});
  function guardar(v){if(APP.sesion!==s||scope()!==k)return false;configurar(UI.$('#mip-modo',v).value,UI.$('#mip-vol',v).value);return true;}
  function guardarActivar(v){if(!guardar(v))return false;UI.desbloquearSonido();activarVoz();return true;}
  function probar(v){if(!guardar(v))return false;UI.desbloquearSonido();sonar('pedido',0,true);return true;}
  if(APP.sesion!==s||scope()!==k)return;if(r==='prueba'){return ajustes();}if(r==='notif'){await UI.pedirNotificaciones();return ajustes();}
 }
 function init(){var b=document.getElementById('mip-avisos');if(b)b.addEventListener('click',function(){UI.desbloquearSonido();return abrir();});var a=document.getElementById('mip-activar-voz');if(a)a.addEventListener('click',prepararIngreso);pintarVoz();}
 // Activar con cualquier gesto normal, también durante ingreso y restauración de sesión.
 function gesto(e){if(!e.isTrusted||!e.target||!e.target.closest)return;if(e.target.closest('.velo'))return;if(APP.sesion||e.target.closest('#form-ingreso'))prepararIngreso();}
 document.addEventListener('click',gesto,true);
 document.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' ')gesto(e);},true);
 if(g.MIP_VOZ&&g.MIP_VOZ.observarEstado)g.MIP_VOZ.observarEstado(pintarVoz);
 document.addEventListener('DOMContentLoaded',init);g.addEventListener('app:sesion-terminada',reset);
 /* 3.1.33 AYUDA INICIO — alertas de ayuda del motorizado: aviso con sonido/voz y banda roja fija hasta «Atendido». */
 var ayudasActivas=[],atendiendo=Object.create(null);
 function limpiarAyudas(){ayudasActivas=[];bandaAyuda();}
 function bandaAyuda(){
  var b=document.getElementById('mip-ayuda-banda');
  if(!ayudasActivas.length){if(b)b.remove();return;}
  if(!b){b=document.createElement('div');b.id='mip-ayuda-banda';b.className='mip-ayuda-banda';b.setAttribute('role','alert');document.body.appendChild(b);}
  b.innerHTML=ayudasActivas.map(function(a){
   var conMapa=a.lat!==''&&a.lat!=null&&a.lng!==''&&a.lng!=null&&isFinite(Number(a.lat))&&isFinite(Number(a.lng));
   var mapa=conMapa?'<a class="mip-ayuda-mapa" href="https://www.google.com/maps?q='+encodeURIComponent(a.lat)+','+encodeURIComponent(a.lng)+'" target="_blank" rel="noopener">Ver ubicación</a>':'<span class="mip-ayuda-sin">Sin ubicación</span>';
   return '<div class="mip-ayuda-fila"><div class="mip-ayuda-texto"><b>🆘 '+UI.esc(a.nombre||'Un motorizado')+' pide ayuda</b><small>'+(a.pedidos.length?'Pedido '+UI.esc(a.pedidos.join(', '))+' · ':'')+UI.esc(a.hora?UI.fechaHora(a.hora):'')+'</small></div>'+mapa+'<button type="button" class="mip-ayuda-ok" data-ayuda="'+UI.esc(a.id)+'">Atendido</button></div>';
  }).join('');
 }
 function ayudas(lista){
  sync();var s=APP.sesion;
  if(!s||['dueno','cajero'].indexOf(s.rol)<0){limpiarAyudas();return;}
  if(!Array.isArray(lista))return; // servidor anterior o consulta incompleta: no se toca lo que ya se muestra
  ayudasActivas=lista.filter(function(a){return a&&a.id&&!atendiendo[a.id];}).slice(0,5).map(function(a){return {id:String(a.id),nombre:String(a.nombre||'').slice(0,60),pedidos:Array.isArray(a.pedidos)?a.pedidos.map(String).slice(0,10):[],hora:String(a.hora||''),lat:a.lat,lng:a.lng};});
  bandaAyuda();
  if(registrar('ayuda',ayudasActivas.map(function(a){return {id:a.id,numero:a.pedidos.join(', '),nombre_aviso:primerNombre(a.nombre)};}))){
   try{if(g.navigator&&g.navigator.vibrate)g.navigator.vibrate([250,100,250,100,250]);}catch(err){/* sin vibración */}
  }
 }
 async function atenderAyuda(id,boton){
  if(!id||atendiendo[id]||!g.DATOS)return;atendiendo[id]=true;var s=APP.sesion;if(boton)boton.disabled=true;
  try{
   await g.DATOS.pedir('ayudaAtender',{ayuda_id:id,local_id:APP.local||''},{guardar:true});
   if(APP.sesion!==s)return;
   ayudasActivas=ayudasActivas.filter(function(a){return a.id!==id;});bandaAyuda();
   if(UI.aviso)UI.aviso('Alerta marcada como atendida.','ok');
  }catch(err){
   if(boton)boton.disabled=false;
   if(UI.error)UI.error('No se pudo marcar como atendida',err&&err.message?err.message:'Revisa tu internet e inténtalo otra vez.');
  }finally{delete atendiendo[id];}
 }
 document.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('[data-ayuda]'):null;if(b)atenderAyuda(b.getAttribute('data-ayuda'),b);});
 /* 3.1.33 AYUDA FIN */
 /* 3.1.72 FAVORES INICIO — avisos del servicio de favores (mandados): mismo modo, volumen, deduplicación y campana. */
 /* 3.1.73: las frases usan el nombre que el negocio le dio al servicio (Favores, Mandados…), nunca uno fijo. */
 function servicio(){var a=g.APP,n=a&&a.publico&&String(a.publico.favores_nombre||'').trim();return n?n.slice(0,40):'Favores';}
 tipos.favor={get titulo(){return servicio()+': nuevo pedido';},get voz(){return servicio()+': nuevo pedido.';},roles:['dueno','cajero'],vista:'favores'};
 tipos.favorMoto={get titulo(){return servicio()+': pedido asignado';},get voz(){return servicio()+': tienes un pedido asignado.';},roles:['motorizado'],vista:'entregas'};
 tipos.favorRetiro={get titulo(){return servicio()+': pedido retirado';},get voz(){return servicio()+': un pedido ya no está en tus asignaciones.';},roles:['motorizado'],vista:'entregas'};
 var etiquetasFavor={favor:['nuevo pedido',' pedidos nuevos'],favorMoto:['pedido asignado',' pedidos asignados'],favorRetiro:['pedido retirado',' pedidos ya no están en tus asignaciones']};
 fraseAvisos=(function(base){return function(tipo,items){if(!etiquetasFavor[tipo])return base(tipo,items);var n=items.map(function(x){return x.nombre;}).filter(Boolean);if(items.length===1)return tipo==='favor'&&n[0]?servicio()+': nuevo pedido de '+n[0]+'.':tipo==='favorMoto'&&n[0]?servicio()+': tienes un pedido de '+n[0]+'.':tipos[tipo].voz;return servicio()+': '+items.length+etiquetasFavor[tipo][1]+'.';};})(fraseAvisos);
 fraseLote=(function(base){return function(grupos){var otros=Object.create(null),fav=[];Object.keys(grupos).forEach(function(k){if(etiquetasFavor[k])fav.push(k);else otros[k]=grupos[k];});if(!fav.length)return base(grupos);var partes=fav.map(function(k){return fraseAvisos(k,grupos[k]);});if(Object.keys(otros).length)partes.unshift(base(otros));return partes.join(' ');};})(fraseLote);
 /* 3.1.74: respuestas del cliente (aceptó el precio, no lo aceptó, pide cancelar, canceló), con el mismo motor de avisos. */
 tipos.favorCliente={get titulo(){return servicio()+': respuesta del cliente';},get voz(){return servicio()+': un cliente respondió.';},roles:['dueno','cajero'],vista:'favores'};
 etiquetasFavor.favorCliente=['respuesta del cliente',' respuestas de clientes'];
 var frasesCliente={acepto:' aceptó el precio',no_acepto:' no aceptó el precio',cancelar:' pide cancelar',cancelo:' canceló su pedido'};
 fraseAvisos=(function(base){return function(tipo,items){if(tipo!=='favorCliente'||items.length!==1||!frasesCliente[items[0].estado])return base(tipo,items);return servicio()+': '+(items[0].nombre||'un cliente')+frasesCliente[items[0].estado]+'.';};})(fraseAvisos);
 /* 3.1.72 FAVORES FIN */
 g.MIP_AVISOS={ayudas:ayudas,prepararIngreso:prepararIngreso,reconciliarPendientes:reconciliarPendientes,capturarSalida:capturarSalida,eliminar:eliminar,registrar:registrar,entregas:entregas,pendientesAtrasados:pendientesAtrasados,sync:sync,reset:reset,ajustes:ajustes,modo:modo,configurar:configurar,estado:function(){sync();return lista.map(function(x){return Object.assign({},x);});}};
})(window);
