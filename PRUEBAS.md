# Pruebas y límites

## Comprobaciones ejecutadas

Se usaron Node 24, Chrome con Playwright y los emuladores de Firebase Authentication, Firestore y Storage en Windows. Se usaron datos ficticios solo en los emuladores.

| Historia | Evidencia |
| --- | --- |
| US01 y US13 | Registro sin verificación del correo, apertura con código en un espacio nuevo, entrada de la segunda cuenta invitada y rechazo de la tercera desde otros contextos de navegador. Se comprobaron en lógica de servidor denegación, acceso exclusivo al cronograma y revocación. |
| US02, US03 y US06 | Apertura de $35,000, aportación, transferencia, anticipo dividido, cancelación y reembolso. Saldo final de $36,000. Se verificaron el remanente del vencimiento, la conciliación por ubicaciones, el reenvío de la misma operación y el rechazo de un pago concurrente sin saldo. |
| US04 y US05 | Creación de nota y carga de dos archivos en navegador. Se comprobaron conflictos de revisión y prevención de ciclos en carpetas. |
| US07 y US11 | Distribución del 60%, aportaciones posteriores, consumo de una meta y tarifa con 80 confirmados, dos exentos y mínimo opcional. |
| US08, US09 y US12 | En navegador se creó un jardín, una mesa con diez sillas y una asignación. Se descargaron PNG y PDF. En la lógica de asientos se usaron 100 personas y dos versiones, con intercambio y restauración sin sobrescribir. |
| US10 | Reversión y restauración de movimientos, eliminación de descendientes y límite de 15 días exactos. |
| US14 | La compilación incluye manifiesto, iconos, service worker y trabajo diario. La entrega de Web Push en un dispositivo real sigue pendiente. |
| US15 | Se verificó la estructura del XLSX, la resolución de archivos del manifiesto ZIP y la recuperación del respaldo completo de prueba en un emulador vacío. Coincidieron 23 registros, dos originales y el saldo. |
| US16 | El uso de Firebase MCP queda desactivado. No se conectó ningún asistente a los datos. |

También se revisaron el inicio vacío, la agenda, las finanzas y el proyecto en Chrome, en modos claro y oscuro. Las pruebas de diseño cubren anchos de 320, 360, 390, 430, 768, 1024 y 1440 píxeles. Se comprobaron los anchos de la página y del formulario de pago, así como la navegación de regreso entre fichas. Se comprobó que el navegador no recibe las credenciales privadas de la API en el paquete compilado.

En el flujo móvil se apartaron $3,000 de un saldo de $8,000 para Música, se agregaron $500 nuevos y se destinaron otros $100 del saldo existente. Se vinculó un gasto de $1,400 con la meta y un proveedor nuevo, se liquidó el vencimiento, se registró una compra de $100 y se abonaron $1,000 al DJ. El resultado fue de $6,000 en total, $2,200 destinados y $3,800 libres. El respaldo del emulador conservó los vínculos y una sola ficha del DJ.

En el recorrido del planificador se comprobó la separación entre portada y ahorro, el autoguardado de una idea mientras se seguía escribiendo, la búsqueda por texto, el filtro de estado y la navegación entre ideas. Se probaron la creación y el cambio de nombre de listas de invitados, la asignación de acompañantes y el traslado de una persona entre listas después de asignarle una silla. Se verificó el cambio de estado de una tarea con el selector, con eventos táctiles simulados en Chrome a 360 px y con ratón a 1440 px. También se verificaron la reasignación y la persistencia al recargar.

En Firebase real se verificó la configuración del proveedor de correo y contraseña, el acceso de lectura de la cuenta de servicio y la denegación de consultas anónimas en Firestore, Storage y Realtime Database. No se creó la primera cuenta ni se sembraron ejemplos.

## Límites de esta versión

- El alta por invitación usa una lista de correos permitidos y asocia la invitación al UID en el primer acceso. Para avisar al destinatario se ofrece el envío desde su cliente de correo y el menú Compartir. La app no utiliza un proveedor de correo transaccional.
- El editor del plano permite coordenadas, capas, selección múltiple, contornos por puntos, calibración, iluminación y asignación por lista o silla. No incluye arrastre de personas desde una lista al lienzo, un catálogo de símbolos guardados ni renderizado de respaldo en servidor.
- Las imágenes de una nota se muestran en sus adjuntos. La vista previa de HEIC depende del navegador. Los enlaces externos se guardan como enlaces sin extraer imágenes de otros sitios.
- El servidor envía el conjunto autorizado al actualizar. La búsqueda y los filtros se resuelven en el dispositivo. Los límites de respuesta de la plataforma y la memoria del navegador condicionan el tamaño del historial y las exportaciones.
- El trabajo de avisos es diario. La hora de una tarea se muestra en la agenda. No se garantiza entrega a una hora exacta.
- Queda por probar el despliegue real de Vercel, el restablecimiento de contraseña en el dominio publicado, Safari en iPhone, los gestos físicos y los avisos instalados. La prueba de recuperación es aislada. La herramienta no importa en producción.
