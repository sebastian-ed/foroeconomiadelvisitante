# Actualización V58 — Biblioteca reutilizable de autores

Partir de V57 ya funcionando. Esta versión agrega una biblioteca central de autores para reutilizar nombre, profesión/organización, biografía y fotografía sin duplicar fichas por cada artículo.

## 1. Supabase — ejecutar una sola vez

Abrir **Supabase → SQL Editor**, crear una consulta nueva y ejecutar completo:

`supabase/migration_v58_author_library.sql`

La migración crea `public.author_profiles`. No elimina ni modifica publicaciones existentes.

## 2. GitHub / hosting

Reemplazar con los archivos de esta versión, como mínimo:

- `admin/admin.js`
- `admin/admin.css`
- `js/db.js`

Si se conserva una copia del proyecto completo, también quedan incluidos `supabase/schema.sql` actualizado y la migración V58 para futuras instalaciones.

## 3. Recuperación automática de autores existentes

Después de aplicar la migración y entrar a **Publicaciones**, el CMS revisa las biografías ya incrustadas en los artículos existentes y recupera automáticamente las personas que todavía no estén en la biblioteca.

La deduplicación se realiza por nombre normalizado (ignora mayúsculas/minúsculas, tildes y espacios repetidos). Si una misma persona aparece en varios artículos, se crea una sola ficha de autor.

Cuando existen distintas versiones históricas de la ficha, durante la recuperación inicial se prioriza la versión con mayor información (biografía, foto y profesión/organización).

## 4. Uso al crear o editar un artículo

En **Biografía del autor** aparece **Reutilizar autor guardado**:

- Elegir una persona existente completa automáticamente nombre, profesión/organización, biografía y foto.
- Para un autor nuevo, dejar el selector en carga manual y completar los campos como hasta ahora.
- Al guardar la publicación, la ficha nueva queda disponible para los próximos artículos.
- Si se vuelve a guardar una persona con el mismo nombre normalizado, se actualiza su ficha en lugar de crear un duplicado.
- El mismo sistema funciona para autores adicionales.

Los artículos siguen guardando una copia de presentación de la biografía dentro de su contenido para mantener compatibilidad visual con publicaciones existentes. La biblioteca central es la fuente reutilizable para futuras cargas.

## 5. Verificación recomendada

1. Abrir un artículo viejo que tenga autor, biografía y foto.
2. Confirmar que el selector muestre ese autor.
3. Crear un artículo nuevo.
4. Seleccionar el autor guardado y comprobar que se completen sus datos.
5. Guardar el artículo y volver a abrirlo.
6. Agregar un autor totalmente nuevo, guardar y confirmar que luego aparezca en el selector de otro artículo.

No hace falta volver a cargar manualmente las biografías existentes.
