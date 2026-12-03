'use strict';
// 3.1.71: pedir.html e index.html solo agregan UNA línea cada uno: el módulo de Favores (cliente antes de pedir.js; panel al final).
// Se revierte esa línea exacta (debe aparecer una sola vez).
const assert=require('node:assert/strict');
const LINEA='  <script src="js/favores-cliente.js"></script>\n';
module.exports.pedirHtml=function(src){
 assert.equal(src.split(LINEA).length-1,1,'línea de Favores en pedir.html esperada una sola vez');
 return src.replace(LINEA,'');
};
const LINEA_PANEL='  <script src="js/favores.js"></script>\n';
module.exports.indexHtml=function(src){
 assert.equal(src.split(LINEA_PANEL).length-1,1,'línea de Favores en index.html esperada una sola vez');
 return src.replace(LINEA_PANEL,'');
};
module.exports.html=function(p,src){src=require('./proteger-favores-entrega-pantalla.cjs').revertir(p,src); /* 3.1.72: driver.html carga Favores */ return p==='pedir.html'?module.exports.pedirHtml(src):p==='index.html'?module.exports.indexHtml(src):src;};
