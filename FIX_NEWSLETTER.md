# Reparación de suscripción al newsletter

El formulario público usa las RPC de Supabase `subscribe_to_newsletter` y `unsubscribe_from_newsletter`.
El mensaje **“No se pudo registrar. Intentá nuevamente.”** aparece cuando la llamada RPC falla.

## Aplicar la reparación

1. Entrá al proyecto Supabase que usa `js/supabase-config.js`.
2. Abrí **SQL Editor**.
3. Copiá y ejecutá completo `supabase/migration_v45_fix_newsletter.sql`.
4. Verificá que al final aparezcan dos filas con `has_function = true`.
5. Subí/publicá esta versión del sitio.
6. Probá el footer con un email real. Repetir el mismo email también debe responder correctamente, sin duplicarlo.

La migración:

- conserva los suscriptores existentes;
- recompone las dos RPC públicas con permisos explícitos;
- mantiene RLS activada;
- no expone la tabla de suscriptores al navegador;
- restablece los permisos de ejecución para visitantes anónimos;
- fuerza la recarga del caché de PostgREST.

Si siguiera fallando, abrí DevTools → Console y buscá el mensaje `[Newsletter] Falló subscribe_to_newsletter`; ahora muestra `code`, `message`, `details` y `hint` para diagnosticar el backend sin dejar al usuario final con información técnica.
