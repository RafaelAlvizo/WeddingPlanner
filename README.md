# Rafa&Deyi

Aplicación privada de planeación para dos personas. Incluye proyectos, finanzas en MXN, carpetas, comprobantes, ideas, agenda, proveedores, invitados, planos 2D y exportaciones. La primera cuenta abre un espacio vacío con el proyecto Boda.

## Uso en el celular

- **Inicio** muestra el ahorro de ambos, los pagos y las tareas próximas. Toca el nombre del proyecto para cambiarlo. El botón central **+** ofrece las acciones de la sección actual y agrupa el resto en **Más opciones**.
- **Finanzas → Metas** permite definir el objetivo y apartar parte del saldo al crear la meta. Después, en **Aportar**, elige **Nuevo ahorro** para ingresar dinero o **Del saldo** para destinar dinero que ya tenían. Solo la primera opción aumenta el total.
- **Finanzas → Gastos** permite registrar un pendiente, un pago completo, un anticipo o un borrador. En **Meta y proveedor** puedes elegir o crear los registros relacionados. Para abonar a un gasto que ya existe, abre su ficha y toca **Agregar pago**.
- **Proyecto** reúne invitados, plano, proveedores, ideas, notas y archivos. **Agenda** concentra tareas, vencimientos, calendario y cronograma. Al abrir fichas relacionadas, la flecha vuelve al registro anterior y la cruz cierra la consulta.

### Planear juntos

- **Proyecto → Ideas** abre un cuaderno. Toca el lápiz central para escribir. La idea se guarda al dejar de escribir y al salir con la flecha o con **Listo**. Usa **Anterior** y **Siguiente** para recorrer las ideas de la búsqueda o filtro actual. Puedes cambiar el estado directamente en la lista, fijar una idea y adjuntar referencias.
- **Proyecto → Invitados → Nueva lista** propone nombres como Lista A y Lista B. Puedes cambiarlos con el lápiz. Usa **Seleccionar → Mover a lista** para organizar personas que ya registraron. Cada invitado pertenece a una lista o queda sin lista, sin perder su grupo familiar, confirmación ni asiento. La búsqueda del plano admite el nombre de la lista.
- **Agenda → Tareas** permite escribir una tarea, elegir responsable y poner fecha. Toca el responsable o el estado en la tarjeta para modificarlos. También puedes arrastrar desde los seis puntos. En el celular aparecen tres destinos en la parte inferior al empezar a arrastrar. En escritorio puedes soltar directamente en otra columna.

## Publicar desde Vercel

1. Importa este repositorio y selecciona la rama `main` y el directorio raíz. Usa el preajuste Vite, Node.js 24 y el comando `npm run build`. Se genera `dist` y la función de Node de `api/planner.ts`. La app necesita ambos.
2. Antes de lanzar el despliegue agrega las variables del archivo local `.env.local` en **Environment Variables** para Production. Consulta la [guía de variables de Vercel](https://vercel.com/docs/environment-variables/managing-environment-variables). Evita copiar claves de producción a vistas previas de ramas sin revisar.
3. Publica el proyecto. Entra con correo y contraseña. Si instalas la app en un proyecto nuevo y vacío, la primera persona utiliza `SETUP_CODE` una sola vez. Las cuentas vinculadas entran directamente.
4. Abre **Perfil → Ajustes → Invitar a otro usuario**. Escribe el correo y elige **Mi pareja · control total**. Al guardar se autoriza el correo. Puedes enviar el enlace con tu aplicación de correo o compartirlo desde el dispositivo. No hay envío automático de invitaciones. Firebase gestiona el restablecimiento de contraseña.
5. La segunda persona debe crear su propia cuenta con el correo invitado. No se envía ni se pide un enlace de verificación. Si ya tiene cuenta, puede volver a entrar. No necesita el código. Para dar acceso a un proveedor elige un recurso concreto. La lista de asistentes no concede acceso. Revisa la dirección antes de guardarla. Sin verificación del buzón, la primera cuenta que coincida con esa dirección puede aceptar la invitación. El acceso queda vinculado a su UID.

La app no incluye Firebase Hosting. El dominio original de Firebase gestiona el restablecimiento de contraseña. Si personalizas las redirecciones agrega el dominio que utilizarás a los dominios autorizados de Authentication.

## Configuración

`.env.example` enumera las variables sin valores. El archivo real `.env.local` queda fuera de Git. Las únicas variables públicas llevan el prefijo `VITE_`. Las siete variables `VITE_FIREBASE_*` corresponden al SDK web. Analytics está desactivado por defecto. Se puede activar con `VITE_ANALYTICS=true`.

| Variable | Uso |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | JSON codificado en base64 de una cuenta para la API con acceso a documentos de Firestore y objetos del bucket. Es una credencial privada. |
| `SETUP_CODE` | Código aleatorio de apertura del espacio. |
| `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Par de claves de Web Push para este entorno. |
| `CRON_SECRET` | Autoriza el trabajo programado de avisos y limpieza. |

Al instalar en otro entorno, habilita correo y contraseña en Firebase Authentication, Firestore nativo y Storage. Incluye las reglas de este repositorio. La API verifica el token y la identidad de cada solicitud. Solo el servidor lee y escribe los datos protegidos. La API usa el UID y el correo de la sesión de Firebase, revisa permisos en cada descarga y confirma operaciones sobre el estado vigente. Realtime Database no interviene. El acceso limitado se revoca en la siguiente consulta, sin retirar las copias ya descargadas.

No publiques el archivo de entorno, respaldos, datos de prueba personales ni claves JSON. Para rotar la credencial, reemplázala en las variables y vuelve a desplegar antes de deshabilitar la anterior.

## Desarrollo

Se requiere Node 24. Ejecuta `npm ci` y `npm run dev`. El servidor de desarrollo monta la misma API que producción. Con un archivo de entorno de producción las escrituras son reales. Para probar usa un proyecto desechable en emuladores.

- Ejecuta `npm run build` para comprobar tipos y compilar.
- Ejecuta `npm test` para las reglas de negocio. La prueba de concurrencia requiere emuladores.
- Inicia Firebase CLI con `firebase emulators:start --only auth,firestore,storage --project demo-rafa-deyi` con un JDK compatible.
- Con Firestore vacío, configura `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` y `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` en la terminal de las pruebas y repite `npm test`.
- En otra terminal usa `npm run dev -- --mode emulator --host 127.0.0.1 --port 5176 --strictPort`. El código de prueba es `demo`.
- Para la prueba de navegador instala Chromium de Playwright o define `CHROME_CHANNEL=chrome` para usar Chrome. Establece `PLANNER_DEMO_TEST=1` y ejecuta `npm run test:browser`. Esta prueba vacía Auth y Firestore del proyecto local desechable **demo-rafa-deyi**. Escribe capturas y el respaldo en `test-results/`. No uses ese proyecto para conservar datos.

## Operación y respaldo

En **Perfil → Exportaciones** selecciona el espacio completo y descarga un respaldo ZIP. El archivo contiene `respaldo.json`, el manifiesto de relaciones y los originales. Para verificar su recuperación inicia emuladores vacíos y ejecuta `npm run restore:demo -- ruta/al/respaldo.zip`. El comando escribe solo en los emuladores locales y compara las copias recuperadas. La recuperación de cuentas y credenciales no está incluida. Evita sobrescribir producción con una copia sin revisar.

Los importes son enteros en centavos. Los pagos no crean aportaciones implícitas. Las transferencias suman cero y el borrado de movimientos genera una reversión en el historial. Los cambios incluyen revisión e identificador de operación. Las versiones del plano contienen geometría en metros y referencias a los invitados del proyecto.

El servicio está pensado para un espacio pequeño. El servidor comprime los registros en documentos de Firestore por bloques y transfiere una vista autorizada del espacio al actualizar. El historial se pagina visualmente. Los archivos se guardan aparte en fragmentos de 2.4 MB, con un máximo de 480 MB por archivo. Los ZIP y el plano de alta resolución se generan en memoria del navegador. Los respaldos grandes pueden necesitar una computadora.

El trabajo diario de `vercel.json` está programado a las 15:00 UTC. Envía avisos por día de anticipación según la zona horaria del proyecto y limpia archivos sin referencias. La entrega no es al minuto. En iPhone usa **Compartir → Agregar a pantalla de inicio**, abre desde el icono y activa avisos en Ajustes. Comprueba la recepción con el botón de prueba tras publicar.

## Alcance de las comprobaciones

Consulta [Pruebas y límites](PRUEBAS.md). Se mantiene desactivada la conexión de asistentes a datos. Si se configura más adelante, usa la [guía oficial de Firebase MCP](https://firebase.google.com/docs/ai-assistance/mcp-server) con un proyecto de desarrollo aislado.
