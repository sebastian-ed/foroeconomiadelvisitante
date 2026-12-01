# V54.1 — Corrección del formulario de suscripción

- Se conserva la referencia al formulario antes de await. Event.currentTarget deja de estar disponible después de finalizar el despacho del evento.
- Se bloquean envíos simultáneos y se rehabilita el botón al finalizar, incluso ante errores.
- Se corrige el mismo defecto en inscripciones a actividades.
- Se versionan los scripts de las páginas públicas para evitar caché anterior.
- No se modifica Supabase ni se eliminan datos. Si las RPC no están instaladas, ejecutar la migración V45 existente desde SQL Editor; no es necesario repetirla si ya funciona.

Publicar los archivos del ZIP en el repositorio original, conservando su estructura. Tras el despliegue, recargar con Ctrl+F5. Probar con un correo propio y comprobar en CMS > Newsletter que figura activo. Repetir con el mismo correo: no debe duplicarse. Si falla, copiar el objeto de error de consola [Newsletter] (code, message, details, hint).

Prueba local: `node tests/newsletter-regression.cjs`. Utiliza RPC simulada; no verifica la base remota. 
