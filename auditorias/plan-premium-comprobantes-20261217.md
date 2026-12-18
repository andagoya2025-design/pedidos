# MiPedido — cambio quirúrgico premium y comprobantes (candidata aislada)

## Protección
- Rama aislada desde c6cf6dce72640888f97a472f7749bbe00f1d6bfe; NO fusionar ni desplegar sin verificar correspondencia GitHub/Cloudflare.
- No modificar la URL original, la base original, la base de prueba ni ejecutar pedidos reales durante auditoría estática.
- Conservar exactamente las cuatro columnas Recibido, Preparando, En camino, Entregado y la lógica actual de caja, recetas, stock, pagos, avisos y seguimiento.
- No sustituir js/pedidos.js, js/pedir.js ni el servidor completo por versiones simplificadas.

## Hallazgos verificados
- index.html carga css/app.css, css/modulos.css, css/admin-elite.css y css/premium-integral.css; utiliza fuente Plus Jakarta Sans.
- js/pedidos.js mantiene las cuatro columnas y la verificación con operación pedidoPagoVerificar.
- js/pedir.js registra el pedido con pedidoCrear y ofrece Enviar comprobante por WhatsApp; la fotografía dentro de la app no está confirmada.
- servidor/Codigo_MiPedido_3.1.47.txt contiene doPost y esquema de columnas. Antes de integrar fotos, revisar la seguridad de Drive y la operación de carga del servidor.

## Implementación en dos fases independientes
1. Solo estilos: añadir una capa CSS específica, sin reemplazar estilos base; asegurar legibilidad y medidas en 320, 360, 390, 768, 1024, 1366 y 1920 px; verificar textos largos, precios, foco teclado y zoom 200 %.
2. Solo comprobantes: compresión en cliente con vista previa; operación autenticada e idempotente de carga a carpeta privada; persistir ID de archivo asociado a pedido; vista previa segura en administración; no cambiar pago_verificado ni volver a ejecutar pedidoCrear.

## Pruebas antirregresivas obligatorias antes de publicar
- Pedido efectivo y digital; transferencia con y sin comprobante; Deuna; WhatsApp existente.
- Clic doble, recarga, desconexión, reintento y carga de imagen fallida sin duplicar pedido ni movimientos.
- Revisión de comprobante, permisos del dueño, rechazo de acceso ajeno y prueba de archivo no válido.
- Estados Recibido > Preparando > En camino > Entregado; cancelación y anulación; pago verificado y reversión autorizada.
- Inventario, recetas, caja, reportes, notificaciones, motorizados, cliente y administrador.
- Comparación de resultados con versión de referencia; respaldo y reversión probados.

Estado: SOLO AISLAMIENTO Y PLAN DE PRUEBAS. Sin cambios de interfaz ni servidor y sin ejecución de pruebas funcionales.