-- sql/tesis_archivos_permisos.sql — repone los tres permisos del bucket privado «tesis-archivos» (los mismos de sql/tesis_adjuntos.sql).
--
-- POR QUÉ. Al restaurar la copia en el PC nuevo (09/12/2026) volvieron las filas y los archivos, pero no estas políticas: scripts/copias/restaurar.js
-- solo trae DATOS de storage. Sin ellas, subir una imagen o un adjunto da «new row violates row-level security policy» y los guardados no se ven.
--
-- QUÉ. Para authenticated: leer, subir y borrar SOLO en la carpeta propia (el primer trozo de la ruta = auth.uid()). Sin UPDATE. anon, nada.
-- No toca ninguna fila ni archivo. Se puede lanzar más de una vez.
--
-- REVERSIÓN:
--   DROP POLICY tesis_archivos_leer ON storage.objects; DROP POLICY tesis_archivos_subir ON storage.objects; DROP POLICY tesis_archivos_borrar ON storage.objects;

DROP POLICY IF EXISTS tesis_archivos_leer ON storage.objects;
DROP POLICY IF EXISTS tesis_archivos_subir ON storage.objects;
DROP POLICY IF EXISTS tesis_archivos_borrar ON storage.objects;
CREATE POLICY tesis_archivos_leer ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'tesis-archivos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY tesis_archivos_subir ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'tesis-archivos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY tesis_archivos_borrar ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'tesis-archivos' AND (storage.foldername(name))[1] = auth.uid()::text);
