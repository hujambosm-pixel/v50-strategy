# Screener

Buscador de valores en dos pisos (decidido con Sergi el 07–08/11; boceto `bocetos/screener.html`, diseño A «Panel + tabla»):

1. **Fundamentales**: «¿qué empresas son buenas?», con las cuentas que presentan a la SEC (EDGAR).
2. **Técnico**: «¿cuáles están hoy en buen momento?» (parte 2: §9 y §11).

Las **vistas** son conjuntos de filtros con nombre, que se guardan como los planes. «Guardar como lista» crea una lista de la Watchlist, que se puede usar en «Una lista» del plan.

## 1. Datos

| Dato | Fuente | Tabla | Ritmo |
|---|---|---|---|
| Universo: S&P 500 (con su sector GICS) | Wikipedia, «List of S&P 500 companies» | `screener_empresas` | cada carga |
| Universo: Nasdaq-100 | `universo_miembros` (miembros actuales) | `screener_empresas` | cada carga |
| Universo: tus listas | listas de la Watchlist (solo los valores que la SEC conoce) | `screener_empresas` | cada carga |
| CIK, nombre | `company_tickers.json` de la SEC | `screener_empresas` | cada carga |
| Código de actividad (SIC) | `submissions` de la SEC | `screener_empresas` | cada carga |
| Cuentas | `companyfacts` de la SEC | `screener_cuentas` | cada carga |
| Último cierre | Yahoo, chart v8 | `screener_empresas` | cada carga |
| PEG esperado | Yahoo, `trailingPegRatio` (solo hoy) | `screener_empresas` | cada carga |

- **Carga**: `node scripts/cargaScreener.js`, desde el ordenador de Sergi, una vez por semana (la primera tardó una hora para 599 empresas: los `companyfacts` pesan de 1 a 5 MB cada uno). Más adelante se lanzará sola, con las Alertas. Opciones: `--solo AAPL,MSFT` y `--ensayo` (lo descarga todo y no escribe nada).
- **La SEC exige un contacto**: `SEC_UA=<nombre> <correo>` en `.env.local`, que no está en git. Sin esa línea, el script para sin hacer ninguna petición.
- **Esquema**: `sql/screener.sql` (con REVERSIÓN). Empresas y cuentas son públicas: las lee cualquier usuario con sesión y solo escribe la Management API. Las vistas son de cada usuario (RLS dueño, como `planes_inversion`).
- Las empresas que salen del universo se quedan en la base con sus marcas a `false`: servirán para probar vistas en el pasado sin sesgo de supervivencia.

## 2. Lector de EDGAR (`lib/screener/edgar.js`)

- **Conceptos**: cada concepto tiene una lista de partidas XBRL por orden de preferencia, de `us-gaap` y de `ifrs-full`. Para cada fecha de cierre se usa la primera partida que tenga dato, así la serie no se corta cuando la empresa cambia de partida (por ejemplo, las ventas en 2018 con la ASC 606).
- **FY (anual)**:
  - Flujos: de 350 a 380 días, sacados de un 10-K, 20-F o 40-F (y sus enmiendas).
  - Saldos: de esos mismos documentos, en un fin de ejercicio.
  - Lo anual se toma SOLO de documentos anuales. Un 10-Q repite el balance del cierre del ejercicio y, si no, lo tapaba (fallo visto con MSFT y corregido antes del primer commit).
- **TTM (últimos 12 meses)**, si hay un 10-Q posterior al último ejercicio:
  - Flujo: ejercicio + lo que va de año − el mismo tramo del año anterior.
  - Saldo: el del último trimestre.
  - Acciones: la media del último trimestre.
  - No hay TTM del BPA: el PER se calcula con capitalización ÷ beneficio.
  - Los que presentan 20-F (por ejemplo, ASML) no tienen 10-Q, así que usan el último ejercicio.
- **CIK anterior** (`CIK_ANTERIOR` en `lib/screener/universo.js`): cuando una empresa estrena número en la SEC y aún no ha presentado cuentas anuales con él, se leen las de su número anterior. Hoy: ExxonMobil (XOM), del 2115436 al 34088. Hay que revisarlo en cada carga y quitar la entrada cuando la nueva tenga su 10-K. Las empresas recién separadas (HONA, VYLR) y SpaceX (SPCX) no tienen cuentas anuales todavía: salen sin datos y con aviso.
- **Correcciones**: si la misma cifra sale en varios documentos, vale la del más reciente. `conocido_desde` guarda el día del primero, para probar en el pasado más adelante.

## 3. Cifras de cada empresa (`lib/screener/metricas.js`)

- Las calcula la carga, con las cuentas de la base, y las guarda en `screener_empresas.metricas`, para que la pantalla no tenga que leer las ~150.000 filas de cuentas. Si cambia una fórmula: `node scripts/cargaScreener.js --metricas` (no descarga nada).
- **«El último» dato** de cada concepto es el más reciente entre FY y TTM. Si es de más de 400 días antes que la fecha de referencia (la más reciente de ventas y activos), la empresa ya no lo presenta:
  - inversiones a corto, papel comercial y deuda a corto o a largo cuentan 0;
  - lo demás queda sin dato («—», y no pasa el filtro).
- **Fórmulas** (en la cabecera del archivo): ROCE, ROA, ROE, ROE frente a hace 3 ejercicios (los dos anuales), caja ≥ deuda a corto (caja + inversiones a corto frente a deuda a corto + papel comercial), cobertura de intereses, deuda neta, D/E, ventas en 5 años, flujo de caja libre, PER y P/S, PEG pasado y esperado, y crecimiento esperado.
  - Beneficio operativo: si la empresa no lo declara, se usa beneficio antes de impuestos + intereses (la aproximación habitual del EBIT; `piezas.ebitAprox`).
  - Cobertura de intereses: sin gasto de intereses declarado, «no paga intereses» (la cubre).
  - PER y P/S (con precio × acciones diluidas): solo con cuentas en dólares.
  - PEG pasado: usa el crecimiento del BENEFICIO NETO en 5 ejercicios, porque el BPA de hace 5 años de la SEC no está ajustado por los splits.
  - P/S del sector: la mediana del universo cargado, que la calcula la pantalla.
- Comprobado con calculadora en AAPL, MSFT y KO (10/11). Por ejemplo, el PER de KO: 414.209 M$ ÷ 14.630 M$ de beneficio de los últimos 12 meses = 28,3.

## 4. Sectores (`lib/screener/sectores.js`)

- **Fuente**: GICS (oficial) para los miembros del S&P 500; para el resto, los tramos SIC agrupados en los mismos 11 sectores (una aproximación). La pantalla dice de cuál sale.
- **Quitados por defecto**: Financieras, Energía, Utilities, Materiales e Inmobiliario.

## 5. Pantalla (`components/ScreenerPanel.js`, menú 🔎 Screener)

- Lee las empresas con su columna `metricas` (`lib/screener/datos.js`, por páginas de 1.000) y filtra y ordena en el navegador (`lib/screener/filtros.js`).
- **Arriba**:
  - Las pestañas de las vistas. En la parte 1, las 3 de ejemplo (`lib/screener/vista.js`), sin guardar todavía.
  - El universo (S&P 500 · Nasdaq-100 · Tus listas) y la fecha de los datos.
  - El embudo: Universo (sin los sectores quitados) → 1 · pasan Fundamentales → 2 · pasan también Técnico. Hoy el 2 es igual al 1.
- **Panel izquierdo** (como el Backtesting), con las pestañas «1 · Fundamentales» / «2 · Técnico»:
  - Sectores que se quitan, en chips.
  - Los grupos Rentabilidad / Deuda / Crecimiento / Precio.
  - Cada filtro tiene casilla, ≥/≤, valor, unidad, fuente (Yahoo en amarillo), «?» (título, explicación y ejemplo inventado que cuadra) y «−N»: cuántos de los que llegan a su piso no pasan ese filtro, mirado solo.
  - El piso técnico enseña sus filtros sin poder encenderlos.
- **Tabla**:
  - Columnas: valor, sector (`*` si es aproximado por SIC), precio, una columna por filtro encendido (en rojo la cifra que no pasa) y «Crec. exigido» = PER ÷ PEG razonable (editable, 2 por defecto).
  - Se ordena pulsando la cabecera; las celdas sin dato van siempre al final.
  - Buscador con ✕, sin distinguir mayúsculas ni acentos.
  - «Ver también los que no pasan (en gris)».
- **Un dato que falta no pasa el filtro**, salvo «no paga intereses» en la cobertura.

## 6. Vistas guardadas (`lib/screener/vistasBase.js`)

- Se guardan en `screener_vistas` (cada usuario, las suyas). La primera vez que se abre el screener sin ninguna, se crean las 3 de ejemplo.
- **Arriba**:
  - Pestañas con «●» si tienen cambios sin guardar.
  - «+ Nueva vista ▾», con «Desde cero (sin filtros)» o «Copia de esta vista».
  - Nombre editable, ⧉ duplicar, papelera roja (ventana propia, «No se puede deshacer»), «Descartar cambios» y «Guardar».
- **Con cambios sin guardar**:
  - Cambiar de pestaña, crear una vista o salir de la pantalla (menú, logo o «Salir»; `screenerSalida` en `pages/index.js`, como en Tesis) pregunta «Guardar / Salir sin guardar / Cancelar».
  - «Descartar» devuelve lo guardado; en una vista nueva sin guardar, la quita.
- **Sin sesión** (o si la base falla): las 3 de ejemplo funcionan, con el aviso de que no se pueden guardar.
- **Pendiente**: enlazar una vista con una tesis («Relacionado» y 🔗). Va después de la parte 1.
- **Seguridad**: `node scripts/comprobaciones/screenerSeguridad.js` (en la base de verdad, todo con ROLLBACK; la lanza Claude aparte). Comprueba:
  - Cada usuario ve solo sus vistas y no puede ponerles otro dueño.
  - Se rechaza un tipo distinto de «vista_screener».
  - anon no lee nada.
  - Con sesión se leen empresas y cuentas, pero no se escriben.

## 7. «Guardar como lista» y el cajón de un valor

- **«☰ Guardar como lista (N)»** (`lib/screener/lista.js`), junto al embudo:
  - Guarda los N que pasan como una lista FIJA de la Watchlist, con el nombre propuesto «<vista> · dd/mm/aaaa» (editable).
  - Se hace igual que la Watchlist: una fila en `watchlist_lists` con `user_id`; los valores que faltan se añaden a `watchlist` en el grupo «Screener» (los que ya estaban se reutilizan); y una fila en `watchlist_list_members` por valor.
  - Un nombre repetido (sin distinguir mayúsculas) no se guarda y lo dice.
  - Si algo falla a mitad, la lista creada se borra.
  - Al terminar, la app relee la Watchlist, así la lista sale enseguida en «Una lista» del plan y en el Backtesting.
- **El cajón de un valor**: se abre al pulsar una fila; Esc o ✕ lo cierran. Lleva:
  - Si pasa la vista.
  - Enlaces a su ficha de Fundamentals y a su gráfico (con la guardia de cambios sin guardar).
  - «Crecimiento que exige el precio» (PER ÷ PEG razonable) frente al esperado (PER ÷ PEG esperado de Yahoo).
  - Cada filtro fundamental con ✓/✗ (solo los encendidos), su fuente, la cuenta con sus cifras y el valor.
  - Las fechas de las cuentas, del precio y del PEG.
- Al ir a la ficha o al gráfico y volver, todo sigue igual: el screener queda montado y oculto (docs/builder.md §104).
- **Pendiente** (más adelante): «Añadir a una lista» desde el cajón, la lista VIVA (que cambie sola) y «🔔 Avísame si entra o sale un valor» (con las Alertas).

## 8. Cambios del 10/11 tras verlo Sergi (V9.1167)

- **Columnas numéricas.** Los tres filtros que eran de sí o no pasan a ser números que se pueden ordenar. Conservan su id, así que las vistas guardadas siguen con ellos encendidos: `normalizaVista` pone el op y el valor por defecto si estaban vacíos.
  - «Cambio del ROE en 3 años», en puntos (`roeMejora`): ROE del último ejercicio − ROE de 3 ejercicios antes. Solo cuenta si el ROE de ahora es positivo. Filtro por defecto: ≥ 0.
  - «Caja / deuda a corto plazo», en veces (`cajaCubre`): sin deuda a corto, «sin deuda a corto» (pasa y se ordena como la mejor). Filtro por defecto: ≥ 1.
  - «Precio/ventas frente a su sector», en % (`psSector`): P/S ÷ mediana del sector − 1. Filtro por defecto: ≤ 0.
- **Tabla.** Ya no lleva ✓ ni ✗: en rojo lo que no pasa. Cada celda tiene un tooltip con de dónde sale la cifra (por ejemplo, «ROE 117,9 % (2026) frente a 156,1 % (2023)»). El cajón conserva ✓ y ✗.
- **«Recomendado»** en el «?» de cada filtro (`RECOMENDADO` en filtros.js): referencias habituales y los umbrales de las tesis de Sergi, no recomendaciones de inversión.
- **Crecimiento exigido: opción B.** Casilla «ver crecimiento exigido» guardada con la vista (`verExigido`, apagada por defecto). Encendida, aparecen el «PEG razonable» y dos columnas: «Crec. exigido» (PER ÷ PEG razonable), en rojo si es mayor que «Crec. esperado» (PER ÷ PEG esperado de Yahoo).
  - Ojo: el esperado es una aproximación, porque mezcla nuestro PER con el PEG de Yahoo, que usa el suyo. A veces sale raro; por ejemplo, ADI con PER 46 y PEG esperado 0,54 da un 85,6 %.
- **Panel de filtros.** Ahora mide 440 px y se puede ocultar (◀ / «▶ Filtros»). La app recuerda si estaba oculto en el navegador (`screener.panelOculto`).

## 9. Parte 2 · Técnico, fase 2a (precios, EMA 200, máximo de 52 semanas, volumen, sector y mercado)

- **Base** (`sql/screener_tecnico.sql`, con REVERSIÓN). Columna `screener_empresas.tecnico` (jsonb): `{ fecha, cierre, ema200, max52, volUlt, volMedio50, cierre3m, velas, en }`. Son PRECIOS, no las cifras de los filtros, para poder cambiar una fórmula sin volver a descargar.
  - Solo se escribe con `guardar_tecnico_screener(simbolo, tecnico)`, de tipo SECURITY DEFINER. Exige un usuario con sesión y solo toca esa columna de una empresa que ya está en el screener.
  - Valida el JSON: es un objeto de 2 KB como mucho, la fecha no es futura, el cierre es mayor que 0 y los demás valores son números no negativos. Las claves de más se quitan. Devuelve false si el símbolo no está en el screener.
  - La tabla sigue sin permisos de escritura para la app. Lo comprueba `screenerSeguridad.js` (20 pruebas, todas con ROLLBACK).
- **Cálculo** (`lib/screener/tecnico.js`, lógica pura). `tecnicoDe(velas cerradas)` usa los últimos 5 años (≈ 1.260 velas).
  - EMA 200: la MISMA función que el Builder (`media()` → `calcEMA`, que arranca con la media simple). Con 5 años, lo que pesa el arranque es despreciable (≈ 0,003 %).
  - Máximo (high) de las últimas 252 velas, contando la última.
  - Volumen de la última vela y media de las 50 anteriores, sin contarla.
  - Cierre de 63 velas antes.
- **Cifras de los filtros** (`cifrasTecnicas`, en la pantalla). Las cuatro son números, como los demás filtros desde V9.1167.
  - Precio frente a la EMA 200 = cierre ÷ EMA − 1, en %. Por defecto, ≥ 0.
  - Distancia al máximo de 52 semanas = (máximo − cierre) ÷ máximo, en %. Por defecto, ≤ 5.
  - Volumen relativo = volumen ÷ media de 50, en veces. Por defecto, ≥ 2.
  - Su sector frente al SPY (3 meses) = variación del ETF de su sector − variación del SPY, en puntos. Por defecto, ≥ 0. Solo se calcula si los dos llegan a la misma fecha. Los ETF son XLK, XLV, XLF, XLY, XLC, XLI, XLP, XLE, XLU, XLRE y XLB; el sector «Otros» no tiene.
- **Mercado.** Línea arriba a la derecha: «Mercado (SPY): por encima / por debajo de su EMA 200 (±X %)», con su «?». Es solo informativa: no quita valores.
- **SPY y ETF.** No están en el screener (SPY sí, porque está en una lista de Sergi). La pantalla los lee de la caché de precios al abrirse (`leerReferencias`, con `leer_velas` y la misma ventana de 5 años).
- **«⟳ Actualizar precios»** (`pages/api/screener-tecnico.js`).
  - Va por tandas de 10 símbolos, dos tandas a la vez: primero el SPY y los ETF, luego las ~600 empresas. Unos 2–3 minutos, con «Actualizando N de M…» y «Parar».
  - Cada símbolo pasa por `diariasConCache` (lo guardado más lo último de Yahoo; guarda en la caché lo cerrado que falte), el mismo camino que el paso 1 del Builder. Si falla, se usa la descarga de Yahoo de siempre.
  - Se quita la vela en curso (con la sesión de NY abierta, cuenta el cierre de ayer). Después se calcula el técnico, se guarda con el token del usuario y la tabla cambia en cuanto llega cada tanda.
  - Al terminar dice «✓ Hecho» o «Parado», con cuántos se quedaron sin precios (el tooltip dice cuáles).
- **Carga desde el PC.**
  - `node scripts/llenaCachePrecios.js --screener` llena la caché con las empresas, el SPY y los ETF (20 años). Salta los que ya están al día.
  - `node scripts/cargaScreener.js --tecnico` calcula la columna con lo que hay en la caché, sin descargar nada. Escribe con la misma función, como el usuario de Sergi.
  - Diferencia conocida: la caché no guarda la vela de «hoy» (UTC). Por eso, entre el cierre de NY y la medianoche UTC, el script usa el cierre anterior y el botón ya el de hoy.
- **Pantalla.**
  - La línea «Precios: cierre del dd/mm · N sin precios» va junto al botón.
  - La pestaña «2 · Técnico» deja encender los cuatro filtros. «Da señal de compra…» llegó en la fase 2b (§11); los niveles y figuras siguen en gris.
  - El cajón de un valor tiene un apartado «2 · Técnico» con la cuenta de cada filtro.
  - La vista de ejemplo «Rentabilidad y poca deuda» lleva ahora la EMA 200 (≥ 0 %), como en el boceto. Solo afecta a las que se creen a partir de ahora.
  - Un valor sin precios no pasa un filtro técnico encendido.
- **El precio de la columna «Precio $»** y el PER siguen saliendo de la carga semanal: «Actualizar precios» no cambia ninguna cifra de los fundamentales.

## 11. Parte 2 · Técnico, fase 2b: «Da señal de compra en las últimas N velas con…»

Decidido con Sergi el 10/11 (opción B): «en las últimas N velas», N = 1 por defecto (1 = solo la última) y como mucho 20.

- **Qué cuenta como señal** (`lib/screener/senales.js`, lógica pura, con el MISMO motor que el paso 1, `lib/editor/interprete.js`):
  - Órdenes que se deciden al cierre (a la apertura siguiente, al cierre, stop o límite): la vela da señal si al cierre se cumplen la señal de compra y el filtro de mercado de la estrategia, y la estrategia no tiene ya la operación abierta. Con la compra a la apertura siguiente, una señal en la última vela = comprar mañana.
  - Órdenes en un nivel dentro de la vela (ruptura del máximo, último máximo de swing, línea del SuperTrend, línea bajista): sin la vela de mañana no se sabe si se tocará el nivel, así que cuenta la vela en que la estrategia COMPRÓ. El tooltip dice a qué precio.
  - «Operación abierta en la vela k»: comprada en k o antes (con la orden al cierre, antes de k) y sin vender al terminar k.
  - El motor solo da la serie de la señal si se le pide (`ctx.senalCompra`); sin pedirla, su resultado es el de siempre.
- **Precios**: las velas diarias cerradas de los últimos 5 años por el MISMO camino que «Actualizar precios» y el paso 1 (`velasCerradasDe`, sacada tal cual de `pages/api/screener-tecnico.js`: la caché más lo último de Yahoo, con la vela de hoy si la sesión de Nueva York ya cerró). Diferencia posible con el gráfico del paso 1: el motor empieza 5 años atrás (el paso 1, en el periodo elegido); que una operación siga abierta puede depender de dónde empiece. Con 5 años casi nunca pasa.
- **Ruta** `pages/api/screener-senales.js`: POST `{ estrategia: { definition, params }, simbolos }`, como mucho 10 símbolos, con sesión. Solo estrategias de tarjetas y de velas diarias. No guarda nada en la base.
- **Pantalla**:
  - La fila «Da señal de compra en las últimas [N] velas», debajo «con [estrategia]» (solo tus estrategias de tarjetas de velas diarias).
  - Sin estrategia elegida no quita nada.
  - La vista guarda N y el id de la estrategia (`filtros.senal.estrategia`). Las vistas viejas lo completan con null.
  - Se calcula sola, medio segundo después del último cambio, SOLO para los valores que pasan los fundamentales (los únicos a los que se aplica) y que aún no tienen resultado con esa estrategia: unos segundos. Va por tandas de 10, dos a la vez.
  - Debajo dice «Calculando N de M…» o «Calculado para N · última vela del dd/mm · X sin calcular».
  - Los resultados se quedan en memoria por estrategia y regla. Se vacían al terminar «Actualizar precios».
  - Columna «Señal de compra»: «la última» / «hace N velas» (ordenable). Tooltip: la fecha de la señal o de la compra.
- **Comprobaciones**:
  - `screener-senales.js` (27 pruebas): velas inventadas con las señales calculadas a mano, incluidos operación abierta, filtro de mercado, ruptura, orden al cierre y pocas velas. Además, en 400 velas al azar, las señales sin operación abierta son justo las compras del motor, y la validación de la ruta.
  - `screener.js` (147): estrategias que sirven, vistas, filtro, celdas y la pantalla con estado y una petición falsa.
  - Cruce con precios reales (fuera de `comunes.sh`): AAPL de la prueba congelada con «Prueba editor EMA20», en los 300 últimos cortes de la serie. «Señal en la última» coincide con «el paso 1 compra al día siguiente» en 300 de 300 (18 señales).

## 12. La explicación del «−N» (V9.1170)

Sin la línea ««−N»: cuántos quita cada filtro» debajo del panel: su explicación y su ejemplo están en el tooltip del número rojo de cada filtro (solo cuando quita alguno).

## 13. Vista ↔ tesis (V9.1171)

Sin cambios en la base: la columna `relacionados` de `tesis_inversion` ya admite cualquier tipo (solo exige un array de 20 KB como mucho). La app acepta ahora un tercer tipo, `{ tipo: 'vista', id }` (`TIPOS_ENLACE` en `lib/tesis.js`).
- **En la tesis**, «Relacionado»:
  - Ficha «Screener · <nombre de la vista>», con «Abrir» y ×. Si la vista se ha borrado, «Screener · (borrado)».
  - «+ Añadir estrategia, plan o vista»: debajo de los planes, «Vistas del screener». Son las vistas GUARDADAS (`listarNombresVistas`), en el orden de sus pestañas.
  - El contador de la lista cuenta también las vistas («1 vista relacionada»; con varios tipos, «1 estrategia, 1 plan y 1 vista relacionados»).
- **«Abrir»** pasa por la guardia de la tesis, como el de un plan. Va al Screener con esa vista como pestaña activa (`abrirVistaEnScreener` en `pages/index.js`, prop `abrirVista`).
  - Si en el screener hay cambios sin guardar en otra vista, sale la ventana de siempre.
  - Si la vista ya no existe: «⚠ Esa vista del screener ya no existe (se ha borrado).».
- **En el screener**, junto a la papelera de la vista: «💡 <título> ›» o «💡 Tesis (N) ▾» (`TesisEnlace`, el mismo del Builder). Abre la tesis, con la guardia de cambios sin guardar del screener.
  - Una vista sin guardar no tiene tesis.
  - Las tesis se leen (solo lectura) cada vez que se entra en el Screener.
- **Comprobaciones**:
  - `tesis-enlaces.js`: cuentas con vistas, la ficha, lo que se guarda y la lista de elegir.
  - `tesis.js`: el sitio nuevo que cambia de pantalla (20) pasa por la guardia de la tesis.
  - `screener.js` (153): el «💡» de la vista, abrir por id, vista borrada y con cambios sin guardar.

## 14. Colores: estilo Finviz y papel gris, con el botón «☀ Claro / ☾ Oscuro»

Boceto `bocetos/screener-colores.html` (fuera de git). Sergi eligió el 11/11 dos tonos que se alternan: oscuro = «Estilo Finviz» y claro = «Papel gris».
- **`lib/screener/colores.js`**: los dos tonos en un solo sitio (`TEMAS`).
  - Oscuro: los colores medidos en una captura de Finviz (fondo 34,38,47; filas alternas 44,48,59; cabeceras 53,57,69; bordes 76,82,99; texto 243,243,245; símbolos en azul).
  - Claro: papel apagado (fondo 214,210,200; texto 51,48,43), con menos brillo y menos amarillo que el sepia de los libros electrónicos.
  - La pantalla usa variables CSS (`var(--sc-…)`): `B` y `S` con las mismas claves que `lib/builder/estilo.js`. El tono se cambia poniendo las variables en el div de la pantalla (`varsTema`).
- **Fila resaltada**: al pasar el ratón por la tabla se resalta la fila entera, y las filas van alternas (`CSS_TABLA`). La fila del cajón abierto va con el color de selección.
- **Botón** «☀ Claro / ☾ Oscuro» en la barra de arriba de la app, siempre visible, a la izquierda de la estrategia activa (`pages/index.js`, `temaApp`). Se recuerda en el navegador (`app.tema`).
  - De momento SOLO cambia el screener. Llevarlo a toda la app es un trabajo aparte: hay muchos colores fijos repartidos por las pantallas.
- Siguen con los colores de la app: las ventanas (Guardar / Salir sin guardar, Borrar, Guardar como lista), los «?» y el 💡.
- **Comprobación** `screener.js` (159): los dos tonos, las filas, sin los colores fijos de antes y el botón.

## 15. Los filtros ARRIBA, como Finviz

Boceto `bocetos/screener-arriba.html` (decidido por Sergi el 11/11: opción 1 «Rejilla como Finviz», cada filtro con un desplegable de cifras fijas). Sustituye al panel de 440 px de la izquierda; la tabla va debajo, a todo el ancho.
- **Vistas en UNA línea**: pestañas a la izquierda y, a la derecha, ⧉, 🗑, 💡, «☰ Guardar como lista (N)», «Descartar cambios» y «Guardar».
  - El nombre se cambia en la misma pestaña: ✎ o doble clic (Enter o Esc para terminar).
- **Línea de los filtros**: pestañas «Universo y sectores», «1 · Fundamentales», «2 · Técnico» y «Todos», cada una con cuántos hay encendidos (en «Universo y sectores», cuántos sectores se quitan), y su «?».
  - A la derecha: el mercado (SPY frente a su EMA 200; informativo, no es un filtro), los precios con «⟳ Actualizar precios», el embudo «Universo N → 1 · Fundamentales N → 2 · Técnico N» y «Filtros ▲».
  - «Filtros ▲» oculta la rejilla: queda una línea con los encendidos («ROCE ≥ 25 % −13 ✕»; ✕ lo quita) y la tabla sube. Se recuerda en el navegador.
- **Rejilla**: 5 columnas, todas las casillas iguales (nombre a la derecha, desplegable de 148 px, «−N» en rojo). Se rellena columna a columna en el orden del catálogo, así los de un mismo grupo quedan juntos.
  - Pulsar el NOMBRE abre su «?» (no se abre al pasar el ratón). `BuilderAyuda` acepta ahora `contenido`, `estiloBoton` y `soloClic`; sin ellos, el «?» de siempre.
  - El desplegable: «Cualquiera» (apagado), las cifras fijas (`lib/screener/opciones.js`: primero las de su sentido de siempre y unas pocas al revés; las EMA con palabras: «Por encima», «5 % o más por debajo»…) y «Otra cifra…», que abre ≥/≤ y la cifra. Una cifra que no está en la lista sale como «≥ 27 % (tuya)».
  - «Da señal de compra con [estrategia]» (elegir una la enciende; «Cualquiera» la apaga) y «… en las últimas [N velas]».
  - «Todos» enseña arriba el universo y los sectores, y debajo todos los filtros.
- La fecha de las cuentas de la SEC pasa al pie de la tabla.
- No cambia lo que se guarda: una vista sigue siendo `{ on, op, valor }` por filtro (la caja de «Otra cifra…» es de la pantalla). Ninguna cifra cambia.
- **Comprobación** `screener.js` (182): cifras fijas (las de por defecto y las de las vistas de ejemplo están en la lista), «(tuya)», contadores de las pestañas, rejilla de 5 columnas, «Todos», «Universo y sectores», «Otra cifra…», ocultar y quitar, y el nombre con ✎.

## 16. Filtros «Precio frente a la EMA 50» y «… EMA 20»

Pedidos por Sergi el 11/11, en el orden EMA 200, 50, 20 (piso Técnico, grupo «Tendencia y precio»).
- `tecnicoDe` guarda también `ema50` y `ema20` (la misma `media()` del Builder; con menos de 50 o 20 velas, sin dato). `cifrasTecnicas` da `ema50Dist` y `ema20Dist` en %.
- Desplegable con palabras, como la EMA 200: «Por encima», «Por debajo», «5 % o más por encima»…
- **Base**: `sql/screener_tecnico_ema.sql` añade `ema50` y `ema20` a las claves que acepta y guarda `guardar_tecnico_screener` (sin cambiar la tabla ni los permisos; con REVERSIÓN). Comprobado antes que la función de la base era la del archivo.
- Lo guardado antes no tiene esas medias: hasta recalcular, los dos filtros no tienen dato (no pasan). Se recalcula con `node scripts/cargaScreener.js --tecnico` (desde la caché, ~1 min) o con «⟳ Actualizar precios».
- **Comprobaciones**: `screener.js` (EMA 50 = 100 + 10 × 2 ÷ 51; EMA 20 = 100 + 10 × 2 ÷ 21 → +8,96 %; orden; vistas viejas) y `screenerSeguridad.js` (guarda las dos; negativa, rechazada).
- Al pasar el ratón por el NOMBRE de cualquier filtro, el tooltip dice su cifra recomendada («Recomendado: ≥ 25 % (30 % = muy exigente). Pulsa para ver qué es.»; pedido por Sergi el 11/11).

## 17. Desplegable de cifras que se puede editar

Pedido por Sergi el 11/11 (boceto `bocetos/screener-desplegable.html`). Sustituye al `<select>` con «Otra cifra…»: un `<select>` no admite botones dentro, así que es un desplegable propio (`components/ScreenerCifras.js`).
- Al pasar el ratón por una cifra salen ✎ (cambiarla: ≥/≤ y la cifra; Enter guarda, Esc cancela) y la papelera roja (quitarla de la lista). Abajo, «+ Añadir cifra» y «↺ Las de fábrica».
- **La lista se ordena sola** (`ordenaCifras` en `lib/screener/opciones.js`): primero las del sentido de siempre del filtro y luego las del contrario; dentro de cada grupo, de menor a mayor. En las EMA, de más cerca a más lejos de la media («Por encima», «5 % o más por encima»…, «Por debajo», «5 % o más por debajo»…). Ej.: cambiar ROCE 25 → 45 la coloca detrás de 40; añadir 12 la coloca entre 10 y 15.
- **Dónde se guardan**: en tus ajustes (`settings.screenerCifras = { id del filtro: [[op, cifra], …] }`, `saveSettingsRemote`: navegador y tu cuenta, como las comisiones). Valen en todas las vistas. Sin entrada, las de fábrica. Decidido por mí: no hace falta cambiar la base.
- Cambiar con ✎ la cifra que está elegida cambia también el filtro de esa vista. Las demás vistas que usaban la cifra vieja la conservan.
- Una cifra de la vista que no está en tu lista (la quitaste, o la vista es de antes) sale arriba en gris, «≥ 27 % · no está en tu lista», con ＋ para añadirla. Sigue funcionando igual.
- Las EMA siguen con palabras; con las cifras al revés: «Por encima o hasta 5 % por debajo» (≥ −5) y «Por debajo o hasta 5 % por encima» (≤ 5).
- «Da señal de compra… en las últimas N velas» no cambia (sus velas no se editan).
- Lo que se guarda en una vista no cambia (`{ on, op, valor }`). Ninguna cifra cambia.
- **Comprobación** `screener.js` (201): orden, añadir sin repetir, quitar, cambiar (también en las EMA), la lista con tus cifras (las raras se ignoran), «no está en tu lista», y con estado: abrir, ✎ 25 → 45 (se ordena, cambia el filtro y se guarda en tus ajustes), elegir, quitar la elegida, añadir 12 y «Las de fábrica».

## 18. Tooltips del embudo y desplegables en el tono claro

Visto por Sergi el 11/11 en la app.
- **Embudo**: al pasar el ratón por cada número, por qué no se ven los demás.
  - Universo: qué universo está elegido, cuántas empresas tiene y cuántas se quitan por los sectores (p. ej. «… 599 empresas; se quitan 205 de los sectores quitados → quedan 394»).
  - Fundamentales y Técnico: cuántos llegan, cuántos pasan y lo que quita cada filtro encendido de ese piso mirándolo solo a él, como el «−N» (uno puede fallar varios filtros: no suman exactamente). Sin filtros encendidos, lo dice.
- **Desplegables del navegador** («Da señal de compra con…», «… en las últimas N velas»): siguen el tono de la pantalla (`color-scheme` claro u oscuro). Antes, en el tono claro, su lista salía negra.
- **Comprobación** `screener.js` (204).

## 19. Los 11 sectores a la vista y desplegables claros de verdad

Visto por Sergi el 11/11 en V9.1179.
- **Sectores**: en «Universo y sectores» (y en «Todos») salen los 11 sectores, cada uno con cuántas empresas tiene en el universo elegido. Marcados, los que se miran; desmarcados, en gris, los que se quitan (sin tachar: §20). Pulsar uno lo cambia. Lo que se guarda sigue siendo `sectoresFuera` (las vistas no cambian).
  - Tooltip de cada uno: en los 5 que se quitan por defecto, «Recomendado: quitarlo.» y el motivo (`POR_QUE_FUERA` en `lib/screener/sectores.js`); en los demás, «Se mira normalmente.».
  - El «?» de «Sectores» explica las casillas y por qué se recomienda quitar los 5.
- **Desplegables del navegador** («Da señal de compra con…», «… en las últimas N velas»): el arreglo de §18 (`color-scheme`) no bastaba, porque `styles/globals.css` pinta oscuras todas las listas (`select option`). Ahora, dentro del screener, la lista lleva el fondo y el texto del tono (`CSS_TABLA`). El resto de la app no cambia.
- **Comprobación** `screener.js` (207).

## 20. Sectores quitados, solo en gris

Pedido por Sergi el 11/11 al ver V9.1180: los sectores que se quitan salen en gris, sin tachar. Ninguna cifra cambia.
- **Comprobación** `screener.js` (207).

## 21. Pestaña «Custom»: las columnas que eliges

Boceto bocetos/screener-charts-custom.html, opción 1 «casillas por grupos» (decidida por Sergi el 10/11). Encima de la tabla, dos pestañas: **Filtros** (la tabla de siempre, igual) y **Custom**. «Charts» va después.
- **Columnas** (): todos los filtros del catálogo y 9 más que la pantalla ya tenía: sector, precio, capitalización (M $), índice, P/S, crecimiento del beneficio pasado, crecimiento exigido, crecimiento esperado y variación en 3 meses. Ninguna cifra nueva: las mismas de siempre.
- **⚙ Columnas (N)**: ventana con casillas en 7 grupos (Básicos, Rentabilidad, Deuda, Crecimiento, Precio, Tendencia y precio, Tus estrategias), con «Todas», «Ninguna», «Las de los filtros» y «Hecho». Se cierra pulsando fuera o con Esc.
- **En la tabla**: arrastrar una cabecera cambia el orden (se suelta delante de la columna de destino si viene de la derecha y detrás si viene de la izquierda: ocupa su sitio); ✕ quita la columna; pulsar la cabecera ordena. En rojo, como en «Filtros», la cifra de un filtro encendido que no pasa (y el crecimiento exigido mayor que el esperado). Con la columna del crecimiento exigido, la caja «PEG razonable».
- **Se guardan con la vista** (): null = «las de los filtros» (sector, precio y una por filtro encendido; cambian al encender o apagar uno). En cuanto se toca algo en «Custom», la lista queda fija. Las vistas viejas y las nuevas empiezan en null: ninguna sale «con cambios» y la base no cambia. Al pie, «Ahora salen las de los filtros» o «Columnas guardadas con la vista».
- La pestaña elegida (Filtros o Custom) se recuerda en el navegador. El orden y el buscador son los mismos en las dos.
- **Arreglo**: la columna del nombre del sector se llama ahora «sec» (antes «sector», el mismo id que el filtro «Su sector frente al SPY»: con ese filtro encendido, ordenar por él ordenaba por el nombre del sector).
- **Comprobación**  (237): columnas por defecto, limpias, mover y quitar, cifras a mano (PER 40 ÷ PEG 2 = 20 %; 123.456 M $), tabla montada con el rojo, la ventana, ordenar por sector, y con estado: marcar, pulsar fuera, ✕, arrastrar, «Las de los filtros», «Todas», «Ninguna», «Hecho» y «Descartar cambios».

## 22. Pestaña «Charts»: un minigráfico por valor

Boceto bocetos/screener-charts-custom.html (decidido con Sergi el 10/11 y el 11/11). Tercera pestaña de los resultados, junto a «Filtros» y «Custom»; mismo orden y mismo buscador que la tabla.
- **Barra**: «Grandes · 4» / «Pequeños · 6» (por fila), «Velas» / «Línea», «Diario» (6 meses, 126 velas) / «Semanal» (2 años, 104) / «Mensual» (5 años, 60), casillas EMA 200, EMA 50, EMA 20 y volumen, «⚙ Cifras (N)» y «?». De entrada: grandes, velas, semanal, EMA 200 y 50, volumen.
- **Precios**: las velas diarias de la caché (, 5 años: la misma ventana que el técnico;  en ). Cada ficha pide las suyas cuando se ve (IntersectionObserver, 4 a la vez) y se guardan en memoria; tras «Actualizar precios», se piden otra vez.
- **Cálculo** (, puro): semanas de lunes a viernes fechadas en su lunes (), meses fechados en su primera sesión. Las EMA se calculan con las diarias ( del Builder): en una vela semanal o mensual valen lo del último día de esa vela. La EMA 200 del gráfico es la MISMA del filtro. Escala con las velas y las EMA que se ven, con un 4 % de margen; rayas del precio cada 1, 2, 2,5 o 5 × 10^k.
- **Fechas debajo**: los años siempre; en «Grandes», además, los meses (diario) o la inicial del mes cada trimestre (semanal: A, J, O). Se compara la fecha de INICIO de cada vela: la semana del lunes 29/12 es de diciembre y el año nuevo sale en la primera que empieza en enero.
- **Cruz** (como Finviz): al pasar el ratón, raya vertical y horizontal, el precio de esa altura a la derecha, la fecha de la vela abajo («05/01/2026», «sem. 05/01/2026», «ene 2026») y arriba su leyenda: A (apertura), M (máximo), m (mínimo), C (cierre) y las EMA encendidas. En «Grandes», sin ratón, la leyenda es la de la última vela. El último cierre, en azul en el eje.
- **Ficha**: símbolo, nombre, cambio del último día (verde o rojo), el gráfico y debajo las cifras de «⚙ Cifras» (las mismas casillas por grupos que «Custom»; de entrada, las de los filtros encendidos; en rojo, la que no pasa). Los que no pasan, en gris (con «ver también los que no pasan»). Pulsar → el cajón del valor.
- **Se guarda con la vista** (: tam, tipo, marco, ema200, ema50, ema20, vol, cifras). Las vistas viejas, con los de por defecto (ninguna sale «con cambios»; sin cambios en la base).
- Colores de las EMA, la rejilla y la línea, por tono ( en ).
- **Comprobación**  (263): 300 sesiones hechas a mano (cierre 100 y la última 110): EMA 200 = 100 + 10 × 2 ÷ 201 = 100,0995 igual a la del filtro, EMA 50 = 100,39, +10 % en el día; semana del 23/03/2026 (volumen 4 × 1.000 + 3.000 = 7.000); 14 meses; marcas A, J, O, 2026 y la semana del 29/12; escala 98,52 … 111,48 con rayas 100, 105, 110; la cruz (precio 105,0, su fecha, su leyenda); la pestaña con estado (4 pedidas, 3 dibujadas, cambio +10,00 %, diario, pequeños, EMA 20, ⚙ Cifras, cajón y «Descartar cambios»).

## 23. Charts: eje a la izquierda, leyenda en dos líneas y «Actualizar precios»

Pedido por Sergi el 11/11 al ver V9.1183.
- El eje de los precios (rayas, último cierre en azul y precio de la cruz) va a la IZQUIERDA; las velas, de ahí a la derecha.
- En «Grandes», la leyenda va en un hueco de arriba en dos líneas: la fecha y A/M/m/C; debajo, las EMA. Con las tres EMA ya no se monta sobre el precio. En «Pequeños», solo con la cruz.
- Tooltip de «⟳ Actualizar precios» (y su «?»): los precios NO se actualizan solos, solo con el botón; más adelante, con las Alertas, cada día tras el cierre de Nueva York.
- Ninguna cifra cambia. **Comprobación** `screener.js` (264).

## 24. Charts: doble clic para ampliar un gráfico

Pedido por Sergi el 11/11.
- Doble clic en un minigráfico: se abre encima, unas 3 veces más grande (viewBox 760 × 360 dibujado a ~1.150 px: velas y letras 1,5 veces mayores que en «Grandes»), con el mismo marco, medias y volumen, la cruz, las fechas de los meses y las cifras de debajo. Un clic en cualquier sitio o Esc lo cierra. Un valor sin precios no se amplía.
- Un clic sencillo sigue abriendo el detalle del valor, pero espera 250 ms por si llega el segundo clic (el doble clic empieza con un clic).
- Ninguna cifra cambia. **Comprobación** `screener.js` (268).


## 25. Splits de cada valor (paso 1 de «la lista del screener de cada día»)
- POR QUÉ. Los precios de Yahoo están ajustados por todos los splits; las acciones de la SEC (acciones_diluidas) están en las acciones del día en que se presentó su documento. Cada 10-K repite los años anteriores y, si es posterior a un split, ya los trae multiplicados; si no, no. Ejemplo AAPL: 2017 = 5.252 millones (del informe de oct. 2019, antes del 4:1 de ago. 2020), 2018 = 20.000 (del de oct. 2020, después).
- REGLA (lib/screener/splits.js): con precios AJUSTADOS (los de precios_diarios), acciones × los splits POSTERIORES a `presentado` (factorDesde, accionesAjustadas): AAPL 2017 5.252 × 4 = 21.008. Con un precio SIN ajustar de un día (el `precio` de screener_empresas, del día `precio_fecha`), solo los splits entre `presentado` y ese día (factorEntre). Un split del mismo día en que se presentó no cuenta.
- BASE: tabla nueva public.precios_splits (sql/precios_splits.sql, con REVERSIÓN): una fila por símbolo con `splits` = [[fecha, numerador, denominador], …] y `revisado`. Solo lectura con sesión; la escriben los scripts. Cargada el 25/11/2026: 599 empresas, 392 con algún split, 1.537 splits, 168 kB.
- CARGA: `node scripts/cargaScreener.js --splits` (~4 min; admite --solo y --ensayo); la carga semanal entera lo hace también (paso 5). Yahoo, chart v8 con velas mensuales y events=split.
- CIFRAS DE HOY: metricasDe(empresa, cuentas, splits) multiplica las acciones por factorEntre(splits, presentado, precio_fecha); el factor queda en piezas.accionesFactor solo si no es 1. El 25/11 NO CAMBIA NINGUNA (huella de las 599 idéntica): el único caso, SNDK (8:1 del 20/11/2026), tiene su precio guardado del 10/11, antes del split. Sin esto, en la próxima carga SNDK saldría con la capitalización 8 veces más pequeña.
- (ARREGLADO en §26) VISTO Y SIN ARREGLAR (otro tema): algunas empresas presentan acciones en otra escala (en miles o millones): hoy MCD (708 acciones), NVMI (32.800) y VPG (13.431) salen con capitalización y PER casi 0; en años sueltos también NVDA 2008–2009 y GRMN 2011–2016, 2020–2021. Tras el ajuste quedan 207 saltos de año a año de ×1,6 o más (antes 322): los demás son de verdad (salidas a bolsa, fusiones, recompras) o de esa escala.
- Comprobaciones: scripts/comprobaciones/splits.js (en comunes.sh, cifras a mano) y screenerSeguridad.js (5 nuevas, §25).
## 26. Acciones en miles o en millones (antes del paso 2 de «la lista del screener de cada día»)
- POR QUÉ. Algunas empresas declaran a la SEC el número de acciones en miles o en millones (el número de la tabla del informe) aunque la etiqueta XBRL diga «shares». MCD 2021–2025 y su TTM (716,4 en vez de 716,4 millones), NVMI (32.800 en vez de 32,8 millones), VPG (13.431), COP 2010–2019, EG 2010–2019, GRMN 2011–2016 y 2020–2021, NVDA 2008–2009, NTRS 2008 (un millón de veces DE MÁS)… 44 empresas, 101 filas. Con eso la capitalización sale mil o un millón de veces más pequeña y el PER casi 0: la empresa pasa los filtros de «barato» por error.
- REGLA (lib/screener/escala.js, corrigeEscalaAcciones; se aplica al leer la SEC en lib/screener/edgar.js filasDeEmpresa, así que lo guardado ya está bien): para cada fila de acciones, la referencia es beneficio neto ÷ BPA diluido del mismo periodo (MCD 2025: 8.563 M$ ÷ 11,95 $ = 716,6 millones; declara 716,4 → × 1.000.000); sin BPA (TTM, beneficio 0), la mediana de las acciones de la empresa YA revisadas con el BPA. Se corrige solo si la diferencia es de 3 o 6 potencias de 10 (±0,5): ×1.000, ×1.000.000 o al revés. Un split nunca llega (40:1 son 1,6 potencias). Si el BPA no ve salto pero la fila está a más de 2,5 potencias de la mediana (el propio BPA viene mal), manda la mediana. Acciones 0 (CEG, SMR) se dejan: la capitalización no se calcula.
- CARGA: scripts/cargaScreener.js cuenta las filas corregidas («N de acciones pasadas de miles o millones a acciones sueltas: …»). El 26/11 se recargaron las 44 con --solo: 100 filas corregidas (WAT ya llega bien de la SEC). Ya no queda ninguna fila de acciones entre 1 y 100.000.
- CIFRAS QUE CAMBIAN (las del 25/11 → 26/11; el precio también es de la carga nueva): MCD capitalización 0 → 200.803 M$, PER 0,0 → 22,3; NVMI 11 → 9.680 M$, PER 0,0 → 37,3; VPG 1 → 598 M$; WAT 46.324.791 → 45.038 M$ (lo arregló la SEC). Las demás 40, solo por el precio nuevo.
- Los importes (ventas, activos…) NO tienen este problema: los saltos grandes que quedan son de empresas muy pequeñas al principio (CLSK, ONDS…) o de beneficios cercanos a 0 (META 2012).
- Comprobación: scripts/comprobaciones/escala.js (en comunes.sh, cifras a mano con las de MCD, NVMI y NTRS).

## 27. Los 12 meses (TTM) de CADA trimestre (paso 2 de «la lista del screener de cada día»)
- POR QUÉ. Para saber las cifras de una empresa un día del pasado hacen falta sus 12 meses de entonces, no solo los de hoy. Antes se guardaba el TTM SOLO del último trimestre; desde el 26/11/2026, el de cada trimestre presentado en un 10-Q.
- REGLA (lib/screener/edgar.js, doceMesesDe / doceMesesEn): para cada fin de trimestre, la base es el último ejercicio anual que acaba antes. FLUJO = ejercicio de base + lo que va de año − lo mismo del año anterior (sin base a menos de 380 días, sin TTM ese trimestre). SALDO y acciones = los del propio trimestre (no necesitan base reciente). `conocido_desde` de un flujo = el día en que se conocen sus tres piezas (casi siempre, el del 10-Q). Ejemplo a mano (scripts/comprobaciones/ttm.js): ventas 2025 = 120, lo que va de 2026 a septiembre = 100, el mismo tramo de 2025 = 85 → 120 + 100 − 85 = 135; y así cada trimestre (103, 105, 107, 125, 131, 135).
- HOY (la pantalla): metricasDe sigue usando de cada concepto la cifra más reciente (el último TTM si es posterior al último anual). Cambia solo cuando el último trimestre no se podía calcular (le faltaba una pieza): antes se usaba el anual y ahora el trimestre anterior, que es más reciente. Medido el 26/11: en 7 de 80 empresas sueltas cambia alguna cifra por esto, unas 50 de las 599 (p. ej. CLX y FERG pasan de «sin dato» a tener ROCE y PER; NVDA, deuda neta 10.923 → −38.199 M$ con la caja del último trimestre). Caso raro visto: VISN (Vistance) corrigió en 2026 «lo que va de 2025» a 0 (vendió negocios) y su TTM de 2025-09 mezcla cifras corregidas y sin corregir.
- CARGA del 26/11/2026 (entera): 598 empresas, 497.838 filas (132.081 anuales y 365.757 TTM), 101 MB (antes 139.026 y 25 MB). En la misma carga, 320 filas de acciones pasadas de miles o millones a acciones sueltas (§26) en 82 empresas: la SEC también tiene esos saltos en los trimestres.
- Comprobación: scripts/comprobaciones/ttm.js (en comunes.sh, cifras a mano).

## 28. Las cifras del screener en una fecha del pasado (paso 3 de «la lista del screener de cada día»)
- QUÉ (lib/screener/enFecha.js, lógica pura): las cifras de cada empresa como las enseñaría la pantalla un día del pasado, con lo que se sabía ese día. Cuentas: solo las filas con `conocido_desde` ≤ ese día (cuentasEnFecha). Precio: el cierre de ese día de la caché (ajustado por splits; las acciones se pasan a la escala de hoy con todos los splits posteriores a su documento). PEG esperado: no existe en el pasado. Técnico: las velas de los 5 años anteriores hasta ese día (velasHasta, tecnicoDe). P/S del sector: la mediana entre las empresas de ese día. Si la última vela tiene más de 7 días, sin precio (dejó de cotizar).
- FUGA PEQUEÑA (aceptada, decidido con Sergi el 25/11): si un documento posterior corrigió una cifra, se usa la corregida.
- FOTO (para guardar, §29): valoresDe(e) = el valor de cada filtro en el orden de CAMPOS_FOTO (todos menos el PEG esperado y «Da señal de compra con…»), redondeado a 6 cifras significativas; «sd» = sin dato pero pasa (sin deuda a corto, no paga intereses). evaluaFoto(foto, fichas, vista) = evaluaVista de lib/screener/filtros.js con esos valores (universo y sectores de cada empresa de HOY) y dice qué filtros encendidos no se aplican (el PEG esperado).
- COMPROBADO CON LOS DATOS REALES (26/11): la foto del lunes 23/11/2026 (cierre del 20/11), frente a la pantalla con el mismo precio: 581 empresas con los fundamentales idénticos, 15 distintas por un documento de la SEC posterior al 20/11 y 0 sin motivo (node scripts/fotosScreener.js --compara-hoy --ensayo).
- Comprobación: scripts/comprobaciones/en-fecha.js (en comunes.sh, cifras a mano: PER 50 → 25 el día en que se conoce el ejercicio nuevo, split 2:1 con PER igual, mediana del sector 7,5, PEG esperado «no se aplica»).

## 29. Las fotos semanales del screener (paso 4 de «la lista del screener de cada día»)
- BASE: tabla nueva public.screener_fotos (sql/screener_fotos.sql, con REVERSIÓN; aplicada en LOCAL el 26/11/2026 con el OK de Sergi del 25/11). Una fila por LUNES: `cierre` (el último día con mercado antes del lunes, normalmente el viernes), `campos` (CAMPOS_FOTO) y `datos` = { símbolo: [valor de cada filtro] } (§28). Solo lectura con sesión; la escribe el script (postgres). Seguridad: screenerSeguridad.js (7 nuevas, §29).
- SCRIPT: `node scripts/fotosScreener.js` (las que faltan, desde el 03/01/2011; --todas tras cambiar una fórmula; --desde/--hasta; --ensayo; --compara-hoy). Una empresa cada vez (sus cuentas, splits y velas de la caché); después, la mediana del P/S del sector y la fuerza del sector de cada día. HACE FALTA la caché de precios al día antes (node scripts/llenaCachePrecios.js --screener): si no, la empresa sale sin precio esa semana.
- HECHO el 26/11/2026: caché puesta al día (610 símbolos, hasta el 25/11) y 830 fotos (del 03/01/2011 al 23/11/2026) en 155 s; 67 MB de texto, 50 MB en la base. Empresas por foto: 467 en 2011, 515 en 2016, 560 en 2021, 599 hoy (las demás aún no cotizaban o no tenían cuentas).
- CON LAS VISTAS DE SERGI: «Rentabilidad y poca deuda» = 30 en la foto del 23/11 y 30 en la pantalla de hoy; 22 en 2016, 13 en 2021. En 5 años pasan entre 24 y 34 cada semana, 85 distintas en total; en 10 años, 107. Las vistas con el PEG esperado («Crecer a buen precio», «Alerta de precio caro») dejan pasar muchas más en el pasado, porque ese filtro no se aplica allí (se avisa).
- SESGO (dicho a Sergi): el universo son las 599 empresas de HOY (las que desaparecieron no están), con su sector y su pertenencia a índices de hoy.
- CADA SEMANA (pendiente de automatizar con las Alertas): tras la carga semanal, `node scripts/llenaCachePrecios.js --screener` y `node scripts/fotosScreener.js` (solo hace la del lunes nuevo).

## 30. El PEG esperado en el pasado (historial de Yahoo)
- BASE: tabla nueva public.screener_peg (sql/screener_peg.sql, con REVERSIÓN; aplicada en LOCAL el 27/11/2026 con el OK de Sergi del 26/11): una fila por símbolo y fecha con el PEG esperado (trailingPegRatio) de Yahoo. Solo lectura con sesión; la escribe el script (postgres). Seguridad: screenerSeguridad.js (7 nuevas, §30).
- CARGA: la carga semanal pide ahora a Yahoo TODA la serie (desde 2010) y la guarda; `node scripts/cargaScreener.js --peg` hace solo eso (~3 min). La cifra de la pantalla de hoy sigue igual: el último PEG si es de los últimos 40 días. RESCATE HECHO el 27/11/2026: 599 empresas, 498 con algún PEG, 3.965 puntos (376 kB). Yahoo guarda muy poco: un punto en 2015, unas 100 empresas sueltas en 2021–2023 y, desde el 10/06/2024, ~400–450 (para AAPL, 11 puntos, con un hueco del 19/09/2024 al 02/10/2025).
- EN UNA FECHA (lib/screener/enFecha.js): pegEnFecha = el último con fecha ≤ ese cierre y como mucho 400 días antes (PEG_DIAS_MAX; decisión de Sergi del 27/11: con 120 días, el filtro se encendería y apagaría por los huecos). Una empresa sin ninguno no pasa. En las fotos en que MENOS DE LA MITAD de las empresas tienen PEG (MIN_CON_DATO, quitaCamposVacios) no se guarda la columna y el filtro «no se aplica» (si no, entre 2021 y 2023 dejaría fuera a las ~500 sin ninguno). Resultado: el PEG esperado se aplica desde la foto del lunes 17/06/2024 (128 semanas seguidas).
- REPLAY: pages/api/replay-vista.js da también seAplicaDesde (resumenNoSeAplican); la ventana dice «⚠ PEG esperado: solo desde el 17/06/2024 (antes no se aplica)» y la cabecera del Replay lo dice solo mientras el día del Replay es anterior (avisoNoSeAplica de lib/replay/vistaReplay.js).
- CON LAS VISTAS DE SERGI: «Crecer a buen precio» = 57 el 03/01/2022 y 70 el 10/06/2024 (sin PEG) → 6 el 17/06/2024 y el 10/03/2025, 33 el 23/11/2026; «Alerta de precio caro» = 178 → 36, 25 hoy. Fotos rehechas (--todas, 201 s; 51 MB tras VACUUM FULL); --compara-hoy: 584 iguales, 15 por documentos posteriores, 0 sin motivo.
- Ninguna cifra de la pantalla del screener de hoy cambia.

## 31. Fuerza relativa en percentil (asesor de entradas, paso 3)
- DECISIÓN DE SERGI (08/12, opción A): la MISMA fórmula que la condición «Fuerza relativa» del catálogo (lib/fuerzaRelativa.js; la de IBD, la que usan O'Neil y Minervini): rentabilidad ponderada de 12 meses = 0,4 × r(hoy, 3 m) + 0,2 × r(3 m, 6 m) + 0,2 × r(6 m, 9 m) + 0,2 × r(9 m, 12 m), trimestres de 63 sesiones. Aquí se compara con las empresas del screener (las ~599), no con el Nasdaq-100. Los 6 meses del boceto y los 3 meses eran propuestas mías, no de Sergi.
- BASE: sql/screener_tecnico_fr.sql (con REVERSIÓN; aplicada en LOCAL el 08/12 con el OK de Sergi): guardar_tecnico_screener acepta y guarda también cierre6m, cierre9m y cierre12m. Sin tablas ni columnas nuevas; permisos iguales. screenerSeguridad.js: 2 pruebas nuevas.
- CÓDIGO: lib/screener/tecnico.js (tecnicoDe guarda los cierres de 126, 189 y 252 velas antes; cifrasTecnicas da `fr` en %; rentabilidadPonderada; conFuerzaRelativa = el percentil con percentilEn del catálogo entre las empresas con la fecha de precios de la MAYORÍA —con la más reciente, tras abrir unas pocas, solo esas tenían dato—; las de otra fecha, sin dato y su tooltip pide «Actualizar precios»). Lo usan conTecnico (pantalla) y empresasEnFecha. Filtro frPct en lib/screener/filtros.js (piso Técnico, «Tendencia y precio», ≥ 80 por defecto, «Recomendado: ≥ 80»), cifras del desplegable 50/70/80/90/95 (≥) y 30/50 (≤); su columna sale sola en «Custom».
- FOTOS (el pasado): scripts/fotosScreener.js calcula el percentil entre las empresas de cada día; rehechas el 08/12 (832 fotos, 93 MB). Una foto vieja sin el campo dice «no se aplica».
- PUESTA AL DÍA DEL 08/12: llenaCachePrecios --screener (610 símbolos, 0 errores), cargaScreener --tecnico y fotosScreener --todas. Resultado (cierre 07/12/2026): 591 de 599 con percentil (sin 12 meses: VYLR, FDXF, HONA, MDA, SPCX; otra fecha: AES, TECH, ROKU); 118 con 80 o más; arriba MRNA 99,9, MXL 99,7, SNDK 99,6. AAPL 70,8, NVDA 7,0. La rentabilidad ponderada coincide al dígito con la del catálogo (AAPL 6,9010 %, NVDA −12,4050 %, MRNA 93,4284 %, SEZL 28,5305 %).
- OJO para la pestaña «Oportunidades»: varios ejemplos de Sergi (VCEL, HTHT, USFD, ONC) NO están en el screener (no son del S&P 500 ni del Nasdaq-100 ni de sus listas).
- Comprobación: scripts/comprobaciones/screener-fuerza.js (en comunes.sh): cierres y ponderada a mano (6,2 %), igual que el catálogo; percentiles 12,5/37,5/62,5/87,5; fecha de la mayoría; filtro en una vista; foto vieja «no se aplica».
## 32. Pestaña «Oportunidades»: el cálculo (asesor de entradas, paso 4, parte 1)
- Boceto aceptado: bocetos/asesor-entradas.html y bocetos/asesor-setups.html. DECISIÓN DE SERGI (08/12, opción A): los valores son los de la VISTA del screener que tenga abierta; los que quiera vigilar fuera del S&P 500 y del Nasdaq-100, los añade a una lista de la Watchlist. Decidido por mí: los que pasan TODOS los filtros de la vista (también los técnicos), y «A punto» = formada al cierre de la última vela.
- CÓDIGO (sin pantalla todavía): lib/screener/oportunidades.js: oportunidadesDe(velas) mira la última vela cerrada con los tres setups del catálogo y sus números por defecto: «A punto (pon la orden)» = base ajustada o taza con asa FORMADAS (orden en el techo, stop en el suelo); «Han roto hoy» = rompe la base o el asa (entrada = techo o la apertura si abre por encima) o salta un pivote episódico (entrada = cierre, stop = mínimo). Cada fila con entrada, stop, riesgo y lo que hace falta para dibujarla (caja o asa con sus fechas; borde y fondo de la taza). ordenaOportunidades: fuerza relativa en percentil de mayor a menor y luego el menor riesgo.
- QUITADOS: riesgo de menos del 3 % → la fila sale marcada `quitado: 'riesgo'` (casi siempre una OPA: precio quieto junto al de la oferta). No se borra: la pantalla la enseñará aparte, con su motivo y un «?» (lo pidió Sergi: que se vea qué se quita y por qué).
- RUTA: pages/api/screener-oportunidades.js, POST { simbolos } de 1 a 10, velas por velasCerradasDe (el mismo camino que «Actualizar precios» y «Da señal de compra con…»). No guarda nada.
- Comprobación: scripts/comprobaciones/oportunidades.js (en comunes.sh). A mano: caja de 10 velas 100–108 → «A punto», orden 108, stop 100, riesgo 7,41 %; al día siguiente rompe con entrada 108; abriendo a 109, riesgo 8,26 % → nada; OPA (caja 49,60–50,00) riesgo 0,8 % → quitada; orden por fuerza y riesgo; la ruta con un lector de velas falso. Con precios reales, cortando en esa fecha: base VCEL 24/11 (entrada 60,09: abrió por encima de la orden de 59,75), HTHT 06/11, USFD 27/11 y ONC 27/11, cada una el día antes en «A punto» con la misma caja; taza HTHT 05/11 y USFD 04/11; pivote HAS 20/10 y VCEL 05/11; HTHT 16/11 no sale (segunda ruptura en menos de 10 velas).
- Ninguna cifra cambia (nada lo usa todavía).
## 33. Pestaña «Oportunidades»: la pantalla (asesor de entradas, paso 4, parte 2)
- Cuarta pestaña de los resultados, junto a Filtros, Custom y Charts (components/ScreenerOportunidades.js; ScreenerPanel solo la engancha: pideOportunidadesDeVerdad, oporCache, la pestaña, su «?» y su nota). Valores: los que pasan TODOS los filtros de la vista (y el buscador). Se calcula sola al abrir la pestaña (tandas de 10, dos a la vez, «Parar» / «Seguir»); lo calculado se queda en memoria al cambiar de pestaña y se vacía tras «Actualizar precios».
- Dos tablas: «Han roto hoy» y «A punto: pon la orden para mañana», con Valor, Setup (punto de color), Fuerza rel. (percentil), Entrada u Orden de compra, Stop (rojo), Riesgo, Detalle (caja/asa/taza, hueco, volumen) y Sector; ordenadas por fuerza relativa y luego riesgo. Arriba: «Mirados N valores · última vela del …» y «N sin precios» (tooltip con el motivo); la pastilla «Sin validar» se quitó en §34. Debajo, PEDIDO POR SERGI: «N quitados por riesgo de menos del 3 % (posible OPA) ▸», plegado, que enseña cada quitado con su riesgo y su motivo, con un «?» y ejemplo. Pulsar una fila abre el cajón del valor (la ficha emergente es la parte 3).
- Decidido por mí al verlo con datos reales (08/12): si un setup ROMPE hoy, ese mismo setup no sale además «A punto» (VRSK salía dos veces: la vela de la ruptura formaba un asa nueva).
- COMPROBADO EN LA APP (08/12, vista «Rentabilidad y poca deuda», cierre del 07/12/2026): 30 valores mirados; «Han roto hoy»: VRSK, taza con asa, entrada 206,66, stop 196,48, riesgo 4,9 %; «A punto»: LLY (base, 1.438,34 / 1.341,46), COST (taza y base), CL, VRSK (base), PAYX; 0 quitados.
- Comprobación: scripts/comprobaciones/oportunidades-pantalla.js (en comunes.sh): textos de «Detalle», las listas, la pestaña sin montar y montada con una petición falsa (solo se piden los que pasan; orden por riesgo; cifras; quitados plegados y con motivo; el cajón; no se pide otra vez). oportunidades.js añade la taza que rompe y no sale también «A punto».
## 34. Pestaña «Oportunidades»: vista previa y ficha (asesor de entradas, paso 4, parte 3)
- DECISIÓN DE SERGI (08/12): la prueba contra el azar es de las ESTRATEGIAS (entrada y salida); un setup solo dice cuándo entrar y se prueba cuando se use en una estrategia (paso 2). Fuera la pastilla «Sin validar» y fuera del plan del asesor el paso «validar cada setup». Pidió además la BANDERA BAJISTA (para el Replay y para poder ponerse corto; en Oportunidades, en una lista aparte «Para cortos», plegada).
- VISTA PREVIA: al pasar el ratón por una fila, un gráfico diario pequeño que sigue al ratón, con las anotaciones de la app. FICHA: al pulsar una fila (o un quitado): cabecera (símbolo, nombre, sector, capitalización, último cierre, setup), PUNTUACIONES (lib/screener/puntuaciones.js; Posición = Calidad, Crecimiento y Momento; Entrada = Ruptura, Riesgo y Momento; cada pastilla con su cuenta en el tooltip y un «?»), orden/entrada, stop y riesgo, botones «Abrir en el gráfico ↗», «🔔 Alerta en la entrada» (alerta «Toca el precio», una vez, con la nota del setup y el stop: lib/alertas) y «＋ Watchlist» (anadirAWatchlist de lib/screener/lista.js: grupo «Screener», no toca si ya está), «Ver sus cifras ›» (el cajón de siempre), el gráfico ANOTADO (Grafico de components/ScreenerCharts.js con las props nuevas `medida` y `anota`: la caja o el asa, la «U» de la taza y las rayas de entrada y stop; velas diarias desde 25 antes de la taza o la caja, de 126 a 260), cinco comprobaciones (fundamentales sólidos, líder, cerca de máximos, mercado a favor, bajo riesgo) y «Por qué sale» con la cuenta del riesgo. Esc o ✕ cierran.
- PUNTUACIONES (rectas entre dos cifras; media de las que tienen dato): ROCE 0–30 %, ROE 0–25 %, cobertura ×1–×10 (sin intereses = 100), deuda (neta ≤ 0 = 100; deuda ÷ patrimonio 2–0); ventas 5 años 0–+100 %, crecimiento esperado 0–25 %; Momento = percentil; Ruptura: distancia al máximo 25–0 %, volumen ×0,5–×2,5; Riesgo 100 − 9 × (riesgo % − 2). Sin el gráfico de «Charts» cambia nada (sin `anota`, igual).
- COMPROBADO EN LA APP (08/12, «Rentabilidad y poca deuda»): vista previa de LLY con su caja y las rayas Orden 1438,34 / Stop 1341,46; ficha de COST (taza): Calidad 97 ((86 + 100 + 100 + 100) ÷ 4), Crecimiento 55, Momento 79, Posición 77; Ruptura 51, Riesgo 56, Entrada 62; «U» desde 1.096,50 hasta 883,10 y asa de 20 velas 1.045,73–1.123,67. No se pulsaron los botones que guardan.
- Comprobación: oportunidades-pantalla.js (30): puntuaciones a mano, anotaciones, «Por qué sale», velas de la ficha, anadirAWatchlist con un fetch falso, vista previa, ficha, los tres botones y «Ver sus cifras ›».
## 35. Pestaña «Oportunidades»: el volumen (asesor de entradas)
- PEDIDO POR SERGI (08/12): valorar la calidad del patrón también por su volumen, como los profesionales. Cada fila lleva vol = { ruptura, sequia, ud } (lib/screener/oportunidades.js volumenDe): ruptura = volumen del día ÷ media de las 50 sesiones anteriores (solo en «Han roto hoy»); sequía = volumen medio de la caja (o del asa) ÷ media de las 50 sesiones anteriores a la caja (menos de 1 = se ha secado; base y taza); U/D = volumen de los días que suben ÷ el de los que bajan en las 50 sesiones hasta hoy.
- PANTALLA: columna «Volumen» («×1,8» en las rupturas, «caja ×0,7» a punto; verde si acompaña —ruptura ≥ ×1,5, caja < ×1—, rojo si no —ruptura < ×1, caja > ×1,2—; tooltip con las tres cifras) y casilla «solo con volumen ≥ ×1,5» en «Han roto hoy» (se recuerda en el navegador; dice cuántas oculta), con «?» y ejemplo. El volumen ya no va en «Detalle».
- PUNTUACIONES: pastilla nueva «Volumen» (media de: ruptura ×1 → 0, ×2 → 100; sequía ×1,2 → 0, ×0,6 → 100; U/D ×0,8 → 0, ×1,5 → 100). «Ruptura» pasa a medir solo la cercanía al máximo de 52 semanas (antes juntaba el volumen del último día: no se cuenta dos veces). ENTRADA = media de Ruptura, Volumen, Riesgo y Momento. Comprobación nueva en la ficha: «Rompe con volumen (×1,5 o más)» o «Volumen seco en la caja».
- Límite (dicho a Sergi): en «A punto» aún no hay volumen de ruptura; con la orden puesta, entras sin saberlo y lo ves al cierre.
- Comprobación: oportunidades.js (ruptura ×1,8, caja ×0,6, U/D 2 a mano) y oportunidades-pantalla.js (33: puntuaciones a mano con Volumen 50 y Entrada 68, la columna, la casilla, 8 pastillas y 6 comprobaciones).

## 36. Pestaña «Oportunidades»: vista en miniaturas
- PEDIDO POR SERGI (08/12): además de la lista, ver todas las figuras de golpe, como «Charts» pero con los patrones dibujados. Botones «Lista / Miniaturas» en la línea de estado de la pestaña (se recuerda en el navegador, screener.oporModo).
- Miniaturas: rejilla de 4 por fila (el tamaño de «Grandes» de «Charts»), una por oportunidad, en las mismas dos listas y el mismo orden (y la casilla del volumen también vale). Cada una: valor, setup, riesgo y volumen arriba; el gráfico diario con la caja, el asa, la «U» de la taza y las rayas de orden y stop; debajo orden (o entrada), stop y fuerza relativa. Pulsar = la ficha. Las velas se piden como mucho 4 a la vez (como «Charts») y se guardan en memoria.
- Comprobación: oportunidades-pantalla.js (38: empieza en «Lista», las dos rejillas con su orden, el patrón dibujado, la ficha al pulsar y vuelta a «Lista»).

## 37. Pestaña «Oportunidades»: la galería de setups
- Tercer botón «📚 Galería» junto a «Lista / Miniaturas» (se recuerda con los otros en screener.oporModo; mientras está abierta no se calculan las listas). Boceto bocetos/galeria-setups.html, aceptado por Sergi el 09/12.
- A la izquierda, los 3 patrones que busca la app (con su minigráfico) y, en gris, los 9 que llegarán. A la derecha: qué es, el selector de ejemplo («📖 De libro» y los casos reales de las capturas de Sergi, ✓ si debe salir y ✕ si no), «✓ Debe salir / ✕ No debe salir», «La víspera (a punto) / El día que rompe», «Ver también lo que pasó después», el gráfico anotado de la ficha y tres recuadros: por qué sale (o por qué no), entrada y stop con su cuenta, volumen.
- La galería NO dibuja a mano: pregunta a la regla de la app (lib/screener/galeria.js loQueVeLaRegla → oportunidadesDe) y dice en verde si la regla acierta con el ejemplo o en rojo si no.
- Velas de libro: inventadas y siempre las mismas (semilla fija), con altibajos como un valor real (puente browniano entre puntos fijos, 1,4–1,7 % de movimiento diario). Base: caja de 25 velas, rompe con hueco; taza: cae un 29 %, asa de 20 velas; pivote: hueco del 4,5 % con volumen ×3,6. Los «no»: caja más ancha del 8 %, taza que cae más del 45 %, pivote con volumen ×1,4.
- Antes (09/12) se probó endurecer las reglas por lo visto con unas primeras velas inventadas (base de 15 velas como poco; asa desde lo más alto del lado derecho): con precios reales quitaba los casos de las capturas (VCEL, HTHT, ONC; las tazas de HTHT y USFD). Las reglas se quedan como estaban: el fallo era de esas velas, demasiado tranquilas.
- Comprobación scripts/comprobaciones/galeria-setups.js (74): los ejemplos de libro el día que toca y los «no» que no salen, los casos reales en su día y la pantalla con cada ejemplo.

## 38. Bandera alcista (09/12)
- Cuarto patrón de «Oportunidades» y de la galería, y condición del catálogo «Bandera alcista» (grupo «Rupturas»; lib/condiciones/bandera.js, con la regla entera y un ejemplo numérico en su cabecera). Afinada con Sergi el 09/12 con sus capturas (bocetos/capturas-patrones/) y tres rondas de candidatas reales: le faltaba un canal claro y las líneas tenían que apoyarse en las mechas.
- Regla: mástil de al menos un 20 % en 15 velas o menos; bandera de 7 a 20 velas tras el pico, que devuelve como mucho la mitad del mástil; las dos líneas del canal APOYADAS EN LAS MECHAS (la de arriba sale del pico y pasa por otro máximo sin que ninguna mecha la cruce, margen 0,5 %; la de abajo une dos mínimos sin mechas por debajo; las más ceñidas); la de arriba plana o hacia abajo, la de abajo no se abre (paralelas = bandera, juntándose = banderín); canal de como mucho la mitad del mástil, velas ceñidas y al menos 2 toques arriba y 2 abajo; cierre sobre su EMA 50. «A punto»: orden en la línea de arriba llevada a mañana. «Han roto hoy»: el máximo supera la línea; entrada la línea (o la apertura), stop el mínimo de la bandera, riesgo ≤ 8 %, la primera en 10 velas. Esta regla de líneas será la de todos los patrones con líneas (directrices, cuña, triángulo).
- En el último año, 277 rupturas en 226 valores de los 599. MEDIDO (09/12, sin comisiones, stop en el mínimo de la bandera, objetivo la altura del mástil, 20 velas como mucho; 1.652 banderas desde 2016): ganan el 35 % y de media +0,05 R, frente a +0,23 R de entradas al azar con el mismo riesgo y objetivo; con volumen ≥ ×1,5 al romper, +0,37 R (133). La bandera sola no da ventaja: se juzgará dentro de una estrategia con la prueba contra el azar.
- En la pantalla: color verde azulado, columna «Detalle» con «bandera de N velas · mástil +X %», gráfico con el mástil (amarillo) y las dos líneas (60 velas como poco, para que la bandera no quede aplastada), «Por qué sale» con el objetivo de referencia. En la galería: ejemplo de libro (mástil de 77 a 100 y bandera de 10 velas dibujada vela a vela, con los toques justo en las líneas; el «no» devuelve más de la mitad del mástil) y el caso real RCL 16/10/2026 (el primero que Sergi dio por bueno).
- Comprobación scripts/comprobaciones/bandera.js: cuentas a mano (rompe en la vela 79 con entrada 97,30, stop 92,60 y riesgo 4,83 %; formada la víspera; parámetros; hueco; tocar justo la línea no es romper; volumen), la fila de «Oportunidades», la ficha del catálogo y RCL. galeria-setups.js cuenta ya 4 patrones y 8 «llegará».

## 39. Filtros de cada patrón en «Oportunidades» (09/12)
- Pedido por Sergi: que «Oportunidades» enseñe solo los mejores patrones, no todos. Boceto bocetos/oportunidades-filtros.html; eligió la opción A con todas las recomendaciones.
- Encima de las listas, una fila con los cuatro patrones: cada uno dice cuántos pasan sus filtros («Bandera alcista 3 de 4») y lleva su botón ⚙ (con el número de filtros encendidos). Al pulsarlo se abre su panel con seis filtros, cada uno con su «?» y un ejemplo:
  - volumen el día de la ruptura, al menos ×N (a los «A punto» no se les aplica: aún no han roto);
  - volumen seco dentro de la caja, el asa o la bandera, como mucho ×N;
  - mercado a favor (SPY sobre su EMA 200);
  - fuerza relativa, al menos N;
  - riesgo entre X % e Y %;
  - a menos de N % del máximo de 52 semanas.
- El pivote no tiene los dos de volumen (su regla ya exige ×2,5). «Cargar los recomendados»: volumen ×1,5 (no en el pivote), mercado a favor y fuerza relativa ≥ 70. «Ninguno»: todo apagado.
- Se guardan con la VISTA (vista.oportunidades; null = todo apagado y con las cifras de por defecto, así las vistas viejas no salen «con cambios»). Un dato que falta no pasa.
- Lo que no pasa va a «quitados» (plegado), con el recuento por motivo («3 quitados · 1 posible OPA · 2 sin volumen al romper») y, por valor, cada motivo con su cifra («volumen al romper ×1,2 (pides ×1,5 o más)»). Las miniaturas usan los mismos filtros; la galería no.
- Fuera la casilla «solo con volumen ≥ ×1,5» (§36): si estaba marcada en el navegador, la primera vez se convierte en ese filtro en la base, la taza y la bandera.
- Lógica en lib/screener/oportunidades.js (motivosFiltro, normalizaFiltrosOpor, recomendadosOpor); pantalla en components/ScreenerOportunidades.js (FiltrosPatrones). Comprobaciones: oportunidades.js (a mano: base que rompe con ×1,2, riesgo 7,4 %, SPY 2 % bajo su EMA 200, fuerza 65, a un 12 % del máximo → 5 motivos; el volumen seco 0,8 pasa) y oportunidades-pantalla.js (⚙, panel, cuentas «2 de 3» → «1 de 3», quitados, recomendados, «Ninguno», pivote con 4 filtros).

## 40. Filtro «Aguanta la corrección» (10/12)
- Pedido por Sergi (ver qué valores caen menos que el mercado en una corrección). Piso Técnico, grupo «Tendencia y precio», en puntos, ≥ 0 por defecto («Recomendado: ≥ 0 puntos · ≥ 5 para los que de verdad aguantan»).
- CÁLCULO (lib/screener/tecnico.js): el último máximo del mercado = el día del CIERRE más alto del SPY en las últimas 252 velas (picoMercado; con empate, el más reciente). Caída del SPY = cierre de hoy ÷ ese cierre − 1; caída del valor = su cierre de hoy ÷ su cierre de ESE día − 1; aguanta = caída del valor − caída del SPY (aguantaDe). Ejemplo: SPY 600 → 552 (−8 %), valor 50 → 49 (−2 %): −2 − (−8) = +6 puntos.
- SEGUNDA CASILLA (pedida por Sergi: que se pueda cambiar): «… si el SPY cae al menos [3] %». Si el SPY cae menos, el mercado no está en corrección y el filtro no deja pasar a ninguno (con el SPY en máximos todos darían ≈ 0). Se guarda con la VISTA (filtros.aguanta.minCaida; las vistas viejas, 3; vacía o negativa, 3). Campo genérico «extra» del catálogo (lib/screener/filtros.js) que vista.js y ScreenerPanel entienden; pasaCon recibe ahora también la empresa. La línea de filtros encendidos dice «(si el SPY cae ≥ 3 %)».
- BASE: sql/screener_tecnico_aguanta.sql (con REVERSIÓN; aplicada en LOCAL el 10/12 con el OK de Sergi): guardar_tecnico_screener acepta y guarda refFecha (el día del máximo del SPY) y cierreRef (el cierre de la empresa ese día). Sin tablas ni columnas nuevas; permisos iguales. screenerSeguridad.js: 4 pruebas nuevas.
- QUIÉN LO CALCULA: «Actualizar precios» (/api/screener-tecnico: lee una vez las velas del SPY por llamada y pasa fechaRef a tecnicoDe; al SPY le añade su «pico») y «node scripts/cargaScreener.js --tecnico» (las velas del SPY de la caché). La pantalla (leerReferencias) calcula el pico del SPY con sus velas. Solo hay cifra si la empresa y el SPY tienen precios del MISMO día y la empresa se midió desde el MISMO máximo del SPY (si el SPY marca otro, hay que actualizar precios); si no, el tooltip pide «Actualizar precios».
- Solo HOY: no va en las fotos del pasado (NO_EN_FOTO de lib/screener/enFecha.js): en el Replay y en un plan con vista, «no se aplica».
- §379 (pedido por Sergi): el desplegable con palabras («Mejor que el SPY», «5 puntos o más mejor que el SPY», «Mejor, o hasta 5 puntos peor», «Peor que el SPY»…), no «≥ −5 puntos».
- Idea apuntada para después (ADCD): «sin un mínimo más bajo mientras el mercado sí lo hacía».
- §381 (11/12, visto por Sergi: vista «Aguanta caída» con 0 valores, «−598»): la caché del SPY ya tenía la vela del 10/12 (la trae cualquier gráfico o el comprobador de alertas) y el técnico de las empresas era del 09/12 → fechas distintas → todas «sin dato». Arreglo: leerReferencias guarda en el SPY su técnico de cada una de sus 30 velas anteriores (spy.hasta, tecnicoHasta) y aguantaDe usa el del día de la empresa. Con precios reales (SPY hasta el 10/12, empresas hasta el 09/12): antes sin dato; ahora AAPL +12,56, KO +18,48, MSFT −6,52, NVDA −37,51 (SPY −6,97 %), igual que con el SPY cortado a mano el 09/12. Una empresa con precios de hace más de 30 velas sigue sin dato.
- Comprobación: scripts/comprobaciones/screener-aguanta.js (en comunes.sh): máximo del SPY (empate, más de 252 velas), cierre del día, +6 / −2 puntos, sin dato en 4 casos, filtro con 3 % / 8 % / 10 % / 0 %, vista guardada, fotos.

## 41. «Rompe el retroceso», 5.º patrón de «Oportunidades» (11/12)
- Ver docs/builder.md §382. La señal es la vela verde que cierra sobre la línea de los máximos más bajos de un retroceso de una tendencia alcista; «A punto» mientras la orden (en su máximo, viva 5 velas) espera; «Han roto hoy» el día que salta. Stop en el mínimo de la vela de la señal. Sin regla de «posible OPA» y sin filtro «volumen seco dentro».

## 10. Comprobación

`scripts/comprobaciones/screener.js` (en `comunes.sh`) usa empresas inventadas y cuentas hechas a mano. Cubre:
- Ventas corregidas en un documento posterior.
- Cambio de partida.
- TTM = 120 + 100 − 85 = 135.
- Una empresa inventada con todas sus cifras hechas a mano (ROCE 25 %, PER 33,33, PEG pasado 2,24…), sin intereses, con cuentas en euros y con patrimonio negativo.
- Las medianas por sector.
- Filtros y vistas: universo, sectores quitados, «−N», ≤ y ≥, apagado, «no paga intereses», vistas viejas completadas y las 3 de ejemplo.
- La pantalla montada (renderToString): embudo, tabla, «−N», orden con los sin dato al final, buscador con ✕, pestaña Técnico y «Cargando…».
- Vistas guardadas: cambios (●), ventanas de salir y de borrar, las 3 de ejemplo la primera vez, cambiar y borrar por id. Con estado (DOM mínimo): cambiar el nombre, ir a otra pestaña (Cancelar / Salir sin guardar), nueva vista, descartar, apagar un filtro y descartar (78 en total).
- «Guardar como lista»: nombre propuesto, usuario del token, valores ya en la Watchlist frente a nuevos, nombre repetido, borrado si falla a mitad, sin sesión. El cajón: «crecimiento exigido» 40 ÷ 2 = 20 % frente a 12 %, la cuenta del ROCE, y abrir y cerrar con estado (93 en total).
- V9.1167, con las cifras de la captura de Sergi:
  - ROE de AAPL 117,9 − 156,1 = −38,2 pt; el de AAOI, negativo, no cuenta.
  - Caja / deuda: 56.722 ÷ 11.903 = 4,77 (AAPL) y 218 ÷ 338 = 0,64 (FICO); sin deuda a corto, la mejor.
  - P/S frente al sector: +71,3 %, +4,7 % y −5,1 %.
  - Además: los tooltips, los 14 «Recomendado», una vista vieja completada, el crecimiento exigido apagado y encendido (en rojo 20 % > 12 %) y el panel oculto (112 en total).
- Parte 2 · Técnico, con 300 velas hechas a mano:
  - EMA 200 = 100 + 10 × 2 ÷ 201 = 100,0995, y el precio frente a ella, +9,89 %.
  - Máximo 130 → 15,38 %; volumen relativo 3; 3 meses +10 %; con 150 velas, sin EMA ni máximo.
  - Sector: XLK +8 − SPY +5 = +3, y sin dato con fechas distintas o con «Otros».
  - Filtro de la EMA 200 y «−3»; línea del mercado (+5,0 %); celdas +5,0 y −5,0; el cajón.
  - «Actualizar precios» con una descarga falsa: 16 símbolos en 2 tandas, SPY primero, «✓ Hecho · 1 sin precios», y el mercado y el embudo cambian (133 en total).
- Balance anual que no tapa el 10-Q.
- El universo y los tramos SIC.
- La tabla de Wikipedia, y que esté vacía si cambia la página.

## 42. «Da señal de compra con…» con velas semanales (15/12)
Entran también las estrategias semanales. Debajo de «… en las últimas», «… con velas»: la fila del gráfico (★ = las de la estrategia; ámbar = otras). Con semanales se calcula con semanas ya cerradas (hechas con las diarias) y «hace N velas» cuenta semanas. Se guarda con la vista (filtros.senal.velas; null = las de la estrategia). La estrategia se elige con buscador. Detalle en docs/builder.md §399.

## 43. «Triángulo o cuña alcista», 6.º patrón de «Oportunidades» (16/12)
Regla, casos y decisiones de Sergi en docs/builder.md §404. «A punto»: la vela cerró sobre la línea de arriba y la orden (en su máximo, bajando con cada vela de máximo más bajo) sigue viva; «Han roto hoy»: ha saltado. No se quita por riesgo bajo («posible OPA»).

## 44. «Cambio de estructura alcista», 7.º patrón de «Oportunidades» (16/12)
Regla, casos y decisiones de Sergi en docs/builder.md §406. «A punto»: la vela cerró sobre el último máximo más bajo y la orden (en su máximo, bajando con cada vela de máximo más bajo) sigue viva; «Han roto hoy»: ha saltado.

## 45. «Base plana larga», 8.º patrón de «Oportunidades» (18/12)
Regla, casos y decisiones de Sergi en docs/builder.md §407. «A punto»: la vela cerró sobre el techo de la base y la orden (en su máximo, bajando con cada vela de máximo más bajo) sigue viva; «Han roto hoy»: ha saltado. La caja es la base entera (con su «volumen seco dentro»). No se quita por riesgo bajo («posible OPA»).

## 46. «VCP», 9.º patrón de «Oportunidades» (18/12)
Regla, casos y decisiones de Sergi en docs/builder.md §409. «A punto»: la vela cerró sobre el pivote con volumen y la orden (en su máximo, bajando con cada vela de máximo más bajo) sigue viva; «Han roto hoy»: ha saltado. Se dibuja el zigzag de las contracciones con su % y el pivote. No se quita por riesgo bajo («posible OPA»). En la galería, los casos antiguos cargan sus propias velas.

## 47. El screener se pone al día solo (23/12)
La tarea de Windows «TradingSimulator - screener» (`scripts/screener/instalaTarea.ps1`; al iniciar sesión, 10 minutos después, y cada hora) lanza `scripts/screener/puestaAlDia.js` sin ventana. Si no toca nada, o si la base está apagada, termina en un segundo.

- **Cuándo** (`lib/screener/puestaAlDia.js`, puro). Cuentas de la SEC, sectores, PEG y splits: una vez por semana, la primera vez que se pueda desde el lunes (~16 min). Precios y piso técnico: una vez por sesión de Nueva York (~1 min); la caché no guarda la vela del día en curso (UTC), así que la de un martes entra desde el miércoles de madrugada. Fotos semanales: detrás, las que falten, y solo con las cuentas de esa semana ya cargadas.
- **Con los mismos scripts que a mano:** `cargaScreener.js` → `llenaCachePrecios.js --screener --reciente --hasta-sesion F` → `cargaScreener.js --tecnico` → `fotosScreener.js`.
- **`--reciente`** (nuevo): pide unos 40 días en vez de 20 años y decide como la app (`decideActualizacion`): si lo guardado coincide, añade lo nuevo; si no (split o corrección), pide toda la historia desde la primera vela guardada y la sustituye, con la protección de siempre (`revisaHistoria`). 610 valores en unos 30 s con pausa de 200 ms (antes, ~15 min).
- **Se da por hecho si lo confirma la base** (al menos el 95 % de las empresas), no por lo que diga el script. Yahoo a veces tarda en dar la última vela de unos cuantos valores: con la mayoría se calcula el piso técnico y se vuelve a intentar a la hora siguiente. Como mucho 3 intentos al día por paso.
- **PEG esperado:** el 23/12 Yahoo devolvía la serie vacía para todas (sin error) y la carga dejó a cero la vista «Crecer a buen precio». Ahora lo de hoy sale del historial guardado (`screener_peg`) con la misma regla de 40 días; si las primeras 15 empresas no traen ninguno, no se pregunta por las demás, y se vuelve a probar cada día. La pantalla avisa si el más reciente pasa de 21 días o no hay ninguno. El `pegRatio` de quoteSummary NO sirve de recambio: es otra cuenta (MDLZ 0,97 → 104).
- **Registro y estado:** Documentos\TradingSimulator_screener (`_registro.txt`, `_estado.json`).
- **En la pantalla:** junto a «Precios», ⚠ en amarillo si los precios pasan de 5 días o las cuentas de 10. «⟳ Actualizar precios» sigue igual; su ayuda dice que no suele hacer falta.
- **Comprobación:** `puesta-al-dia.js`.

## 48. Ventas completas (24/12)
Aplicado con el OK de Sergi tras ver el antes y el después. El lector prefería los contratos con clientes (`RevenueFromContractWithCustomerExcludingAssessedTax`) al total (`Revenues`): faltaban alquileres, intereses, primas de seguros o coberturas (ADM, 12 meses: 25.208 → 84.062 M$; United Rentals: 3.983 → 17.496).

- **Regla** (`lib/screener/edgar.js`, `mayor`): de las partidas que pueden ser el total, la MÁS GRANDE de cada ejercicio: contratos, Revenues, SalesRevenueNet, neto de intereses, reguladas y no reguladas, alquileres y, en bancos, margen de intereses + resto de ingresos (mismo documento y periodo).
- **12 meses:** con la misma partida que el ejercicio de base; si no, se sumarían cosas distintas.
- **Cifra mal declarada** (IONQ 2022: 1.235 M$ entre 2 y 22): si pasa de 10 veces las dos de al lado, vale la de antes.
- **Efecto medido:** cambian las ventas de 75 empresas; las 6 vistas de Sergi dan hoy las mismas empresas. En las fotos semanales solo cambia «Crecer a buen precio» (ventas a 5 años): media 44,5 → 44,3 empresas.
- Comprobación: `screener.js`.

## Filtros técnicos «diarios», la fila de tu estrategia y el aviso de Charts (docs/builder.md §487)

- Los nombres dicen que son diarios: «Precio frente a la EMA 200 diaria» (y 50, 20) y «Volumen de hoy frente a lo normal (diario)» (en las columnas sigue
  «Volumen relativo»). Encima de la rejilla: «Técnico · con velas diarias, al cierre del…».
- El filtro «Da señal de compra con» va en una fila propia, debajo de la rejilla. «En las últimas» y «con velas» solo salen con una estrategia elegida.
- Charts semanal o mensual avisa: las EMA que se ven son de días, las mismas que usan los filtros.
