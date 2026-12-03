# Inventario del servidor

| Archivo | Clasificación |
| --- | --- |
| Codigo.gs | Fuente 30144 (3.1.44), con pantalla 3.1.71 |
| Codigo_MiPedido_3.1.44.txt | Distribución 30144, idéntica a Codigo.gs: módulo de Favores fase 1 (hoja favores, favores_activo = NO de fábrica, favores_nombre, acciones favorCrear, favorConsultar, favoresListar, favorActualizar). Apagado, se comporta igual que 3.1.43 |
| Codigo_MiPedido_3.1.43.txt | Anterior 30143. Columnas POR NOMBRE: el dueño puede mover columnas dentro de una pestaña sin cruzar datos; título repetido o borrado detiene la escritura con aviso claro; columnas extra del dueño se respetan. Con el orden normal graba igual que 3.1.42 |
| Codigo_MiPedido_3.1.42.txt | Anterior 30142 (celular del cajero, señal GPS propia, frenos de consultas públicas); no instalar como versión actual |
| Codigo_MiPedido_3.1.41.txt | Anterior 30141 (agrega «Listo para retirar» para retiro y mesa: columna nueva `listo` en Pedidos que el servidor crea solo y acción pedidoListo; no hay estado nuevo) |
| Codigo_MiPedido_3.1.40.txt | Candidata anterior 30140 (cantidad ideal, historial de costo y alertas de precio); no instalar como versión actual |
| Codigo_MiPedido_3.1.39.txt | Candidata anterior 30139 (gananciaReporte y traspaso con mínimo); no instalar como versión actual |
| Codigo_MiPedido_3.1.29.txt a Codigo_MiPedido_3.1.38.txt | Históricos protegidos; no instalar como versión actual |
| Pruebas.gs | Solo hoja de ensayo; nunca ejecutar en producción |

La candidata 3.1.58 no cambia el código servidor de 3.1.57. El mínimo comercial sigue en 30129 por compatibilidad; 30138 es necesario para certificar el inventario completo. Antes de publicar, coordinar respaldo de hoja y proyecto Apps Script; comprobar en copia aislada y verificar el número de versión devuelto por el servidor. No reinicializar hojas existentes ni reutilizar conexiones ajenas.

