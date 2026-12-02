# Actualización V57 — Newsletter multimedia e historial

Partir de V56 ya funcionando. No recrear Supabase, no ejecutar SQL y no cambiar los secrets existentes.

1. Supabase → Edge Functions → send-newsletter-v55 → Code: sustituir index.ts por `supabase/functions/send-newsletter-v55/index.ts` y desplegar. Conservar la configuración JWT actual.
2. Google Apps Script: abrir el proyecto existente y sustituir Code.gs por `google-apps-script/Code.gs`. Guardar. Implementar → Administrar implementaciones → seleccionar la implementación actual → Editar → Nueva versión → Implementar. Mantener la misma URL /exec, ejecutar como Yo y el acceso existente. No volver a generar el secreto. La versión anterior sigue siendo compatible con el envío HTML, pero no aprovecha el texto plano mejorado.
3. GitHub: reemplazar `admin/admin.js` y `admin/index.html` con los del ZIP (conservar todos los otros archivos y la configuración actual). El nuevo botón Ver está disponible para cualquier campaña. Recargar con Ctrl+F5 tras publicar.
4. Crear una campaña nueva de prueba con un video YouTube, una foto pública HTTPS y texto. Enviar solo a tu dirección. Revisar la miniatura, los enlaces, el contenido y el historial. El botón Ver muestra el contenido guardado, no una copia MIME exacta del correo anterior. No reenviar automáticamente campañas cerradas.

Los videos YouTube se convierten a miniatura enlazada más URL visible. Los videos propios se convierten a enlace y, si tienen poster HTTPS, a imagen. Las imágenes remotas pueden estar bloqueadas por el cliente de correo. El texto plano conserva enlaces. Gmail decide si un mensaje llega a spam; no hay garantía de bandeja principal. No se hizo ningún envío real ni se probó el panel contra producción. La prueba local del backend y del HTML de correo pasó; se comprobó sintaxis del panel y del script de Google.
