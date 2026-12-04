# ACTUALIZAR V61 · Vista privada de artículos para aprobación

Esta versión agrega un flujo de revisión externa sin publicar la nota y sin crear usuarios del CMS.

## Qué cambia

- En **Publicaciones** aparece un botón **Revisión** para crear un enlace privado de revisión.
- El enlace usa exactamente `articulo.html` y el mismo renderer del sitio público.
- El borrador **no aparece** en listados, buscador, sitemap ni consultas públicas de Supabase.
- El revisor no inicia sesión, no ve `/admin/` y no puede editar nada.
- El link vence a los **7 días**.
- Generar un link nuevo invalida el anterior.
- También se puede invalidar manualmente desde el cuadro del enlace.
- Las vistas privadas quedan con `noindex`, `nofollow` y sin Analytics.

## Instalación

1. Subí esta versión de los archivos a GitHub Pages como una actualización normal.
2. En Supabase abrí **SQL Editor**.
3. Ejecutá completo `supabase/migration_v61_private_previews.sql` una sola vez.
4. Volvé al CMS y recargá con `Ctrl + F5`.

No hay que crear nuevas claves, secrets ni usuarios.

## Uso

1. Creá o editá una publicación.
2. Dejala como **Borrador** y guardala.
3. En la tabla de Publicaciones presioná **Revisión**.
4. Copiá el link generado y mandáselo a la persona que tiene que aprobar la nota.
5. Esa persona verá la nota como usuario final, con la misma cabecera, tipografía y maquetación que tendrá al publicarse.
6. Cuando te dé el OK, editá la publicación y cambiá Estado a **Publicado**.

## Seguridad

El link contiene un token aleatorio de 256 bits. En la base solo se almacena su hash SHA-256. No se abrió ninguna policy para leer borradores de forma anónima: el acceso se resuelve mediante una función SQL limitada a devolver únicamente la publicación asociada a un token válido y vigente.

Como cualquier link secreto, si el destinatario lo reenvía, otra persona con ese link también podría verlo hasta que expire o sea invalidado. Para notas que requieran confidencialidad más estricta, se puede sumar en una versión posterior un PIN independiente o autenticación de revisor.
