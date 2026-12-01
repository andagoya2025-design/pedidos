const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const pedir = read('js/pedir.js');
const menu = read('js/menu.js');
const css = read('css/modulos.css');

test('sin zonas: "A domicilio" queda visible pero apagado, sin poder elegirse', () => {
  assert.match(pedir, /else tipos\.push\(\['domicilio', '🛵', 'A domicilio', 'No disponible aquí', true\]\)/);
  assert.match(pedir, /\(t\[4\] \? ' disabled aria-disabled="true"' : ' data-tipo="'/);
  assert.match(css, /\.tipo-op\.apagado\s*\{[^}]*cursor: not-allowed/);
  /* con zonas sigue igual que antes */
  assert.match(pedir, /if \(zonas\.length\) tipos\.push\(\['domicilio', '🛵', 'A domicilio', 'Te lo llevamos'\]\);/);
});

test('sin zonas: el cliente ve el aviso de solo retiro y el tipo se fuerza a retiro', () => {
  assert.match(pedir, /Este local solo recibe pedidos para retirar por ahora\./);
  assert.match(pedir, /if \(entrega\.tipo === 'domicilio' && !zonas\.length\) entrega\.tipo = 'retiro';/);
});

test('tiempo: sin pedidos programados no hay botón ni tarjeta "¿Cuándo?", solo el tiempo aproximado', () => {
  assert.match(pedir, /cfg\(\)\.permitir_programar !== 'SI' \? '<div class="tarjeta tiempo-info">⏱ <b>Tiempo aproximado:<\/b> ' \+ rangoPreparacion\(\)/);
  /* con pedidos programados, la tarjeta de elegir ventana sigue existiendo */
  assert.match(pedir, /<h3 style="margin-top:0">¿Cuándo\?<\/h3>/);
  assert.match(pedir, /data-cuando="programar"/);
  assert.match(pedir, /if \(cfg\(\)\.permitir_programar !== 'SI'\) entrega\.cuando = 'ya';/);
});

test('administrador: avisa qué locales activos no tienen zonas', () => {
  const linea = menu.split('\n').find(l => l.includes('var sinZona ='));
  assert.ok(linea, 'falta el cálculo de locales sin zona');
  const sinZona = new Function('APP', 'd', linea.trim().replace('var sinZona =', 'return') );
  const locales = [
    { id: 'L1', nombre: 'Local 1', activo: true }, { id: 'L2', nombre: 'Local 2', activo: true },
    { id: 'L3', nombre: 'Local 3', activo: false }, { id: 'L4', nombre: 'Local 4', activo: true }];
  const zonas = [
    { local_id: 'L1', activo: true }, { local_id: 'L4', activo: false }];
  const r = sinZona({ locales }, { zonas }).map(l => l.id);
  assert.deepEqual(r, ['L2', 'L4']); /* L3 inactivo no cuenta; zona inactiva de L4 no cuenta */
  const r2 = sinZona({ locales }, { zonas: [{ local_id: 'TODOS', activo: true }] });
  assert.equal(r2.length, 0); /* una zona "Todos los locales" cubre a todos */
});
