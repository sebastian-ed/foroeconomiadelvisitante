# V55 — Newsletter con destinatarios

## Instalación (orden obligatorio)
1. Hacer copia de seguridad y comprobar que no hay campañas enviándose.
2. En Supabase > SQL Editor ejecutar el contenido de `supabase/migration_v55_newsletter.sql`. No ejecutar schema.sql ni repetir V45.
3. Publicar las funciones Edge desde el proyecto Supabase ya vinculado:
   ```sh
   supabase functions deploy send-newsletter-v55
   supabase functions deploy send-newsletter
   ```
   La segunda desactiva el endpoint anterior para impedir envíos accidentales desde versiones antiguas del panel. Conservar los secretos existentes RESEND_API_KEY, RESEND_FROM_EMAIL y PUBLIC_SITE_URL. No cambiar credenciales.
   Si usás Dashboard en vez de CLI, crear la función `send-newsletter-v55` y actualizar `send-newsletter`, copiando los archivos index.ts y el módulo compartido cors.ts (o sustituyendo el import local por su contenido en cada index.ts). Mantener verificación de JWT según configuración existente; ambas funciones validan o rechazan peticiones en el servidor.
4. Publicar el ZIP descomprimido en el repositorio web, conservando CNAME y archivos ocultos. Recargar /admin/ con Ctrl+F5.
5. Crear campaña de prueba, introducir un correo propio y guardar; luego pulsar la flecha de envío y confirmar. Verificar correo recibido e historial. Después probar selección de un suscriptor autorizado.

## Uso
- Nueva campaña comienza en selección manual sin destinatarios. Elegir uno, varios, todos, grupo o prueba. Buscar y marcar/desmarcar resultados; la búsqueda conserva la selección.
- Guardar un grupo desde una selección. Para modificarlo, elegir contactos y guardar con el mismo nombre (requiere confirmar reemplazo). La campaña conserva los IDs seleccionados al guardarla, aunque luego cambie el grupo.
- Guardar crea un borrador, no envía. Pulsar flecha para confirmar cantidad. Los envíos se procesan en lotes de 10; mantener pestaña abierta hasta terminar. El servidor comprueba audiencia y vuelve a comprobar suscripción activa antes de enviar. Si se interrumpe entre lotes, usar la flecha para continuar; no se reenvían destinatarios ya registrados como enviados.
- Icono de lista: historial de aceptación por Resend y errores (no confirma recepción final ni apertura). Icono de copia: nueva campaña con el mismo contenido y selección vacía. Para pasar de prueba a real, duplicar.
- Si una ejecución queda bloqueada en `sending` por interrupción del servidor, revisar primero los logs de la función y Resend, confirmar que no sigue ejecutándose y reconciliar entregas antes de cambiar estado a `failed` en Table Editor. No reiniciar a ciegas. Resend deduplica por clave de idempotencia durante su ventana de retención; no es garantía ilimitada.
- Los límites y cuotas de Resend/Supabase siguen aplicando. No hay programación de envíos ni webhooks de entregabilidad en esta versión. La lista de campañas conserva el límite de 200 del panel anterior.

## Validación
Pruebas locales con proveedor y BD simulados; no se enviaron correos reales. Mantener intactas las RPC de suscripción V45/V54.1.
