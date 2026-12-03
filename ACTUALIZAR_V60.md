# V60 – Exportación de suscriptores

1. Reemplazar archivos del proyecto con los de este RAR, conservando la carpeta .git local.
2. `git add .`, `git commit -m "V60 Exportacion newsletter"`, `git pull --rebase origin main`, `git push origin main`.
3. Abrir el administrador > Newsletter y recargar con Ctrl+F5.

No requiere nueva migración SQL. Conserva V59 y sus cambios de autores.

En Suscriptores: descargar XLSX (todos los registros, estado, origen y fechas), copiar activos o copiar todos (con aviso). Cada acción consulta nuevamente la base paginada de Supabase. Los correos se copian separados por comas, sin duplicados; para enviar utilizar solo activos y CCO. El XLSX se genera localmente sin servicios externos. Si no hay permiso para el portapapeles, se muestra una lista seleccionada para copiar manualmente.
