# Administración comercial local

El proveedor configura LICENCIA_MAX_LOCALES en las propiedades del script (entero positivo). Si no existe, se conserva el comportamiento anterior para instalaciones existentes. Se cuentan todos los establecimientos registrados, incluso inactivos. El estado y vencimiento de licencia se administran directamente en la configuración de la hoja por el operador autorizado, no desde la interfaz ordinaria. Realizar respaldo antes de cambiar valores. La licencia vencida bloquea nuevos pedidos. No existe todavía un panel remoto ni protección frente al propietario del código o la hoja. Para ello se necesita un servicio bajo control exclusivo del proveedor. No publicar sin validar la migración y las pruebas de navegador.

## Instalaciones de terceros

La URL de js/config.js en MAIN corresponde al negocio activo. No entregar esa configuración como plantilla. Preparar una copia independiente con la URL propia del nuevo negocio, validar su conexión y permisos, y no reinicializar hojas existentes. Consultar [procedimiento de mantenimiento](docs/MANTENIMIENTO.md). El registro comercial HTML es local y no autentica ni controla licencias remotas; no introducir contraseñas ni datos clínicos o de clientes.

## Entrega 3.1.58

Consultar [lista de entrega](docs/ENTREGA-COMERCIAL-3.1.58.md). Esta rama es candidata de instalación, no un paquete listo para distribuir a terceros: primero aislar la URL de la instalación activa. No se autoriza publicación por el mero éxito de CI.

## Paquete por negocio (generador)

Para un negocio nuevo no se edita js/config.js a mano: abrir `herramientas-proveedor/generador-paquete.html` en el sitio del proveedor, pegar la /exec del negocio y descargar el .zip. El generador cambia solo la línea URL_SCRIPT, rechaza la dirección del negocio activo y revisa que ningún otro archivo la lleve. El .zip incluye el sitio, `script/Codigo.gs.txt` y un LEEME. Antes de crear nada, el generador abre la /exec y comprueba que responda, que sea el script de este sistema y su versión; si ya está instalada para otro negocio, pregunta y se detiene si no es el mismo. Cada paquete lleva sw.js con un nombre de caché nuevo, para que los teléfonos tomen la configuración nueva. «Solo corrección» descarga un .zip con js/config.js y sw.js para un negocio que ya usa la app (solo si su versión de pantalla es la misma del generador; si no, usar el paquete completo). Al terminar, un aviso pide subir también las carpetas arrastrándolas y da la lista de comprobación. El alojamiento y el código quedan en cuentas del proveedor; el cliente solo aporta su propio Google Drive, hoja y script. Al agregar un archivo al sitio, agregarlo también a `paquete-archivos.json` (una prueba lo exige).
