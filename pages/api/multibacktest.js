// pages/api/multibacktest.js
// Backtest de cartera multi-activo — Slots iguales | Capital compartido | Pesos personalizados

import { calcEMA as _libEMA, calcSMA, calcRSI, calcATR as _libATR, calcMACD } from '../../lib/backtester'
import { normalizaFiltrosEntrada, hayFiltrosActivos, clavesAuxiliares, construirFiltroActivoMap, filtrosActivos,
         requiereSemanalDelActivo, proyectarSemanal, fuerzaFiltrosSemanales } from '../../lib/filtros'
import { fetchAV, fetchAVDetalle, llamadasYahoo } from './datos'
import { exigeAuth } from '../../lib/verificaJwt'
import { conCachePrecios } from '../../lib/cachePreciosServidor'
import { operacionesPorFiltro, esNoStrategyPorNombre, esCompraYMantiene } from '../../lib/operacionesPorFiltro'
import { ajustaPreciosAVela, cuentaAjustados } from '../../lib/precioEnVela'
import { ddPctDeOperacion, indicePorFecha } from '../../lib/ddOperacion'
import { filtraPorEntrada } from '../../lib/filtroEntrada'
import { asignaCartera, bloqueaPuerta } from '../../lib/asignaCartera'
import { stopInicial as _stopInicial, candidatoDe, creaPuntuador } from '../../lib/prioridadCartera'
import { semanalesDesdeDiarias } from '../../lib/velasSemanales'
import { soloCerradas } from '../../lib/sesion'
import { normalizaGrafico } from '../../lib/graficoEstrategia'
import { esquemaDeCodigo, paramsEfectivos, ventanasDeclaradas, cfgConParams } from '../../lib/parametrosEstrategia'
import { normalizaPeriodo, velasCalentamiento, recortaConCalentamiento, recortaIndicadores,
         posicionesHeredadas } from '../../lib/periodo'
import { COMISIONES_CERO, comisionDe, netoDeOperacion, normalizaComisiones,
         sinComisiones } from '../../lib/comisiones'
import { admiteEntrada, bhUniverso } from '../../lib/universoDinamico'
import { buildAlignedCloses, buildAlignedWeekly } from '../../lib/alineaSeries'
import { usaFuerzaRelativa, percentilesParaBarras } from '../../lib/fuerzaRelativa'
import { proveedorFuerzaRelativa } from '../../lib/fuerzaRelativaServidor'
import { fuenteDeFila, esFuenteEditor, runDeEditor, tickersReferencia } from '../../lib/editor/fuente'
import { conHistoriaFuente } from '../../lib/editor/historia'
import { preparaGuardado } from '../../lib/editor/guardar'
import { filaDelBuscador, filaDeMantener } from '../../lib/buscadorServidor'

const SUPA_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPA_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// calcEMA: la de lib/backtester.js (aquí había una copia idéntica); buildAlignedCloses y buildAlignedWeekly: lib/alineaSeries.js
// (V9.1008). Se siguen exportando desde aquí, que es de donde los importa pages/api/asset-detail.js.
export const calcEMA = _libEMA
export { buildAlignedCloses, buildAlignedWeekly }

// ── Rebuild compound capitalTras after filtering trades ──
// Se llama SOLO cuando un filtro de mercado ha eliminado operaciones, para recomponer la cadena
// de interés compuesto sobre las que sobreviven.
// El cierre virtual (posición abierta al final del periodo) participa como una operación más:
// es lo que ya hacía buildTrades antes de filtrar, y lo que hacen los otros tres modos, que
// realizan su P&L en su exitDate. Excluirlo lo devolvía INTACTO, conservando el capitalTras
// calculado sobre la cadena SIN filtrar; como buildSlotsCurves lee el capitalTras de la última
// salida y el cierre virtual es siempre la última, la curva compuesta de Slots saltaba el último
// día al valor sin filtrar (beneficio inflado + escalón vertical al final).
// La guarda restante es defensiva —buildTrades ya exige entryPrice>0 && exitPrice>0— pero debe
// arrastrar el capital acumulado en curso: devolver el trade tal cual filtraría el mismo valor
// obsoleto que causaba el bug.
function rebuildCapitalTras(trades, initCapital, comisiones = null) {
  const conCom = !sinComisiones(comisiones)
  let capital = initCapital
  return trades.map(t => {
    if (!t.exitPrice || !t.entryPrice) return { ...t, capitalTras: capital }
    // La comision se descuenta aqui tambien: esta funcion rehace la cadena compuesta cuando el
    // filtro descarta operaciones, y si se la saltara el capital compuesto saldria sin comisiones
    // en cuanto hubiera un filtro activo. Misma regla que buildTrades: la de compra reduce el
    // capital invertido. Con comision cero resta exactamente 0.
    const asignado = capital
    const comCompra = conCom ? comisionDe({ importeCompra: asignado }, comisiones).compra : 0
    const invertido = asignado - comCompra
    const pnlComp = invertido * ((t.exitPrice - t.entryPrice) / t.entryPrice)
    const comVenta = conCom ? comisionDe({ importeVenta: invertido + pnlComp }, comisiones).venta : 0
    const com = comCompra + comVenta
    capital += pnlComp - comCompra - comVenta
    return { ...t, capitalTras: capital,
      ...(conCom ? { comisionCompuesta: com, _capitalAtEntry: asignado } : {}) }
  })
}

// Adaptador sobre fetchAV (Stooq primario + Yahoo fallback, con timeouts) — MISMA fuente robusta
// que los gráficos individuales (datos.js). Mantiene la firma de fetchData y el contrato null-on-failure
// que espera multibacktest.js. Antes usaba solo Yahoo → NVDA y otros llegaban truncados (~21 may).
// `opciones.calentamiento`: velas previas a la fecha de inicio que hay que traer para que los
// indicadores lleguen convergidos al primer dia del periodo (ver lib/periodo.js).
// `opciones.conCalentamiento`: devuelve la serie CON esas velas previas, no solo el periodo. Las
// series auxiliares de los filtros la necesitan: su EMA se calcula sobre la serie entera y luego se
// proyecta sobre las fechas del activo, asi que una serie que empiece en la primera vela del periodo
// deja la EMA del filtro en null justo donde tenia que estar convergida.
export async function fetchData(symbol, years=5, fromDate=null, toDate=null, interval='1d', opciones=null) {
  const r = await fetchDataConMotivo(symbol, years, fromDate, toDate, interval, opciones?.calentamiento ?? 0)
  return (opciones?.conCalentamiento && r.dataConCal) ? r.dataConCal : r.data
}
// Igual que fetchData, pero sin reducir a null los casos sin velas: dice POR QUÉ no hay datos. Los activos
// pedidos se descargan con esta para poder avisar de los que se quedan fuera; las series auxiliares siguen
// con fetchData.
//   { data }                                                   → hay velas en el periodo
//   { data: null, motivo: 'descargaFallida' }                   → la descarga no trae nada: símbolo inexistente
//                                                                  o fallo del proveedor (no se distingue)
//   { data: null, motivo: 'sinVelasEnPeriodo', disponibleDesde, disponibleHasta }
//                                                               → hay datos, pero ninguno en el periodo pedido
// Se exporta porque asset-detail necesita las DOS series —la del periodo y la del calentamiento— y
// el iDesde que las relaciona: con fetchData solo tendria una de las dos.
export async function fetchDataConMotivo(symbol, years=5, fromDate=null, toDate=null, interval='1d', calentamiento=0) {
  try {
    const avInterval = (interval === '1wk' || interval === 'w') ? 'w' : 'd'
    // «Ultimos N años» es un caso particular de desde/hasta, asi que a partir de aqui hay UN solo
    // camino, el mismo que datos.js. Ver lib/periodo.js.
    const { desde, hasta, modo } = normalizaPeriodo({ years, fromDate, toDate })
    // Años que hay que pedir: los que van de hoy a la fecha de inicio, mas el calentamiento traducido
    // a años, mas uno de margen por festivos y por activos que empiezan tarde. El `+ 1` de antes
    // decia ser «buffer para warm-up de la EMA», pero se descargaba y se TIRABA: el recorte pasaba
    // antes de que la estrategia viera los datos, asi que el code_js calculaba sus EMAs sobre el
    // array ya recortado y arrancaba en frio.
    const porAnio = avInterval === 'w' ? 52 : 252
    const aniosPedir = Math.ceil(Math.max(0, _aniosHastaHoy(desde)) + calentamiento / porAnio) + 1
    // `origen` viaja con las barras para poder decir DE DÓNDE salió cada serie. Hoy siempre es Yahoo,
    // y `ajustadoDividendos` siempre false: están ajustadas por splits y no por dividendos. El campo se
    // llamaba `ajustado` a secas y se leía como «no ajustada de ninguna manera», que no es el caso.
    const { data: bruto, origen, ajustadoDividendos } = await fetchAVDetalle(symbol, aniosPedir, avInterval)
    if (!bruto?.length) return { data: null, motivo: 'descargaFallida' }
    // `data` es el PERIODO —grafico, curvas, metricas—; `dataConCal` lleva ademas el calentamiento y
    // es lo unico que ve la estrategia. `iDesde` es donde empieza el periodo dentro de la segunda.
    const c = recortaConCalentamiento(bruto, desde, hasta, calentamiento)
    return c.periodo.length
      ? { data: c.periodo, dataConCal: c.conCalentamiento, iDesde: c.iDesde,
          periodo: { desde, hasta, modo, calentamiento: c.calentamientoReal, calentamientoPedido: calentamiento },
          origen, ajustadoDividendos }
      : { data: null, motivo: 'sinVelasEnPeriodo', disponibleDesde: bruto[0].date, disponibleHasta: bruto[bruto.length - 1].date, origen, ajustadoDividendos }
  } catch { return { data: null, motivo: 'descargaFallida' } }
}
// Añade a una operación su cesión desde el máximo, buscándola por el id con el que la calculó el motor:
// símbolo SINTÉTICO más fecha de entrada. Hay que llamarlo ANTES de reescribir `symbol` al real, porque
// en multicartera el mismo ticker puede abrir el mismo día en dos estrategias y por símbolo real
// chocarían. Si no hay dato, el trade sale tal cual: ningún campo existente se toca nunca.
function _conCesion(t, cesiones) {
  const c = cesiones?.[`${t.symbol}:${t.entryDate}`]
  return c ? { ...t, cesionPct: c.cesionPct, maxPx: c.maxPx, maxFecha: c.maxFecha } : t
}
// Procedencia de cada serie descargada, para la respuesta.
// `ajustadoDividendos` dice si la serie trae los dividendos incorporados. Hoy es siempre false: los
// cierres de Yahoo que se leen aquí están ajustados por splits y no por dividendos.
// V9.991: en orden ALFABÉTICO de símbolo, fijo: el objeto se llenaba en el orden en que acababan las descargas, así que el
// JSON de la respuesta cambiaba de una ejecución a otra sin que cambiara nada (la batería tenía que normalizarlo).
function _origenPrecios(descargas) {
  const out = {}
  for (const [sym, r] of Object.entries(descargas || {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    if (r?.origen) out[sym] = { origen: r.origen, ajustadoDividendos: !!r.ajustadoDividendos }
  }
  return Object.keys(out).length ? out : undefined
}
// «El periodo empieza con N posiciones abiertas», por activo: operaciones que entraron antes de la
// fecha de inicio y seguian vivas. Con el calentamiento la estrategia llega «dentro» y no puede
// entrar hasta que salga, asi que esto es lo que explica un arranque sin operar. undefined si no hay
// ninguna: la respuesta omite entonces el campo.
function _heredadasPorActivo(assetResults) {
  const out = {}
  for (const ar of assetResults || []) if (ar?._heredadas?.length) out[ar.symbol] = ar._heredadas
  return Object.keys(out).length ? out : undefined
}
// El calentamiento que se ha podido poner de verdad: el MENOR de los activos, porque es el que
// limita. Un activo que cotiza desde hace poco no tiene velas previas que darle a sus indicadores,
// y eso hay que poder verlo en la respuesta y no deducirlo.
function _calentamientoReal(descargas) {
  const v = Object.values(descargas || {}).filter(d => d?.periodo).map(d => d.periodo.calentamiento)
  return v.length ? Math.min(...v) : 0
}
// Activos pedidos que no llegan a assetResults por no tener velas utilizables, con su motivo (ver
// fetchDataConMotivo). `descargas`: símbolo → resultado de fetchDataConMotivo.
function _activosExcluidos(simbolos, descargas) {
  return [...new Set(simbolos)]
    .filter(s => !descargas[s]?.data?.length)
    .map(s => {
      const r = descargas[s] || { motivo: 'descargaFallida' }
      return r.motivo === 'sinVelasEnPeriodo'
        ? { symbol: s, motivo: r.motivo, disponibleDesde: r.disponibleDesde, disponibleHasta: r.disponibleHasta }
        : { symbol: s, motivo: 'descargaFallida' }
    })
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
}
// Mensaje del 400 cuando NINGÚN activo pedido tiene datos, según el motivo (ver fetchDataConMotivo). Si
// todos fallaron en la descarga devuelve null: cada camino conserva entonces su mensaje de fallo.
function _mensajeTodosExcluidos(excluidos, cfg) {
  const sinVelas = excluidos.filter(e => e.motivo === 'sinVelasEnPeriodo')
    .sort((a, b) => a.disponibleDesde.localeCompare(b.disponibleDesde) || a.symbol.localeCompare(b.symbol))
  const fallidos = excluidos.filter(e => e.motivo !== 'sinVelasEnPeriodo')
  if (!sinVelas.length) return null
  const fmt = f => f.split('-').reverse().join('/')
  const lista = (xs, txt) => xs.slice(0, 6).map(txt).join(', ') + (xs.length > 6 ? ` y ${xs.length - 6} más` : '')
  const modoRango = !!(cfg?.fromDate && cfg?.toDate)
  const periodo = modoRango ? `entre el ${fmt(cfg.fromDate)} y el ${fmt(cfg.toDate)}` : `en los últimos ${cfg?.years ?? 5} años`
  const disponibles = lista(sinVelas, e => `${e.symbol} ${fmt(e.disponibleDesde)}–${fmt(e.disponibleHasta)}`)
  if (!fallidos.length) {
    const posteriores = modoRango && sinVelas.every(e => e.disponibleDesde > cfg.toDate)
    return `Ningún activo tiene velas ${periodo}${posteriores ? ': el rango es anterior a los datos de todos ellos' : ''}. Datos disponibles: ${disponibles}.`
  }
  return `Ningún activo tiene datos ${periodo}: ${sinVelas.length} sin velas en ese periodo (datos disponibles: ${disponibles}) y ${fallidos.length} con la descarga fallida (${lista(fallidos, e => e.symbol)}).`
}
const _aniosHastaHoy = (fecha) => (Date.now() - new Date(fecha)) / (365.25 * 86400000)

// Inicio de la simulación de un activo (ar.startDate). En modo Fechas es fromDate: la curva arranca en la
// primera vela ≥ fromDate, o en la primera disponible si es posterior. En modo Años, última vela − años.
// El inicio de la simulacion ES la fecha de inicio del periodo, tambien en modo Años: «ultimos N
// años» se traduce a desde/hasta en normalizaPeriodo antes de descargar. Antes se recalculaba aqui
// restando los años a la ULTIMA vela, que daba un dia distinto del que habia usado la descarga.
function _inicioSimulacion(data, cfg, per) {
  return per?.desde ?? cfg?.fromDate ?? data[0].date
}

// Muestreo de fechas para curvas: intervalos fijos (cada step días) + SIEMPRE las fechas
// donde cambia la ocupación (entryDate/exitDate de cada operación), para que el "capital empleado"
// no se pierda picos de posiciones cortas (1-2 días) que caen entre muestras. Dedup + orden asc.
// `extra` añade fechas sueltas que el dibujo necesita aunque no caigan en el muestreo: hoy, el pico y el
// valle del máximo drawdown, que se calculan sobre el eje COMPLETO y podrían quedarse entre dos muestras.
// Pasan por el mismo Set, así que no duplican ni desordenan.
function _sampledWithChanges(filteredDates, step, trades, extra) {
  const inAxis = new Set(filteredDates)
  const set = new Set()
  filteredDates.forEach((d, i) => { if (i % step === 0 || i === filteredDates.length - 1) set.add(d) })
  ;(trades || []).forEach(t => {
    if (t.entryDate && inAxis.has(t.entryDate)) set.add(t.entryDate)
    if (t.exitDate && inAxis.has(t.exitDate)) set.add(t.exitDate)
  })
  ;(extra || []).forEach(d => { if (d && inAxis.has(d)) set.add(d) })
  return [...set].sort()
}

// Eje de DIBUJO de las series POR ACTIVO. A diferencia de sampledDates, NO fuerza dentro las fechas de
// entrada y salida: con muchas operaciones aquello se saturaba casi al eje completo y, multiplicado por
// el número de activos, disparaba el tamaño de la respuesta —~1,4 MB con 20 activos a 10 años y ~15 MB
// con 40 a 40, por encima del límite de 4,5 MB de Vercel—. Aquí el techo es duro: ~400 fechas
// equiespaciadas pase lo que pase. La PRIMERA y la ÚLTIMA van siempre, la última porque es el valor final
// de la serie y tiene que ser exacto, no el de la muestra anterior.
// Solo afecta al dibujo de esas series: las curvas de la estrategia, la caja y todas las métricas siguen
// con su propio muestreo y su propio eje.
const MAX_PUNTOS_ACTIVO = 400
function _ejeDibujoActivos(filteredDates, max = MAX_PUNTOS_ACTIVO) {
  const n = filteredDates?.length || 0
  if (!n) return []
  if (n <= max) return [...filteredDates]
  const paso = Math.ceil(n / max)
  const set = new Set()
  for (let i = 0; i < n; i += paso) set.add(filteredDates[i])
  set.add(filteredDates[0])
  set.add(filteredDates[n - 1])
  return [...set].sort()
}
// Dos decimales bastan para dibujar y recortan ~15 % de cada punto serializado.
const _r2 = (v) => Number.isFinite(v) ? Math.round(v * 100) / 100 : 0

// ── Contribución por activo y capital no invertido ───────────────────────────
// Convención (la misma en los cuatro modos): cada línea de activo ARRANCA EN CERO y mide BENEFICIO, no
// capital. La caja arranca con el capital inicial completo y sí es capital.
//
//   contribución(activo, fecha) = realizado acumulado + P&L no realizado
//   caja(fecha)                 = capital inicial − coste de lo abierto
//
// El coste de lo abierto quedó FUERA de la línea del activo a propósito (V9.762): incluirlo la hacía
// saltar al abrir la posición y caer al cerrarla, y esos dientes de sierra son capital moviéndose, no
// resultado. A cambio, Σ contribuciones + caja YA NO reproduce floatCompoundCurve: el capital invertido
// en cada momento no está en ninguna de las dos series. Es una decisión tomada por legibilidad, no un
// descuadre; por eso tampoco hay ya comprobación de esa identidad.
// Agrupa por símbolo REAL (_realSymbol): en multicartera el mismo ticker aparece una vez por estrategia.
const _claveActivo = (t) => t?._realSymbol ?? t?.symbol

// Para los tres modos de pool (compartido, concentrado, position sizing), que comparten estructura:
// `executedTrades` son las ejecuciones REALES —las descartadas por capital y las de pnlPct no finito ya
// quedaron fuera— y `capitalAtEntryMap` da el capital asignado en cada entrada.
// Dos ejes: las series por activo van en el reducido (_ejeDibujoActivos) y la caja se queda en el de
// siempre, que es una sola serie y no pesa. Se recorre la unión de ambos una vez, porque el cálculo de
// cada fecha es lo caro y no se puede repetir dos veces.
function _seriesPorActivoPool(sampledDates, ejeActivos, executedTrades, allCandidates, capitalAtEntryMap, symbolDataMap, capitalIni) {
  const activos = [...new Set([...(executedTrades || []), ...(allCandidates || [])].map(_claveActivo).filter(Boolean))].sort()
  const series = Object.fromEntries(activos.map(s => [s, []]))
  const cashCurve = []
  const enActivos = new Set(ejeActivos || [])
  const enCaja = new Set(sampledDates || [])
  ;[...new Set([...(sampledDates || []), ...(ejeActivos || [])])].sort().forEach(date => {
    const aporte = Object.fromEntries(activos.map(s => [s, 0]))
    // Realizado: MISMO conjunto que compoundCurve (ejecuciones con exitDate <= date).
    // La guarda `aporte[clave] == null` descarta una operación sin símbolo, que si no se sumaría a una
    // clave inexistente y desaparecería de la atribución sin que nadie lo notase.
    ;(executedTrades || []).forEach(t => {
      const clave = _claveActivo(t)
      if (t.exitDate <= date && aporte[clave] != null) aporte[clave] += (t.pnlSimple || 0)
    })
    // Abierto: MISMO conjunto y MISMO cálculo que floatCompoundCurve. El `exitDate > date` estricto deja
    // fuera los cierres virtuales en su propia fecha, que ya están contados arriba como realizado.
    let costeAbierto = 0
    ;(allCandidates || []).forEach(t => {
      if (!(t.entryDate <= date && t.exitDate > date)) return
      const capEntry = capitalAtEntryMap[`${t.symbol}:${t.entryDate}`]
      if (capEntry == null) return
      const clave = _claveActivo(t)
      if (aporte[clave] == null) return
      // El coste SOLO va a la caja. En la línea del activo entraría y saldría al abrir y cerrar, y esos
      // dientes de sierra son capital moviéndose, no beneficio: tapan lo que el gráfico quiere contar.
      costeAbierto += capEntry
      const fData = symbolDataMap[t.symbol] || []
      let closePx = null
      for (let i = fData.length - 1; i >= 0; i--) { if (fData[i].date <= date) { closePx = fData[i].close; break } }
      if (closePx != null && t.entryPx) aporte[clave] += (closePx - t.entryPx) / t.entryPx * capEntry
    })
    if (enActivos.has(date)) activos.forEach(s => series[s].push({ date, value: _r2(aporte[s]) }))
    if (enCaja.has(date)) cashCurve.push({ date, value: capitalIni - costeAbierto })
  })
  return { assetCurves: activos.map(symbol => ({ symbol, data: series[symbol] })), cashCurve }
}

// Tamaño aproximado de assetCurves: ~40 bytes por punto {date,value} serializado.
// `nFechas` es el techo por serie: con el eje reducido no puede pasar de MAX_PUNTOS_ACTIVO + 1, así que
// el tamaño total crece solo con el número de activos y nunca con el de operaciones.
function _tamanoAssetCurves(assetCurves) {
  const nPuntos = (assetCurves || []).reduce((s, a) => s + (a.data?.length || 0), 0)
  return {
    nActivos: (assetCurves || []).length,
    nFechas: assetCurves?.[0]?.data?.length || 0,
    nPuntos,
    kbAprox: Math.round(nPuntos * 34 / 1024),   // ~34 B por punto con el valor ya redondeado a 2 decimales
  }
}

// ── MODO SLOTS: capital dividido en N partes iguales ─────────
function buildSlotsCurves(assetResults, capitalIni, comisiones = COMISIONES_CERO) {
  const n = assetResults.length
  if (!n) return _emptyCurves()
  const slotCapital = capitalIni / n
  const { allDates, startDate, filteredDates } = _commonDates(assetResults)
  if (!filteredDates.length) return _emptyCurves(startDate)

  const assetEquities = assetResults.map(ar => {
    const { trades, data } = ar
    const filtData = data ? data.filter(d => d.date >= startDate) : []
    const p0 = filtData.length ? precioDeCompraBH(filtData[0]) : null
    const byDate = {}
    filteredDates.forEach(date => {
      const exitsBefore = trades.filter(t => t.exitDate <= date)
      const simple = slotCapital + exitsBefore.reduce((s,t) => s + t.pnlSimple, 0)
      const compound = exitsBefore.length ? exitsBefore[exitsBefore.length-1].capitalTras : slotCapital
      const openTrades = trades.filter(t => t.entryDate <= date && (!t.exitDate || t.exitDate > date || (t._virtualClose && t.exitDate >= date)))
      const open = openTrades.length > 0
      let bh = slotCapital, closePx = null
      if (p0 && filtData.length) {
        let bar = null
        for (let i = filtData.length-1; i>=0; i--) { if (filtData[i].date <= date) { bar=filtData[i]; break } }
        if (bar) { bh = slotCapital * (bar.close / p0); closePx = bar.close }
      }
      // openPnl SOLO sobre posiciones estrictamente abiertas (exitDate > date o sin exitDate).
      // Las ya realizadas en `compound` (incl. cierres virtuales en su exitDate) se excluyen para
      // no contar su ganancia dos veces. `open`/ocupación siguen usando openTrades (sin tocar).
      // `_capitalAtEntry` lo pone buildTrades cuando hay comision. Deshacer el retorno
      // (`capitalTras / (1 + pnlPct/100)`) solo recupera el capital de entrada si no se ha pagado
      // nada: con comision, capitalTras ya la lleva descontada y la division daria otro numero.
      // Sin comision el campo no existe y se usa la division de siempre, bit a bit.
      const openPnl = openTrades.reduce((s,t) => { if(closePx==null) return s; if(t.exitDate && t.exitDate <= date) return s; const ep=t.entryPx??t.entryPrice; const capAtEntry=t._capitalAtEntry??t.capitalTras/(1+t.pnlPct/100); return ep!=null ? s+(closePx-ep)/ep*capAtEntry : s }, 0)
      // COSTE de las posiciones abiertas: capital compuesto realmente asignado al entrar
      // (capitalTras deshaciendo el retorno del propio trade), sobre el MISMO conjunto y con el
      // MISMO filtro de exitDate que openPnl, para que ambos hablen siempre de las mismas
      // posiciones. Sustituye a `openSlots × slotCapital`: aquel numerador quedaba anclado al
      // capital INICIAL mientras el denominador de Cap.inv% (compoundCurve) sí crecía con los
      // beneficios, así que la ocupación se infravaloraba más cuanto mejor iba la estrategia.
      const openCost = openTrades.reduce((s,t) => { if(t.exitDate && t.exitDate <= date) return s; return s + (t._capitalAtEntry??t.capitalTras/(1+t.pnlPct/100)) }, 0)
      byDate[date] = { simple, compound, open, bh, openPnl, openCost }
    })
    return byDate
  })

  const simpleCurve=[], compoundCurve=[], bhCurve=[], occupancyCurve=[], floatSimpleCurve=[], floatCompoundCurve=[]
  // Contribución por activo y caja (ver _seriesPorActivoPool): aquí los tres sumandos ya están calculados
  // por activo y fecha en assetEquities; el realizado acumulado es `compound − slotCapital`, porque
  // `compound` arranca en el slot y la línea del activo tiene que arrancar en cero.
  const clavesSlots = assetResults.map(ar => _claveActivo(ar))
  const activosSlots = [...new Set(clavesSlots)].sort()
  const cashCurve = []
  // Métricas sobre el eje COMPLETO, antes de muestrear: el muestreo solo decide qué se dibuja.
  const _ejeActivos = _ejeDibujoActivos(filteredDates)
  const _met = _metricasEjeCompleto(filteredDates, _posicionesSlots(assetResults, startDate), capitalIni, _ejeActivos)
  const step = Math.max(1, Math.floor(filteredDates.length / 400))
  _sampledWithChanges(filteredDates, step, assetResults.flatMap(ar=>ar.trades||[]),
    [_met.maxDDFechaPico, _met.maxDDFechaValle]).forEach(date => {
    let totSimple=0, totCompound=0, totBH=0, openSlots=0, totOpenPnl=0, totOpenCost=0
    assetEquities.forEach((byDate) => {
      const e = byDate[date]
      if (e) { totSimple+=e.simple; totCompound+=e.compound; totBH+=e.bh; if(e.open)openSlots++; totOpenPnl+=e.openPnl||0; totOpenCost+=e.openCost||0 }
    })
    cashCurve.push({ date, value: capitalIni - totOpenCost })
    simpleCurve.push({ date, value: totSimple })
    compoundCurve.push({ date, value: totCompound })
    bhCurve.push({ date, value: totBH })
    // CAPITAL EMPLEADO unificado: euros de COSTE de las posiciones abiertas (Σ capital de entrada),
    // igual que en los otros tres modos (allí, Σ capitalAtEntryMap).
    occupancyCurve.push({ date, value: totOpenCost })
    floatSimpleCurve.push({ date, value: totSimple+totOpenPnl })
    floatCompoundCurve.push({ date, value: totCompound+totOpenPnl })
  })

  // Series por activo en su PROPIO eje, el reducido: son tantas como activos y son las únicas que pueden
  // disparar el tamaño de la respuesta. Los sumandos ya están calculados por activo y fecha en
  // assetEquities, que cubre el eje completo, así que esto es solo releerlos en las fechas que se dibujan.
  // El realizado acumulado es `compound − slotCapital`, porque compound arranca en el slot y la línea del
  // activo tiene que arrancar en cero.
  const seriesSlots = Object.fromEntries(activosSlots.map(s => [s, []]))
  _ejeActivos.forEach(date => {
    const aporte = Object.fromEntries(activosSlots.map(s => [s, 0]))
    assetEquities.forEach((byDate, i) => {
      const e = byDate[date]
      if (e) aporte[clavesSlots[i]] += (e.compound - slotCapital) + (e.openPnl||0)
    })
    activosSlots.forEach(s => seriesSlots[s].push({ date, value: _r2(aporte[s]) }))
  })

  const tInvEstrategia = _met.tInv
  const avgCapOccupancy = _met.capInvPct
  const _totalSenalesSlots = assetResults.reduce((s, ar) => s + (ar.trades?.length || 0), 0)
  const senalStatsSlots = {
    generadas:             _totalSenalesSlots,
    ejecutadas:            _totalSenalesSlots,
    descartadasPorSlots:   0,
    descartadasPorCapital: 0,
    descartadasPorRiesgo:  0,
    winRateDescartadas:    null,
    pfDescartadas:         null,
    pnlHipoteticoDescartadas: 0,
  }
  return { simpleCurve, compoundCurve, bhCurve, occupancyCurve, startDate, floatSimpleCurve, floatCompoundCurve, tInvEstrategia, avgCapOccupancy, senalStats: senalStatsSlots,
    assetCurves: activosSlots.map(symbol => ({ symbol, data: seriesSlots[symbol] })), cashCurve,
    ..._calcDD(simpleCurve, compoundCurve, bhCurve, capitalIni), ..._calcFloatDD(floatSimpleCurve, floatCompoundCurve, capitalIni),
    ..._ddFlotanteCompuesto(_met), avgCapOccupancyEur: _met.capInvEur, metricasActivo: _met.porActivo,
    assetTwrCurves: _met.twrPorActivo, cesiones: _met.cesiones }
}

// ── Stop INICIAL de un trade — fuente ÚNICA para los cuatro modos de asignación ──
// Antes se leía `stopHistory[0].stopPx` sin mirar la fecha. Con estrategias cuyo stop no existe
// al entrar y aparece varias velas después (p.ej. cuando una vela cierra bajo la EMA20), ese
// primer nivel del historial se estaba usando como si fuera el stop de la vela de entrada:
// look-ahead puro, y además con un nivel que puede quedar por encima del precio de entrada.
// Reglas:
//   1. stopHistory[0] SOLO vale si su fecha es <= entryDate (o si el registro no lleva fecha,
//      caso en el que se asume contemporáneo de la entrada = comportamiento previo).
//   2. Si el trade NO trae stopHistory, se cae a t.stopPx — que el flush de posición abierta
//      rellena y hasta ahora se ignoraba. Sin historial, stopPx es un stop fijo de todo el
//      trade (misma convención que usa CandleChart al dibujarlo como línea horizontal).
//   3. Si HAY historial pero su primer nivel es posterior a la entrada, se devuelve null y NO
//      se cae a stopPx: en ese escenario stopPx es también un nivel posterior (el último), así
//      que usarlo reintroduciría el mismo look-ahead que estamos corrigiendo.
// null = el trade se abrió sin stop conocido.

// ── MODO CAPITAL COMPARTIDO: pool libre repartido entre slots activos ──
// symbolOrder: array opcional de símbolos para desempate en entradas simultáneas
//   null → desempate alfabético (modo compartido estándar)
//   array → desempate por posición en la lista (modo ranking)
function buildCompartidoCurves(assetResults, capitalIni, symbolOrder = null, comisiones = COMISIONES_CERO) {
  const conCom = !sinComisiones(comisiones)
  const n = assetResults.length
  if (!n) return _emptyCurves()
  const { startDate, filteredDates } = _commonDates(assetResults)
  if (!filteredDates.length) return _emptyCurves(startDate)

  // Recopilar todos los trades de todos los activos (candidatoDe, lib/prioridadCartera.js)
  const allCandidates = assetResults.flatMap(ar => (ar.trades || []).map(t => candidatoDe(ar, t)))   // el orden (fecha y símbolo) lo pone asignaCartera

  if (!allCandidates.length) return buildSlotsCurves(assetResults, capitalIni, comisiones)

  // El reparto —orden por fecha y símbolo, capital por posición = mín(patrimonio / n, pool libre), comisiones, descartes
  // por capital y cierre al final del periodo— vive en lib/asignaCartera.js (las mismas cuentas que había aquí).
  const { ejecutadas: executedTrades, capitalAtEntryMap, contadores: _cntC } = asignaCartera(allCandidates, {
    modo: 'compartido', capitalIni, n, symbolOrder, comisiones })
  const { generadas: senalesGeneradasC, ejecutadas: cntEjecutadasC, descartadasPorCapital: cntDescCapitalC,
    pnlHipEur: pnlHipEurC, pnlDescartados: pnlDescartadosC } = _cntC

  // Build symbol → filtered OHLCV map para curva flotante
  const symbolDataMap = {}
  assetResults.forEach(ar => { symbolDataMap[ar.symbol] = ar.data ? ar.data.filter(d => d.date >= startDate) : [] })

  // Construir curvas fecha a fecha
  // Métricas sobre el eje COMPLETO, antes de muestrear: el muestreo solo decide qué se dibuja.
  const _ejeActivos = _ejeDibujoActivos(filteredDates)
  const _met = _metricasEjeCompleto(filteredDates, _posicionesPool(executedTrades, symbolDataMap), capitalIni, _ejeActivos)
  const step = Math.max(1, Math.floor(filteredDates.length / 400))
  const sampledDates = _sampledWithChanges(filteredDates, step, executedTrades,
    [_met.maxDDFechaPico, _met.maxDDFechaValle])

  const simpleCurve = [], compoundCurve = [], floatSimpleCurve = [], floatCompoundCurve = []

  sampledDates.forEach(date => {
    const closedSoFar = executedTrades.filter(t => t.exitDate <= date)
    // Compound: capitalIni + suma de pnlSimple de trades cerrados
    // (= pool_libre + capital locked in open slots, sin flotar)
    const val = capitalIni + closedSoFar.reduce((s, t) => s + t.pnlSimple, 0)
    compoundCurve.push({ date, value: val })
    // Simple: base fija = capitalIni
    // Con comision, el resultado de la operacion sobre la base fija ya no es `capitalIni × pnlPct/100`:
    // hay que descontarla. Con comision cero netoDeOperacion devuelve exactamente esa multiplicacion.
    const simpleVal = capitalIni + closedSoFar.reduce((s, t) => s + netoDeOperacion(capitalIni, t.pnlPct, comisiones).pnlNeto, 0)
    simpleCurve.push({ date, value: simpleVal })

    // Float: P&L no realizado de todos los trades activos
    const activeNow = allCandidates.filter(t => t.entryDate <= date && t.exitDate > date)
    let openPnlSimple = 0, openPnlCompound = 0
    activeNow.forEach(t => {
      const capEntry = capitalAtEntryMap[`${t.symbol}:${t.entryDate}`]
      if (capEntry == null) return
      const fData = symbolDataMap[t.symbol] || []
      let closePx = null
      for (let i = fData.length - 1; i >= 0; i--) { if (fData[i].date <= date) { closePx = fData[i].close; break } }
      if (closePx != null && t.entryPx) {
        const ret = (closePx - t.entryPx) / t.entryPx
        openPnlSimple += ret * capEntry
        openPnlCompound += ret * capEntry
      }
    })
    floatSimpleCurve.push({ date, value: simpleVal + openPnlSimple })
    floatCompoundCurve.push({ date, value: val + openPnlCompound })
  })

  // Ocupación: % del capital total desplegado en posiciones abiertas (capital-weighted)
  const occupancyCurve = sampledDates.map((date, i) => {
    const openTrades = allCandidates.filter(t =>
      capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] != null &&
      t.entryDate <= date && (!t.exitDate || t.exitDate > date || (t._virtualClose && t.exitDate >= date))
    )
    // CAPITAL EMPLEADO unificado: COSTE de entrada de las posiciones abiertas (Σ capEntry), en EUROS.
    const openCapTotal = openTrades.reduce((s, t) => s + (capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] || 0), 0)
    return { date, value: openCapTotal }  // euros de coste
  })
  const tInvEstrategia = _met.tInv
  const avgCapOccupancy = _met.capInvPct

  // B&H combinado
  const slotBH = capitalIni / n
  const bhCurve = _curvaBHPartesIguales(assetResults, sampledDates, startDate, slotBH)

  const _descWinsCC = pnlDescartadosC.filter(p => p >= 0)
  const _descGrossWinCC = _descWinsCC.reduce((s, p) => s + p, 0)
  const _descGrossLossCC = Math.abs(pnlDescartadosC.filter(p => p < 0).reduce((s, p) => s + p, 0))
  const senalStatsC = {
    generadas:             senalesGeneradasC,
    ejecutadas:            cntEjecutadasC,
    descartadasPorSlots:   0,
    descartadasPorCapital: cntDescCapitalC,
    winRateDescartadas:    pnlDescartadosC.length ? _descWinsCC.length / pnlDescartadosC.length * 100 : null,
    pfDescartadas:         _descGrossLossCC > 0 ? _descGrossWinCC / _descGrossLossCC : _descGrossWinCC > 0 ? 99 : null,
    pnlHipoteticoDescartadas: pnlHipEurC,
  }

  return {
    simpleCurve, compoundCurve, bhCurve, occupancyCurve, startDate,
    executedTrades, floatSimpleCurve, floatCompoundCurve,
    tInvEstrategia, avgCapOccupancy, senalStats: senalStatsC,
    ..._seriesPorActivoPool(sampledDates, _ejeActivos, executedTrades, allCandidates, capitalAtEntryMap, symbolDataMap, capitalIni),
    ..._calcDD(simpleCurve, compoundCurve, bhCurve, capitalIni),
    ..._calcFloatDD(floatSimpleCurve, floatCompoundCurve, capitalIni),
    ..._ddFlotanteCompuesto(_met), avgCapOccupancyEur: _met.capInvEur, metricasActivo: _met.porActivo,
    assetTwrCurves: _met.twrPorActivo, cesiones: _met.cesiones
  }
}

// Cálculo de la prioridad de Concentrado (V9.997): sizeRules.calculoPrioridad = 1 pide el antiguo (con la vela de entrada,
// que miraba al futuro); cualquier otra cosa, el 2. Las prioridades que miran velas son las únicas a las que afecta.
const PRIORIDADES_CON_VELAS = ['momentum', 'fuerza_relativa', 'max52']
const calculoPrioridadDe = (sizeRules) => Number(sizeRules?.calculoPrioridad) === 1 ? 1 : 2

// ── MODO CAPITAL CONCENTRADO: pool compartido con techo por posición según maxPosiciones ──
// prioridad: 'alfabetico' | 'score_metricas' | 'momentum' | 'fuerza_relativa' | 'max52'
// momentumN: lookback en días para criterio 'momentum' (default 20)
// sp500Data: array de barras del SP500 (para fuerza_relativa)
// symbolsList: array ordenado de símbolos del watchlist (para score_metricas legacy)
// scoreMap: {symbol: scoreMetricas} para prioridad 'score_metricas'
function buildConcentradoCurves(assetResults, capitalIni, maxPosiciones = 5, prioridad = 'alfabetico', momentumN = 20, sp500Data = null, symbolsList = null, scoreMap = null, criterioUso = 'desempate', rsGateThr = 0, momGateThr = 10, proxGateThr = 10, rsWindow = 63, comisiones = COMISIONES_CERO, calculoPrioridad = 2, alCierre = null) {
  const conCom = !sinComisiones(comisiones)
  const n = assetResults.length
  if (!n) return _emptyCurves()
  const { startDate, filteredDates } = _commonDates(assetResults)
  if (!filteredDates.length) return _emptyCurves(startDate)

  // ── Índices de fecha por activo (para cálculo de scores de prioridad) ─────
  const _dataMap = {}
  const _dateIdxMap = {}
  assetResults.forEach(ar => {
    _dataMap[ar.symbol] = ar.data || []
    const m = {}
    ;(ar.data || []).forEach((d, i) => { m[d.date] = i })
    _dateIdxMap[ar.symbol] = m
  })

  // ── Prioridad (menor = entra antes) y candidatos: lib/prioridadCartera.js, compartido con el navegador ──
  // Cálculo de la prioridad (V9.997, ver lib/prioridadCartera.js): 2 = con la vela anterior a la de entrada, salvo en las
  // estrategias que entran al cierre (_entradaAlCierre); 1 = el antiguo, con la vela de entrada.
  // alCierre: los símbolos que entran al cierre; si no se pasa, los activos con _entradaAlCierre (multicartera).
  const _alCierre = alCierre ?? assetResults.filter(ar => ar._entradaAlCierre === true).map(ar => ar.symbol)
  const _priorityScore = creaPuntuador({ prioridad, momentumN, rsWindow, scoreMap, symbolsList, sp500Data, dataMap: _dataMap, dateIdxMap: _dateIdxMap, calculoPrioridad, alCierre: _alCierre })
  const allCandidates = assetResults.flatMap(ar =>
    (ar.trades || []).map(t => {
      const c = candidatoDe(ar, t)
      c._ps = _priorityScore(c)
      return c
    })
  )
  if (!allCandidates.length) return buildSlotsCurves(assetResults, capitalIni, comisiones)

  // El reparto —orden (entryDate, _ps, símbolo), puerta en modo «Filtro», máximo de posiciones, capital, comisiones,
  // descartes y cierre al final del periodo— vive en lib/asignaCartera.js (las mismas cuentas que había aquí).
  const { ejecutadas: executedTrades, capitalAtEntryMap, contadores: _cnt } = asignaCartera(allCandidates, {
    modo: 'concentrado', capitalIni, n, maxPosiciones, prioridad, criterioUso, rsGateThr, momGateThr, proxGateThr, comisiones })
  const { generadas: senalesGeneradas, ejecutadas: cntEjecutadas, descartadasPorSlots: cntDescSlots, descartadasPorCapital: cntDescCapital,
    descartadasPorGate: cntDescGate, pnlHipEur, pnlDescartados } = _cnt

  const symbolDataMap = {}
  assetResults.forEach(ar => { symbolDataMap[ar.symbol] = ar.data ? ar.data.filter(d => d.date >= startDate) : [] })

  // Métricas sobre el eje COMPLETO, antes de muestrear: el muestreo solo decide qué se dibuja.
  const _ejeActivos = _ejeDibujoActivos(filteredDates)
  const _met = _metricasEjeCompleto(filteredDates, _posicionesPool(executedTrades, symbolDataMap), capitalIni, _ejeActivos)
  const step = Math.max(1, Math.floor(filteredDates.length / 400))
  const sampledDates = _sampledWithChanges(filteredDates, step, executedTrades,
    [_met.maxDDFechaPico, _met.maxDDFechaValle])

  const simpleCurve = [], compoundCurve = [], floatSimpleCurve = [], floatCompoundCurve = []
  sampledDates.forEach(date => {
    const closedSoFar = executedTrades.filter(t => t.exitDate <= date)
    const val = capitalIni + closedSoFar.reduce((s, t) => s + t.pnlSimple, 0)
    compoundCurve.push({ date, value: val })
    // Con comision, el resultado de la operacion sobre la base fija ya no es `capitalIni × pnlPct/100`:
    // hay que descontarla. Con comision cero netoDeOperacion devuelve exactamente esa multiplicacion.
    const simpleVal = capitalIni + closedSoFar.reduce((s, t) => s + netoDeOperacion(capitalIni, t.pnlPct, comisiones).pnlNeto, 0)
    simpleCurve.push({ date, value: simpleVal })
    const activeNow = allCandidates.filter(t => t.entryDate <= date && t.exitDate > date)
    let openPnlSimple = 0, openPnlCompound = 0
    activeNow.forEach(t => {
      const capEntry = capitalAtEntryMap[`${t.symbol}:${t.entryDate}`]
      if (capEntry == null) return
      const fData = symbolDataMap[t.symbol] || []
      let closePx = null
      for (let i = fData.length - 1; i >= 0; i--) { if (fData[i].date <= date) { closePx = fData[i].close; break } }
      if (closePx != null && t.entryPx) {
        const ret = (closePx - t.entryPx) / t.entryPx
        openPnlSimple += ret * capEntry
        openPnlCompound += ret * capEntry
      }
    })
    floatSimpleCurve.push({ date, value: simpleVal + openPnlSimple })
    floatCompoundCurve.push({ date, value: val + openPnlCompound })
  })

  const occupancyCurve = sampledDates.map((date, i) => {
    const openTrades = allCandidates.filter(t =>
      capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] != null &&
      t.entryDate <= date && (!t.exitDate || t.exitDate > date || (t._virtualClose && t.exitDate >= date))
    )
    // CAPITAL EMPLEADO unificado: COSTE de entrada de las posiciones abiertas (Σ capEntry), en EUROS.
    // Sin (1+ret): estable, no se mueve con el precio (mismo criterio que Cap. disponible del Dashboard).
    const openCapTotal = openTrades.reduce((s, t) => s + (capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] || 0), 0)
    return { date, value: openCapTotal }  // euros de coste
  })
  const tInvEstrategia = _met.tInv
  const avgCapOccupancy = _met.capInvPct

  const slotBH = capitalIni / n
  const bhCurve = _curvaBHPartesIguales(assetResults, sampledDates, startDate, slotBH)

  const _descWinsC = pnlDescartados.filter(p => p >= 0)
  const _descGrossWinC = _descWinsC.reduce((s, p) => s + p, 0)
  const _descGrossLossC = Math.abs(pnlDescartados.filter(p => p < 0).reduce((s, p) => s + p, 0))
  const senalStats = {
    generadas:            senalesGeneradas,
    ejecutadas:           cntEjecutadas,
    descartadasPorSlots:  cntDescSlots,
    descartadasPorCapital: cntDescCapital,
    descartadasPorGate:   cntDescGate,
    winRateDescartadas:   pnlDescartados.length ? _descWinsC.length / pnlDescartados.length * 100 : null,
    pfDescartadas:        _descGrossLossC > 0 ? _descGrossWinC / _descGrossLossC : _descGrossWinC > 0 ? 99 : null,
    pnlHipoteticoDescartadas: pnlHipEur,
  }

  return {
    simpleCurve, compoundCurve, bhCurve, occupancyCurve, startDate,
    executedTrades, floatSimpleCurve, floatCompoundCurve,
    tInvEstrategia, avgCapOccupancy, senalStats,
    ..._seriesPorActivoPool(sampledDates, _ejeActivos, executedTrades, allCandidates, capitalAtEntryMap, symbolDataMap, capitalIni),
    ..._calcDD(simpleCurve, compoundCurve, bhCurve, capitalIni),
    ..._calcFloatDD(floatSimpleCurve, floatCompoundCurve, capitalIni),
    ..._ddFlotanteCompuesto(_met), avgCapOccupancyEur: _met.capInvEur, metricasActivo: _met.porActivo,
    assetTwrCurves: _met.twrPorActivo, cesiones: _met.cesiones
  }
}

// ── MODO POSITION SIZING: tamaño variable basado en stop loss ──
function buildPositionSizingCurves(assetResults, capitalIni, sizeRules, comisiones = COMISIONES_CERO) {
  const conCom = !sinComisiones(comisiones)
  const { riskPerTrade=5, maxPortfolioPct=20, maxAccumRisk=20, assumedStopPct=20 } = sizeRules || {}
  const riskPct   = riskPerTrade / 100
  const maxPctCap = maxPortfolioPct / 100
  const maxAccum  = maxAccumRisk / 100
  // Distancia de stop ASUMIDA para trades sin stop inicial válido. Antes, esos trades se
  // dimensionaban al techo de cartera E IMPUTABAN LA POSICIÓN ENTERA al riesgo acumulado
  // (riesgo = capital × maxPctCap), lo que con 20%/20% dejaba sitio para UNA sola posición
  // simultánea y hundía el modo. Ahora se les asigna una distancia plausible y siguen la MISMA
  // fórmula que los trades con stop real, así que riskPerTrade vuelve a tener efecto sobre ellos.
  const _asum = Number(assumedStopPct)
  const assumedDist = (Number.isFinite(_asum) && _asum > 0) ? _asum / 100 : 0.20
  const assumedPctShown = assumedDist * 100
  const n = assetResults.length
  if (!n) return _emptyCurves()
  const { startDate, filteredDates } = _commonDates(assetResults)
  if (!filteredDates.length) return _emptyCurves(startDate)

  const allCandidates = assetResults.flatMap(ar =>
    (ar.trades || []).map(t => ({
      symbol:        ar.symbol,
      // Símbolo REAL del activo. En multicartera `symbol` es sintético (TICKER#estrategia) y sin esto la
      // agrupación por activo de _claveActivo se queda con el sintético: un ticker que opera en dos
      // estrategias saldría partido en dos, y assetStats, que busca por símbolo real, no encontraría sus
      // métricas. En el handler normal es undefined y _claveActivo cae en `symbol`, como siempre.
      _realSymbol:   ar._realSymbol,
      entryDate:     t.entryDate,
      exitDate:      t.exitDate,
      pnlPct:        t.pnlPct,
      entryPrice:    t.entryPrice ?? t.entryPx,
      entryPx:       t.entryPrice ?? t.entryPx,
      // Precio de SALIDA: no se copiaba, y los minigráficos lo necesitan para trazar la línea de entrada
      // a salida. No entra en ningún cálculo, solo viaja para dibujar.
      exitPx:        t.exitPrice ?? t.exitPx,
      stopPx:        _stopInicial(t),
      dias:          Math.round((new Date(t.exitDate) - new Date(t.entryDate)) / 86400000),
      _virtualClose: !!t._virtualClose,
    }))
  ).sort((a, b) => a.entryDate < b.entryDate ? -1 : a.entryDate > b.entryDate ? 1 : a.symbol < b.symbol ? -1 : 1)

  if (!allCandidates.length) return buildSlotsCurves(assetResults, capitalIni, comisiones)

  const senalesGeneradasPS = allCandidates.length
  let cntEjecutadasPS = 0, cntDescRiesgoPS = 0, cntDescCapitalPS = 0
  let cntSinStopPS = 0   // ejecutadas que se dimensionaron con la distancia ASUMIDA
  let pnlHipEurPS = 0
  const pnlDescartadosPS = []

  let poolLibre = capitalIni
  let riesgoAcumulado = 0
  const openSlots = {}          // { symbol: { trade, capAsignado, riesgoAsignado } }
  const executedTrades = []
  const capitalAtEntryMap = {}  // `${symbol}:${entryDate}` → capAsignado

  const entriesByDate = {}
  allCandidates.forEach(t => {
    if (!entriesByDate[t.entryDate]) entriesByDate[t.entryDate] = []
    entriesByDate[t.entryDate].push(t)
  })

  const eventDates = [...new Set([
    ...allCandidates.map(t => t.entryDate),
    ...allCandidates.map(t => t.exitDate),
  ])].sort()

  eventDates.forEach(date => {
    // 1. Cerrar posiciones que cierran hoy
    const toClose = Object.keys(openSlots)
      .filter(sym => openSlots[sym].trade.exitDate === date)
    toClose.forEach(symbol => {
      const { trade, capAsignado, riesgoAsignado, totalPortfolioAtEntry: _tpAtEntryPS } = openSlots[symbol]
      if (!isFinite(trade.pnlPct)) {
        poolLibre += capAsignado
        riesgoAcumulado -= riesgoAsignado
        delete openSlots[symbol]
        return
      }
      const _netoP = netoDeOperacion(capAsignado, trade.pnlPct, comisiones)
      const capFinal = _netoP.capitalFinal
      poolLibre += capFinal
      const riesgoAntes = riesgoAcumulado
      riesgoAcumulado -= riesgoAsignado
      executedTrades.push({
        ...trade,
        _capitalAtEntry: capAsignado,
        _totalPortfolioAtEntry: _tpAtEntryPS || capitalIni,
        capitalTras: capFinal,
        pnlSimple: capFinal - capAsignado,
        // La comision REALMENTE pagada por esta operacion, con los mismos nombres que usa
        // buildTrades. Sale de la MISMA llamada a netoDeOperacion que ya decidia el capital, asi
        // que publicarla no puede moverlo. Solo viaja cuando hay comision: con comision cero la
        // respuesta tiene que seguir siendo identica byte a byte.
        ...(conCom ? { comision: _netoP.comisionTotal, pnlNeto: _netoP.pnlNeto,
                       pnlPctNeto: _netoP.pnlPctNeto } : {}),
        riesgoAcum: riesgoAntes,
      })
      delete openSlots[symbol]
    })

    // 2. Abrir entradas de hoy
    const entries = (entriesByDate[date] || [])
      .filter(t => !openSlots[t.symbol])

    entries.forEach(t => {
      if (!isFinite(t.pnlPct)) return
      const ep = t.entryPrice
      if (!ep || ep <= 0) return

      // Capital dinámico: capitalIni + ganancias realizadas hasta ahora
      const capitalActual = capitalIni + executedTrades.reduce((s, x) => s + x.pnlSimple, 0)
      const _openCapsPS = Object.values(openSlots).reduce((s, slot) => s + (slot.capAsignado || 0), 0)
      const _totalPortfolioPS = poolLibre + _openCapsPS

      // Sin stop inicial válido → distancia ASUMIDA. A partir de aquí el trade recorre
      // exactamente el mismo camino que uno con stop real (mismo sizing, mismo riesgo imputado).
      let distancia, _sinStop = false
      if (t.stopPx != null && t.stopPx > 0 && ep > t.stopPx) {
        distancia = (ep - t.stopPx) / ep
      } else {
        distancia = assumedDist
        _sinStop = true
      }

      let capAsignado = Math.min(
        capitalActual * riskPct / distancia,   // riesgo por trade
        capitalActual * maxPctCap              // techo de cartera por trade
      )
      const riesgoEsteTrade = capAsignado * distancia

      const _capSizedPS = capAsignado  // tamaño dimensionado antes del clamp a poolLibre
      if (riesgoAcumulado + riesgoEsteTrade > capitalActual * maxAccum) { cntDescRiesgoPS++; if (isFinite(t.pnlPct)) { pnlDescartadosPS.push(t.pnlPct); pnlHipEurPS += _capSizedPS * t.pnlPct / 100 } return }
      if (capAsignado > poolLibre) capAsignado = poolLibre
      if (capAsignado <= 0) { cntDescCapitalPS++; if (isFinite(t.pnlPct)) { pnlDescartadosPS.push(t.pnlPct); pnlHipEurPS += _capSizedPS * t.pnlPct / 100 } return }
      cntEjecutadasPS++
      if (_sinStop) cntSinStopPS++

      if (t.exitDate === date) {
        const _netoPD = netoDeOperacion(capAsignado, t.pnlPct, comisiones)
        const capFinal = _netoPD.capitalFinal
        poolLibre -= capAsignado
        poolLibre += capFinal
        executedTrades.push({
          ...t,
          _capitalAtEntry: capAsignado,
          _totalPortfolioAtEntry: _totalPortfolioPS,
          capitalTras: capFinal,
          pnlSimple: capFinal - capAsignado,
          // La comision REALMENTE pagada por esta operacion, con los mismos nombres que usa
          // buildTrades. Sale de la MISMA llamada a netoDeOperacion que ya decidia el capital, asi
          // que publicarla no puede moverlo. Solo viaja cuando hay comision: con comision cero la
          // respuesta tiene que seguir siendo identica byte a byte.
          ...(conCom ? { comision: _netoPD.comisionTotal, pnlNeto: _netoPD.pnlNeto,
                         pnlPctNeto: _netoPD.pnlPctNeto } : {}),
          riesgoAcum: riesgoAcumulado,
        })
        return
      }

      poolLibre -= capAsignado
      riesgoAcumulado += riesgoEsteTrade
      openSlots[t.symbol] = { trade: t, capAsignado, riesgoAsignado: riesgoEsteTrade, totalPortfolioAtEntry: _totalPortfolioPS }
      capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] = capAsignado
    })
  })

  // ── Build symbol → filtered OHLCV map para curva flotante ──
  const symbolDataMap = {}
  assetResults.forEach(ar => { symbolDataMap[ar.symbol] = ar.data ? ar.data.filter(d => d.date >= startDate) : [] })

  // ── Construir curvas (mismo patrón que buildCompartidoCurves) ──
  // Métricas sobre el eje COMPLETO, antes de muestrear: el muestreo solo decide qué se dibuja.
  const _ejeActivos = _ejeDibujoActivos(filteredDates)
  const _met = _metricasEjeCompleto(filteredDates, _posicionesPool(executedTrades, symbolDataMap), capitalIni, _ejeActivos)
  const step = Math.max(1, Math.floor(filteredDates.length / 400))
  const sampledDates = _sampledWithChanges(filteredDates, step, executedTrades,
    [_met.maxDDFechaPico, _met.maxDDFechaValle])

  const simpleCurve = [], compoundCurve = [], floatSimpleCurve = [], floatCompoundCurve = []

  sampledDates.forEach(date => {
    const closedSoFar = executedTrades.filter(t => t.exitDate <= date)
    const val = capitalIni + closedSoFar.reduce((s, t) => s + t.pnlSimple, 0)
    compoundCurve.push({ date, value: val })
    // Con comision, el resultado de la operacion sobre la base fija ya no es `capitalIni × pnlPct/100`:
    // hay que descontarla. Con comision cero netoDeOperacion devuelve exactamente esa multiplicacion.
    const simpleVal = capitalIni + closedSoFar.reduce((s, t) => s + netoDeOperacion(capitalIni, t.pnlPct, comisiones).pnlNeto, 0)
    simpleCurve.push({ date, value: simpleVal })

    const activeNow = allCandidates.filter(t => t.entryDate <= date && t.exitDate > date)
    let openPnlSimple = 0, openPnlCompound = 0
    activeNow.forEach(t => {
      const capEntry = capitalAtEntryMap[`${t.symbol}:${t.entryDate}`]
      if (capEntry == null) return
      const fData = symbolDataMap[t.symbol] || []
      let closePx = null
      for (let i = fData.length - 1; i >= 0; i--) { if (fData[i].date <= date) { closePx = fData[i].close; break } }
      if (closePx != null && t.entryPrice) {
        const ret = (closePx - t.entryPrice) / t.entryPrice
        openPnlSimple += ret * capEntry
        openPnlCompound += ret * capEntry
      }
    })
    floatSimpleCurve.push({ date, value: simpleVal + openPnlSimple })
    floatCompoundCurve.push({ date, value: val + openPnlCompound })
  })

  const occupancyCurve = sampledDates.map((date, i) => {
    const openTrades = allCandidates.filter(t =>
      capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] != null &&
      t.entryDate <= date && (!t.exitDate || t.exitDate > date || (t._virtualClose && t.exitDate >= date))
    )
    // CAPITAL EMPLEADO unificado: COSTE de entrada de las posiciones abiertas (Σ capEntry), en EUROS.
    const openCapTotal = openTrades.reduce((s, t) => s + (capitalAtEntryMap[`${t.symbol}:${t.entryDate}`] || 0), 0)
    return { date, value: openCapTotal }  // euros de coste
  })
  const tInvEstrategia = _met.tInv
  const avgCapOccupancy = _met.capInvPct

  const slotBH = capitalIni / n
  const bhCurve = _curvaBHPartesIguales(assetResults, sampledDates, startDate, slotBH)

  const _descWinsPS = pnlDescartadosPS.filter(p => p >= 0)
  const _descGrossWinPS = _descWinsPS.reduce((s, p) => s + p, 0)
  const _descGrossLossPS = Math.abs(pnlDescartadosPS.filter(p => p < 0).reduce((s, p) => s + p, 0))
  const senalStatsPS = {
    generadas:             senalesGeneradasPS,
    ejecutadas:            cntEjecutadasPS,
    descartadasPorSlots:   0,
    descartadasPorRiesgo:  cntDescRiesgoPS,
    descartadasPorCapital: cntDescCapitalPS,
    // Aviso: operaciones ejecutadas que se dimensionaron con la distancia asumida por no tener
    // stop conocido en la vela de entrada (ver _stopInicial).
    sinStopInicial:        cntSinStopPS,
    distanciaAsumidaPct:   assumedPctShown,
    winRateDescartadas:    pnlDescartadosPS.length ? _descWinsPS.length / pnlDescartadosPS.length * 100 : null,
    pfDescartadas:         _descGrossLossPS > 0 ? _descGrossWinPS / _descGrossLossPS : _descGrossWinPS > 0 ? 99 : null,
    pnlHipoteticoDescartadas: pnlHipEurPS,
  }

  return {
    simpleCurve, compoundCurve, bhCurve, occupancyCurve, startDate,
    executedTrades, floatSimpleCurve, floatCompoundCurve,
    tInvEstrategia, avgCapOccupancy, senalStats: senalStatsPS,
    ..._seriesPorActivoPool(sampledDates, _ejeActivos, executedTrades, allCandidates, capitalAtEntryMap, symbolDataMap, capitalIni),
    ..._calcDD(simpleCurve, compoundCurve, bhCurve, capitalIni),
    ..._calcFloatDD(floatSimpleCurve, floatCompoundCurve, capitalIni),
    ..._ddFlotanteCompuesto(_met), avgCapOccupancyEur: _met.capInvEur, metricasActivo: _met.porActivo,
    assetTwrCurves: _met.twrPorActivo, cesiones: _met.cesiones
  }
}

// buildCustomCurves — ELIMINADA. Construia las curvas del modo "pesos personalizados" (cada activo con
// un % fijo), pero no la llamaba nadie: el modo custom se resuelve por Slots. Sin referencias en todo el
// repositorio salvo su propia definicion.

// ── Helpers ──────────────────────────────────────────────────
// §424: el B&H a partes iguales en las fechas del dibujo. La misma cuenta y en el mismo orden que antes (mismos bits); solo que las
// velas de cada activo se recortan UNA vez y la de cada fecha se busca por mitades, no recorriéndolas enteras en cada fecha.
// §441: comprar y mantener compra a la APERTURA del primer día, como la estrategia «Buy&Hold» (antes contaba desde ese cierre).
const precioDeCompraBH = (vela) => vela?.open > 0 ? vela.open : vela?.close ?? null
function _curvaBHPartesIguales(assetResults, fechas, startDate, slotBH) {
  const series = assetResults.map(ar => { const f = ar.data ? ar.data.filter(d => d.date >= startDate) : []; return { f, p0: f.length ? precioDeCompraBH(f[0]) : null } })
  return fechas.map(date => {
    let total = 0
    for (const { f, p0 } of series) {
      if (!p0) { total += slotBH; continue }
      let l = 0, h = f.length
      while (l < h) { const m = (l + h) >> 1; if (f[m].date <= date) l = m + 1; else h = m }
      total += l ? slotBH * (f[l - 1].close / p0) : slotBH
    }
    return { date, value: total }
  })
}
function _emptyCurves(startDate=null) {
  return { simpleCurve:[], compoundCurve:[], bhCurve:[], occupancyCurve:[], startDate,
    maxDDSimple:0, maxDDSimpleDate:null, maxDDCompound:0, maxDDCompoundDate:null, maxDDBH:0, maxDDBHDate:null,
    floatSimpleCurve:[], floatCompoundCurve:[],
    maxDDFloatSimple:0, maxDDFloatSimpleDate:null, maxDDFloatCompound:0, maxDDFloatCompoundDate:null }
}
function _commonDates(assetResults) {
  const dateSet = new Set()
  assetResults.forEach(ar => { if (ar.data) ar.data.forEach(d => dateSet.add(d.date)) })
  const allDates = [...dateSet].sort()
  const startDate = assetResults.reduce((mx, ar) => {
    const s = ar.startDate?.toISOString?.().split('T')[0] || ar.startDate
    return s > mx ? s : mx
  }, '0000-00-00')
  const filteredDates = allDates.filter(d => d >= startDate)
  return { allDates, startDate, filteredDates }
}

// ── Cobertura del periodo solicitado ─────────────────────────
// Hay dos topes SILENCIOSOS que hacen que un backtest cubra menos de lo pedido, y se avisan por separado
// porque sus causas son distintas:
//  · Histórico corto por activo: su primera vela es posterior al inicio pedido. Puede ser un activo que
//    empezó a cotizar más tarde o una fuente que no tiene más histórico de ese activo. Con lo que devuelve
//    fetchAV —no dice qué fuente sirvió— NO se puede distinguir cuál de las dos, así que la causa no se
//    informa en lugar de adivinarla.
//  · Recorte del modo rango: el cliente no manda `years` en modo rango y el motor caía a 5 años, así que
//    un rango largo se simulaba solo en sus últimos 5 aunque hubiera datos. Ya no ocurre: fetchData
//    descarga desde fromDate y _inicioSimulacion arranca en fromDate. La comprobación se mantiene, por su
//    condición EXACTA, como guarda: si el recorte volviera, el aviso reaparece en vez de callarse.
//  · Activos excluidos: pedidos que no tienen NINGUNA vela en el periodo, o cuya descarga no trajo nada,
//    y por eso no llegan a assetResults (el reparto de capital y el B&H se hacen sin ellos). No pueden
//    salir como cortos porque aquí solo se recorre assetResults: llegan aparte, ya calculados, en
//    `excluidos` (ver _activosExcluidos) y viajan en su propia lista, sin mezclarse con los cortos.
// Tolerancia de 10 días naturales en las dos comparaciones: el inicio pedido es una fecha de calendario y
// la primera vela real puede llegar días después por fin de semana, festivo o vela semanal.
const _TOLERANCIA_INICIO_DIAS = 10
const _diasEntre = (desde, hasta) => (new Date(hasta) - new Date(desde)) / 86400000
function _coberturaHistorico(assetResults, curves, cfg, excluidos = []) {
  const modoRango = !!(cfg?.fromDate && cfg?.toDate)
  const solicitadoDesde = modoRango ? cfg.fromDate : (curves?.startDate ?? null)
  // Por símbolo REAL: en portfolioMode cada ticker aparece una vez por estrategia con los mismos datos.
  const primera = {}, datosDesde = {}
  for (const ar of assetResults || []) {
    if (!ar?.data?.length) continue
    const sym = ar._realSymbol ?? ar.symbol
    if (sym in datosDesde) continue
    datosDesde[sym] = ar.data[0].date
    // Primera vela que la curva usa de verdad para este activo (las anteriores a startDate se descartan)
    primera[sym] = ar.data.find(d => d.date >= curves?.startDate)?.date ?? null
  }
  const cc = curves?.compoundCurve || []
  const realDesde = cc[0]?.date ?? null
  const realHasta = cc[cc.length - 1]?.date ?? null
  const cortos = solicitadoDesde
    ? Object.entries(datosDesde)
        .filter(([, desde]) => _diasEntre(solicitadoDesde, desde) > _TOLERANCIA_INICIO_DIAS)
        .map(([symbol, desde]) => ({ symbol, desde }))
        .sort((a, b) => a.desde.localeCompare(b.desde) || a.symbol.localeCompare(b.symbol))
    : []
  const recorteRango = modoRango && cfg.years == null && realDesde && curves.startDate > cfg.fromDate
    && _diasEntre(cfg.fromDate, realDesde) > _TOLERANCIA_INICIO_DIAS
    ? { pedidoDesde: cfg.fromDate, pedidoHasta: cfg.toDate, simuladoDesde: realDesde, simuladoHasta: realHasta, aniosMotor: cfg.years ?? 5 }
    : null
  // null cuando todo cubre lo pedido: la respuesta OMITE entonces el campo y el aviso desaparece solo.
  const avisos = (cortos.length || recorteRango || excluidos.length)
    ? { solicitadoDesde, solicitadoHasta: modoRango ? cfg.toDate : null, realDesde, realHasta, cortos, recorteRango, excluidos }
    : null
  return { primera, avisos }
}
function _calcDD(simpleCurve, compoundCurve, bhCurve, capitalIni) {
  const calcDD = curve => {
    let peak=curve[0]?.value||capitalIni, maxDD=0, maxDDDate=null, ddPeak=peak, ddValley=peak
    curve.forEach(p=>{ if(p.value>peak)peak=p.value; const dd=(peak-p.value)/peak*100; if(dd>maxDD){maxDD=dd;maxDDDate=p.date;ddPeak=peak;ddValley=p.value} })
    return { maxDD, maxDDDate, maxDDEur: ddValley - ddPeak }
  }
  const { maxDD:maxDDSimple, maxDDDate:maxDDSimpleDate, maxDDEur:maxDDSimpleEur } = calcDD(simpleCurve)
  const { maxDD:maxDDCompound, maxDDDate:maxDDCompoundDate, maxDDEur:maxDDCompoundEur } = calcDD(compoundCurve)
  const { maxDD:maxDDBH, maxDDDate:maxDDBHDate, maxDDEur:maxDDBHEur } = calcDD(bhCurve)
  return { maxDDSimple, maxDDSimpleDate, maxDDCompound, maxDDCompoundDate, maxDDBH, maxDDBHDate, maxDDSimpleEur, maxDDCompoundEur, maxDDBHEur }
}
function _calcFloatDD(floatSimpleCurve, floatCompoundCurve, capitalIni) {
  const calcDD = curve => {
    if(!curve?.length) return { maxDD:0, maxDDDate:null, maxDDEur:0 }
    let peak=curve[0]?.value||capitalIni, maxDD=0, maxDDDate=null, ddPeak=peak, ddValley=peak
    curve.forEach(p=>{ if(!p)return; if(p.value>peak)peak=p.value; const dd=(peak-p.value)/peak*100; if(dd>maxDD){maxDD=dd;maxDDDate=p.date;ddPeak=peak;ddValley=p.value} })
    return { maxDD, maxDDDate, maxDDEur: ddValley - ddPeak }
  }
  const { maxDD:maxDDFloatSimple, maxDDDate:maxDDFloatSimpleDate, maxDDEur:maxDDFloatSimpleEur } = calcDD(floatSimpleCurve)
  const { maxDD:maxDDFloatCompound, maxDDDate:maxDDFloatCompoundDate, maxDDEur:maxDDFloatCompoundEur } = calcDD(floatCompoundCurve)
  return { maxDDFloatSimple, maxDDFloatSimpleDate, maxDDFloatCompound, maxDDFloatCompoundDate, maxDDFloatSimpleEur, maxDDFloatCompoundEur }
}

// ── MÉTRICAS SOBRE EL EJE DIARIO COMPLETO ────────────────────────────────────
// PRINCIPIO: las métricas se miden aquí, barra a barra, sobre TODAS las fechas del periodo. El muestreo
// (_sampledWithChanges) existe solo para dibujar. Hasta V9.765 el Max DD flotante, el T.invertido y el
// Cap.invertido% se calculaban sobre las ~400 fechas muestreadas, que además fuerzan dentro todas las
// entradas y salidas: los días con posición quedaban sobrerrepresentados y las dos ocupaciones salían
// sesgadas al alza, mientras el Max DD podía saltarse el extremo real por caer entre dos muestras.
//
// `posiciones` normaliza los cuatro modos de asignación a una sola forma:
//   { clave, entryDate, exitDate, coste, realizado, entryPx, precios }
//   clave     símbolo REAL (_claveActivo), para agrupar por activo
//   coste     capital que sale de la caja al abrir la posición
//   realizado resultado en euros que se consolida al cerrarla
//   precios   barras del activo filtradas desde startDate, ascendentes
// De ahí salen, con las mismas cuentas para todos los modos:
//   patrimonio(fecha)   = capital inicial + realizado acumulado + P&L no realizado a precio de mercado
//   contribución(activo)= realizado acumulado del activo + su P&L no realizado   (arranca en cero)
//
// COSTE: una sola pasada por fechas, con punteros incrementales sobre las posiciones ordenadas por
// entrada y por salida y un cursor de precio por posición. Nunca recorre todas las operaciones en cada
// día —recorrer todas las operaciones por barra es O(días × operaciones)—, sino O(días + Σ días
// abiertos), que es lo que aguanta un periodo de 40 años con muchas operaciones.
const _FIN = '9999-99-99'   // exitDate ausente = sigue abierta al final del periodo
const _cmpFecha = (a, b) => a < b ? -1 : a > b ? 1 : 0

function _nuevoEstadoDD(capitalIni, primeraFecha) {
  return { valor: capitalIni, pico: capitalIni, picoFecha: primeraFecha,
    maxDD: 0, maxDDEur: 0, maxDDFechaPico: null, maxDDFechaValle: null,
    realizado: 0, dias: 0, sumaCoste: 0, sumaPct: 0,
    // Rendimiento ponderado por tiempo: valor de mercado al cierre de AYER y producto acumulado de los
    // factores diarios. Arranca en 1, o sea en 0 %.
    valorPrev: 0, twr: 1, serie: [] }
}
// Mismo cálculo de drawdown para la estrategia y para cada activo: esa es toda la gracia de tenerlo en
// una función. Se llama solo los días en que el valor cambia; un valor que no se mueve no puede crear un
// drawdown nuevo, así que saltárselos no altera el resultado y ahorra el recorrido.
function _pasoDD(st, valor, date) {
  st.valor = valor
  if (valor > st.pico) { st.pico = valor; st.picoFecha = date }
  if (st.pico > 0) {
    const dd = (st.pico - valor) / st.pico * 100
    if (dd > st.maxDD) {
      st.maxDD = dd; st.maxDDEur = valor - st.pico
      st.maxDDFechaPico = st.picoFecha; st.maxDDFechaValle = date
    }
  }
}
// Barra vigente en `date`, con su cursor incremental. El cursor solo avanza, y cada posición se consulta
// en fechas crecientes, así que el coste total es lineal en barras y no en barras × días.
function _barraDe(pos, date) {
  const arr = pos.precios
  if (!arr || !arr.length) return null
  let i = pos._i || 0
  while (i + 1 < arr.length && arr[i + 1].date <= date) i++
  pos._i = i
  return arr[i].date <= date ? arr[i] : null
}
function _precioDe(pos, date) {
  const b = _barraDe(pos, date)
  return b ? b.close : null
}
function _resumeEstado(st, nFechas) {
  return {
    maxDD: st.maxDD, maxDDEur: st.maxDDEur,
    maxDDFechaPico: st.maxDDFechaPico, maxDDFechaValle: st.maxDDFechaValle,
    tInv: nFechas ? (st.dias / nFechas) * 100 : 0,
    capInvPct: nFechas ? st.sumaPct / nFechas : 0,
    capInvEur: nFechas ? st.sumaCoste / nFechas : 0,
  }
}
// `ejeDibujo` son las fechas en las que se emite un punto de la curva de rendimiento por activo. El
// cálculo va siempre sobre el eje COMPLETO; el eje de dibujo solo decide cuándo se anota.
function _metricasEjeCompleto(fechas, posiciones, capitalIni, ejeDibujo) {
  const nF = fechas?.length || 0
  const vacio = { maxDD:0, maxDDEur:0, maxDDFechaPico:null, maxDDFechaValle:null, tInv:0, capInvPct:0, capInvEur:0 }
  if (!nF) return { ...vacio, porActivo: {}, twrPorActivo: {}, cesiones: {} }
  const enEjeDibujo = new Set(ejeDibujo && ejeDibujo.length ? ejeDibujo : fechas)
  const primera = fechas[0]
  // Copias propias: el cursor de precio (_i) se guarda en el objeto, y las dos ordenaciones no deben
  // tocar el array de quien llama.
  const pos = (posiciones || []).filter(p => p && p.entryDate && Number.isFinite(p.coste) && Number.isFinite(p.realizado))
    .map(p => ({ ...p, _i: 0 }))
  const porEntrada = [...pos].sort((a, b) => _cmpFecha(a.entryDate, b.entryDate))
  const porSalida  = [...pos].sort((a, b) => _cmpFecha(a.exitDate || _FIN, b.exitDate || _FIN))

  const estrategia = _nuevoEstadoDD(capitalIni, primera)
  const porActivo = new Map()
  const estadoDe = (k) => {
    let st = porActivo.get(k)
    if (!st) { st = _nuevoEstadoDD(capitalIni, primera); porActivo.set(k, st) }
    return st
  }
  ;[...new Set(pos.map(p => p.clave))].forEach(k => estadoDe(k))

  let iEnt = 0, iSal = 0, realizado = 0
  let abiertas = []
  const cesiones = {}   // id de posición → {cesionPct, maxPx, maxFecha}
  for (const date of fechas) {
    // 1. Cierres del día: consolidan su resultado. Sus activos quedan "tocados" para que la curva de
    //    contribución de cada uno recoja hoy el salto de no realizado a realizado.
    const tocados = new Set()
    const salidaAct = new Map(), entradaAct = new Map()
    while (iSal < porSalida.length && (porSalida[iSal].exitDate || _FIN) <= date) {
      const p = porSalida[iSal++]
      // CESIÓN DESDE EL MÁXIMO: cuánto se devolvió entre el pico de la operación y su salida. Es cero o
      // negativa. No es el drawdown clásico: el punto final está FIJADO en la salida, no es el peor valle.
      // La barra de salida también cuenta —la posición vive ese día hasta el cierre— y el bucle de arriba
      // no la visita, porque allí ya está cerrada; por eso se pliega aquí.
      if (p.exitDate) {
        const bSal = _barraDe(p, p.exitDate)
        if (bSal) {
          const altoSal = Number.isFinite(bSal.high) ? bSal.high : bSal.close
          if (Number.isFinite(altoSal) && (p._max == null || altoSal > p._max)) { p._max = altoSal; p._maxFecha = bSal.date }
        }
        const cierre = Number.isFinite(p.exitPx) ? p.exitPx : (bSal && Number.isFinite(bSal.close) ? bSal.close : null)
        // Guardas: sin máximo finito y positivo no hay porcentaje que calcular, y el campo se queda a null
        // en vez de inventarse un cero que se leería como "no cedió nada".
        if (p.id && Number.isFinite(p._max) && p._max > 0 && cierre != null) {
          cesiones[p.id] = {
            cesionPct: _r2(((cierre - p._max) / p._max) * 100),
            maxPx: p._max,
            maxFecha: p._maxFecha ?? null,
          }
        }
      }
      realizado += p.realizado
      estadoDe(p.clave).realizado += p.realizado
      // Valor con el que la posición SALE hoy: lo que costó más lo que dejó. Es el flujo de salida del
      // rendimiento ponderado por tiempo, porque a partir de mañana ese dinero ya no está invertido.
      salidaAct.set(p.clave, (salidaAct.get(p.clave) || 0) + p.coste + p.realizado)
      tocados.add(p.clave)
    }
    // 2. Entradas del día. Su coste es el flujo de ENTRADA: entra a mitad de camino, así que se suma a la
    //    base del día y no cuenta como rendimiento.
    while (iEnt < porEntrada.length && porEntrada[iEnt].entryDate <= date) {
      const p = porEntrada[iEnt++]
      abiertas.push(p)
      entradaAct.set(p.clave, (entradaAct.get(p.clave) || 0) + p.coste)
    }
    // 3. Las que siguen vivas aportan coste y P&L no realizado; las cerradas salen de la lista.
    let costeDia = 0, noRealDia = 0
    const costeAct = new Map(), flotAct = new Map()
    // Valor de mercado de lo que sigue ABIERTO al cierre, por activo. Va aparte de costeAct a propósito:
    // aquel cuenta también las operaciones que abren y cierran hoy —para el Cap.invertido, donde sí
    // ocuparon capital—, y aquí no deben estar: su dinero ya ha salido y se contabiliza como flujo.
    const valorAct = new Map()
    const vivas = []
    for (const p of abiertas) {
      if ((p.exitDate || _FIN) <= date) {
        // Abre y cierra el MISMO día: ocupó capital hoy aunque no llegue a la noche. Sin esto no contaba
        // para nada, porque el mapa de capital de entrada de los modos de pool no la registra.
        if (p.entryDate === date) {
          costeDia += p.coste
          costeAct.set(p.clave, (costeAct.get(p.clave) || 0) + p.coste)
        }
        continue
      }
      vivas.push(p)
      const barra = _barraDe(p, date)
      const px = barra ? barra.close : null
      // Máximo alcanzado durante la operación, con el HIGH de cada barra. Una comparación por posición y
      // día, dentro del recorrido que ya se hacía: no añade ninguna pasada.
      if (barra) {
        const alto = Number.isFinite(barra.high) ? barra.high : barra.close
        if (Number.isFinite(alto) && (p._max == null || alto > p._max)) { p._max = alto; p._maxFecha = barra.date }
      }
      const flot = (px != null && p.entryPx > 0) ? ((px - p.entryPx) / p.entryPx) * p.coste : 0
      // §440: lo invertido, a su valor de HOY (lo que costó + lo que ha subido): con el coste, una posición que se dobla parecía media.
      costeDia += p.coste + flot
      noRealDia += flot
      costeAct.set(p.clave, (costeAct.get(p.clave) || 0) + p.coste + flot)
      flotAct.set(p.clave, (flotAct.get(p.clave) || 0) + flot)
      valorAct.set(p.clave, (valorAct.get(p.clave) || 0) + p.coste + flot)
    }
    abiertas = vivas
    // 4. Estrategia: patrimonio flotante del día y ocupación sobre ÉL, no sobre la curva realizada.
    const patrimonio = capitalIni + realizado + noRealDia
    _pasoDD(estrategia, patrimonio, date)
    if (costeDia > 0) {
      estrategia.dias++
      estrategia.sumaCoste += costeDia
      if (patrimonio > 0) estrategia.sumaPct += costeDia / patrimonio * 100
    }
    // 5. Activos: mismo denominador que la estrategia, para que los Cap.inv% sumen el suyo.
    for (const [k, c] of costeAct) {
      const st = estadoDe(k)
      st.dias++
      st.sumaCoste += c
      if (patrimonio > 0) st.sumaPct += c / patrimonio * 100
      tocados.add(k)
    }
    for (const k of flotAct.keys()) tocados.add(k)
    for (const k of tocados) {
      const st = estadoDe(k)
      _pasoDD(st, capitalIni + st.realizado + (flotAct.get(k) || 0), date)
    }
    // 6. Rendimiento PONDERADO POR TIEMPO de cada activo. Es un retorno del dinero invertido, no del
    //    patrimonio: los días sin posición no rinden nada y la curva se queda plana.
    //        base = valor de ayer + lo que entra hoy
    //        fin  = valor de hoy  + lo que sale hoy
    //        r    = fin/base − 1
    //    Los flujos del día entran en la base y en el fin sin generar rendimiento por sí mismos, que es
    //    lo que hace que el resultado no dependa de cuándo se mete o se saca dinero. Con posiciones
    //    concurrentes del mismo activo —el mismo ticker en dos estrategias de una multicartera— quedan
    //    ponderadas por su capital de forma automática, porque lo que se suma son euros de valor.
    const activosHoy = new Set([...valorAct.keys(), ...salidaAct.keys(), ...entradaAct.keys()])
    for (const k of activosHoy) {
      const st = estadoDe(k)
      const V = valorAct.get(k) || 0
      const base = st.valorPrev + (entradaAct.get(k) || 0)
      const fin  = V + (salidaAct.get(k) || 0)
      if (base > 0 && Number.isFinite(base) && Number.isFinite(fin)) {
        const factor = fin / base
        // Un factor no finito o negativo sería un dato roto, no una pérdida: se ignora el día antes que
        // envenenar el producto acumulado. Un factor 0 sí es válido: una pérdida total.
        if (Number.isFinite(factor) && factor >= 0) st.twr *= factor
      }
      st.valorPrev = Number.isFinite(V) ? V : 0
    }
    // 7. Punto de la curva, solo en las fechas que se dibujan. Los activos sin actividad hoy conservan su
    //    acumulado, así que su línea sale plana sin necesidad de tocarlos arriba.
    if (enEjeDibujo.has(date)) {
      for (const st of porActivo.values()) st.serie.push({ date, value: _r2((st.twr - 1) * 100) })
    }
  }
  const resumenActivos = {}, twrActivos = {}
  for (const [k, st] of porActivo) { resumenActivos[k] = _resumeEstado(st, nF); twrActivos[k] = st.serie }
  return { ..._resumeEstado(estrategia, nF), porActivo: resumenActivos, twrPorActivo: twrActivos, cesiones }
}
// El Max DD flotante de la estrategia sustituye al que _calcFloatDD saca de la curva muestreada,
// conservando los mismos nombres de campo para que el frontend no tenga que enterarse. Se escribe
// DESPUÉS de esparcir _calcFloatDD en el objeto de retorno, que es quien pierde con el empate.
function _ddFlotanteCompuesto(met) {
  return {
    maxDDFloatCompound:     met.maxDD,
    maxDDFloatCompoundDate: met.maxDDFechaValle,
    maxDDFloatCompoundEur:  met.maxDDEur,
  }
}
// Adaptadores: cada modo entrega sus posiciones en la forma común.
// Pool (compartido, concentrado, position sizing): executedTrades ya son las ejecuciones reales, con el
// capital de entrada y el resultado en euros. Incluyen las de entrada y salida el mismo día, que
// capitalAtEntryMap no registra; por eso se leen de aquí y ese mapa se queda como está.
function _posicionesPool(executedTrades, symbolDataMap) {
  return (executedTrades || []).map(t => ({
    // `id` con el símbolo SINTÉTICO, que es lo único único por posición abierta: en multicartera el mismo
    // ticker puede abrir el mismo día en dos estrategias, y por símbolo real chocarían.
    id:        `${t.symbol}:${t.entryDate}`,
    clave:     _claveActivo(t),
    entryDate: t.entryDate,
    exitDate:  t.exitDate || null,
    coste:     t._capitalAtEntry,
    realizado: t.pnlSimple,
    entryPx:   t.entryPx ?? t.entryPrice ?? null,
    exitPx:    t.exitPx ?? t.exitPrice ?? null,
    precios:   symbolDataMap[t.symbol] || [],
  }))
}
// Slots: cada activo compone dentro de su propio slot, así que el resultado NO es pnlSimple (calculado
// sobre la asignación fija) sino el incremento compuesto. capitalTras es el capital tras el trade, y
// deshaciendo su retorno sale el capital con el que entró.
function _posicionesSlots(assetResults, startDate) {
  const pos = []
  ;(assetResults || []).forEach(ar => {
    const precios = ar.data ? ar.data.filter(d => d.date >= startDate) : []
    const clave = _claveActivo(ar)
    ;(ar.trades || []).forEach(t => {
      if (!isFinite(t.pnlPct) || !Number.isFinite(t.capitalTras)) return
      // Igual que en buildSlotsCurves: con comision, deshacer el retorno no da el capital de
      // entrada. `_capitalAtEntry` lo trae la operacion cuando hay comision.
      const coste = t._capitalAtEntry ?? t.capitalTras / (1 + t.pnlPct / 100)
      if (!Number.isFinite(coste)) return
      pos.push({
        id: `${ar.symbol}:${t.entryDate}`,
        clave, entryDate: t.entryDate, exitDate: t.exitDate || null,
        coste, realizado: t.capitalTras - coste,
        entryPx: t.entryPx ?? t.entryPrice ?? null,
        exitPx: t.exitPx ?? t.exitPrice ?? null,
        // Slots no pasa por los candidatos del pool, así que el high sale de la MISMA serie de barras del
        // activo (ar.data filtrada), que es la que ya se guarda aquí en `precios`.
        precios,
      })
    })
  })
  return pos
}

// ── buildTrades: convierte rawTrades {entryDate,exitDate,entryPrice,exitPrice} a trades enriquecidos ──
// Copia exacta de datos.js para mantener formato compatible con curvas de equity
// REALISMO DEL PRECIO. `barras` llega para poder comprobar que el precio declarado por la
// estrategia existió en su vela. Si no, la operación se ejecuta en la apertura: el hueco de
// apertura disparó la orden al abrir. Ver lib/precioEnVela.js. Sin `barras` no se toca nada,
// así que una llamada antigua se comporta igual que siempre.
function buildTrades(rawTrades, capitalIni, allocationPct = 100, barras = null, comisiones = null) {
  const fixedAlloc = capitalIni * (allocationPct / 100)
  let compoundCapital = capitalIni
  const conCom = !sinComisiones(comisiones)
  // Mismo indice que en datos.js: una sola pasada por serie, no un find por operacion.
  const idxBarras = barras ? indicePorFecha(barras) : null
  return (barras ? ajustaPreciosAVela(rawTrades, barras) : rawTrades)
    .filter(t => t.entryDate && t.exitDate && t.entryPrice > 0 && t.exitPrice > 0)
    .map(t => {
      // COMISIONES. La de COMPRA se paga ANTES de comprar, asi que reduce el capital que entra en el
      // mercado y con el las acciones; la de VENTA sale del importe que se recupera. Es la regla de
      // Sergi: capital invertido = asignado − comision de compra, capital final = invertido ×
      // (1 + pnlPct/100) − comision de venta. Restarla del RESULTADO en vez del capital invertido
      // daria `comision × pnlPct` de mas, y la comprobacion a mano de tres operaciones lo cazo.
      //
      // La cuenta sigue partiendo de los PRECIOS y las acciones, no de netoDeOperacion: esa funcion
      // parte de pnlPct, y rehacerla desde el porcentaje cambiaria el orden de las operaciones en
      // coma flotante y moveria los resultados de hoy en los ultimos digitos. Con comision cero cada
      // resta es de 0 exacto, asi que esta funcion devuelve lo mismo que siempre, bit a bit.
      const pnlPct         = (t.exitPrice / t.entryPrice - 1) * 100
      const comCompraS     = conCom ? comisionDe({ importeCompra: fixedAlloc }, comisiones).compra : 0
      const invSimple      = fixedAlloc - comCompraS
      const sharesSimple   = invSimple / t.entryPrice
      const brutoSimple    = (t.exitPrice - t.entryPrice) * sharesSimple
      const comVentaS      = conCom ? comisionDe({ importeVenta: invSimple + brutoSimple }, comisiones).venta : 0
      const comSimple      = comCompraS + comVentaS
      const pnlSimple      = brutoSimple - comCompraS - comVentaS

      const compAlloc      = compoundCapital * (allocationPct / 100)
      const comCompraC     = conCom ? comisionDe({ importeCompra: compAlloc }, comisiones).compra : 0
      const invCompound    = compAlloc - comCompraC
      const sharesCompound = invCompound / t.entryPrice
      const brutoCompound  = (t.exitPrice - t.entryPrice) * sharesCompound
      const comVentaC      = conCom ? comisionDe({ importeVenta: invCompound + brutoCompound }, comisiones).venta : 0
      const comComp        = comCompraC + comVentaC
      compoundCapital     += brutoCompound - comCompraC - comVentaC

      const dias = Math.max(1, Math.round((new Date(t.exitDate) - new Date(t.entryDate)) / 86400000))
      // El MISMO drawdown por operacion que datos.js, de la misma funcion y con las mismas velas,
      // para que una operacion no cambie de drawdown segun la pantalla desde la que se mire. Los
      // modos de pool copian la operacion con ...trade, asi que el campo llega tambien a la
      // cartera y al Gantt sin tocar nada mas.
      return { ...t, shares: sharesSimple, pnlSimple, pnlPct, capitalTras: compoundCapital, dias,
        // Los campos de la comision SOLO viajan cuando hay comision: con comision cero la respuesta
        // tiene que ser identica byte a byte a la de antes de este cambio. Quien los lee lo hace con
        // `campo ?? la expresion de siempre`, asi que el camino viejo sigue siendo el camino por
        // defecto. `_capitalAtEntry` es el capital compuesto asignado a la operacion: con comision,
        // `capitalTras / (1 + pnlPct/100)` ya no lo recupera.
        ...(conCom ? { pnlNeto: pnlSimple,
                       pnlPctNeto: fixedAlloc > 0 ? pnlSimple / fixedAlloc * 100 : pnlPct,
                       comision: comSimple, comisionCompuesta: comComp,
                       _capitalAtEntry: compAlloc } : {}),
        ddOperacion: barras ? ddPctDeOperacion(t, barras, idxBarras) : null }
    })
}

// rsPercentil de las barras de un activo (V9.1005): el percentil de su fuerza relativa entre los miembros del Nasdaq-100 de
// cada día (lib/fuerzaRelativa.js), leído de la caché con el proveedor de la petición; sin proveedor o sin datos, null.
async function rsPercentilDe(fr, ticker, barras, semanal) {
  let pf = null
  if (fr && barras?.length) { try { pf = await fr(ticker, barras[0].date, barras[barras.length - 1].date) } catch (e) { console.log(`[fuerza-relativa] ${ticker}: ${e.message}`) } }
  return pf ? percentilesParaBarras(barras, pf, semanal) : (barras || []).map(() => null)
}

// ── runCodeJsAsset: ejecuta code_js de una estrategia sobre un activo ──
// Sandbox idéntica a datos.js. Si falla → { trades:[], indicators:{}, filterZones:[] }
// `per` = { desde, iDesde }: `data` llega CON calentamiento y `per` dice donde empieza el periodo.
// Sin `per` se comporta como antes (todo es periodo), para que ninguna llamada antigua cambie.
// `per.grafico`: true para normalizar y devolver el `grafico` de la estrategia. Solo lo pide asset-detail;
// la cartera no lo envía —por tamaño, el mismo motivo por el que existe asset-detail— y así ni lo calcula.
// `per.hasta` y `per.conocidasGrafico` solo cuentan para ese `grafico`. Ver lib/graficoEstrategia.js.
export function runCodeJsAsset(data, sp500Data, codeJs, slotCapital, years, cfg, per = null, comisiones = null) {
  try {
    const iDesde = Math.max(0, Math.floor(per?.iDesde ?? 0) || 0)
    const desde  = per?.desde ?? null
    // LAS ESTRATEGIAS SOLO VEN VELAS CERRADAS. La vela en curso no entra en run(): su cierre todavía
    // va a cambiar. Ver lib/sesion.js. Los indicadores se devuelven con la longitud de `data`,
    // rellenando esa última posición, porque quien los consume los alinea por índice con las barras
    // (asset-detail los rechaza si la longitud no cuadra) y el gráfico sí pinta la vela en curso.
    const cerradas = soloCerradas(data)
    const faltan = data.length - cerradas.length
    const sp500Map = {}
    if (sp500Data) sp500Data.forEach(d => { sp500Map[d.date] = d.close })
    // rsPercentil (V9.1005): solo si se pasa en `per` (la estrategia nombra el campo); alineado con `data`.
    const enrichedData = cerradas.map((d, i) => ({ ...d, sp500Close: sp500Map[d.date] ?? null, ...(per?.rsPercentil ? { rsPercentil: per.rsPercentil[i] ?? null } : {}) }))
    // Una estrategia del editor (V9.1014): su definición, con el intérprete; per.referencias, las velas de su filtro de mercado.
    const runFn = esFuenteEditor(codeJs) ? runDeEditor(codeJs, { referencias: per?.referencias || {}, desde, ...(per?.puedeEntrar ? { puedeEntrar: per.puedeEntrar } : {}) })
      : new Function('calcEMA','calcSMA','calcRSI','calcATR','calcMACD', `"use strict";\n${codeJs}\nreturn run;`)(_libEMA, calcSMA, calcRSI, _libATR, calcMACD)
    const result = runFn(enrichedData, {
      ...(cfg || {}),
      capital_ini:    slotCapital,
      years:          years ?? 5,   // el de la simulación: los params de la estrategia no lo pisan
      allocation_pct: 100,
    })
    const rawTrades   = result.trades      ?? []
    const indicatorsCrudos = result.indicators  ?? {}
    // Primero se tapa la vela en curso, que run() no vio y el grafico si pinta; despues se recorta a
    // la rejilla del PERIODO, porque quien los consume los alinea por indice con las barras del
    // periodo y asset-detail rechaza cualquier otra longitud. Ver lib/periodo.js.
    const indicators  = recortaIndicadores(
      faltan
        ? Object.fromEntries(Object.entries(indicatorsCrudos).map(([k, v]) =>
            [k, Array.isArray(v) ? v.concat(new Array(faltan).fill(null)) : v]))
        : indicatorsCrudos,
      iDesde, data.length - iDesde)
    const filterZones = result.filterZones ?? []
    // Flush virtual: posición abierta al final del periodo. La última vela CERRADA, no la última
    // que llegó: el cierre por fin de periodo tampoco puede usar una vela a medias.
    const lastBar = cerradas[cerradas.length - 1]
    const openPos = result.openPosition ?? null
    if (openPos && openPos.entryDate && openPos.entryPrice > 0) {
      // Convención nueva: la estrategia expone openPosition explícitamente
      rawTrades.push({
        entryDate:     openPos.entryDate,
        exitDate:      lastBar.date,
        entryPrice:    openPos.entryPrice,
        exitPrice:     lastBar.close,
        stopPx:        openPos.stopPx ?? null,
        exitReason:    'virtual_close',
        _virtualClose: true,
      })
    } else if (rawTrades.length > 0) {
      // Fallback: convención antigua (push sin exitDate en entrada)
      const lastRaw = rawTrades[rawTrades.length - 1]
      if (lastRaw && !lastRaw.exitDate && lastRaw.entryPrice > 0) {
        rawTrades[rawTrades.length - 1] = {
          ...lastRaw,
          exitDate:      lastBar.date,
          exitPrice:     lastBar.close,
          _virtualClose: true,
        }
      }
    }
    // SOLO cuentan las operaciones cuya ENTRADA esta dentro del periodo. La estrategia ha visto el
    // calentamiento y puede haber abierto antes: esas no son del periodo. Se descartan ANTES de
    // buildTrades para que el capital compuesto arranque en la primera operacion del periodo, que es
    // lo que significa «el capital inicial empieza en la fecha de inicio».
    const heredadas  = desde ? posicionesHeredadas(rawTrades, desde) : []
    const delPeriodo = desde ? rawTrades.filter(t => t.entryDate >= desde) : rawTrades
    const trades = buildTrades(delPeriodo, slotCapital, 100, cerradas, comisiones)
    // Las zonas del calentamiento existen pero no son del backtest y el grafico no las puede pintar.
    const zonas = desde ? filterZones.filter(z => !z?.from || z.from >= desde) : filterZones
    // Calculado sobre los indicadores CRUDOS: la longitud que se comprueba es la de las velas vistas.
    const grafico = per?.grafico === true
      ? normalizaGrafico(result.grafico, {
          fechasVistas: cerradas.map(d => d.date), iDesde, n: data.length - iDesde, desde, hasta: per?.hasta ?? null,
          fechaEnCurso: faltan ? data[data.length - 1].date : null,
          indicators: indicatorsCrudos, conocidas: per?.conocidasGrafico,
        })
      : null
    return { trades, indicators, filterZones: zonas, heredadas, ...(grafico ? { grafico } : {}) }
  } catch(e) {
    console.error('[runCodeJsAsset] error:', e.message)
    return { trades: [], indicators: {}, filterZones: [], heredadas: [] }
  }
}

// La pausa entre tandas es para no saturar a Yahoo: si la tanda ha salido entera de lo guardado (nadie ha llamado a Yahoo), sobra (§424).
const pausaSiYahoo = async (antes) => { if (llamadasYahoo() !== antes) await new Promise(r => setTimeout(r, 400)) }

// ── Max Drawdown del precio de cierre (para B&H por activo) ──
function _calcPriceMaxDD(data, startDate) {
  const filtered = startDate ? data.filter(d => d.date >= startDate) : data
  if (!filtered.length) return { pct: 0, factor: 0 }
  const p0 = filtered[0].close
  let peak = filtered[0].close, maxDD = 0, ddPeak = peak, ddValley = peak
  filtered.forEach(d => {
    if (d.close > peak) peak = d.close
    const dd = (peak - d.close) / peak * 100
    if (dd > maxDD) { maxDD = dd; ddPeak = peak; ddValley = d.close }
  })
  return { pct: maxDD, factor: p0 > 0 ? (ddValley - ddPeak) / p0 : 0 }
}

// ── assetStats: métricas por activo con UNA sola convención en los cuatro modos ───────────────
// CONTRIBUCIÓN SOBRE EL CAPITAL INICIAL. La fila de un activo responde "cuánto aporta este activo a la
// cartera", no "cómo le fue al capital que le tocó". Antes cada modo usaba su propia base —slotCapital en
// Slots, el capital medio de entrada en Concentrado— y la fila del activo no se podía comparar ni con la
// de su estrategia ni con la del mismo activo en otro modo.
//   Max DD    sobre la curva `capital inicial + contribución del activo`, con la MISMA función que usa la
//             estrategia (_metricasEjeCompleto). Con un único activo esa curva ES la de la estrategia,
//             así que el Max DD sale idéntico por construcción, no por casualidad.
//   T.inv     días del eje COMPLETO con posición abierta en ese activo.
//   Cap.inv%  media diaria de (valor de mercado de lo abierto en el activo, §440 / patrimonio flotante de la ESTRATEGIA):
//             mismo denominador para todos, así que los porcentajes por activo suman el de la estrategia.
//   Cap.inv€  el mismo capital medio invertido, en euros. Sustituye a capInvertidoTotal, que sumaba el
//             capital de entrada de todas las operaciones: rotación acumulada, el mismo euro contado
//             tantas veces como se usara, y por eso salían 599.567 € con una cartera de 10.000 €.
//   G.Comp€   sin cambios. En los modos de pool es la suma de resultados reales del activo; en Slots, lo
//             que compuso su slot (capitalReinv − slotCapital). En ambos casos la suma por activos
//             reproduce el beneficio de la estrategia, que es capitalIni + Σ de esos mismos términos.
// `soloConEjecuciones` conserva el criterio de cada handler sobre qué filas existen: multicartera lista
// los activos que han operado; el handler normal lista todos los pedidos.
function _assetStatsUnificado({ assetResults, ejecucionesPorActivo, metricasActivo, slotCapital, startDate, esPool, pesoDe, conBreakdown, soloConEjecuciones }) {
  const claves = [], refPorClave = {}
  ;(assetResults || []).forEach(ar => {
    const k = _claveActivo(ar)
    if (!refPorClave[k]) { refPorClave[k] = ar; claves.push(k) }
  })
  return claves
    .filter(k => !soloConEjecuciones || (ejecucionesPorActivo[k] || []).length > 0)
    .map(clave => {
      const ar = refPorClave[clave]
      const ejec = ejecucionesPorActivo[clave] || []
      const m = metricasActivo?.[clave] || {}
      const wins   = ejec.filter(t => t.pnlPct >= 0)
      const losses = ejec.filter(t => t.pnlPct < 0)
      const ganSimple = ejec.reduce((s, t) => s + (t.pnlSimple || 0), 0)
      const ganComp = esPool ? ganSimple : (ar.capitalReinv ?? slotCapital) - slotCapital
      // B&H del activo: intacto, es la fila de comparación, no la de la estrategia.
      const filtData = ar.data?.filter(d => d.date >= startDate) ?? []
      const p0 = precioDeCompraBH(filtData[0])
      const pN = filtData[filtData.length - 1]?.close
      const ganBH = (p0 && pN && p0 > 0) ? slotCapital * (pN / p0 - 1) : 0
      const { pct: priceMaxDD, factor: priceMaxDDFactor } = _calcPriceMaxDD(ar.data || [], startDate)
      return {
        symbol:      clave,
        trades:      ejec.length,
        wins:        wins.length,
        losses:      losses.length,
        winRate:     ejec.length ? (wins.length / ejec.length) * 100 : 0,
        ganSimple,
        ganComp,
        totalDias:   ejec.reduce((s, t) => s + (t.dias || 0), 0),
        weight:      pesoDe(clave),
        maxDD:       m.maxDD ?? 0,
        maxDDDate:   m.maxDDFechaValle ?? null,
        maxDDEur:    m.maxDDEur ?? 0,
        tInvertido:  m.tInv ?? 0,
        capInvMedio: m.capInvPct ?? 0,
        ganBH,
        priceMaxDD,
        priceMaxDDEur: slotCapital * priceMaxDDFactor,
        capInvMedioEur: m.capInvEur ?? 0,
        ...(conBreakdown ? { _stratBreakdown: (() => {
          const porStrat = new Map()
          ejec.forEach(t => {
            if (!porStrat.has(t._stratId)) porStrat.set(t._stratId, { id: t._stratId, name: t._stratName, trades: 0 })
            porStrat.get(t._stratId).trades++
          })
          return [...porStrat.values()].sort((a, b) => b.trades - a.trades)
        })() } : {}),
      }
    })
}
// Agrupa por símbolo REAL las ejecuciones que alimentan assetStats. En los modos de pool la clave va en
// el propio trade; en Slots los trades no llevan símbolo —se lo pone quien los saca de assetResults—, así
// que la clave sale de su activo.
function _ejecucionesPorActivo(trades) {
  const porClave = {}
  ;(trades || []).forEach(t => {
    const k = _claveActivo(t)
    if (!porClave[k]) porClave[k] = []
    porClave[k].push(t)
  })
  return porClave
}
function _ejecucionesPorActivoSlots(assetResults) {
  const porClave = {}
  ;(assetResults || []).forEach(ar => {
    const k = _claveActivo(ar)
    if (!porClave[k]) porClave[k] = []
    porClave[k].push(...(ar.trades || []))
  })
  return porClave
}

// ── PORTFOLIO MODE: N estrategias × M símbolos, un único pool ────────────────
// req.body: {
//   portfolioMode: true,
//   strategies: [{ id, name, symbols[] }],   // orden = prioridad de desempate
//   cfg: { capitalIni, years, fromDate?, toDate? },
//   modoAsig: 'concentrado' | 'compartido',
//   sizeRules: { maxPosiciones },             // prioridad forzada a 'alfabetico' (Fase 2: momentum/score)
//   intervalo: 'diario' | 'semanal',
// }
// Símbolo sintético: `${ticker}#${stratOrder.padStart(3,'0')}`
// → orden alfabético del sintético = (ticker, orden_estrategia)  → desempate determinista
// → buildConcentradoCurves no se modifica; ve N activos "distintos"
// Lo que necesita el navegador para la prueba contra el azar de la cartera (lib/azarCartera.js), en formato compacto:
// las opciones del reparto; por activo, sus velas del periodo (fechas, aperturas, máximos, cierres) y TODOS sus candidatos
// (candidatoDe, con su prioridad real, su duración en velas y si pasa la puerta; en Slots, también su capital); y las
// velas del S&P 500 en la temporalidad del activo, para la fuerza relativa. Solo se calcula con conCandidatos.
// ── Universo dinámico (Fase 8a) ─────────────────────────────────────────────────────────────────────────────────────
// Campo `universo` de la petición: { regla, n, mascara: { símbolo: [[desde, hasta), …] }, elegidos: { año: [símbolo] } }
// (lo arma el cliente con universoDePeriodo de lib/universoDinamico.js a partir de public.universo_screener). La máscara solo
// limita ENTRADAS, en la fecha de ejecución de la entrada (entryDate: la vela en la que se llena la orden, igual en diario
// y en semanal), después de los filtros; las posiciones abiertas siguen hasta su salida normal. Solo con capital
// concentrado. Sin el campo, nada de esto se ejecuta y la respuesta es la de siempre.
const _FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/
function _validaUniverso(u, modoAsig) {
  if (!u || typeof u !== 'object') return { error: '«universo» no es válido.' }
  if (modoAsig !== 'concentrado') return { error: 'Con universo dinámico solo se admite capital concentrado.' }
  const m = u.mascara
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { error: '«universo.mascara» no es válida.' }
  for (const [sym, tramos] of Object.entries(m)) {
    if (!Array.isArray(tramos) || !tramos.every(t => Array.isArray(t) && t.length === 2 && _FECHA_ISO.test(t[0]) && _FECHA_ISO.test(t[1]) && t[0] < t[1]))
      return { error: `«universo.mascara» de ${sym} no es una lista de intervalos [desde, hasta).` }
  }
  const e = u.elegidos && typeof u.elegidos === 'object' ? u.elegidos : {}
  if (!Object.values(e).every(l => Array.isArray(l) && l.every(x => typeof x === 'string'))) return { error: '«universo.elegidos» no es válido.' }
  // §423: nombre (para rotularlo) y conReferencias (B&H de QQQ también con una vista): solo los manda el Backtesting.
  return { universo: { regla: String(u.regla || ''), n: Number(u.n) || null, mascara: m, elegidos: e,
    ...(u.nombre ? { nombre: String(u.nombre).slice(0, 120) } : {}), ...(u.conReferencias === true ? { conReferencias: true } : {}) } }
}
// ── Referencias independientes de la estrategia ──────────────────────────────────────────────────────────────────────
// Las curvas B&H se dibujan en las fechas MUESTREADAS de las curvas (_sampledWithChanges: cada `step` velas más las
// entradas y salidas de la estrategia), y su caída máxima se medía sobre esa muestra. Si el valle de una referencia caía
// entre dos muestras, se lo saltaba; y como las muestras dependen de las operaciones, la caída de una misma referencia
// cambiaba según la estrategia ejecutada. Ahora cada referencia se calcula sobre su eje COMPLETO, se buscan el pico y el
// valle de su caída máxima y esas dos fechas se añaden a su curva: medida sobre la curva dibujada, la caída es la del eje
// completo, igual con cualquier estrategia. Los demás puntos no cambian.
// Pico y valle de la caída máxima de una curva [{ date, value }], con la misma regla que _calcDD (nuevo pico con «>»,
// primera fecha que alcanza la caída máxima); null si no cae.
function _extremosCaida(curva) {
  if (!curva?.length) return null
  let pico = curva[0], mejor = 0, res = null
  for (const p of curva) {
    if (p.value > pico.value) pico = p
    const dd = (pico.value - p.value) / pico.value * 100
    if (dd > mejor) { mejor = dd; res = { pico: pico.date, valle: p.date } }
  }
  return res
}
// Las fechas de dibujo más el pico y el valle de la caída máxima de la referencia (en orden, sin repetir).
const _fechasConExtremos = (fechas, ext) => ext ? [...new Set([...fechas, ext.pico, ext.valle])].sort() : fechas
// B&H Diversificado sobre el eje completo de los activos (_commonDates, la misma cuenta que en los cuatro modos: capital
// inicial / nº de activos por activo, desde su primera apertura >= startDate). Sustituye bhCurve por la de siempre más el pico
// y el valle de su caída y recalcula maxDDBH, maxDDBHDate y maxDDBHEur. Los puntos que ya estaban se conservan tal cual.
function _bhDiversifEjeCompleto(curves, assetResults, capitalIni) {
  if (!curves?.bhCurve?.length || !assetResults?.length) return
  const { startDate, filteredDates } = _commonDates(assetResults)
  const slotBH = capitalIni / assetResults.length
  const series = assetResults.map(ar => { const f = ar.data ? ar.data.filter(d => d.date >= startDate) : []; return { f, p0: f.length ? precioDeCompraBH(f[0]) : null, j: -1 } })
  const valorEn = (date) => {   // las fechas llegan en orden: un cursor por activo
    let total = 0
    for (const s of series) {
      if (!s.p0) { total += slotBH; continue }
      while (s.j + 1 < s.f.length && s.f[s.j + 1].date <= date) s.j++
      total += s.j >= 0 ? slotBH * (s.f[s.j].close / s.p0) : slotBH
    }
    return total
  }
  const completa = filteredDates.map(date => ({ date, value: valorEn(date) }))
  const ext = _extremosCaida(completa)
  if (!ext) return
  const porFecha = new Map(curves.bhCurve.map(p => [p.date, p]))
  const deCompleta = new Map(completa.map(p => [p.date, p]))
  const bhCurve = _fechasConExtremos(curves.bhCurve.map(p => p.date), ext).map(d => porFecha.get(d) || deCompleta.get(d)).filter(Boolean)
  const dd = _calcDD(curves.simpleCurve, curves.compoundCurve, bhCurve, capitalIni)
  Object.assign(curves, { bhCurve, maxDDBH: dd.maxDDBH, maxDDBHDate: dd.maxDDBHDate, maxDDBHEur: dd.maxDDBHEur })
}

// Curva B&H de una serie sobre las fechas de las curvas, normalizada al capital inicial en la primera vela >= startD
// (la misma cuenta que el B&H del S&P 500 de la respuesta).
// V9.990: el B&H del S&P 500, con el mismo arreglo que QQQ en V9.966: a sus fechas de dibujo (las muestreadas de las curvas,
// que dependen de las operaciones) se añaden el pico y el valle de su caída máxima medida sobre sus propias velas del
// periodo. Así la caída de la curva dibujada es la del eje completo, igual con cualquier estrategia; los demás puntos no
// cambian.
function _fechasSp500(sp500Data, fechas, startD) {
  if (!fechas.length) return fechas
  const ultima = fechas[fechas.length - 1], eje = (sp500Data || []).filter(d => d.date >= startD && d.date <= ultima)
  return _fechasConExtremos(fechas, _extremosCaida(_curvaBHSobre(sp500Data, eje.map(d => d.date), startD, 1)))
}
function _curvaBHSobre(serie, fechas, startD, capitalIni) {
  if (!serie?.length || !fechas.length) return []
  const v0 = serie.find(d => d.date >= startD)
  if (!v0) return []
  const p0 = precioDeCompraBH(v0)
  let j = -1
  return fechas.map(date => {
    while (j + 1 < serie.length && serie[j + 1].date <= date) j++
    return j >= 0 ? { date, value: capitalIni * (serie[j].close / p0) } : null
  }).filter(Boolean)
}
// Las referencias y recuentos del universo para la respuesta: B&H de QQQ, B&H del universo (lib/universoDinamico.js: reparto
// igual entre los elegidos de cada año, rebalanceo cada 1 de enero, calculado en el eje completo y leído en las fechas
// de las curvas) y cuántas posiciones ejecutadas se cerraron en la última vela de un activo que deja de cotizar antes del
// final del periodo.
function _referenciasUniverso({ universo, assetResults, curves, qqqData, capitalIni, descartadas }) {
  const fechas = curves.simpleCurve.map(p => p.date), startD = curves.startDate, ultima = fechas[fechas.length - 1]
  const ultimaDe = Object.fromEntries(assetResults.map(ar => [ar.symbol, ar.data?.length ? ar.data[ar.data.length - 1].date : null]))
  const ultimaGlobal = Object.values(ultimaDe).filter(Boolean).sort().pop() ?? null
  const cierresSinCotizacion = (curves.executedTrades || []).filter(t => t._virtualClose && ultimaDe[t.symbol] && t.exitDate === ultimaDe[t.symbol] && ultimaDe[t.symbol] < ultimaGlobal).length
  const eje = [...new Set(assetResults.flatMap(ar => (ar.data || []).map(d => d.date)))].filter(d => d >= startD).sort()
  const series = Object.fromEntries(assetResults.map(ar => [ar.symbol, ar.data || []]))
  // §423: con una vista no hay elegidos por año: sin B&H del universo.
  const completa = Object.keys(universo.elegidos).length ? bhUniverso(universo.elegidos, series, eje, capitalIni) : []
  // Cada referencia, con el pico y el valle de su caída sobre su propio eje completo (ver _extremosCaida): el del universo,
  // el eje de sus activos; el de QQQ, sus propias velas en el periodo de las curvas.
  const bhUniversoCurve = !completa.length ? [] : _curvaBHSobre(completa.map(p => ({ date: p.date, close: p.value })), _fechasConExtremos(fechas, _extremosCaida(completa)), startD, capitalIni)
  const qqqEje = (qqqData || []).filter(d => d.date >= startD && d.date <= ultima)
  const qqqCompleta = _curvaBHSobre(qqqData, qqqEje.map(d => d.date), startD, capitalIni)
  return { regla: universo.regla, n: universo.n, ...(universo.nombre ? { nombre: universo.nombre } : {}), descartadasPorUniverso: descartadas, cierresSinCotizacion,
    qqqBHCurve: _curvaBHSobre(qqqData, _fechasConExtremos(fechas, _extremosCaida(qqqCompleta)), startD, capitalIni), bhUniversoCurve }
}

function _candidatosParaAzar({ assetResults, sp500DataTf, modoAsig, sizeRules, symbols, capitalIni, comisiones, startDate, soloSimbolos = null, entradaAlCierre = false }) {
  const opciones = { modo: modoAsig, capitalIni, n: assetResults.length, startDate,
    maxPosiciones: sizeRules.maxPosiciones ?? 5, prioridad: sizeRules.prioridad ?? 'alfabetico', momentumN: sizeRules.momentumN ?? 20,
    rsWindow: sizeRules.rsWindow ?? 63, criterioUso: sizeRules.criterioUso ?? 'desempate', rsGateThr: sizeRules.rsGateThr ?? 0,
    momGateThr: sizeRules.momGateThr ?? 10, proxGateThr: sizeRules.proxGateThr ?? 10, comisiones,
    scoreMap: sizeRules.scoreMap ?? null, symbolsList: symbols }
  // El cálculo de la prioridad viaja solo con las prioridades que miran velas (con las demás no cambia nada y la respuesta
  // queda igual byte a byte): el azar del navegador lo recalcula con estas mismas opciones.
  if (modoAsig === 'concentrado' && PRIORIDADES_CON_VELAS.includes(opciones.prioridad)) {
    opciones.calculoPrioridad = calculoPrioridadDe(sizeRules)
    const alCierre = entradaAlCierre ? assetResults.map(ar => ar.symbol) : assetResults.filter(ar => ar._entradaAlCierre === true).map(ar => ar.symbol)
    if (alCierre.length) opciones.alCierre = alCierre
  }
  const dataMap = {}, dateIdxMap = {}
  assetResults.forEach(ar => { dataMap[ar.symbol] = ar.data || []; const m = {}; (ar.data || []).forEach((d, i) => { m[d.date] = i }); dateIdxMap[ar.symbol] = m })
  const puntua = modoAsig === 'concentrado' ? creaPuntuador({ ...opciones, sp500Data: sp500DataTf, dataMap, dateIdxMap }) : null
  // soloSimbolos (candidatosDe de la petición): solo esos activos, para pedir los candidatos por tandas sin pasar del
  // límite de tamaño de la respuesta. Las opciones, la prioridad y el resto de la respuesta no cambian.
  const activos = (soloSimbolos ? assetResults.filter(ar => soloSimbolos.has(ar.symbol)) : assetResults).map(ar => {
    const d = ar.data || [], idx = dateIdxMap[ar.symbol]
    return { symbol: ar.symbol, fechas: d.map(b => b.date), abre: d.map(b => b.open), cierra: d.map(b => b.close),
      ...(opciones.prioridad === 'max52' ? { altos: d.map(b => b.high ?? null) } : {}),
      candidatos: (ar.trades || []).map(t => {
        const c = candidatoDe(ar, t)
        if (puntua) c._ps = puntua(c)
        return { ...c, velas: idx[t.entryDate] != null && idx[t.exitDate] != null ? idx[t.exitDate] - idx[t.entryDate] : null,
          pasaPuerta: modoAsig === 'concentrado' ? !bloqueaPuerta(c, opciones) : true,
          ...(modoAsig === 'slots' ? { capitalTras: t.capitalTras, _capitalAtEntry: t._capitalAtEntry ?? null } : {}) }
      }) }
  })
  return { version: 1, opciones, activos,
    sp500: sp500DataTf?.length ? { fechas: sp500DataTf.map(b => b.date), cierres: sp500DataTf.map(b => b.close) } : null }
}

async function handlePortfolioMode(req, res) {
  const {
    strategies,
    cfg,
    modoAsig = 'concentrado',
    sizeRules: sizeRulesBody = null,
    filtros: filtrosCfg,
    intervalo,
    comisiones = null,
  } = req.body
  // Si no llegan, todo a cero: el cliente todavia no las manda. Ver lib/comisiones.js.
  const _com = normalizaComisiones(comisiones)

  if (!Array.isArray(strategies) || strategies.length < 2)
    return res.status(400).json({ error: 'portfolioMode requiere strategies[] con ≥2 entradas' })
  // Con varias estrategias, unos cambios de parámetros no dicen a cuál se aplican: aquí no se admiten.
  if (req.body?.params != null) {
    const msg = 'En el modo cartera no se pueden cambiar los parámetros: cámbialos en cada estrategia.'
    return res.status(422).json({ error: 'Parámetros no válidos: ' + msg, tipo: 'parametros', errores: [msg] })
  }
  if (!cfg?.capitalIni)
    return res.status(400).json({ error: 'cfg.capitalIni requerido' })

  const sizeRules     = sizeRulesBody || {}
  const assetInterval = intervalo === 'semanal' ? '1wk' : '1d'

  try {
    // 1. Cargar code_js + params de cada estrategia desde Supabase (en paralelo)
    const stratMeta = await Promise.all(strategies.map(async (s, stratOrder) => {
      // `stratParams` aparte de `effectiveCfg`: el calentamiento se calcula con los periodos de la
      // ESTRATEGIA, no con las claves del cfg del formulario.
      const base = { ...s, stratOrder, codeJs: null, stratParams: {}, effectiveCfg: cfg }
      if (!SUPA_URL || !SUPA_KEY) return base
      try {
        const sr = await fetch(
          `${SUPA_URL}/rest/v1/strategies?id=eq.${s.id}&select=code_js,params,name,definition`,
          { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${req.headers['x-supa-jwt']}` } }
        )
        if (!sr.ok) return base
        const row = (await sr.json())?.[0] || {}
        let stratParams = {}
        try { stratParams = row.params ? (typeof row.params === 'string' ? JSON.parse(row.params) : row.params) : {} } catch(_) {}
        return {
          ...s,
          stratOrder,
          name:        s.name || row.name || s.id,
          codeJs:      fuenteDeFila(row),   // su code_js o, si es del editor, { definicion }
          stratParams,
          effectiveCfg: cfgConParams(cfg, stratParams),
        }
      } catch(_) { return base }
    }))

    // 2. Periodo, calentamiento y descarga de OHLCV con cache por ticker (cada ticker una sola vez)
    // La lista de filtros se normaliza AQUI, antes de descargar, porque sus periodos cuentan para el
    // calentamiento. El filtro es la ventana operativa: en semanal no puede ser diario (lib/filtros.js).
    const _ffP = fuerzaFiltrosSemanales(normalizaFiltrosEntrada(filtrosCfg), assetInterval === '1wk')
    const filtrosLista = _ffP.lista
    if (_ffP.forzados.length) console.log(`[filtros] cartera: estrategia semanal, filtros forzados a semanal: ${_ffP.forzados.join(', ')}`)
    const anyFiltroOn = hayFiltrosActivos(filtrosLista)
    // UN calentamiento para toda la corrida: el mayor de los que piden las estrategias y los filtros.
    // Las estrategias COMPARTEN la descarga por ticker, asi que no puede ser uno por estrategia; y
    // darle a una estrategia mas calentamiento del que necesita no cambia su resultado, solo hace que
    // sus indicadores lleguen aun mas convergidos. Ver lib/periodo.js.
    const per = normalizaPeriodo({ years: cfg.years ?? 5, fromDate: cfg.fromDate ?? null, toDate: cfg.toDate ?? null })
    const _ivCal = assetInterval === '1wk' ? 'semanal' : 'diario'
    const _esquemas = stratMeta.map(s => esquemaDeCodigo(s.codeJs))
    const nCal = Math.max(velasCalentamiento({}, filtrosLista, _ivCal),
      ...stratMeta.map((s, k) => conHistoriaFuente(velasCalentamiento(s.stratParams, filtrosLista, _ivCal,
        _esquemas[k] ? ventanasDeclaradas(_esquemas[k], s.stratParams) : null), s.codeJs, s.stratParams)))
    const _cal = { calentamiento: nCal, conCalentamiento: true }
    console.log(`[periodo] cartera (${assetInterval}): ${per.modo} ${per.desde}→${per.hasta} · calentamiento ${nCal}`)
    const allTickers = [...new Set(stratMeta.flatMap(s => s.symbols || []))]
    const tickerCache = {}      // ticker → velas del PERIODO (grafico, curvas, metricas)
    const tickerCacheCal = {}   // ticker → velas con CALENTAMIENTO (lo unico que ve la estrategia)
    const descargas = {}   // ticker → resultado de fetchDataConMotivo, para avisar de los excluidos
    const BATCH = 4
    for (let i = 0; i < allTickers.length; i += BATCH) {
      const chunk = allTickers.slice(i, i + BATCH), _ya = llamadasYahoo()
      await Promise.all(chunk.map(async ticker => {
        descargas[ticker] = await fetchDataConMotivo(ticker, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, assetInterval, nCal)
        tickerCache[ticker] = descargas[ticker].data
        tickerCacheCal[ticker] = descargas[ticker].dataConCal ?? descargas[ticker].data
      }))
      if (i + BATCH < allTickers.length) await pausaSiYahoo(_ya)
    }

    let sp500Data = null
    try { sp500Data = await fetchData('^GSPC', cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, '1d', _cal) } catch(_) {}
    // Fase 2B: SP500 en el timeframe del activo, SOLO para el gate de fuerza relativa.
    // Los demás consumidores (inyección a codeJs, filtros, B&H) siguen usando sp500Data diaria.
    // En diario, sp500DataTf === sp500Data (sin doble descarga).
    // Con calentamiento: todos los consumidores de estas series las buscan POR FECHA —un mapa, un
    // find(d => d.date >= x) o una busqueda hacia atras—, asi que unas velas de mas por delante no
    // cambian ningun resultado, y en cambio arreglan el lookback de fuerza relativa, que al principio
    // del periodo se quedaba sin velas detras.
    let sp500DataTf = sp500Data
    if (assetInterval === '1wk') { try { sp500DataTf = await fetchData('^GSPC', cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, assetInterval, _cal) } catch(_) {} }

    // 3. Pre-contar pares válidos → slotCapital correcto antes de runCodeJsAsset
    let nPairs = 0
    for (const s of stratMeta) {
      if (!s.codeJs) continue
      for (const ticker of (s.symbols || []))
        if (tickerCache[ticker]?.length) nPairs++
    }
    if (!nPairs) {
      // Si TODOS los tickers pedidos se quedaron sin datos, se dice por qué; si hay datos pero ninguna
      // estrategia con código, el mensaje de siempre.
      const excluidos = _activosExcluidos(allTickers, descargas)
      const motivo = excluidos.length === allTickers.length ? _mensajeTodosExcluidos(excluidos, cfg) : null
      return res.status(400).json({ error: motivo ?? 'No hay pares (estrategia×símbolo) con datos válidos' })
    }
    const slotCapital = cfg.capitalIni / nPairs

    // 4. runCodeJsAsset por (estrategia, símbolo) → símbolo sintético determinista
    //    Símbolo sintético: `${ticker}#${stratOrder.padStart(3,'0')}`
    //    → el orden alfabético del sintético refleja (ticker, orden_estrategia)
    //    → buildConcentradoCurves ve N activos distintos; openSlots no colisiona
    //    Nota: slotCapital pasado a runCodeJsAsset solo afecta capitalTras del
    //    historial por símbolo — el pool recalcula todo desde pnlPct × capAsignado
    const assetResults = []
    const _refsFm = {}   // velas de los filtros de mercado de las estrategias del editor, una vez por ticker
    for (const s of stratMeta) {
      if (!s.codeJs) continue
      const orderTag = String(s.stratOrder).padStart(3, '0')
      for (const ticker of (s.symbols || [])) {
        const data = tickerCache[ticker]
        if (!data?.length) continue
        const dataCal = tickerCacheCal[ticker]
        const synSym = `${ticker}#${orderTag}`
        // La estrategia ve la serie CON calentamiento; solo cuentan las entradas dentro del periodo.
        const _rsPer = usaFuerzaRelativa(s.codeJs) ? await rsPercentilDe(proveedorFuerzaRelativa(req), ticker, dataCal, assetInterval === '1wk') : null
        const _tsFm = tickersReferencia(s.codeJs)   // §149: el del filtro de mercado y los de las filas de filtro extra
        for (const _tFm of _tsFm) if (!(_tFm in _refsFm)) { try { _refsFm[_tFm] = await fetchData(_tFm, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, assetInterval, _cal) || [] } catch (_) { _refsFm[_tFm] = [] } }
        const { trades: rawTrades, heredadas } = runCodeJsAsset(dataCal, sp500Data, s.codeJs, slotCapital, cfg.years ?? 5, s.effectiveCfg,
          { desde: per.desde, iDesde: descargas[ticker].iDesde ?? 0, ...(_rsPer ? { rsPercentil: _rsPer } : {}), ...(_tsFm.length ? { referencias: Object.fromEntries(_tsFm.map(t => [t, _refsFm[t]])) } : {}) }, _com)
        // Enriquecer cada trade con metadata de estrategia
        const trades = rawTrades.map(t => ({
          ...t,
          _stratId:    s.id,
          _stratName:  s.name,
          _stratOrder: s.stratOrder,
          _realSymbol: ticker,
        }))
        const startDate = _inicioSimulacion(data, cfg, per)
        assetResults.push({
          symbol:      synSym,
          _realSymbol: ticker,
          // Serie con calentamiento, para el mapa de filtros y para la regla del «cierre anterior»:
          // el primer dia del periodo tiene que poder mirar la vela de antes.
          dataCal,
          _heredadas: heredadas ?? [],
          // Lo declara la estrategia en sus params. Lo necesita el descarte por filtro: una
          // estrategia que entra al cierre decide CON ese cierre, asi que ahi el estado de su
          // propia vela si esta disponible. Ver lib/filtroEntrada.js.
          _entradaAlCierre: s.effectiveCfg?.entradaAlCierre === true,
          _mantiene: esCompraYMantiene(s.codeJs?.definicion),   // §438
          _stratId:    s.id,
          _stratName:  s.name,
          _stratOrder: s.stratOrder,
          data,
          trades,
          capitalReinv:   trades.length ? trades[trades.length - 1].capitalTras : slotCapital,
          gananciaSimple: trades.reduce((acc, t) => acc + t.pnlSimple, 0),
          startDate,
          blockEvents: {},
        })
      }
    }

    const n = assetResults.length
    if (!n) return res.status(400).json({ error: 'No se pudieron ejecutar señales para ningún par (estrategia×símbolo)' })

    // 4b. Filtros de mercado — portar el mismo bloque del path único
    //     Se ejecuta DESPUÉS de runCodeJsAsset (assetResults ya tiene trades con metadata)
    //     y ANTES de construir curvas. Los datos auxiliares se descargan UNA sola vez.
    //     `filtrosLista` y `anyFiltroOn` se calculan en el paso 2: sus periodos cuentan para el
    //     calentamiento, asi que hay que conocerlos antes de descargar.
    const semanalPorSimbolo = {}   // ticker → serie semanal, solo si algún filtro de activo la pide
    const sinSerieSemanal = []     // tickers cuya serie semanal falló → operan sin ese filtro
    if (anyFiltroOn) {
      // Descargar UNA vez las series externas que piden los filtros de ámbito mercado. Los de
      // ámbito activo en DIARIO se evalúan sobre ar.data y no añaden ninguna petición.
      const filterAuxData = {}
      const filterFetchJobs = []
      const auxKeys = clavesAuxiliares(filtrosLista, '1wk', '1d')
      for (const akey of auxKeys) {
        const colonIdx = akey.lastIndexOf(':')
        const ticker = akey.slice(0, colonIdx), iv = akey.slice(colonIdx + 1)
        filterFetchJobs.push(fetchData(ticker, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, iv, _cal).then(r => { filterAuxData[akey] = r }).catch(() => {}))
      }
      if (filterFetchJobs.length) await Promise.all(filterFetchJobs)

      // Series SEMANALES de los propios activos, solo si algún filtro de ámbito activo las pide y el
      // backtest corre en diario (en semanal, ar.data YA son esas velas). Mismos lotes de 4 con
      // pausa de 400 ms que la descarga de activos, para no saturar al proveedor. Solo los tickers que
      // llegaron a assetResults: los excluidos no operan, así que ni se descarga ni se avisa su semanal.
      if (requiereSemanalDelActivo(filtrosLista) && assetInterval !== '1wk') {
        const tickersEnBacktest = [...new Set(assetResults.map(ar => ar._realSymbol))]
        for (let i = 0; i < tickersEnBacktest.length; i += BATCH) {
          const chunk = tickersEnBacktest.slice(i, i + BATCH), _ya = llamadasYahoo()
          await Promise.all(chunk.map(async ticker => {
            const r = await fetchData(ticker, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, '1wk', _cal)
            if (r?.length) semanalPorSimbolo[ticker] = r
            else sinSerieSemanal.push(ticker)   // fail-open: opera sin filtro, pero se avisa
          }))
          if (i + BATCH < tickersEnBacktest.length) await pausaSiYahoo(_ya)
        }
      }

      const resolveFilterData = (ticker, iv) =>
        (ticker === '^GSPC' && iv !== '1wk') ? sp500Data : (filterAuxData[`${ticker}:${iv}`] ?? sp500Data)

      // Aplicar filtro por activo — ar.data = tickerCache[ar._realSymbol]
      // rebuildCapitalTras usa {...t} → preserva _stratId/_stratName/_realSymbol
      for (const ar of assetResults) {
        // Fechas de la serie CON calentamiento: la EMA del filtro tiene que llegar convergida al
        // primer dia del periodo, y asi la regla del «cierre anterior» tiene un cierre anterior de
        // verdad el primer dia, en vez de caer en el fail-open de la primera vela.
        const assetDates = (ar.dataCal ?? ar.data).map(d => d.date)
        const alineado = (src, semanal, periodo) => semanal
          ? buildAlignedWeekly(src, assetDates, periodo)
          : (() => { const closes = buildAlignedCloses(src, assetDates); return { closes, ema: calcEMA(closes, periodo) } })()
        const filtroActivoMap = construirFiltroActivoMap(filtrosLista, {
          assetBars: ar.dataCal ?? ar.data, assetDates, alineado,
          // Aquí ar.symbol es el símbolo SINTÉTICO (`ticker#orden`); el real es _realSymbol.
          assetSymbol: ar._realSymbol ?? ar.symbol,
          assetInterval: assetInterval === '1wk' ? 'semanal' : 'diario',
          resolveMercado: (ticker, semanal) => resolveFilterData(ticker, semanal ? '1wk' : '1d'),
          resolveSemanalActivo: (sym) => semanalPorSimbolo[sym] ?? null,
        })

        // §438: «Buy&Hold» dentro de la multicartera: dentro mientras el filtro deja.
        if (ar._mantiene) {
          const meta = { _stratId: ar._stratId, _stratName: ar._stratName, _stratOrder: ar._stratOrder, _realSymbol: ar._realSymbol }
          ar.trades = buildTrades(operacionesPorFiltro(ar.data, (f) => filtroActivoMap[f] !== false, { desde: ar.startDate }), slotCapital, 100, ar.data, _com).map(t => ({ ...t, ...meta }))
          ar.capitalReinv = ar.trades.length ? ar.trades[ar.trades.length - 1].capitalTras : slotCapital
          ar.gananciaSimple = ar.trades.reduce((s, t) => s + t.pnlSimple, 0)
          continue
        }
        const filtered = filtraPorEntrada(ar.trades, filtroActivoMap, assetDates,
          { entradaAlCierre: ar._entradaAlCierre === true })
        if (filtered.length !== ar.trades.length) {
          // rebuildCapitalTras hace {...t} → _stratId/_stratName/_realSymbol se preservan
          const rebuilt = rebuildCapitalTras(filtered, slotCapital, _com)
          ar.trades = rebuilt
          ar.capitalReinv = rebuilt.length ? rebuilt[rebuilt.length - 1].capitalTras : slotCapital
          ar.gananciaSimple = rebuilt.reduce((s, t) => s + t.pnlSimple, 0)
        }
      }
    }

    // 5. Curvas — prioridad FORZADA a 'alfabetico' en esta fase
    //    (momentum/fuerza_relativa/scoreMap requieren lookups por synSym → Fase 2)
    const _maxPos   = sizeRules.maxPosiciones ?? 5
    const _momentN  = sizeRules.momentumN ?? 20
    const synList   = assetResults.map(ar => ar.symbol)
    let curves
    if (modoAsig === 'compartido') {
      curves = buildCompartidoCurves(assetResults, cfg.capitalIni, null, _com)
    } else if (modoAsig === 'positionsizing') {
      // positionsizing: sizing por riesgo desde stopPx — slotCapital=capitalIni/nPairs es inocuo
      // (igual que concentrado: pool recalcula todo desde pnlPct × capAsignado)
      // executedTrades tendrá mismo problema de pérdida de metadata → cubierto por enrichedExec
      curves = buildPositionSizingCurves(assetResults, cfg.capitalIni, sizeRules || {}, _com)
    } else {
      // concentrado — Fase 3: desempate/gate por el criterio del usuario (fuerza_relativa/momentum),
      // reutilizando el mismo motor que el path normal. sp500DataTf ya en timeframe activo.
      // score_metricas/ranking necesitan scoreMap por símbolo REAL (no mapeable a synSym en Multicartera)
      // → se degradan a 'alfabetico' de forma segura.
      const _priorRaw = sizeRules.prioridad ?? 'alfabetico'
      const _prior    = (_priorRaw === 'score_metricas' || _priorRaw === 'ranking') ? 'alfabetico' : _priorRaw
      const _criterio = sizeRules.criterioUso ?? 'desempate'
      const _rsThr    = sizeRules.rsGateThr   ?? 0
      const _momThr   = sizeRules.momGateThr  ?? 10
      const _proxThr  = sizeRules.proxGateThr ?? 10
      const _rsWindow = sizeRules.rsWindow    ?? 63
      curves = buildConcentradoCurves(
        assetResults, cfg.capitalIni, _maxPos,
        _prior, _momentN, sp500DataTf, synList, null,
        _criterio, _rsThr, _momThr, _proxThr, _rsWindow, _com, calculoPrioridadDe(sizeRules)
      )
    }
    // B&H Diversificado: su caída máxima, sobre su eje completo (igual con cualquier estrategia; ver _bhDiversifEjeCompleto).
    _bhDiversifEjeCompleto(curves, assetResults, cfg.capitalIni)

    // 6. assetStats agrupado por símbolo REAL (no sintético)
    //    buildConcentradoCurves reconstruye allCandidates con campos explícitos y pierde
    //    _stratId/_stratName/_realSymbol. Re-enriquecer executedTrades desde synMeta
    //    (assetResults sí conserva la metadata original del loop runCodeJsAsset).
    const synMeta = {}
    assetResults.forEach(ar => {
      synMeta[ar.symbol] = { _stratId: ar._stratId, _stratName: ar._stratName, _realSymbol: ar._realSymbol }
    })
    const enrichedExec = (curves.executedTrades || []).map(t => {
      const meta = synMeta[t.symbol] || {}
      return {
        ...t,
        _stratId:    t._stratId    ?? meta._stratId,
        _stratName:  t._stratName  ?? meta._stratName,
        _realSymbol: t._realSymbol ?? meta._realSymbol ?? (t.symbol || '').split('#')[0],
      }
    })
    // Fuente unificada: enrichedExec si hay executedTrades, fallback a trades directos (ya tienen metadata)
    const execSource = enrichedExec.length
      ? enrichedExec
      : assetResults.flatMap(ar => ar.trades)

    const execByRealSym = _ejecucionesPorActivo(execSource)
    const nRealSyms = Object.keys(execByRealSym).length || 1
    const assetStats = _assetStatsUnificado({
      assetResults, ejecucionesPorActivo: execByRealSym,
      metricasActivo: curves.metricasActivo, slotCapital, startDate: curves.startDate,
      esPool: true, pesoDe: () => 100 / nRealSyms, conBreakdown: true, soloConEjecuciones: true,
    })

    // 7. allTrades: restaurar symbol = realSymbol para el render de tabla (usa execSource enriquecido)
    const sourceTrades = execSource
      .map(t => _conCesion(t, curves.cesiones))
      .map(t => ({ ...t, symbol: t._realSymbol || t.symbol.split('#')[0] }))
      .sort((a, b) => (a.exitDate || '').localeCompare(b.exitDate || ''))

    // 8. SP500 B&H benchmark
    let sp500BHCurve = []
    if (sp500Data?.length && curves.simpleCurve?.length) {
      const sp0 = sp500Data.find(d => d.date >= curves.startDate)
      if (sp0) {
        sp500BHCurve = _fechasSp500(sp500Data, curves.simpleCurve.map(p => p.date), curves.startDate).map(date => {
          let bar = null
          for (let i = sp500Data.length - 1; i >= 0; i--) {
            if (sp500Data[i].date <= date) { bar = sp500Data[i]; break }
          }
          return bar ? { date, value: cfg.capitalIni * (bar.close / precioDeCompraBH(sp0)) } : null
        }).filter(Boolean)
      }
    }

    const avgOccupancy = curves.avgCapOccupancy ?? (
      curves.occupancyCurve?.length
        ? curves.occupancyCurve.reduce((acc, p) => acc + p.value, 0) / curves.occupancyCurve.length
        : 0
    )

    // Cobertura del periodo pedido (ver _coberturaHistorico). Clave por símbolo real, como assetStats aquí.
    const cobertura = _coberturaHistorico(assetResults, curves, cfg, _activosExcluidos(allTickers, descargas))

    return res.status(200).json({
      ...curves,
      // Solo alimentan assetStats y allTrades aquí arriba; no viajan sueltos (JSON.stringify descarta las
      // claves undefined).
      metricasActivo: undefined,
      cesiones: undefined,
      sp500BHCurve,
      // Solo presente si hay algo que avisar: símbolos cuya serie semanal no se pudo descargar y
      // que por tanto operaron SIN el filtro de activo en semanal (fail-open silencioso de otro modo).
      ...(sinSerieSemanal.length ? { avisosFiltros: { sinSerieSemanal } } : {}),
      // Solo presente si algo no cubre el periodo pedido: activos cortos y/o recorte del modo rango.
      ...(cobertura.avisos ? { avisosHistorico: cobertura.avisos } : {}),
      assetStats: assetStats.map(a => ({ ...a, primeraFecha: cobertura.primera[a.symbol] ?? null })),
      // De qué proveedor salió la serie de cada activo y si viene ajustada por dividendos.
      ...(_origenPrecios(descargas) ? { origenPrecios: _origenPrecios(descargas) } : {}),
      // Tamaño de las series por activo, para vigilar el coste de la respuesta.
      ...(curves.assetCurves ? { assetCurvesInfo: _tamanoAssetCurves(curves.assetCurves) } : {}),
      // Solo si hubo alguna corrección de precio: sin correcciones la respuesta es idéntica
      // a la de antes de este cambio. Ver lib/precioEnVela.js.
      ...(sourceTrades.filter(t => t && t.precioAjustado).length
        ? { preciosAjustados: sourceTrades.filter(t => t && t.precioAjustado).length } : {}),
      allTrades:       sourceTrades,
      avgOccupancy,
      tInvEstrategia:  curves.tInvEstrategia ?? 0,
      avgCapOccupancy: curves.avgCapOccupancy ?? avgOccupancy,
      n,
      slotCapital,
      modoAsig,
      startDate:       curves.startDate,
      // «El periodo empieza con N posiciones abiertas»: con el calentamiento la estrategia puede llegar
      // ya DENTRO de una operacion, y entonces no puede entrar hasta que salga. Solo viaja si hay alguna.
      ...(_heredadasPorActivo(assetResults) ? { posicionesHeredadas: _heredadasPorActivo(assetResults) } : {}),
      periodo: { desde: per.desde, hasta: per.hasta, modo: per.modo,
                 calentamiento: _calentamientoReal(descargas), calentamientoPedido: nCal },
      senalStats:      curves.senalStats ?? null,
      portfolioMode:   true,
      strategyCount:   strategies.length,
    })
  } catch (err) {
    console.error('[handlePortfolioMode]', err)
    return res.status(500).json({ error: err.message || 'Error interno en portfolioMode' })
  }
}

// La caché de precios va en un contexto por petición (lib/cachePreciosServidor.js): con el interruptor
// de Ajustes encendido, fetchAVDetalle lee de la caché en todas las descargas del multiactivo.
export default function handler(req, res) {
  return conCachePrecios(req, () => handlerMultibacktest(req, res), { hasta: req.body?.buscador ? req.body.cfg?.toDate : null })
}
async function handlerMultibacktest(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  // AUTENTICACIÓN OBLIGATORIA. Sin JWT válido no se sirve nada: 401 antes de tocar Supabase o
  // cualquier proveedor. Incluye las acciones que no hablan con la base de datos, a propósito.
  // La única excepción es que el verificador no haya podido comprobar el token (JWKS caído): ahí
  // exigeAuth deja pasar con el token del cliente y lo registra. Ver lib/verificaJwt.js.
  const auth = await exigeAuth('multibacktest', req, req.query?.action)
  if (!auth.ok) return res.status(401).json({ error: 'no autenticado' })
  // ── NUEVA RAMA: portfolioMode ─────────────────────────────────────────────
  if (req.body?.portfolioMode && req.body?.universo != null) return res.status(400).json({ error: 'El universo dinámico no admite la multicartera de varias estrategias.' })
  if (req.body?.portfolioMode) return handlePortfolioMode(req, res)
  // ── PATH EXISTENTE: estrategia única — sin cambio ninguno desde aquí ──────
  const { symbols, cfg: cfgInput, definition, modoAsig = 'slots', weights = {}, sizeRules: sizeRulesBody = null, strategyId = null, isNoStrategy = false, filtros: filtrosCfg, intervalo, comisiones = null, params: cambiosParams = null, calentamiento: calPedido = null } = req.body
  // Si no llegan, todo a cero: el cliente todavia no las manda. Ver lib/comisiones.js.
  const _com = normalizaComisiones(comisiones)
  const sizeRules = sizeRulesBody || cfgInput?.sizeRules || {}
  if (!Array.isArray(symbols) || !symbols.length) return res.status(400).json({ error: 'symbols requerido' })
  const _univ = req.body?.universo != null ? _validaUniverso(req.body.universo, modoAsig) : null
  if (_univ?.error) return res.status(400).json({ error: _univ.error })
  // §274: una vista del screener como valores (regla 'vista'): la lista de cada semana entra en la SEÑAL de las estrategias del editor
  // (puedeEntrar); la máscara de después queda como seguro. Sin B&H del universo (sus «elegidos» van vacíos).
  const _esVista = _univ?.universo?.regla === 'vista'
  // §423: el Nasdaq-100 entero del Backtesting (regla 'indice') entra en la señal igual que una vista.
  const _enSenal = _esVista || _univ?.universo?.regla === 'indice'
  let cfg = cfgInput
  if (!cfg && definition) {
    const entry = definition.entry || {}
    const stop  = definition.stop  || {}
    const mgmt  = definition.management || {}
    const rawFilt = definition.filter || {}
    const filt    = rawFilt.conditions?.length ? rawFilt.conditions[0] : rawFilt
    cfg = {
      emaR:        entry.ma_fast   || 10,
      emaL:        entry.ma_slow   || 11,
      capitalIni:  definition.capitalIni || 10000,
      years:       definition.years      || 5,
      tipoStop:    stop.type === 'atr_based' ? 'atr' : stop.type === 'none' ? 'none' : 'tecnico',
      atrPeriod:   stop.atr_period || 14,
      atrMult:     stop.atr_mult   || 1.0,
      sinPerdidas: mgmt.sin_perdidas !== false,
      reentry:     mgmt.reentry     !== false,
      tipoFiltro:  filt.type        || 'none',
      sp500EmaR:   filt.sp500EmaR   || filt.ma_fast || 10,
      sp500EmaL:   filt.sp500EmaL   || filt.ma_slow || 20,
    }
  }
  if (!cfg) return res.status(400).json({ error: 'Se requiere cfg o definition' })

  // Fetch code_js y params desde Supabase si se proporcionó strategyId
  let codeJs = null
  let _stratNameMb = null
  // Los params de la fila, aparte de effectiveCfg: el calentamiento se calcula con los periodos de
  // la ESTRATEGIA, no con las claves del cfg del formulario.
  let _stratParamsMb = {}
  let effectiveCfg = cfg
  if (strategyId && SUPA_URL && SUPA_KEY) {
    try {
      const sr = await fetch(
        `${SUPA_URL}/rest/v1/strategies?id=eq.${strategyId}&select=code_js,params,name,definition`,
        { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${req.headers['x-supa-jwt']}` } }
      )
      if (sr.ok) {
        const row = (await sr.json())?.[0] || {}
        codeJs = fuenteDeFila(row)   // su code_js o, si es del editor, { definicion }
        _stratNameMb = row.name || null
        let stratParams = {}
        try {
          stratParams = row.params
            ? (typeof row.params === 'string' ? JSON.parse(row.params) : row.params)
            : {}
        } catch(_) {}
        // cfg del frontend + params de Supabase (stratParams tiene prioridad, salvo en las condiciones)
        _stratParamsMb = stratParams
        effectiveCfg = cfgConParams(cfg, stratParams)
      }
    } catch(_) { codeJs = null }
  }
  // DEFINICIÓN DEL EDITOR EN LA PETICIÓN (V9.1020, lotes del editor: docs/editor-visual.md, E10). Una variante de un lote
  // congelado se ejecuta con SU definición y SUS valores, no con una fila de strategies (que se puede editar después):
  // `definicionEditor` + `paramsEditor`, sin strategyId. Se valida igual que al guardar (lib/editor/guardar.js; 422 con los
  // errores) y sigue el camino de una estrategia del editor. Sin el campo, todo como siempre.
  if (req.body?.definicionEditor != null) {
    if (strategyId) return res.status(400).json({ error: 'definicionEditor va sin strategyId.' })
    const g = preparaGuardado(req.body.definicionEditor, req.body.paramsEditor || {})
    if (!g.ok) return res.status(422).json({ error: g.errores.join(' '), tipo: 'definicion_editor', errores: g.errores })
    codeJs = { definicion: req.body.definicionEditor }
    _stratNameMb = req.body.definicionEditor.nombre || null
    _stratParamsMb = g.params
    effectiveCfg = cfgConParams(cfg, g.params)
  }
  // Guard: sin code_js y no es "0 No Strategy" → error claro, nunca ejecutar estrategia hardcoded
  if (!codeJs && !isNoStrategy) {
    return res.status(400).json({ error: 'La estrategia no tiene código ejecutable (code_js). Comprueba que la estrategia esté guardada correctamente en Supabase.' })
  }
  // Parámetros: la declaración run.parametros y los CAMBIOS de la petición (campo `params`), mezclados
  // ANTES del calentamiento y de run(). Sin cambios ni declaración, todo como siempre. Los params nunca
  // pisan las condiciones de la simulación (cfgConParams). Ver lib/parametrosEstrategia.js.
  const _esquemaMb = esquemaDeCodigo(codeJs)
  if (cambiosParams != null) {
    const r = paramsEfectivos(_stratParamsMb, cambiosParams, _esquemaMb)
    if (!r.ok) return res.status(422).json({ error: 'Parámetros no válidos: ' + r.errores.join(' '), tipo: 'parametros', errores: r.errores })
    _stratParamsMb = r.params
    effectiveCfg = cfgConParams(cfg, _stratParamsMb)
  }
  // `calentamiento` (opcional, entero de 0 a 5000): las velas de calentamiento que se piden, en lugar de las
  // calculadas, como en /api/datos. Lo manda «Probar en backtest» desde la Optimización, para repetir el
  // backtest con el calentamiento común de su petición. Sin el campo, todo como siempre.
  if (calPedido != null && !(Number.isInteger(calPedido) && calPedido >= 0 && calPedido <= 5000)) {
    const errores = ['«calentamiento» tiene que ser un número entero de velas entre 0 y 5000.']
    return res.status(422).json({ error: 'Parámetros no válidos: ' + errores[0], tipo: 'parametros', errores })
  }

  try {
    // Periodo, calentamiento y descarga en lotes para no saturar al proveedor.
    const assetInterval = intervalo === 'semanal' ? '1wk' : '1d'
    // La lista de filtros se normaliza AQUI, antes de descargar, porque sus periodos cuentan para el
    // calentamiento. El filtro es la ventana operativa: en semanal no puede ser diario (lib/filtros.js).
    const _ffU = fuerzaFiltrosSemanales(normalizaFiltrosEntrada(filtrosCfg), assetInterval === '1wk')
    const filtrosLista = _ffU.lista
    if (_ffU.forzados.length) console.log(`[filtros] ${_stratNameMb ?? strategyId}: estrategia semanal, filtros forzados a semanal: ${_ffU.forzados.join(', ')}`)
    const anyFiltroOn = hayFiltrosActivos(filtrosLista)
    const per = normalizaPeriodo({ years: cfg.years ?? 5, fromDate: cfg.fromDate ?? null, toDate: cfg.toDate ?? null })
    const nCal = calPedido != null ? calPedido : conHistoriaFuente(velasCalentamiento(_stratParamsMb, filtrosLista, assetInterval === '1wk' ? 'semanal' : 'diario',
      _esquemaMb ? ventanasDeclaradas(_esquemaMb, _stratParamsMb) : null), codeJs, _stratParamsMb)
    const _cal = { calentamiento: nCal, conCalentamiento: true }
    console.log(`[periodo] ${_stratNameMb ?? strategyId} (${assetInterval}): ${per.modo} ${per.desde}→${per.hasta} · calentamiento ${nCal}`)
    const BATCH = 4
    const allData = {}      // símbolo → velas del PERIODO
    const allDataCal = {}   // símbolo → velas con CALENTAMIENTO (lo unico que ve la estrategia)
    const descargas = {}   // símbolo → resultado de fetchDataConMotivo, para avisar de los excluidos
    for (let i = 0; i < symbols.length; i += BATCH) {
      const chunk = symbols.slice(i, i+BATCH), _ya = llamadasYahoo()
      await Promise.all(chunk.map(async sym => {
        descargas[sym] = await fetchDataConMotivo(sym, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, assetInterval, nCal)
        allData[sym] = descargas[sym].data
        allDataCal[sym] = descargas[sym].dataConCal ?? descargas[sym].data
      }))
      if (i+BATCH < symbols.length) await pausaSiYahoo(_ya)
    }

    // SP500 para el filtro (siempre diario). Con calentamiento: sus consumidores la buscan por
    // FECHA, asi que unas velas de mas por delante no cambian ningun resultado.
    let sp500Data = null
    try { sp500Data = await fetchData('^GSPC', cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, '1d', _cal) } catch(_) {}
    // Fase 2B: SP500 en el timeframe del activo, SOLO para el gate de fuerza relativa.
    // Filtros de mercado, curva B&H y sp500Close inyectado al codeJs siguen usando sp500Data diaria.
    // En diario, sp500DataTf === sp500Data (sin doble descarga).
    let sp500DataTf = sp500Data
    if (assetInterval === '1wk') { try { sp500DataTf = await fetchData('^GSPC', cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, assetInterval, _cal) } catch(_) {} }
    // Universo dinámico: QQQ diario para su B&H de referencia.
    let qqqData = null
    if (_univ || req.body?.buscador) { try { qqqData = await fetchData('QQQ', cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, '1d', _cal) } catch(_) {} }

    // ── Fetch datos auxiliares para filtros de mercado ──
    // `filtrosLista` y `anyFiltroOn` se calculan antes de la descarga: sus periodos cuentan para el
    // calentamiento, asi que hay que conocerlos antes de pedir las velas.
    const filterAuxData = {} // key: `${ticker}:${iv}` → data
    const semanalPorSimbolo = {}   // símbolo → serie semanal, solo si algún filtro de activo la pide
    const sinSerieSemanal = []     // símbolos cuya serie semanal falló → operan sin ese filtro
    if (anyFiltroOn) {
      const filterFetchJobs = []
      // Solo las series externas de los filtros de ámbito mercado; los de ámbito activo en DIARIO
      // usan ar.data.
      const auxKeys = clavesAuxiliares(filtrosLista, '1wk', '1d')
      for (const akey of auxKeys) {
        const colonIdx = akey.lastIndexOf(':')
        const ticker = akey.slice(0, colonIdx), iv = akey.slice(colonIdx + 1)
        filterFetchJobs.push(
          fetchData(ticker, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, iv, _cal)
            .then(r => { filterAuxData[akey] = r }).catch(() => {})
        )
      }
      if (filterFetchJobs.length) await Promise.all(filterFetchJobs)

      // Series SEMANALES de los propios activos, solo si algún filtro de ámbito activo las pide y el
      // backtest corre en diario (en semanal, allData[sym] YA son esas velas). Mismos lotes de 4 con
      // pausa de 400 ms que la descarga de activos, para no saturar al proveedor. Solo los símbolos con
      // datos, que son los que llegan a assetResults: los excluidos no operan, así que ni se descarga ni
      // se avisa su semanal.
      if (requiereSemanalDelActivo(filtrosLista) && assetInterval !== '1wk') {
        const simbolosConDatos = symbols.filter(s => allData[s]?.length)
        for (let i = 0; i < simbolosConDatos.length; i += BATCH) {
          const chunk = simbolosConDatos.slice(i, i + BATCH), _ya = llamadasYahoo()
          await Promise.all(chunk.map(async sym => {
            const r = await fetchData(sym, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, '1wk', _cal)
            if (r?.length) semanalPorSimbolo[sym] = r
            else sinSerieSemanal.push(sym)   // fail-open: opera sin filtro, pero se avisa
          }))
          if (i + BATCH < simbolosConDatos.length) await pausaSiYahoo(_ya)
        }
      }
    }

    // Capital por slot (base para pnlPct; reescalado en modos con pool compartido)
    const n = symbols.filter(s => allData[s]?.length).length
    // Sin ningún activo con datos: se dice por qué (sin velas en el periodo) y, si todo fue fallo de
    // descarga, el mensaje de siempre.
    if (!n) return res.status(400).json({ error: _mensajeTodosExcluidos(_activosExcluidos(symbols, descargas), cfg) ?? 'No se pudieron cargar datos de ningún símbolo' })
    const slotCapital = cfg.capitalIni / n

    // Estrategia del editor con filtro de mercado (V9.1014): las velas de su ticker, una vez.
    const _tsFm = tickersReferencia(codeJs), _refsFm = {}   // §149: también los de las filas de filtro extra
    for (const _tFm of _tsFm) { try { _refsFm[_tFm] = await fetchData(_tFm, cfg.years ?? 5, cfg.fromDate ?? null, cfg.toDate ?? null, assetInterval, _cal) || [] } catch (_) { _refsFm[_tFm] = [] } }
    // rsPercentil (V9.1005): solo si el code_js nombra el campo; un activo tras otro (la distribución se lee una vez).
    const _rsPor = {}
    if (codeJs && usaFuerzaRelativa(codeJs)) {
      const _fr = proveedorFuerzaRelativa(req)
      for (const sym of symbols) { const b = allDataCal[sym] ?? allData[sym]; if (b?.length) _rsPor[sym] = await rsPercentilDe(_fr, sym, b, assetInterval === '1wk') }
    }
    // Ejecutar backtest individual por activo
    const assetResults = symbols.map(sym => {
      const data = allData[sym]
      if (!data?.length) return null
      // Serie con calentamiento: la ve la estrategia, y tambien el mapa de filtros y la regla del
      // «cierre anterior», que el primer dia del periodo tiene que poder mirar la vela de antes.
      const dataCal = allDataCal[sym] ?? data
      const startDate = _inicioSimulacion(data, cfg, per)
      if (codeJs) {
        // Motor code_js: sandbox por activo con slotCapital = capital total / nº activos
        const { trades, heredadas } = runCodeJsAsset(dataCal, sp500Data, codeJs, slotCapital, cfg.years ?? 5, effectiveCfg,
          { desde: per.desde, iDesde: descargas[sym].iDesde ?? 0, ...(_rsPor[sym] ? { rsPercentil: _rsPor[sym] } : {}), ...(_tsFm.length ? { referencias: _refsFm } : {}), ...(_enSenal ? { puedeEntrar: (d) => admiteEntrada(_univ.universo.mascara, sym, d) } : {}) }, _com)
        const capitalReinv = trades.length ? trades[trades.length-1].capitalTras : slotCapital
        const gananciaSimple = trades.reduce((s,t) => s + t.pnlSimple, 0)
        return { symbol: sym, data, dataCal, _heredadas: heredadas ?? [], trades, capitalReinv, gananciaSimple, startDate, blockEvents: {} }
      }
      // isNoStrategy: sin código → trades vacíos; los filtros los poblarán si están activos
      return { symbol: sym, data, dataCal, _heredadas: [], trades: [], capitalReinv: slotCapital, gananciaSimple: 0, startDate, blockEvents: {} }
    }).filter(Boolean)

    // ── Aplicar filtros de mercado a trades por activo ──
    let filterZones = []
    // Las filterZones de la respuesta se toman del PRIMER activo, así que solo son representativas
    // si todos los filtros activos son de ámbito mercado (iguales para todos los activos). En cuanto
    // haya alguno de ámbito activo, las zonas del primero no valen para el resto y no se emiten:
    // mejor sin campo que con un campo que miente.
    const zonasRepresentativas = filtrosActivos(filtrosLista).every(f => f.ambito === 'mercado')
    if (anyFiltroOn) {
      for (const ar of assetResults) {
        // Fechas de la serie CON calentamiento: la EMA del filtro tiene que llegar convergida al
        // primer dia del periodo, y asi la regla del «cierre anterior» tiene un cierre anterior de
        // verdad el primer dia, en vez de caer en el fail-open de la primera vela.
        const assetDates = (ar.dataCal ?? ar.data).map(d => d.date)

        // Resuelve dataset para ticker+interval (^GSPC diario → sp500Data)
        const resolveFilterData = (ticker, iv) =>
          (ticker === '^GSPC' && iv !== '1wk') ? sp500Data : (filterAuxData[`${ticker}:${iv}`] ?? sp500Data)

        const alineado = (src, semanal, periodo) => semanal
          ? buildAlignedWeekly(src, assetDates, periodo)
          : (() => { const closes = buildAlignedCloses(src, assetDates); return { closes, ema: calcEMA(closes, periodo) } })()

        const filtroActivoMap = construirFiltroActivoMap(filtrosLista, {
          assetBars: ar.dataCal ?? ar.data, assetDates, alineado,
          assetSymbol: ar.symbol,
          assetInterval: assetInterval === '1wk' ? 'semanal' : 'diario',
          resolveMercado: (ticker, semanal) => resolveFilterData(ticker, semanal ? '1wk' : '1d'),
          resolveSemanalActivo: (sym) => semanalPorSimbolo[sym] ?? null,
        })

        // Guardar filterZones del primer activo para incluirlas en la respuesta
        if (zonasRepresentativas && !filterZones.length) {
          let zoneStart = null
          for (const bar of ar.data) {
            const blocked = !filtroActivoMap[bar.date]
            if (blocked && zoneStart === null) zoneStart = bar.date
            else if (!blocked && zoneStart !== null) { filterZones.push({ from: zoneStart, to: bar.date }); zoneStart = null }
          }
          if (zoneStart !== null) filterZones.push({ from: zoneStart, to: ar.data[ar.data.length-1].date })
        }

        // «0 No Strategy»: las operaciones las fabrica el filtro. La regla vive en una sola
        // función compartida con datos.js (lib/operacionesPorFiltro.js); aquí estaba duplicada y
        // las dos copias ya habían divergido.
        //
        // Se decide por el NOMBRE de la fila y no por la bandera del cliente, que es una pista y
        // puede venir de una lista obsoleta. Si no coinciden, manda el servidor y se registra.
        const _esNS = esNoStrategyPorNombre(_stratNameMb)
        if (isNoStrategy !== _esNS) {
          console.warn(`[multibacktest] isNoStrategy del cliente (${isNoStrategy}) no coincide con el nombre de la fila ("${_stratNameMb}"): manda el servidor (${_esNS})`)
        }
        // §438: «Buy&Hold» (por su regla) hace lo mismo: su compra única se cambia por las que deja el filtro.
        const _mantiene = esCompraYMantiene(codeJs?.definicion)
        if (_mantiene || (_esNS && ar.trades.length === 0)) {
          const genRaw = operacionesPorFiltro(ar.data, (f) => filtroActivoMap[f] !== false, { desde: ar.startDate, puedeEntrar: _enSenal ? (d) => admiteEntrada(_univ.universo.mascara, ar.symbol, d) : null })
          if (_mantiene && !genRaw.length) { ar.trades = []; ar.capitalReinv = slotCapital; ar.gananciaSimple = 0 }
          if (genRaw.length) {
            ar.trades = buildTrades(genRaw, slotCapital, 100, ar.data, _com)
            ar.capitalReinv = ar.trades[ar.trades.length-1].capitalTras
            ar.gananciaSimple = ar.trades.reduce((s,t) => s + t.pnlSimple, 0)
          }
        } else {
          // Filtrar trades existentes por filtroActivoMap. El estado que decide es el del cierre
          // ANTERIOR al inicio de la vela de entrada; ver lib/filtroEntrada.js.
          const filtered = filtraPorEntrada(ar.trades, filtroActivoMap, assetDates,
            { entradaAlCierre: effectiveCfg?.entradaAlCierre === true })
          if (filtered.length !== ar.trades.length) {
            const rebuilt = rebuildCapitalTras(filtered, slotCapital, _com)
            ar.trades = rebuilt
            ar.capitalReinv = rebuilt.length ? rebuilt[rebuilt.length-1].capitalTras : slotCapital
            ar.gananciaSimple = rebuilt.reduce((s,t) => s + t.pnlSimple, 0)
          }
        }
      }
    }

    // ── Universo dinámico: la máscara descarta las ENTRADAS fuera del universo (después de los filtros) ──
    let _descartadasUniverso = 0
    if (_univ) {
      for (const ar of assetResults) {
        const dentro = ar.trades.filter(t => admiteEntrada(_univ.universo.mascara, ar.symbol, t.entryDate))
        if (dentro.length !== ar.trades.length) {
          _descartadasUniverso += ar.trades.length - dentro.length
          const rebuilt = rebuildCapitalTras(dentro, slotCapital, _com)
          ar.trades = rebuilt
          ar.capitalReinv = rebuilt.length ? rebuilt[rebuilt.length-1].capitalTras : slotCapital
          ar.gananciaSimple = rebuilt.reduce((s,t) => s + t.pnlSimple, 0)
        }
      }
    }

    // Calcular curvas según modo de asignación
    let curves
    if (modoAsig === 'compartido') {
      curves = buildCompartidoCurves(assetResults, cfg.capitalIni, null, _com)
    } else if (modoAsig === 'concentrado') {
      const _prior    = sizeRules.prioridad  ?? 'alfabetico'
      const _momentN  = sizeRules.momentumN  ?? 20
      const _scoreMap = sizeRules.scoreMap   ?? null
      const _criterio = sizeRules.criterioUso ?? 'desempate'
      const _rsThr   = sizeRules.rsGateThr   ?? 0
      const _momThr  = sizeRules.momGateThr  ?? 10
      const _proxThr = sizeRules.proxGateThr ?? 10
      const _rsWindow = sizeRules.rsWindow   ?? 63   // ventana del gate RS en velas (default 63)
      curves = buildConcentradoCurves(assetResults, cfg.capitalIni, sizeRules.maxPosiciones ?? 5, _prior, _momentN, sp500DataTf, symbols, _scoreMap, _criterio, _rsThr, _momThr, _proxThr, _rsWindow, _com, calculoPrioridadDe(sizeRules),
        effectiveCfg?.entradaAlCierre === true ? assetResults.map(ar => ar.symbol) : [])
    } else if (modoAsig === 'positionsizing') {
      curves = buildPositionSizingCurves(assetResults, cfg.capitalIni, sizeRules, _com)
    } else {
      // 'slots' por defecto — también maneja legacy 'custom'
      curves = buildSlotsCurves(assetResults, cfg.capitalIni, _com)
    }
    // B&H Diversificado: su caída máxima, sobre su eje completo (igual con cualquier estrategia; ver _bhDiversifEjeCompleto).
    // «Mejores combinaciones» (§424, lib/buscadorServidor.js): solo si la petición trae `buscador`: { copias, ordenes, semilla }. La respuesta es la fila de
    // la tabla, con las cifras de ESTA cartera (las mismas de «Comparar»), los índices y las copias al azar. Sin el campo, todo como siempre.
    if (req.body?.buscador) {
      if (modoAsig !== 'concentrado') return res.status(400).json({ error: 'El buscador solo admite capital concentrado.' })
      const q = req.body.buscador, tope = (x, m) => Math.max(0, Math.min(m, Math.trunc(Number(x) || 0)))
      if (q.mantener === true) {   // §437: comprar y mantener la lista, sin estrategia
        const f = filaDeMantener({ assetResults, fechas: _commonDates(assetResults).filteredDates, desde: per.desde, hasta: per.hasta, capitalIni: cfg.capitalIni, comisiones: _com, mascara: _univ?.universo.mascara || null, sp500Data, qqqData })
        return res.status(f.error ? 400 : 200).json(f)
      }
      const fila = await filaDelBuscador({ assetResults, executedTrades: curves.executedTrades || [], fechas: _commonDates(assetResults).filteredDates, desde: per.desde, hasta: per.hasta,
        capitalIni: cfg.capitalIni, comisiones: _com, sizeRules, calculoPrioridad: calculoPrioridadDe(sizeRules), sp500Data, sp500DataTf, qqqData,
        definicion: esFuenteEditor(codeJs) ? codeJs.definicion : null, params: effectiveCfg, referencias: _refsFm,
        puede: _univ ? (sym, d) => admiteEntrada(_univ.universo.mascara, sym, d) : undefined, copias: tope(q.copias, 500), ordenes: tope(q.ordenes, 100), semilla: q.semilla })
      return res.status(fila.error ? 400 : 200).json(fila)
    }
    _bhDiversifEjeCompleto(curves, assetResults, cfg.capitalIni)

    // Métricas por activo (tabla resumen). Una sola convención para los cuatro modos: contribución
    // sobre el capital inicial, con el Max DD medido por la MISMA función que la estrategia sobre el eje
    // diario completo. En los modos de pool las filas salen de las ejecuciones reales; en Slots, de los
    // trades de cada activo, que ahí se ejecutan todos.
    const _esPool = modoAsig === 'compartido' || modoAsig === 'concentrado' || modoAsig === 'positionsizing'
    const assetStats = _assetStatsUnificado({
      assetResults,
      ejecucionesPorActivo: _esPool
        ? _ejecucionesPorActivo(curves.executedTrades)
        : _ejecucionesPorActivoSlots(assetResults),
      metricasActivo: curves.metricasActivo,
      slotCapital,
      startDate: curves.startDate,
      esPool: _esPool,
      pesoDe: (clave) => weights?.[clave] ?? (100 / n),
      conBreakdown: false,
      soloConEjecuciones: false,
    })

    // % medio de capital invertido (usa avgCapOccupancy capital-weighted si está disponible)
    const avgOccupancy = curves.avgCapOccupancy ?? (
      curves.occupancyCurve.length
        ? curves.occupancyCurve.reduce((s,p)=>s+p.value,0)/curves.occupancyCurve.length
        : 0
    )

    // Historial combinado ordenado por fecha salida
    const sourceTrades = (modoAsig === 'compartido' || modoAsig === 'concentrado' || modoAsig === 'positionsizing')
      ? (curves.executedTrades || []).map(t => _conCesion(t, curves.cesiones)).map(t => {
          if (t.riesgoAcum !== undefined) return t  // positionsizing ya lo tiene
          const ep = t.entryPrice ?? t.entryPx
          const stopIni = _stopInicial(t)
          const dist = (ep && stopIni && ep > stopIni) ? (ep - stopIni) / ep : null
          const cap = t._capitalAtEntry ?? slotCapital
          return { ...t, riesgoAcum: dist != null ? dist * cap : null }
        })
      : assetResults.flatMap(ar => ar.trades.map(t => {
          const ep = t.entryPrice ?? t.entryPx
          const stopIni = _stopInicial(t)
          const dist = (ep && stopIni && ep > stopIni) ? (ep - stopIni) / ep : null
          // En Slots el trade no lleva símbolo: se le pone aquí, así que la cesión se busca con el del
          // activo, que es el mismo con el que la indexó _posicionesSlots.
          const conSym = { ...t, symbol: ar.symbol, riesgoAcum: dist != null ? dist * slotCapital : null }
          return _conCesion(conSym, curves.cesiones)
        })).sort((a,b) => a.exitDate.localeCompare(b.exitDate))

    // SP500 B&H benchmark
    let sp500BHCurve = []
    if (sp500Data && sp500Data.length && curves.simpleCurve.length) {
      const startD = curves.startDate
      const filteredDates = curves.simpleCurve.map(p => p.date)
      const sp0 = sp500Data.find(d => d.date >= startD)
      if (sp0) {
        const sp0Close = precioDeCompraBH(sp0)
        sp500BHCurve = _fechasSp500(sp500Data, filteredDates, startD).map(date => {
          let spBar = null
          for (let i = sp500Data.length - 1; i >= 0; i--) {
            if (sp500Data[i].date <= date) { spBar = sp500Data[i]; break }
          }
          return spBar ? { date, value: cfg.capitalIni * (spBar.close / sp0Close) } : null
        }).filter(Boolean)
      }
    }

    // Prueba contra el azar de la cartera (V9.950): SOLO si la petición trae conCandidatos: true, una respuesta reducida
    // con los candidatos y lo justo para comprobar la recomposición y dibujar el B&H. Sin el campo, todo como siempre.
    // Universo dinámico: referencias (B&H de QQQ y del universo) y recuentos. Solo con el campo `universo`.
    const _refsUniverso = _univ && (!_esVista || _univ.universo.conReferencias) ? _referenciasUniverso({ universo: _univ.universo, assetResults, curves, qqqData, capitalIni: cfg.capitalIni, descartadas: _descartadasUniverso }) : null

    if (req.body?.conCandidatos === true) {
      // candidatosDe (opcional): los candidatos solo de esos símbolos, para pedirlos por tandas (components/AzarCarteraPanel.js).
      const _soloCand = Array.isArray(req.body?.candidatosDe) ? new Set(req.body.candidatosDe) : null
      return res.status(200).json({
        candidatosAzar: _candidatosParaAzar({ assetResults, sp500DataTf, modoAsig, sizeRules, symbols, capitalIni: cfg.capitalIni, comisiones: _com, startDate: curves.startDate, soloSimbolos: _soloCand, entradaAlCierre: effectiveCfg?.entradaAlCierre === true }),
        startDate: curves.startDate, compoundCurve: curves.compoundCurve, maxDDFloatCompound: curves.maxDDFloatCompound,
        avgCapOccupancy: curves.avgCapOccupancy ?? avgOccupancy, bhCurve: curves.bhCurve, maxDDBH: curves.maxDDBH,
        ...(_refsUniverso ? { universo: _refsUniverso } : {}),
      })
    }

    // Cobertura del periodo pedido (ver _coberturaHistorico)
    const cobertura = _coberturaHistorico(assetResults, curves, cfg, _activosExcluidos(symbols, descargas))

    res.status(200).json({
      ...curves,
      // Solo alimentan assetStats y allTrades aquí arriba; no viajan sueltos (JSON.stringify descarta las
      // claves undefined).
      metricasActivo: undefined,
      cesiones: undefined,
      sp500BHCurve,
      // Solo presente si hay algo que avisar: símbolos cuya serie semanal no se pudo descargar y
      // que por tanto operaron SIN el filtro de activo en semanal (fail-open silencioso de otro modo).
      ...(sinSerieSemanal.length ? { avisosFiltros: { sinSerieSemanal } } : {}),
      // Solo presente si algo no cubre el periodo pedido: activos cortos y/o recorte del modo rango.
      ...(cobertura.avisos ? { avisosHistorico: cobertura.avisos } : {}),
      assetStats: assetStats.map(a => ({ ...a, primeraFecha: cobertura.primera[a.symbol] ?? null })),
      // De qué proveedor salió la serie de cada activo y si viene ajustada por dividendos.
      ...(_origenPrecios(descargas) ? { origenPrecios: _origenPrecios(descargas) } : {}),
      // Tamaño de las series por activo, para vigilar el coste de la respuesta.
      ...(curves.assetCurves ? { assetCurvesInfo: _tamanoAssetCurves(curves.assetCurves) } : {}),
      // Solo si hubo alguna corrección de precio: sin correcciones la respuesta es idéntica
      // a la de antes de este cambio. Ver lib/precioEnVela.js.
      ...(sourceTrades.filter(t => t && t.precioAjustado).length
        ? { preciosAjustados: sourceTrades.filter(t => t && t.precioAjustado).length } : {}),
      allTrades: sourceTrades,
      avgOccupancy,
      tInvEstrategia: curves.tInvEstrategia ?? 0,
      avgCapOccupancy: curves.avgCapOccupancy ?? avgOccupancy,
      n,
      slotCapital,
      modoAsig,
      startDate: curves.startDate,
      // «El periodo empieza con N posiciones abiertas»: con el calentamiento la estrategia puede llegar
      // ya DENTRO de una operacion, y entonces no puede entrar hasta que salga. Solo viaja si hay alguna.
      ...(_heredadasPorActivo(assetResults) ? { posicionesHeredadas: _heredadasPorActivo(assetResults) } : {}),
      periodo: { desde: per.desde, hasta: per.hasta, modo: per.modo,
                 calentamiento: _calentamientoReal(descargas), calentamientoPedido: nCal },
      blockEventsBySymbol: Object.fromEntries(assetResults.map(ar => [ar.symbol, ar.blockEvents])),
      senalStats: curves.senalStats ?? null,
      filterZones: filterZones.length ? filterZones : undefined,
      ...(_refsUniverso ? { universo: _refsUniverso } : {}),
    })
  } catch(err) {
    console.error(err)
    res.status(500).json({ error: err.message || 'Error interno' })
  }
}
