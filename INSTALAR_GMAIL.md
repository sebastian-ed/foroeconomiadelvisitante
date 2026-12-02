# Newsletter V56 — Gmail (sin Resend)

## 1. Crear el puente de correo
1. Abrir https://script.google.com/ con foroeconomiadelvisitante@gmail.com y crear un proyecto llamado Foro Newsletter.
2. Reemplazar todo el contenido de Code.gs por `google-apps-script/Code.gs`. Guardar.
3. Elegir la función `configurar` arriba del editor y pulsar Ejecutar. Autorizar el permiso de envío de correo con la cuenta del Foro. En el registro de ejecución aparecerá FORO_SECRET y la cuota disponible. Copiar únicamente el valor del secreto y mantenerlo privado. No es una contraseña de Gmail.
4. Implementar > Nueva implementación > Aplicación web. Ejecutar como: Yo. Quién tiene acceso: Cualquier persona (incluye usuarios sin sesión). Esto permite que Supabase haga la petición; el script rechaza solicitudes sin el secreto. Implementar y copiar la URL que termina en `/exec`. No usar `/dev`.

## 2. Configurar Supabase
En el proyecto del Foro, Edge Functions > Secrets, crear:

| Nombre | Valor |
| --- | --- |
| GMAIL_SCRIPT_URL | URL /exec del paso anterior |
| GMAIL_SCRIPT_SECRET | Valor FORO_SECRET generado por configurar |
| PUBLIC_SITE_URL | https://foroeconomiadelvisitante.com.ar |

No poner el secreto en GitHub, en el frontend ni en capturas compartidas. No eliminar secretos de Resend si otras funciones los usan.

## 3. Actualizar solo la función existente
En Supabase > Edge Functions > send-newsletter-v55 > Code, sustituir index.ts por `supabase/functions/send-newsletter-v55/index.ts` de este ZIP y desplegar. El archivo es autónomo: no necesita copiar cors.ts. Conservar el ajuste de verificación JWT existente. Alternativa CLI desde el proyecto vinculado correcto:

```sh
supabase functions deploy send-newsletter-v55 --project-ref dqpchhjsiwviqoocqonn
```

No ejecutar schema.sql ni migraciones; no cambiar el endpoint anterior send-newsletter. No hace falta subir el sitio a GitHub para este cambio. El ZIP completo se entrega como respaldo de código actualizado; contiene el CNAME original. No publicar el secreto ni los archivos locales de configuración privada.

## 4. Probar
Entrar a /admin/ > Newsletter, crear una campaña nueva, elegir modo Prueba e introducir una dirección propia, guardar, enviar y confirmar. Revisar recepción, historial y logs de Supabase y Apps Script. Después enviar a un suscriptor activo autorizado. No duplicar campañas si el resultado anterior es incierto: comprobar Gmail y los logs antes de cualquier reenvío.

## Alcance y límites
Se mantiene el protocolo 55, la selección de audiencia, los permisos de administrador, el historial, los lotes y el enlace de baja. MailApp confirma aceptación del envío, no entrega/apertura. La clave de entrega persistente en Apps Script evita duplicar envíos con el mismo identificador; ante un corte incierto se bloquea el reenvío automático. Las propiedades de Apps Script tienen capacidad limitada: si el Foro crece, migrar a un proveedor especializado. La cuota de cuenta personal es normalmente 100 destinatarios/día, compartida con otros scripts de envío. La implementación solo cambia newsletter: las notificaciones de consultas y cualquier integración independiente de Resend no se migran aquí. No se ha enviado correo real ni desplegado en producción. 
