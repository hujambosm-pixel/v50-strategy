#!/usr/bin/env bash
# scripts/comprobaciones/comunes.sh — las comprobaciones comunes de cada commit (docs/builder.md, §22): guardián, build, batería
# V9.949 (52 + 44) byte a byte, huellas de las pruebas del
# editor; las pruebas sintéticas del motor (sinteticas.js, V9.1079); la pieza «estrategia» de los planes (planes-estrategia.js, §47); la pantalla del paso 3 (planes-pantalla.js, §53–§55, y planes-montaje.js, §56, con estado y efectos sobre un DOM mínimo); la pantalla «Tesis» (tesis.js, tesis-enlaces.js y tesisArchivos.js, docs/tesis.md); las piezas del panel izquierdo del Backtesting (backtesting-panel.js, §76); y sus resultados, «La cartera por dentro» (backtesting-resultados.js, §78), con su estado y cálculos en un hook (backtesting-hook.js, §82) y la petición a /api/multibacktest (peticion-mc.js, §83); y «Una lista» en el bloque del plan (plan-lista.js, §80), con su pestaña «La cartera por dentro» (plan-por-dentro.js, §84) y «Tu dinero» con lista y su prueba de oro (plan-tu-dinero-lista.js, §89); y el screener (screener.js y screener-senales.js, docs/screener.md); y el motor de rotación (rotacion.js, §125); y «Comparar planes» (comparar-planes.js, §128); y las velas del plan, diarias o semanales (plan-velas.js, §145); y las filas de filtro extra del intérprete (filtros-extra.js, §149) y los filtros del plan (plan-filtros.js, §150) con su pantalla (plan-filtros-pantalla.js, §152); y los planes con varios bloques (plan-bloques.js, §185); y las condiciones «Caída desde el máximo histórico» y «Primera vela del mes, trimestre o año» (condiciones-nuevas.js, §192); y el bloque «Con pesos» del plan (plan-pesos.js, §193) con sus reglas (plan-pesos-reglas.js, §194) y junto a otros bloques (plan-pesos-bloques.js, §196) y su pantalla (plan-pesos-pantalla.js, §197), con sus reglas (§199, cuya pantalla ya no existe: §318) y lo que se ve de ellas en «Tu dinero» y «Detalle» (plan-reglas-detalle.js, §200); y el dinero ocioso con su propia regla (plan-ocioso-regla.js, §203) y su pantalla (plan-ocioso-regla-pantalla.js, §204); y las cuentas de los dibujos sobre el gráfico (dibujos.js, §207) y su pantalla (dibujos-pantalla.js, §208); y la ventana «Indicadores» del gráfico (indicadores-ventana.js, §212); y el motor de las alertas (alertas.js, §216); y el motor del Replay (replay.js, §225) y su modo en el gráfico (replay-grafico.js, §226) y operar (replay-operar.js, §228), marcando la orden en el gráfico (replay-marcar.js, §229) y saltando a la señal (replay-senales.js, §231), y guardar y abrir (replay-guardar.js, §232), y con varios valores (replay-varios.js, §253); y el motor de la «Condición con pasos» (con-pasos.js, §243) y su pantalla en la señal del Replay (con-pasos-pantalla.js, §244) con su minigráfico (con-pasos-grafico.js, §245); y una vista del screener como valores del plan (plan-vista.js, §274); y un plan solo «Con pesos» (plan-solo-pesos.js, §279); y los escalones de caída de una parte Buy&Hold (plan-escalones.js, §306) (§307; su pantalla ya no existe: §318); y las reglas únicas de esa parte (plan-normas.js, §317) con su pantalla (plan-normas-pantalla.js, §318) y lo que se ve de ellas en «Detalle» y en el gráfico (plan-normas-detalle.js, §319), y sus condiciones y escalones nuevos (plan-normas-tres-piezas.js, §320); y el plan con una sola cartera (plan-cartera.js, §325) y el motor con ella (§326); y el impuesto de julio como en la realidad (plan-impuesto-julio.js, §330); y la cartera en los ajustes de la pantalla (plan-cartera-pantalla.js, §331) y lo que pide a /api/plan (plan-cartera-calculo.js, §334). Compara el árbol de trabajo con una copia de la versión anterior (por defecto HEAD) hecha con git archive.
# Uso, desde cualquier sitio:   bash scripts/comprobaciones/comunes.sh [referencia de git]      (unos 15 minutos)
# Necesita: npm install; una copia en backups/ (npm run backup); las fotos de precios en scripts/comprobaciones/datos/ (o en la
# carpeta de COMPROBACIONES_DATOS); y, para el guardián y las políticas, «supabase login» (solo lectura). Termina en 0 si todo va bien.
set -u
REF=${1:-HEAD}
DIR=$(cd "$(dirname "$0")" && pwd)
RAIZ=$(cd "$DIR/../.." && pwd)
SAL="$DIR/salida"
VIEJO="$DIR/.viejo"
mkdir -p "$SAL"
rm -rf "$VIEJO" && mkdir -p "$VIEJO" && git -C "$RAIZ" archive "$REF" | tar -x -C "$VIEJO" || { echo "no se pudo copiar $REF"; exit 2; }
export NODE_PATH="$RAIZ/node_modules" VIEJO
cd "$RAIZ"
# §357: compilar en una carpeta aparte; la app encendida sigue usando .next y no hay que apagarla.
export NEXT_DIST_DIR=.next-pruebas
fallos=0
paso() { local nombre=$1; shift; "$@" > "$SAL/$nombre.txt" 2>&1; local c=$?; [ $c -ne 0 ] && fallos=$((fallos + 1)); echo "$nombre: código $c"; }
paso guardian npm run guardian
tail -2 "$SAL/guardian.txt" | head -1
paso build npm run build
paso bateria node "$DIR/bateria.js" < /dev/null
tail -1 "$SAL/bateria.txt"
paso huellas node "$DIR/huellas.js" < /dev/null
cat "$SAL/huellas.txt"
paso sinteticas node "$DIR/sinteticas.js" < /dev/null
tail -1 "$SAL/sinteticas.txt"
paso planes-estrategia node "$DIR/planes-estrategia.js" < /dev/null
tail -1 "$SAL/planes-estrategia.txt"
paso planes-pantalla node "$DIR/planes-pantalla.js" < /dev/null
tail -1 "$SAL/planes-pantalla.txt"
paso planes-montaje node "$DIR/planes-montaje.js" < /dev/null
tail -1 "$SAL/planes-montaje.txt"
paso version-paso2 node "$DIR/version-paso2.js" < /dev/null
tail -1 "$SAL/version-paso2.txt"
paso ya-dentro node "$DIR/ya-dentro.js" < /dev/null
tail -1 "$SAL/ya-dentro.txt"
paso comprar-mantener node "$DIR/comprar-mantener.js" < /dev/null
tail -1 "$SAL/comprar-mantener.txt"
paso valores-unico node "$DIR/valores-unico.js" < /dev/null
tail -1 "$SAL/valores-unico.txt"
paso impulse node "$DIR/impulse.js" < /dev/null
tail -1 "$SAL/impulse.txt"
paso indicadores-estrategia node "$DIR/indicadores-estrategia.js" < /dev/null
tail -1 "$SAL/indicadores-estrategia.txt"
paso indicadores-paneles node "$DIR/indicadores-paneles.js" < /dev/null
tail -1 "$SAL/indicadores-paneles.txt"
paso boton-condiciones node "$DIR/boton-condiciones.js" < /dev/null
tail -1 "$SAL/boton-condiciones.txt"
paso optimizacion node "$DIR/optimizacion.js" < /dev/null
tail -1 "$SAL/optimizacion.txt"
paso aspecto node "$DIR/aspecto.js" < /dev/null
tail -1 "$SAL/aspecto.txt"
paso festivos node "$DIR/festivos.js" < /dev/null
tail -1 "$SAL/festivos.txt"
paso espera-compra node "$DIR/espera-compra.js" < /dev/null
tail -1 "$SAL/espera-compra.txt"
paso borrar node "$DIR/borrar.js" < /dev/null
tail -1 "$SAL/borrar.txt"
paso catalogo node "$DIR/catalogo.js" < /dev/null
tail -1 "$SAL/catalogo.txt"
paso tarjetas-v50 node "$DIR/tarjetas-v50.js" < /dev/null
tail -1 "$SAL/tarjetas-v50.txt"
paso stop-condicion node "$DIR/stop-condicion.js" < /dev/null
tail -1 "$SAL/stop-condicion.txt"
paso macd-histograma node "$DIR/macd-histograma.js" < /dev/null
tail -1 "$SAL/macd-histograma.txt"
paso rsi-media node "$DIR/rsi-media.js" < /dev/null
tail -1 "$SAL/rsi-media.txt"
paso volatilidad-anual node "$DIR/volatilidad-anual.js" < /dev/null
tail -1 "$SAL/volatilidad-anual.txt"
paso base-ajustada node "$DIR/base-ajustada.js" < /dev/null
tail -1 "$SAL/base-ajustada.txt"
paso taza-pivote node "$DIR/taza-pivote.js" < /dev/null
tail -1 "$SAL/taza-pivote.txt"
paso bandera node "$DIR/bandera.js" < /dev/null
tail -1 "$SAL/bandera.txt"
paso retroceso node "$DIR/retroceso.js" < /dev/null
tail -1 "$SAL/retroceso.txt"
paso triangulo node "$DIR/triangulo.js" < /dev/null
tail -1 "$SAL/triangulo.txt"
paso estructura node "$DIR/estructura.js" < /dev/null
tail -1 "$SAL/estructura.txt"
paso baseplana node "$DIR/baseplana.js" < /dev/null
tail -1 "$SAL/baseplana.txt"
paso vcp node "$DIR/vcp.js" < /dev/null
tail -1 "$SAL/vcp.txt"
paso patrones-grafico node "$DIR/patrones-grafico.js" < /dev/null
tail -1 "$SAL/patrones-grafico.txt"
paso orden-patron node "$DIR/orden-patron.js" < /dev/null
tail -1 "$SAL/orden-patron.txt"
paso oportunidades node "$DIR/oportunidades.js" < /dev/null
tail -1 "$SAL/oportunidades.txt"
paso screener-fuerza node "$DIR/screener-fuerza.js" < /dev/null
tail -1 "$SAL/screener-fuerza.txt"
paso screener-aguanta node "$DIR/screener-aguanta.js" < /dev/null
tail -1 "$SAL/screener-aguanta.txt"
paso plan-senal-regla node "$DIR/plan-senal-regla.js" < /dev/null
tail -1 "$SAL/plan-senal-regla.txt"
paso stop-atr-maximo node "$DIR/stop-atr-maximo.js" < /dev/null
tail -1 "$SAL/stop-atr-maximo.txt"
paso condiciones-nuevas node "$DIR/condiciones-nuevas.js" < /dev/null
tail -1 "$SAL/condiciones-nuevas.txt"
paso tesis-enlaces node "$DIR/tesis-enlaces.js" < /dev/null
tail -1 "$SAL/tesis-enlaces.txt"
paso tesis node "$DIR/tesis.js" < /dev/null
tail -1 "$SAL/tesis.txt"
paso tesisArchivos node "$DIR/tesisArchivos.js" < /dev/null
tail -1 "$SAL/tesisArchivos.txt"
paso backtesting-panel node "$DIR/backtesting-panel.js" < /dev/null
tail -1 "$SAL/backtesting-panel.txt"
paso backtesting-resultados node "$DIR/backtesting-resultados.js" < /dev/null
tail -1 "$SAL/backtesting-resultados.txt"
paso backtesting-hook node "$DIR/backtesting-hook.js" < /dev/null
tail -1 "$SAL/backtesting-hook.txt"
paso peticion-mc node "$DIR/peticion-mc.js" < /dev/null
tail -1 "$SAL/peticion-mc.txt"
paso plan-lista node "$DIR/plan-lista.js" < /dev/null
tail -1 "$SAL/plan-lista.txt"
paso plan-velas node "$DIR/plan-velas.js" < /dev/null
tail -1 "$SAL/plan-velas.txt"
paso plan-vista node "$DIR/plan-vista.js" < /dev/null
tail -1 "$SAL/plan-vista.txt"
paso universo-backtesting node "$DIR/universo-backtesting.js" < /dev/null
tail -1 "$SAL/universo-backtesting.txt"
paso buscador node "$DIR/buscador.js" < /dev/null
tail -1 "$SAL/buscador.txt"
paso validar node "$DIR/validar.js" < /dev/null
tail -1 "$SAL/validar.txt"
paso para-hoy node "$DIR/para-hoy.js" < /dev/null
tail -1 "$SAL/para-hoy.txt"
paso recuadro-valor node "$DIR/recuadro-valor.js" < /dev/null
tail -1 "$SAL/recuadro-valor.txt"
paso tono node "$DIR/tono.js" < /dev/null
tail -1 "$SAL/tono.txt"
paso plan-solo-pesos node "$DIR/plan-solo-pesos.js" < /dev/null
tail -1 "$SAL/plan-solo-pesos.txt"
paso plan-escalones node "$DIR/plan-escalones.js" < /dev/null
tail -1 "$SAL/plan-escalones.txt"
paso plan-normas node "$DIR/plan-normas.js" < /dev/null
tail -1 "$SAL/plan-normas.txt"
paso plan-por-dentro node "$DIR/plan-por-dentro.js" < /dev/null
tail -1 "$SAL/plan-por-dentro.txt"
paso plan-tu-dinero-lista node "$DIR/plan-tu-dinero-lista.js" < /dev/null
tail -1 "$SAL/plan-tu-dinero-lista.txt"
paso screener node "$DIR/screener.js" < /dev/null
paso puesta-al-dia node "$DIR/puesta-al-dia.js" < /dev/null
paso splits node "$DIR/splits.js" < /dev/null
paso escala node "$DIR/escala.js" < /dev/null
paso ttm node "$DIR/ttm.js" < /dev/null
paso en-fecha node "$DIR/en-fecha.js" < /dev/null
tail -1 "$SAL/screener.txt"
paso screener-senales node "$DIR/screener-senales.js" < /dev/null
tail -1 "$SAL/screener-senales.txt"
paso oportunidades-pantalla node "$DIR/oportunidades-pantalla.js" < /dev/null
tail -1 "$SAL/oportunidades-pantalla.txt"
paso galeria-setups node "$DIR/galeria-setups.js" < /dev/null
tail -1 "$SAL/galeria-setups.txt"
paso rotacion node "$DIR/rotacion.js" < /dev/null
tail -1 "$SAL/rotacion.txt"
paso comparar-planes node "$DIR/comparar-planes.js" < /dev/null
tail -1 "$SAL/comparar-planes.txt"
paso filtros-extra node "$DIR/filtros-extra.js" < /dev/null
tail -1 "$SAL/filtros-extra.txt"
paso plan-filtros node "$DIR/plan-filtros.js" < /dev/null
tail -1 "$SAL/plan-filtros.txt"
paso plan-filtros-pantalla node "$DIR/plan-filtros-pantalla.js" < /dev/null
tail -1 "$SAL/plan-filtros-pantalla.txt"
paso plan-detalle node "$DIR/plan-detalle.js" < /dev/null
tail -1 "$SAL/plan-detalle.txt"
paso plan-bloques node "$DIR/plan-bloques.js" < /dev/null
tail -1 "$SAL/plan-bloques.txt"
paso plan-pesos node "$DIR/plan-pesos.js" < /dev/null
tail -1 "$SAL/plan-pesos.txt"
paso plan-pesos-reglas node "$DIR/plan-pesos-reglas.js" < /dev/null
tail -1 "$SAL/plan-pesos-reglas.txt"
paso plan-pesos-bloques node "$DIR/plan-pesos-bloques.js" < /dev/null
tail -1 "$SAL/plan-pesos-bloques.txt"
paso plan-pesos-pantalla node "$DIR/plan-pesos-pantalla.js" < /dev/null
tail -1 "$SAL/plan-pesos-pantalla.txt"
paso plan-normas-pantalla node "$DIR/plan-normas-pantalla.js" < /dev/null
tail -1 "$SAL/plan-normas-pantalla.txt"
paso plan-normas-detalle node "$DIR/plan-normas-detalle.js" < /dev/null
tail -1 "$SAL/plan-normas-detalle.txt"
paso plan-normas-tres-piezas node "$DIR/plan-normas-tres-piezas.js" < /dev/null
tail -1 "$SAL/plan-normas-tres-piezas.txt"
paso plan-cartera node "$DIR/plan-cartera.js" < /dev/null
tail -1 "$SAL/plan-cartera.txt"
paso plan-impuesto-julio node "$DIR/plan-impuesto-julio.js" < /dev/null
tail -1 "$SAL/plan-impuesto-julio.txt"
paso plan-cartera-pantalla node "$DIR/plan-cartera-pantalla.js" < /dev/null
tail -1 "$SAL/plan-cartera-pantalla.txt"
paso plan-cartera-editor node "$DIR/plan-cartera-editor.js" < /dev/null
tail -1 "$SAL/plan-cartera-editor.txt"
paso plan-cartera-calculo node "$DIR/plan-cartera-calculo.js" < /dev/null
tail -1 "$SAL/plan-cartera-calculo.txt"
paso limpia-backups node "$DIR/limpia-backups.js" < /dev/null
tail -1 "$SAL/limpia-backups.txt"
paso plan-reglas-detalle node "$DIR/plan-reglas-detalle.js" < /dev/null
tail -1 "$SAL/plan-reglas-detalle.txt"
paso plan-ocioso-regla node "$DIR/plan-ocioso-regla.js" < /dev/null
tail -1 "$SAL/plan-ocioso-regla.txt"
paso plan-ocioso-regla-pantalla node "$DIR/plan-ocioso-regla-pantalla.js" < /dev/null
tail -1 "$SAL/plan-ocioso-regla-pantalla.txt"
paso dibujos node "$DIR/dibujos.js" < /dev/null
paso vela-viva node "$DIR/vela-viva.js" < /dev/null
paso medias-velas node "$DIR/medias-velas.js" < /dev/null
paso al-azar node "$DIR/al-azar.js" < /dev/null
tail -1 "$SAL/dibujos.txt"
paso dibujos-pantalla node "$DIR/dibujos-pantalla.js" < /dev/null
tail -1 "$SAL/dibujos-pantalla.txt"
paso indicadores-ventana node "$DIR/indicadores-ventana.js" < /dev/null
tail -1 "$SAL/indicadores-ventana.txt"
paso alertas node "$DIR/alertas.js" < /dev/null
paso velas-horas node "$DIR/velas-horas.js" < /dev/null
paso alertas-estrategia node "$DIR/alertas-estrategia.js" < /dev/null
paso alertas-dibujo node "$DIR/alertas-dibujo.js" < /dev/null
paso alertas-horas node "$DIR/alertas-horas.js" < /dev/null
paso alertas-panel node "$DIR/alertas-panel.js" < /dev/null
paso alertas-comprobador node "$DIR/alertas-comprobador.js" < /dev/null
paso alertas-patrones node "$DIR/alertas-patrones.js" < /dev/null
paso alertas-notificacion node "$DIR/alertas-notificacion.js" < /dev/null
paso bandeja-alertas node "$DIR/bandeja-alertas.js" < /dev/null
tail -1 "$SAL/bandeja-alertas.txt"
paso senales-watchlist node "$DIR/senales-watchlist.js" < /dev/null
paso senales-pantalla node "$DIR/senales-pantalla.js" < /dev/null
paso velas-seguidas node "$DIR/velas-seguidas.js" < /dev/null
paso orden-salida node "$DIR/orden-salida.js" < /dev/null
paso replay node "$DIR/replay.js" < /dev/null
paso replay-grafico node "$DIR/replay-grafico.js" < /dev/null
paso replay-operar node "$DIR/replay-operar.js" < /dev/null
paso replay-marcar node "$DIR/replay-marcar.js" < /dev/null
paso replay-senales node "$DIR/replay-senales.js" < /dev/null
paso replay-compra-vende node "$DIR/replay-compra-vende.js" < /dev/null
paso barra-grafico node "$DIR/barra-grafico.js" < /dev/null
paso replay-guardar node "$DIR/replay-guardar.js" < /dev/null
paso replay-horas node "$DIR/replay-horas.js" < /dev/null
paso replay-varios node "$DIR/replay-varios.js" < /dev/null
paso replay-vista node "$DIR/replay-vista.js" < /dev/null
paso con-pasos node "$DIR/con-pasos.js" < /dev/null
paso con-pasos-pantalla node "$DIR/con-pasos-pantalla.js" < /dev/null
paso con-pasos-grafico node "$DIR/con-pasos-grafico.js" < /dev/null
paso venta-cumplida node "$DIR/venta-cumplida.js" < /dev/null
paso semanal-fiel node "$DIR/semanal-fiel.js" < /dev/null
paso plan-fin-de-semana node "$DIR/plan-fin-de-semana.js" < /dev/null
paso plan-volatilidad node "$DIR/plan-volatilidad.js" < /dev/null
paso como-vendo node "$DIR/como-vendo.js" < /dev/null
paso filtros-backtest node "$DIR/filtros-backtest.js" < /dev/null
tail -1 "$SAL/alertas.txt"
echo "comparado con $REF · salidas en scripts/comprobaciones/salida/ · fallos: $fallos"
exit $([ $fallos -eq 0 ] && echo 0 || echo 1)
