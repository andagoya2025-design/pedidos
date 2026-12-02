# Inventario del servidor

| Archivo | Clasificación |
| --- | --- |
| Codigo.gs | Fuente candidata 30141, sin desplegar |
| Codigo_MiPedido_3.1.41.txt | Distribución candidata 30141, idéntica a Codigo.gs (agrega «Listo para retirar» para retiro y mesa: columna nueva `listo` en Pedidos que el servidor crea solo y acción pedidoListo; no hay estado nuevo) |
| Codigo_MiPedido_3.1.40.txt | Candidata anterior 30140 (cantidad ideal, historial de costo y alertas de precio); no instalar como versión actual |
| Codigo_MiPedido_3.1.39.txt | Candidata anterior 30139 (gananciaReporte y traspaso con mínimo); no instalar como versión actual |
| Codigo_MiPedido_3.1.29.txt a Codigo_MiPedido_3.1.38.txt | Históricos protegidos; no instalar como versión actual |
| Pruebas.gs | Solo hoja de ensayo; nunca ejecutar en producción |

La candidata 3.1.58 no cambia el código servidor de 3.1.57. El mínimo comercial sigue en 30129 por compatibilidad; 30138 es necesario para certificar el inventario completo. Antes de publicar, coordinar respaldo de hoja y proyecto Apps Script; comprobar en copia aislada y verificar el número de versión devuelto por el servidor. No reinicializar hojas existentes ni reutilizar conexiones ajenas.

