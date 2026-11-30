# Inventario del servidor

| Archivo | Clasificación |
| --- | --- |
| Codigo.gs | Fuente candidata 30140, sin desplegar |
| Codigo_MiPedido_3.1.40.txt | Distribución candidata 30140, idéntica a Codigo.gs (agrega cantidad ideal, historial de costo y alertas de precio; 3 columnas nuevas en Insumos que el servidor crea solo) |
| Codigo_MiPedido_3.1.39.txt | Candidata anterior 30139 (gananciaReporte y traspaso con mínimo); no instalar como versión actual |
| Codigo_MiPedido_3.1.29.txt a Codigo_MiPedido_3.1.38.txt | Históricos protegidos; no instalar como versión actual |
| Pruebas.gs | Solo hoja de ensayo; nunca ejecutar en producción |

La candidata 3.1.58 no cambia el código servidor de 3.1.57. El mínimo comercial sigue en 30129 por compatibilidad; 30138 es necesario para certificar el inventario completo. Antes de publicar, coordinar respaldo de hoja y proyecto Apps Script; comprobar en copia aislada y verificar el número de versión devuelto por el servidor. No reinicializar hojas existentes ni reutilizar conexiones ajenas.

