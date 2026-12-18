'use strict';
// 3.1.74 (pantalla) — Favores igual que los pedidos de comida: precio que acepta el cliente, solicitar cancelación, cambiar
// motorizado, panel que se actualiza solo, hasta 5 favores y textos. Protección: fuera de estos bloques, TODO el sitio es
// idéntico a main f9f018d (pantalla 3.1.73), byte a byte; y sin consultas nuevas que corran solas.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const P=require('./proteger-favores-precio-pantalla.cjs');
const ANTES={"caja.html":"d342db16792fbf84631c892d6d536eda2b8c8fd427c724b23217fdca17906691",
"css/admin-elite.css":"4ffbeecd3665c0e7380bd9b0d11ce2565cb7b56e493252d428d64ff1c9667cfd",
"css/app.css":"5e6384017b06cacbf9e0e4e4166559752ebb8de14317fa89ed493ec0bcf77726",
"css/modulos.css":"020db219ead15c7bac98aa542bcb6fb3df7f895523802a465e50a4b11296809a",
"css/premium-integral.css":"04a4566660f80a8d3f6b1e3bd954919a1df70eeffb4a82fc846e932caf950663",
"driver.html":"f7f4e0c321a2b658744c0b51657fddf33ea57616315dd9b26656d9cbefa2ec18",
"iconos/icono-180.png":"9f71bb7fb66d6567d0a2f80e97b572441c4f828e6567df33048c3c3028316bbd",
"iconos/icono-192.png":"833989bdb066d6f030fa0501fb8b6db4bafa39d96ef83c739cd96920f83cb8ea",
"iconos/icono-512.png":"8d7f71e7c48c0087887367ed0b6011eb7b83c43a3e40510997b6a009de998457",
"iconos/icono-mascara-512.png":"40e1e54c8217a88f806155fd187eff0a6b57f24943693e26fac26eeb6ab16454",
"iconos/icono.svg":"599dced900226f124583adedc91305687274cd49e872ba67668ae1bbc23d0fb2",
"img/platos/almuerzo.svg":"4c51e91362fb7ee1bf156665dd2a3c07c9e705224812c2191fb186e6aec18881",
"img/platos/bebida.svg":"4ce3cb518fc189992b00bee32dd05252432feaf79d0b3d370cc4c2e3ca56e083",
"img/platos/desayuno.svg":"d5e5ef85ef6342e0373aeaabb3402d66d1be050bfb99ad7a3b16cf503de6b328",
"img/platos/general.svg":"a82df42621730f15f86b1925b312cb6bcc3265120b6e6d4e8aa28fef92752d10",
"img/platos/hamburguesa.svg":"4d344b12e0db27b7c8e4334d30cd06c9bfab627bac80dd0a04e3ab212bd12c7f",
"img/platos/pizza.svg":"0da2c231d4446fad2ea8fcbddfc7905a1507cee5932d75c3a440e23809df4cd9",
"img/platos/pollo.svg":"9345a1c26e42ed5ce564cc2e970559bba1f43196093c7ab7185a36803666295e",
"img/platos/portada.svg":"14b92d8562f5f106a74cf83c6b4cb3e57bd41d6bd3fa077fa7fdb138280032f8",
"img/platos/postre.svg":"90970f7e2119f7734ecfebfd4ee5986d93d95d5e57504befafcde36aa9d11748",
"index.html":"44195bb3e2db3b34cd0aa3a39a21304ef1075537cd693b5e1498c76c6e67483d",
"instalar.html":"5e4af9b0fc672c41048c656f928a535ce6a53465ea560d2e40bc17a6b85539d4",
"js/app.js":"ea2122e929ea098c252c73169203174eba1e62245c5ced97dcaac3de12783f59",
"js/avisos-cliente.js":"45aa1d097a3c28b53f7cf6ca65321537f29bf4d98bc9bba20e9e50ec639038cb",
"js/caja.js":"3f3891f822a7ff0b3401c315c4ac2a6309bf23586551e9a3421e8c883b180d87",
"js/comun.js":"66b560a310bd031470050ca158097d6ee7ac0860eaa8f8277f117586a20dc0d9",
"js/config.js":"7fcf595fa49ca49f7dd791a1f922db2927a2ce3aa1a8add7d09cd282dfc46775",
"js/configuracion.js":"1740eb0637f6820de7bc8de94d9a36e7ceb9ac5e16ad9c8bd3136f0d63595659",
"js/datos.js":"9b1ecbd3306eb8a7b401b231ba3cafb0aa2296bddc9133cbc8363d27cf729631",
"js/favores-cliente.js":"f6926c30ebd0017de96469094c1ac2e3b58699e558e0ad1f1f2911a7c2143e4b",
"js/favores.js":"3cfa4ae42ff31cb8d3a4abf7fda457862e4c668a111d7209bc589c98ea44e7ea",
"js/informe_motorizados.js":"e6358021e72af839981a832a69466db2d8e074b5c844090e3733153497cf7812",
"js/instalar.js":"f845305682557e31a2d22780576138e9e0256d03f02ca6cf1db2d90ff473e9d1",
"js/inventario.js":"83f8eca7ef2a89dbf4a5f8be16d49d4a0cc8bddc62aa43547aa44d7c850097de",
"js/mapa.js":"207760983f4d2423a873d8083518ce949c2fb8972dcd2fc44ea7e84cec30f8b4",
"js/menu.js":"36a0e80c2d141ab2066e31cb55b12917c86eb158600d0876924b55d1ed5d5964",
"js/monitoreo.js":"e3c47f3ccf02c0cdad41301444218a9f6a6f64770d1176f7327dd760231ddec9",
"js/motorizados.js":"98b58a8122c0be265a08530796dbe660fc968b367da6d5e046f53ab41a04faf5",
"js/notificaciones.js":"14ddf5c05a8705e2f00078a5bd370d9bbe52695743cd51290261080773d93163",
"js/pedidos.js":"2d34ae52bbf0ee0f61d0cc6d0ece0a79ac92e6f9ca3d29a78da52651fa52344e",
"js/pedir.js":"6d79f20c4ce268be7056e10d8aedc7d444d3b94c0c214e326ef2ec08916cca01",
"js/pwa-cliente.js":"4f6a8cdc4ecd0bd685c189d13a8348dd8d3bdb244a55324a0ca48b94e1cab4cf",
"js/qr.js":"a874af76e4ceb96f84ba540c1398bd86fd57fb1661332be18ed41373d5b0018a",
"js/rastreo.js":"d86df3fd95f906e3d6a4a1d92c4ed362a627c959de4a293d3bdf276ff1b113eb",
"js/reportes.js":"6c8552df0421568e3373017c4c63fe914774c7594a2827e8f2ef791f609bc9da",
"js/ui.js":"ddaaf8e1b7c6f5ca825d109e90014265bbe526ffff1ba985deb09a853eee7638",
"js/voz.js":"d2893c51dee24c24be2ae4f09bbea67a1a3a117e2a8b6b46ace9dd2bfae1c259",
"manifest-caja.json":"fc027bd421f5d429c09409d09c10b11dad9447b41a28644c9412743a598d8a3e",
"manifest-cliente.json":"d0887326d74473ace82affbbb6799dd448b4f5cdbe0830b4ef1dfb7371fd005d",
"manifest-driver.json":"f67ecbc9bf71f8a2f6d2c13fe560f605a29cbf909d5e0559e5e8b07246ee6efc",
"manifest.json":"2c71dbf3081b84e35e3a3015bec5b82b631cf887a0d6705c51c34a019eddf67b",
"pedir.html":"7daecd16b0ce55b5523fc0693cd6d5d0a98dc0bee36af14f4cab2e511453a607",
"politicas.html":"a045f3e04b8e6bb10412b1d2b539e57a3fef0eb7130304f73e6d69b51afe194d",
"privacidad.html":"878946029d0a45aedc38ffac1790fe8790655b8b193288be64eb0338ce5aaa54",
"sw.js":"fa12b68435b1a3c33c94e82e5f2fd763829092b4c808df8a260bb6ca1853d08d"};
test('fuera de los bloques de Favores 3.1.74, todo el sitio es idéntico a la pantalla 3.1.73',()=>{
 const lista=JSON.parse(fs.readFileSync('paquete-archivos.json','utf8')).archivos.filter(f=>require('./proteger-licencia-pantalla.cjs').NUEVOS.indexOf(f)<0); // 3.1.77: js/licencia.js es nuevo (su propia prueba)
 assert.deepEqual(lista.slice().sort(),Object.keys(ANTES).sort(),'no se agregan ni quitan archivos del sitio');
 for(const f of Object.keys(ANTES))assert.equal(createHash('sha256').update(P.revertir(f,fs.readFileSync(f))).digest('hex'),ANTES[f],f+' cambió fuera de lo autorizado');
 assert.deepEqual(Object.keys(P.BLOQUES).sort(),['js/config.js','js/favores-cliente.js','js/favores.js','js/notificaciones.js','sw.js'],'solo estos archivos');
});
test('versiones: pantalla 3.1.74 y caché nueva; mínimo de script sin cambios (funciona con el script 3.1.45)',()=>{
 const c=fs.readFileSync('js/config.js','utf8');assert.ok(c.includes("versionPantalla: '3.1.79',"));assert.ok(c.includes('versionScriptMinima: 30129,'));
 assert.ok(fs.readFileSync('sw.js','utf8').includes("var VERSION = 'app-3.1.94-comprobante-panel';"));
});
test('panel: con script 3.1.45 los botones de antes; con 3.1.46 «Enviar precio», «Cambiar motorizado» y la cancelación',()=>{
 const a=fs.readFileSync('js/favores.js','utf8');
 assert.ok(a.includes('flujoNuevo = r.flujo === 2;'));
 for(const t of ['Enviar precio','Enviar otro precio','Cambiar motorizado','Aceptar cancelación','Rechazar cancelación','Esperando al cliente'])assert.ok(a.includes(t),t);
 assert.ok(a.includes("if (f.estado === 'Recibido') botones.push(['aceptar', 'Aceptar', ''], ['rechazar', 'Rechazar', 'secundario']);"),'flujo anterior intacto');
 assert.ok(!a.includes("DATOS.pedir('pedidosNuevos'"),'la firma viene en la respuesta que el panel ya pide');
});
test('cliente: solo consulta favores guardados y abiertos; acepta precio y cancela solo con un toque del cliente',()=>{
 const c=fs.readFileSync('js/favores-cliente.js','utf8'),n=t=>c.split(t).length-1;
 assert.equal(n("DATOS.pedir('favorResponder'"),1);assert.equal(n("DATOS.pedir('favorCancelarSolicitar'"),1);
 assert.ok(c.includes('MAX = 5'));assert.ok(c.includes("localStorage.getItem('mip-favor')"),'el favor guardado con la versión anterior no se pierde');
 assert.ok(c.includes('for (var k = 0; k < pendientes.length; k++)'),'una consulta por favor abierto, una tras otra');
 assert.ok(c.includes('if (!segs.length || consultando) return;'),'sin favor guardado no consulta nada');
 for(const t of ['Sí, acepto','No, gracias','Solicitar cancelación','Ver mi pedido de ','Precio del servicio','Lo que se compra se paga según la factura'])assert.ok(c.includes(t),t);
 assert.doesNotMatch(c,/demo/i);
});
