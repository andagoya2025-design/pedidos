'use strict';
// 3.1.71 — Pantallas de Favores: los únicos cambios en la app son 2 archivos NUEVOS (js/favores.js, js/favores-cliente.js),
// una línea <script> en index.html, caja.html y pedir.html, la lista y versión de caché (sw.js), la versión de pantalla
// (js/config.js) y la palabra «Cualquiera» en js/instalar.js. Al revertir esas líneas, cada archivo del sitio debe ser
// IDÉNTICO byte a byte (sha256) al de main 7432d27 (pantalla 3.1.70). Así nada más de la app pudo cambiar sin que se note.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const ANTES={
"caja.html": "09d54bd5df078f7bef02905131176ce56de8c3643a68dd1feb46edc08f31a30d",
"css/admin-elite.css": "4ffbeecd3665c0e7380bd9b0d11ce2565cb7b56e493252d428d64ff1c9667cfd",
"css/app.css": "5e6384017b06cacbf9e0e4e4166559752ebb8de14317fa89ed493ec0bcf77726",
"css/modulos.css": "020db219ead15c7bac98aa542bcb6fb3df7f895523802a465e50a4b11296809a",
"css/premium-integral.css": "04a4566660f80a8d3f6b1e3bd954919a1df70eeffb4a82fc846e932caf950663",
"driver.html": "234fc0082429dfe93092f9d0f9d2f6a32b4700923d98b9bcfe92614c8b7ecb6d",
"iconos/icono-180.png": "9f71bb7fb66d6567d0a2f80e97b572441c4f828e6567df33048c3c3028316bbd",
"iconos/icono-192.png": "833989bdb066d6f030fa0501fb8b6db4bafa39d96ef83c739cd96920f83cb8ea",
"iconos/icono-512.png": "8d7f71e7c48c0087887367ed0b6011eb7b83c43a3e40510997b6a009de998457",
"iconos/icono-mascara-512.png": "40e1e54c8217a88f806155fd187eff0a6b57f24943693e26fac26eeb6ab16454",
"iconos/icono.svg": "599dced900226f124583adedc91305687274cd49e872ba67668ae1bbc23d0fb2",
"img/platos/almuerzo.svg": "4c51e91362fb7ee1bf156665dd2a3c07c9e705224812c2191fb186e6aec18881",
"img/platos/bebida.svg": "4ce3cb518fc189992b00bee32dd05252432feaf79d0b3d370cc4c2e3ca56e083",
"img/platos/desayuno.svg": "d5e5ef85ef6342e0373aeaabb3402d66d1be050bfb99ad7a3b16cf503de6b328",
"img/platos/general.svg": "a82df42621730f15f86b1925b312cb6bcc3265120b6e6d4e8aa28fef92752d10",
"img/platos/hamburguesa.svg": "4d344b12e0db27b7c8e4334d30cd06c9bfab627bac80dd0a04e3ab212bd12c7f",
"img/platos/pizza.svg": "0da2c231d4446fad2ea8fcbddfc7905a1507cee5932d75c3a440e23809df4cd9",
"img/platos/pollo.svg": "9345a1c26e42ed5ce564cc2e970559bba1f43196093c7ab7185a36803666295e",
"img/platos/portada.svg": "14b92d8562f5f106a74cf83c6b4cb3e57bd41d6bd3fa077fa7fdb138280032f8",
"img/platos/postre.svg": "90970f7e2119f7734ecfebfd4ee5986d93d95d5e57504befafcde36aa9d11748",
"index.html": "5d586cda0f1ca28a8972509cc33aabd500ea4c17909608df1f756c6751dcb04f",
"instalar.html": "5e4af9b0fc672c41048c656f928a535ce6a53465ea560d2e40bc17a6b85539d4",
"js/app.js": "ea2122e929ea098c252c73169203174eba1e62245c5ced97dcaac3de12783f59",
"js/avisos-cliente.js": "36818425448c16acbeeb23aad16f995a72d91ae46ef71a02b2e6e9cfe1497507",
"js/caja.js": "3f3891f822a7ff0b3401c315c4ac2a6309bf23586551e9a3421e8c883b180d87",
"js/comun.js": "66b560a310bd031470050ca158097d6ee7ac0860eaa8f8277f117586a20dc0d9",
"js/config.js": "d3220103d76d83067c0f28d0304d372b28e9cf24017a0015c512491a12d4d357",
"js/configuracion.js": "1740eb0637f6820de7bc8de94d9a36e7ceb9ac5e16ad9c8bd3136f0d63595659",
"js/datos.js": "9b1ecbd3306eb8a7b401b231ba3cafb0aa2296bddc9133cbc8363d27cf729631",
"js/informe_motorizados.js": "e6358021e72af839981a832a69466db2d8e074b5c844090e3733153497cf7812",
"js/instalar.js": "44062918944c0352b2e3c778e52c4db15b755be9f8bc7655ef3b8cec1ec77d9a",
"js/inventario.js": "83f8eca7ef2a89dbf4a5f8be16d49d4a0cc8bddc62aa43547aa44d7c850097de",
"js/mapa.js": "207760983f4d2423a873d8083518ce949c2fb8972dcd2fc44ea7e84cec30f8b4",
"js/menu.js": "36a0e80c2d141ab2066e31cb55b12917c86eb158600d0876924b55d1ed5d5964",
"js/monitoreo.js": "e3c47f3ccf02c0cdad41301444218a9f6a6f64770d1176f7327dd760231ddec9",
"js/motorizados.js": "98b58a8122c0be265a08530796dbe660fc968b367da6d5e046f53ab41a04faf5",
"js/notificaciones.js": "1bf86f0b662fdefc263af67b2dc402e6c55fc3118612ffdf9a2987e3f53af830",
"js/pedidos.js": "6e17f6afa7b8d95848e72349e70baf7355862ce7c62ddded4e352a53626b513e",
"js/pedir.js": "6d79f20c4ce268be7056e10d8aedc7d444d3b94c0c214e326ef2ec08916cca01",
"js/pwa-cliente.js": "3da7bfa20e597d9d9baf2eb55c3352f141d5029fe5809ad807aa800d1cdac950",
"js/qr.js": "a874af76e4ceb96f84ba540c1398bd86fd57fb1661332be18ed41373d5b0018a",
"js/rastreo.js": "3c055c64413e0d022c2c28827f010fdf2e2e7dc0f80ebbdfe2117b84171ea0d7",
"js/reportes.js": "6c8552df0421568e3373017c4c63fe914774c7594a2827e8f2ef791f609bc9da",
"js/ui.js": "4da64f1298693fef4e8e1273e75f103822d7abe9c13d184f2b812ed06dc62155",
"js/voz.js": "d2893c51dee24c24be2ae4f09bbea67a1a3a117e2a8b6b46ace9dd2bfae1c259",
"manifest-caja.json": "fc027bd421f5d429c09409d09c10b11dad9447b41a28644c9412743a598d8a3e",
"manifest-cliente.json": "d0887326d74473ace82affbbb6799dd448b4f5cdbe0830b4ef1dfb7371fd005d",
"manifest-driver.json": "f67ecbc9bf71f8a2f6d2c13fe560f605a29cbf909d5e0559e5e8b07246ee6efc",
"manifest.json": "2c71dbf3081b84e35e3a3015bec5b82b631cf887a0d6705c51c34a019eddf67b",
"pedir.html": "dfa0824f596ab7bec16b65fc292b5a0ba00a1b0436badc3226e7a8710ca6c20a",
"politicas.html": "a045f3e04b8e6bb10412b1d2b539e57a3fef0eb7130304f73e6d69b51afe194d",
"privacidad.html": "878946029d0a45aedc38ffac1790fe8790655b8b193288be64eb0338ce5aaa54",
"sw.js": "20f79ab8b42f3188f713ff1a6e3148798075d3342382ade16c32b648cdc7206a"
};
const TOCADOS={
"index.html": [
[
"  <script src=\"js/favores.js\"></script>\n",
""
]
],
"caja.html": [
[
"  <script src=\"js/favores.js\"></script>\n",
""
]
],
"pedir.html": [
[
"  <script src=\"js/favores-cliente.js\"></script>\n",
""
]
],
"sw.js": [
[
"var VERSION = 'app-3.1.86-favores';",
"var VERSION = 'app-3.1.85-celular-gps-limites';"
],
[
"  'js/favores.js',\n  'js/favores-cliente.js',\n",
""
]
],
"js/config.js": [
[
"versionPantalla: '3.1.71',",
"versionPantalla: '3.1.70',"
]
],
"js/instalar.js": [
[
"acceso «Cualquiera».",
"acceso «Cualquier persona»."
]
]
};
const NUEVOS=["js/favores-cliente.js", "js/favores.js"];
test('fuera de las líneas de Favores, todo el sitio es idéntico a la pantalla 3.1.70',()=>{
 const lista=JSON.parse(fs.readFileSync('paquete-archivos.json','utf8')).archivos.filter(f=>require('./proteger-licencia-pantalla.cjs').NUEVOS.indexOf(f)<0); // 3.1.77: js/licencia.js es nuevo (su propia prueba)
 assert.deepEqual(lista.filter(f=>!(f in ANTES)).sort(),NUEVOS.slice().sort(),'solo se agregan los dos archivos de Favores');
 for(const f of Object.keys(ANTES)){
  let t=require('./proteger-favores-entrega-pantalla.cjs').revertir(f,fs.readFileSync(f)); // en bytes; 3.1.72: primero se revierte la entrega 1 y 2
  if(TOCADOS[f]){t=t.toString('utf8');for(const [nuevo,viejo] of TOCADOS[f]){assert.equal(t.split(nuevo).length-1,1,f+': línea de Favores esperada una sola vez');t=t.replace(nuevo,()=>viejo);}t=Buffer.from(t,'utf8');}
  assert.equal(createHash('sha256').update(t).digest('hex'),ANTES[f],f+' cambió fuera de lo autorizado');
 }
});
test('los módulos de Favores no tocan otros módulos y solo se activan con favores_activo = SI',()=>{
 const a=fs.readFileSync('js/favores.js','utf8'),c=fs.readFileSync('js/favores-cliente.js','utf8');
 assert.match(a,/activo\(\) \? \['dueno', 'cajero'\] : \[\]/);assert.match(c,/if \(c\.favores_activo !== 'SI'\) return;/);
 assert.ok(fs.readFileSync('pedir.html','utf8').indexOf('js/favores-cliente.js')<fs.readFileSync('pedir.html','utf8').indexOf('js/pedir.js'),'el cliente lo carga antes de pedir.js (observa el menú, sin consultas extra)');
 assert.doesNotMatch(c,/DATOS\.pedir\('menuPublico'|DATOS\.estado\(/,'sin consultas extra al servidor');
});
