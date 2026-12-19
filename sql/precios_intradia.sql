-- sql/precios_intradia.sql — caché COMPARTIDA de velas de HORAS (15 minutos y 1 hora), CERRADAS. Velas pequeñas, parte 1.
--
-- POR QUÉ. Yahoo solo da 60 días de velas de 15 minutos y ~730 días de bolsa de 1 hora (medido el 19/12/2026). Lo que no se guarde
-- hoy no se podrá pedir dentro de unos meses: guardándolas cada día, la historia crece sola. Además, como con las diarias
-- (precios_cache.sql), dos ejecuciones iguales ven exactamente los mismos datos y se pide menos a Yahoo.
--
-- QUÉ SE GUARDA. Solo velas de '15m' y '1h' CERRADAS, tal como las da Yahoo (horario de bolsa, ajustadas por splits en el momento de
-- bajarlas). Las de 4 horas NO se guardan: se juntan de las de 1 hora (dos por sesión, 15:30–19:30 y 19:30–22:00 hora de España),
-- igual que las semanales salen de las diarias. Las mensuales salen de las diarias. La vela en curso nunca se guarda.
--   ts = inicio de la vela en UTC (timestamptz). DOUBLE PRECISION por la misma razón que las diarias: el número exacto de Yahoo.
--
-- SPLITS. Las velas guardadas están ajustadas por los splits que había el día en que se bajaron. Si luego hay otro, ya no se pueden
-- volver a bajar (Yahoo no da tanta historia), así que se ajustan aquí con ajustar_split_intradia (precio ÷ factor, volumen × factor),
-- y precios_intradia_simbolos.ajustado_en recuerda hasta qué fecha de split están ajustadas (los splits, en precios_splits).
--
-- QUIÉN. Sin dueño, como precios_diarios: la leen los usuarios con sesión; nadie escribe en las tablas directamente. Se escribe solo
-- con guardar_velas_intradia (usuario con sesión, o la tarea de cada noche con la clave de servicio) y se lee con leer_velas_intradia.
--
-- TAMAÑO (estimado). 15 min: 26 velas por sesión ≈ 6.550 al año por valor; 1 hora: 7 por sesión ≈ 1.760. Con 200 valores en 15 min,
-- ~1,3 millones de filas al año (~100 MB con el índice).
--
-- REVERSIÓN (no la usa nada más todavía):
--   DROP FUNCTION public.ajustar_split_intradia(text, timestamptz, double precision);
--   DROP FUNCTION public.leer_velas_intradia(text, text, timestamptz, timestamptz);
--   DROP FUNCTION public.guardar_velas_intradia(text, text, jsonb, boolean, text);
--   DROP TABLE public.precios_intradia_simbolos;
--   DROP TABLE public.precios_intradia;

-- ── Tablas ────────────────────────────────────────────────────────────────────────────────────────────
CREATE TABLE public.precios_intradia (
  simbolo    text             NOT NULL,
  intervalo  text             NOT NULL,
  ts         timestamptz      NOT NULL,     -- inicio de la vela (UTC)
  open       double precision NOT NULL,
  high       double precision NOT NULL,
  low        double precision NOT NULL,
  close      double precision NOT NULL,
  volumen    bigint,
  PRIMARY KEY (simbolo, intervalo, ts),     -- cubre las consultas por símbolo, intervalo y rango
  CONSTRAINT precios_intradia_intervalo CHECK (intervalo IN ('15m', '1h'))
);

-- Estado por símbolo e intervalo: qué rango hay, cuándo se comprobó contra Yahoo y hasta qué split está ajustado.
CREATE TABLE public.precios_intradia_simbolos (
  simbolo         text NOT NULL,
  intervalo       text NOT NULL,
  primera         timestamptz,
  ultima          timestamptz,
  velas           integer NOT NULL DEFAULT 0,
  revisado_en     timestamptz,
  recargado_en    timestamptz,
  motivo_recarga  text,
  ajustado_en     date,                     -- fecha del último split ya aplicado a lo guardado (null = ninguno)
  PRIMARY KEY (simbolo, intervalo),
  CONSTRAINT precios_intradia_simbolos_intervalo CHECK (intervalo IN ('15m', '1h'))
);

-- ── RLS: lectura para usuarios con sesión; ninguna escritura directa ─────────────────────────────────
ALTER TABLE public.precios_intradia          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.precios_intradia_simbolos ENABLE ROW LEVEL SECURITY;
CREATE POLICY precios_intradia_lectura          ON public.precios_intradia          FOR SELECT TO authenticated USING (true);
CREATE POLICY precios_intradia_simbolos_lectura ON public.precios_intradia_simbolos FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.precios_intradia, public.precios_intradia_simbolos FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
           ON public.precios_intradia, public.precios_intradia_simbolos FROM authenticated;

-- ── guardar_velas_intradia: la ÚNICA vía de escritura ────────────────────────────────────────────────
-- p_filas: [{ "ts": "2026-12-18T14:30:00Z", "open": …, "high": …, "low": …, "close": …, "volumen": … }, …]
-- Valida TODAS antes de escribir ninguna (todo o nada): usuario con sesión o clave de servicio; intervalo '15m' o '1h'; ts y los
-- cuatro precios presentes y finitos; vela CERRADA (ts + duración <= ahora); sin ts repetidos; como mucho 20.000 por llamada.
-- Como guardar_velas, NO exige velas coherentes (se guardan tal cual las da Yahoo).
-- p_reemplazar = true borra antes todo lo de ese símbolo e intervalo. Devuelve cuántas velas se han escrito.
CREATE FUNCTION public.guardar_velas_intradia(p_simbolo text, p_intervalo text, p_filas jsonb,
                                              p_reemplazar boolean DEFAULT false, p_motivo text DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v      record;
  n      integer := 0;
  total  integer;
  dist   integer;
  dur    interval;
BEGIN
  IF auth.uid() IS NULL AND coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'guardar_velas_intradia: hace falta un usuario con sesión';
  END IF;
  IF p_simbolo IS NULL OR length(trim(p_simbolo)) = 0 OR length(p_simbolo) > 32 THEN
    RAISE EXCEPTION 'guardar_velas_intradia: símbolo no válido (%)', p_simbolo;
  END IF;
  dur := CASE p_intervalo WHEN '15m' THEN interval '15 minutes' WHEN '1h' THEN interval '1 hour' END;
  IF dur IS NULL THEN
    RAISE EXCEPTION 'guardar_velas_intradia: intervalo no válido (%): solo 15m o 1h', p_intervalo;
  END IF;
  IF p_filas IS NULL OR jsonb_typeof(p_filas) <> 'array' THEN
    RAISE EXCEPTION 'guardar_velas_intradia: las velas tienen que llegar como un array JSON';
  END IF;
  IF jsonb_array_length(p_filas) > 20000 THEN
    RAISE EXCEPTION 'guardar_velas_intradia: demasiadas velas en una llamada (%; máximo 20000)', jsonb_array_length(p_filas);
  END IF;

  FOR v IN
    SELECT * FROM jsonb_to_recordset(p_filas)
      AS x(ts timestamptz, open double precision, high double precision, low double precision,
           close double precision, volumen bigint)
  LOOP
    IF v.ts IS NULL OR v.open IS NULL OR v.high IS NULL OR v.low IS NULL OR v.close IS NULL THEN
      RAISE EXCEPTION 'guardar_velas_intradia: vela incompleta (%)', row_to_json(v);
    END IF;
    IF v.ts + dur > now() THEN
      RAISE EXCEPTION 'guardar_velas_intradia: la vela de % aún no ha cerrado: solo se guardan velas cerradas', v.ts;
    END IF;
    IF NOT (v.open  > '-Infinity'::float8 AND v.open  < 'Infinity'::float8 AND
            v.high  > '-Infinity'::float8 AND v.high  < 'Infinity'::float8 AND
            v.low   > '-Infinity'::float8 AND v.low   < 'Infinity'::float8 AND
            v.close > '-Infinity'::float8 AND v.close < 'Infinity'::float8) THEN
      RAISE EXCEPTION 'guardar_velas_intradia: vela de % con precios no finitos', v.ts;
    END IF;
  END LOOP;

  SELECT count(*), count(DISTINCT x.ts) INTO total, dist FROM jsonb_to_recordset(p_filas) AS x(ts timestamptz);
  IF total <> dist THEN
    RAISE EXCEPTION 'guardar_velas_intradia: hay velas repetidas';
  END IF;

  IF p_reemplazar THEN
    DELETE FROM public.precios_intradia WHERE simbolo = p_simbolo AND intervalo = p_intervalo;
  END IF;

  INSERT INTO public.precios_intradia (simbolo, intervalo, ts, open, high, low, close, volumen)
  SELECT p_simbolo, p_intervalo, x.ts, x.open, x.high, x.low, x.close, x.volumen
    FROM jsonb_to_recordset(p_filas)
      AS x(ts timestamptz, open double precision, high double precision, low double precision,
           close double precision, volumen bigint)
  ON CONFLICT (simbolo, intervalo, ts) DO UPDATE
    SET open = EXCLUDED.open, high = EXCLUDED.high, low = EXCLUDED.low,
        close = EXCLUDED.close, volumen = EXCLUDED.volumen;
  GET DIAGNOSTICS n = ROW_COUNT;

  INSERT INTO public.precios_intradia_simbolos AS s (simbolo, intervalo, primera, ultima, velas, revisado_en, recargado_en, motivo_recarga)
  SELECT p_simbolo, p_intervalo, min(d.ts), max(d.ts), count(*), now(),
         CASE WHEN p_reemplazar THEN now() END, CASE WHEN p_reemplazar THEN p_motivo END
    FROM public.precios_intradia d WHERE d.simbolo = p_simbolo AND d.intervalo = p_intervalo
  ON CONFLICT (simbolo, intervalo) DO UPDATE
    SET primera = EXCLUDED.primera, ultima = EXCLUDED.ultima, velas = EXCLUDED.velas, revisado_en = now(),
        recargado_en   = CASE WHEN p_reemplazar THEN now() ELSE s.recargado_en END,
        motivo_recarga = CASE WHEN p_reemplazar THEN p_motivo ELSE s.motivo_recarga END;

  RETURN n;
END;
$$;

-- ── leer_velas_intradia: un rango, por columnas, sin el límite de 1.000 filas de PostgREST ───────────
-- Devuelve { simbolo, intervalo, ts: [segundos UTC…], open, high, low, close, volumen }. Los segundos UTC son lo que usa el gráfico.
-- SECURITY INVOKER (pasa por la política de lectura) y extra_float_digits = 1 (el número exacto, como leer_velas).
CREATE FUNCTION public.leer_velas_intradia(p_simbolo text, p_intervalo text,
                                           p_desde timestamptz DEFAULT NULL, p_hasta timestamptz DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
SET extra_float_digits = 1
AS $$
  SELECT jsonb_build_object(
    'simbolo',   p_simbolo,
    'intervalo', p_intervalo,
    'ts',      coalesce(jsonb_agg(extract(epoch FROM d.ts)::bigint ORDER BY d.ts), '[]'::jsonb),
    'open',    coalesce(jsonb_agg(d.open    ORDER BY d.ts), '[]'::jsonb),
    'high',    coalesce(jsonb_agg(d.high    ORDER BY d.ts), '[]'::jsonb),
    'low',     coalesce(jsonb_agg(d.low     ORDER BY d.ts), '[]'::jsonb),
    'close',   coalesce(jsonb_agg(d.close   ORDER BY d.ts), '[]'::jsonb),
    'volumen', coalesce(jsonb_agg(d.volumen ORDER BY d.ts), '[]'::jsonb))
  FROM public.precios_intradia d
  WHERE d.simbolo = p_simbolo AND d.intervalo = p_intervalo
    AND (p_desde IS NULL OR d.ts >= p_desde)
    AND (p_hasta IS NULL OR d.ts <= p_hasta);
$$;

-- ── ajustar_split_intradia: aplica un split nuevo a lo ya guardado ───────────────────────────────────
-- Split 4:1 el 31/08/2020 → p_hasta = inicio de esa sesión, p_factor = 4: las velas anteriores pasan a precio ÷ 4 y volumen × 4.
-- Anota ajustado_en = fecha del split en los dos intervalos. Si ya estaba aplicado (ajustado_en >= esa fecha), no hace nada y
-- devuelve 0. Solo para la tarea de cada noche o un usuario con sesión. Devuelve cuántas velas ha cambiado.
CREATE FUNCTION public.ajustar_split_intradia(p_simbolo text, p_hasta timestamptz, p_factor double precision)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  n integer := 0;
BEGIN
  IF auth.uid() IS NULL AND coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'ajustar_split_intradia: hace falta un usuario con sesión';
  END IF;
  IF p_factor IS NULL OR NOT (p_factor > 0 AND p_factor < 'Infinity'::float8) OR p_factor = 1 THEN
    RAISE EXCEPTION 'ajustar_split_intradia: factor no válido (%)', p_factor;
  END IF;
  IF EXISTS (SELECT 1 FROM public.precios_intradia_simbolos
              WHERE simbolo = p_simbolo AND ajustado_en >= (p_hasta AT TIME ZONE 'UTC')::date) THEN
    RETURN 0;
  END IF;
  UPDATE public.precios_intradia
     SET open = open / p_factor, high = high / p_factor, low = low / p_factor, close = close / p_factor,
         volumen = round(volumen * p_factor)::bigint
   WHERE simbolo = p_simbolo AND ts < p_hasta;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.precios_intradia_simbolos
     SET ajustado_en = (p_hasta AT TIME ZONE 'UTC')::date
   WHERE simbolo = p_simbolo;
  RETURN n;
END;
$$;

-- ── Permisos de las funciones ─────────────────────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public.guardar_velas_intradia(text, text, jsonb, boolean, text)              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leer_velas_intradia(text, text, timestamptz, timestamptz)              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ajustar_split_intradia(text, timestamptz, double precision)            FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_velas_intradia(text, text, jsonb, boolean, text)           TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.leer_velas_intradia(text, text, timestamptz, timestamptz)           TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ajustar_split_intradia(text, timestamptz, double precision)         TO authenticated, service_role;
GRANT SELECT ON public.precios_intradia, public.precios_intradia_simbolos TO service_role;
