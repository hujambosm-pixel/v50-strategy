-- sql/alertas_ambito.sql — §364: alertas de una LISTA o una VISTA, y alertas automáticas «hijas» (boceto bocetos/alertas-patrones.html,
-- aceptado por Sergi el 09/12; partes b y c).
-- QUÉ CAMBIA en public.alertas (nada se borra; las alertas de hoy quedan igual, como «de un valor»):
--   ambito     'valor' (lo de siempre) · 'lista' (una lista de la Watchlist) · 'vista' (una vista del screener). Por defecto 'valor'.
--   ambito_id  el id de la lista o de la vista (texto); null en las de un valor.
--   simbolo    pasa a poder ser null, solo en las de lista o vista (las de un valor lo siguen necesitando).
--   tipo       admite además 'patron': { setups: ['base','taza','bandera','pivote'], listas: ['rompe','aPunto'], entradaAuto: true }
--              (con los filtros ⚙ de «Oportunidades» de la vista).
--   padre      la alerta de lista o vista que creó esta alerta automática (la «toca» en la entrada de un «a punto»); al borrar la
--              madre se borran sus hijas.
-- REVERSIÓN (deja la tabla como estaba; antes hay que borrar las alertas de lista o vista y las hijas):
--   DROP POLICY alertas_padre_propio ON public.alertas; DROP INDEX public.alertas_padre;
--   DELETE FROM public.alertas WHERE ambito <> 'valor' OR padre IS NOT NULL OR tipo = 'patron';
--   ALTER TABLE public.alertas DROP CONSTRAINT alertas_ambito, DROP CONSTRAINT alertas_simbolo_ambito,
--     DROP COLUMN padre, DROP COLUMN ambito_id, DROP COLUMN ambito;
--   ALTER TABLE public.alertas ALTER COLUMN simbolo SET NOT NULL;
--   ALTER TABLE public.alertas DROP CONSTRAINT alertas_tipo;
--   ALTER TABLE public.alertas ADD CONSTRAINT alertas_tipo CHECK (tipo IN ('toca', 'cierra', 'movimiento', 'condicion', 'estrategia'));
--   REVOKE INSERT (ambito, ambito_id, padre), UPDATE (ambito, ambito_id, padre) ON public.alertas FROM authenticated;

ALTER TABLE public.alertas
  ADD COLUMN ambito    text NOT NULL DEFAULT 'valor',
  ADD COLUMN ambito_id text,
  ADD COLUMN padre     uuid REFERENCES public.alertas(id) ON DELETE CASCADE;
ALTER TABLE public.alertas ALTER COLUMN simbolo DROP NOT NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_ambito CHECK (
  (ambito = 'valor' AND ambito_id IS NULL) OR (ambito IN ('lista', 'vista') AND ambito_id IS NOT NULL AND length(ambito_id) BETWEEN 1 AND 60));
-- La regla de siempre del símbolo (mayúsculas, 1–30) sigue en alertas_simbolo, que con null no se aplica; aquí, quién lo necesita.
ALTER TABLE public.alertas ADD CONSTRAINT alertas_simbolo_ambito CHECK ((ambito = 'valor') = (simbolo IS NOT NULL));
ALTER TABLE public.alertas DROP CONSTRAINT alertas_tipo;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_tipo CHECK (tipo IN ('toca', 'cierra', 'movimiento', 'condicion', 'estrategia', 'patron'));
CREATE INDEX alertas_padre ON public.alertas (padre) WHERE padre IS NOT NULL;
GRANT INSERT (ambito, ambito_id, padre), UPDATE (ambito, ambito_id, padre) ON public.alertas TO authenticated;
-- Una hija solo puede colgar de una alerta del mismo usuario (la RLS de siempre ya limita a lo propio; esto lo asegura también para el padre).
CREATE POLICY alertas_padre_propio ON public.alertas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (alertas.padre IS NULL OR EXISTS (SELECT 1 FROM public.alertas p WHERE p.id = alertas.padre AND p.user_id = auth.uid()));
-- (alertas.padre, con el nombre de la tabla: dentro de la subconsulta, «padre» a secas sería el de p, y nunca casaría.)
