-- sql/backtesting_combinaciones.sql — lo calculado en Backtesting › «Mejores combinaciones» (docs/builder.md §426), por usuario.
--
-- QUÉ. Una fila por usuario y combinación de estrategia y lista (clave = «<id de la estrategia>|<id de la lista>»):
--   fila      lo que enseña la tabla (rentabilidad por periodo, caídas, copias al azar, ajustes, cuándo se calculó…). Lo decide la app
--             (lib/buscador.js); la base solo exige que sea un objeto y que no pase de 64 KB.
--   en_hoy    encendida para «Para hoy» (la Watchlist nueva). Volver a calcular la combinación NO lo cambia.
--
-- QUIÉN. user_id = auth.uid() y RLS «dueño»: cada usuario lee, crea, cambia y borra SOLO lo suyo. El dueño y la fecha los pone la base.
-- anon, nada. No toca ninguna otra tabla.
--
-- REVERSIÓN: DROP TABLE public.backtesting_combinaciones; DROP FUNCTION public.backtesting_combinaciones_al_cambiar(); (no los usa nada más).

CREATE TABLE public.backtesting_combinaciones (
  user_id     uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  clave       text NOT NULL,
  fila        jsonb NOT NULL,
  en_hoy      boolean NOT NULL DEFAULT false,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, clave),
  CONSTRAINT backtesting_combinaciones_clave CHECK (length(clave) BETWEEN 3 AND 200 AND position('|' in clave) > 1),
  CONSTRAINT backtesting_combinaciones_fila CHECK (jsonb_typeof(fila) = 'object' AND octet_length(fila::text) <= 65536)
);

CREATE FUNCTION public.backtesting_combinaciones_al_cambiar() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER backtesting_combinaciones_al_cambiar BEFORE UPDATE ON public.backtesting_combinaciones FOR EACH ROW EXECUTE FUNCTION public.backtesting_combinaciones_al_cambiar();

ALTER TABLE public.backtesting_combinaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY backtesting_combinaciones_leer ON public.backtesting_combinaciones FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY backtesting_combinaciones_insertar ON public.backtesting_combinaciones FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY backtesting_combinaciones_cambiar ON public.backtesting_combinaciones FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY backtesting_combinaciones_borrar ON public.backtesting_combinaciones FOR DELETE TO authenticated USING (auth.uid() = user_id);
REVOKE ALL ON public.backtesting_combinaciones FROM anon;
REVOKE ALL ON public.backtesting_combinaciones FROM authenticated;
GRANT SELECT, DELETE ON public.backtesting_combinaciones TO authenticated;
GRANT INSERT (clave, fila, en_hoy), UPDATE (clave, fila, en_hoy) ON public.backtesting_combinaciones TO authenticated;
REVOKE ALL ON FUNCTION public.backtesting_combinaciones_al_cambiar() FROM PUBLIC, anon, authenticated;
NOTIFY pgrst, 'reload schema';
