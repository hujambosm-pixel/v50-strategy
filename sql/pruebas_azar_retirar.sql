-- sql/pruebas_azar_retirar.sql — RETIRA las tablas de la prueba contra el azar con un solo valor (docs/builder.md §430). Aplicada en local el 24/12/2026 con el OK de Sergi.
-- La pantalla se quitó en §430; la sustituye «Validar» (backtesting_combinaciones). Vacías el 24/12/2026.
-- REVERSIÓN: volver a aplicar, en este orden, sql/pruebas_azar.sql, sql/pruebas_azar_borrar.sql y sql/pruebas_azar_graficos.sql.
drop table if exists public.pruebas_azar_graficos;
drop table if exists public.pruebas_azar_resultados;
drop table if exists public.pruebas_azar;
