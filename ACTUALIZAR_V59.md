# V59 — recuperación y orden de autores

Si la migración V58 ya está instalada, no se necesita ejecutar SQL nuevo. Reemplazar admin/admin.js y admin/index.html (o actualizar el proyecto completo). Entrar a Publicaciones y recargar con Ctrl+F5. La recuperación vuelve a revisar los artículos y completa campos vacíos de fichas existentes sin eliminar información guardada.

- Se recuperan nombres de la firma superior aunque no estén en el encabezado de la biografía; se vincula la biografía sin nombre cuando la correspondencia es inequívoca o coincide la secuencia de autores.
- Las fichas sin datos recuperables quedan disponibles por nombre. No se inventan fotos ni biografías.
- En cada ficha, seleccionar Posición (1º, 2º, etc.). Al cambiar una posición se intercambia con la otra ficha. Al quitar una ficha se renumeran las restantes.
- Para que el orden también se aplique a la firma superior, seleccionar firma Automática. La firma Personalizada conserva el texto independiente.
- Revisar los autores recuperados y la vista previa antes de guardar. Los artículos históricos no se reescriben automáticamente.

La base de producción no está incluida en el archivo; no se verificó el número de autores reales ni el contenido de las fichas en Supabase.
