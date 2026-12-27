-- ranking_results: BORRAR la tabla del ranking antiguo de la Watchlist (docs/builder.md §457)
--
-- El ranking antiguo se retiró entero en el §456: nada lee ni escribe esta tabla. Al borrarla tenía 0 filas (sus 1.247 notas se
-- borraron antes; copia en backups/ranking_antiguo_borrado_20261226.json) y nada dependía de ella (ni claves ajenas, ni vistas,
-- ni funciones). Aplicado en la base LOCAL el 27/12/2026. Sin CASCADE: si algo dependiera de ella, el borrado falla.

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.ranking_results) THEN RAISE EXCEPTION 'ranking_results tiene filas: no se borra'; END IF;
END $$;
DROP TABLE public.ranking_results;
NOTIFY pgrst, 'reload schema';

-- ── REVERSIÓN (la deja exactamente como estaba, vacía) ──
-- CREATE TABLE public.ranking_results (
--   id uuid NOT NULL DEFAULT gen_random_uuid(),
--   symbol text NOT NULL,
--   strategy_id uuid,
--   win_rate numeric,
--   cagr_simple numeric,
--   max_drawdown numeric,
--   total_trades integer,
--   score numeric,
--   rank_position integer,
--   updated_at timestamp with time zone DEFAULT now(),
--   user_id uuid DEFAULT auth.uid(),
--   score_historico numeric,
--   score_completo numeric,
--   profit_simple numeric,
--   cagr_robusto numeric,
--   robustez_pct numeric,
--   intervalo text,
--   periodo_desde date,
--   periodo_hasta date,
--   capital_ini numeric,
--   comisiones jsonb,
--   filtros jsonb,
--   CONSTRAINT ranking_results_pkey PRIMARY KEY (id),
--   CONSTRAINT ranking_results_symbol_strategy_id_key UNIQUE (symbol, strategy_id),
--   CONSTRAINT ranking_results_symbol_strategy_unique UNIQUE (symbol, strategy_id),
--   CONSTRAINT ranking_results_strategy_id_fkey FOREIGN KEY (strategy_id) REFERENCES public.strategies(id) ON DELETE SET NULL,
--   CONSTRAINT ranking_results_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
-- );
-- CREATE INDEX idx_ranking_results_user ON public.ranking_results USING btree (user_id);
-- CREATE INDEX idx_ranking_score ON public.ranking_results USING btree (score DESC);
-- CREATE INDEX idx_ranking_strategy ON public.ranking_results USING btree (strategy_id);
-- CREATE UNIQUE INDEX ranking_results_symbol_null_strategy ON public.ranking_results USING btree (symbol) WHERE (strategy_id IS NULL);
-- ALTER TABLE public.ranking_results ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY owner_ranking_results ON public.ranking_results AS PERMISSIVE FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
-- GRANT ALL ON public.ranking_results TO anon, authenticated, service_role;
-- NOTIFY pgrst, 'reload schema';
