// lib/backtestActivo.js — un backtest COMPLETO de una estrategia sobre un activo, tal como lo hace /api/datos:
// periodo y calentamiento, las descargas (el activo, ^GSPC y las series que pidan los filtros), el mapa de
// filtros, la inyección de sp500Close y filtroActivo en las velas, la compilación del code_js y el núcleo
// (lib/nucleoBacktest.js). Movido TAL CUAL desde pages/api/datos.js para que lo compartan /api/datos y
// «Señales» sin duplicar nada.
//
// p: { simbolo, codeJs, stratParams (texto, como en la columna), stratName, capital_ini, years,
//      allocation_pct, filtros, intervalo, fromDate, toDate, comisiones (ya normalizadas),
//      params (opcional: CAMBIOS a los params guardados, validados con la declaración run.parametros) }
// Unos cambios no válidos —o una estrategia que no declara sus parámetros— lanzan un error con
// _tipoFallo = 'parametros' y la lista `errores`, ANTES de descargar nada.
// p.calentamiento (opcional, entero de 0 a 5000): las velas de calentamiento que se piden, en lugar de las
// que salen de los params. Lo usa el optimizador para que todas las combinaciones de un activo empiecen
// con el mismo estado de datos (y /api/datos, para comprobar que da lo mismo).
// deps.fetchAV(símbolo, años, intervalo): la descarga de pages/api/datos.js (u otra con el mismo contrato).
//   Las velas que devuelve se MODIFICAN (se les inyecta sp500Close, filtroActivo…): quien la reutilice entre
//   backtests tiene que dar copias.
// deps.grafico: true normaliza y devuelve `grafico` (/api/datos); false lo omite (ranking, optimizador).
// Los errores salen como en la ruta: el del code_js (al compilar o al ejecutar run()) marcado con
// _tipoFallo = 'codigo_estrategia'; cualquier otro, tal cual.

import { calcEMA, calcSMA, calcRSI, calcATR, calcMACD } from './backtester'
import { esNoStrategyPorNombre, esCompraYMantiene } from './operacionesPorFiltro'
import { normalizaFiltrosEntrada, hayFiltrosActivos, clavesAuxiliares, construirFiltroActivoMap, filtrosActivos,
         requiereSemanalDelActivo, proyectarSemanal, fuerzaFiltrosSemanales, motivosDeBloqueo, filtroDeSenal, comparacionJusta } from './filtros'
import { normalizaPeriodo, velasCalentamiento, recortaConCalentamiento } from './periodo'
import { nucleoBacktest } from './nucleoBacktest'
import { buildAlignedCloses } from './alineaSeries'
import { esquemaDeCodigo, paramsEfectivos, ventanasDeclaradas } from './parametrosEstrategia'
import { usaFuerzaRelativa, percentilesParaBarras } from './fuerzaRelativa'
import { esFuenteEditor, runDeEditor, tickersReferencia } from './editor/fuente'
import { conHistoriaFuente } from './editor/historia'

// buildAlignedCloses: lib/alineaSeries.js (V9.1008; la misma copia que usaba el multibacktest).

// Una descarga compartida entre los backtests de una petición (varias estrategias de un mismo valor): cada
// llamada (símbolo, años, intervalo) se hace UNA vez y a cada backtest se le da una COPIA de las velas,
// porque backtestActivo se las modifica.
export function descargaCompartida(fetchAV) {
  const descargas = new Map()
  return (symbol, years = 5, interval = 'd') => {
    const k = `${symbol}|${years}|${interval}`
    if (!descargas.has(k)) descargas.set(k, fetchAV(symbol, years, interval))
    return descargas.get(k).then(barras => barras.map(v => ({ ...v })))
  }
}

export async function backtestActivo(p, { fetchAV, grafico = true, fuerzaRelativa = null }) {
  const { simbolo, codeJs, stratParams, stratName, capital_ini, years, allocation_pct, filtros, intervalo,
          fromDate, toDate, comisiones: _com } = p
  // ── Parámetros: la declaración (run.parametros), los cambios de la petición y las ventanas ──
  // Se lee la declaración compilando el code_js SIN ejecutar run(). Si no compila, no hay esquema y el error
  // sale más abajo, al compilar, como siempre. Sin cambios ni declaración, nada de esto toca el camino de
  // siempre: los params guardados se leen donde siempre y el calentamiento sale del detector por nombres.
  if (p.calentamiento != null && !(Number.isInteger(p.calentamiento) && p.calentamiento >= 0 && p.calentamiento <= 5000)) {
    const errores = ['«calentamiento» tiene que ser un número entero de velas entre 0 y 5000.']
    throw Object.assign(new Error('Parámetros no válidos: ' + errores[0]), { _tipoFallo: 'parametros', errores })
  }
  const _esquema = esquemaDeCodigo(codeJs)
  const _cambios = p.params ?? null
  let _efectivos = null, _ventanas = null
  if (_cambios != null || _esquema) {
    let guardados = {}, ilegibles = null
    try { guardados = stratParams ? JSON.parse(stratParams) : {} } catch (e) { ilegibles = e }   // sin cambios, falla abajo como siempre
    if (_cambios != null && ilegibles) throw ilegibles   // con cambios, también: no se corre con unos params que no se leen
    if (_cambios != null) {
      const r = paramsEfectivos(guardados, _cambios, _esquema)
      if (!r.ok) throw Object.assign(new Error('Parámetros no válidos: ' + r.errores.join(' ')), { _tipoFallo: 'parametros', errores: r.errores })
      _efectivos = r.params
    }
    _ventanas = _esquema ? ventanasDeclaradas(_esquema, _efectivos ?? guardados) : null
  }
  // ── Periodo y calentamiento ──────────────────────────────────────────────────────────
  // «Últimos N años» es un caso particular de desde/hasta, así que a partir de aquí hay UN
  // solo camino. El calentamiento se calcula con los periodos de la estrategia Y de sus
  // filtros, así que la lista de filtros se normaliza ANTES de descargar. Ver lib/periodo.js.
  const assetInterval = intervalo === 'semanal' ? 'w' : 'd'
  const esSemanal = assetInterval === 'w'
  // El filtro es la ventana operativa: en semanal no puede ser diario. Ver fuerzaFiltrosSemanales
  // en lib/filtros.js. No se rechaza la peticion: se corrige y se deja dicho en el log.
  const _ff = fuerzaFiltrosSemanales(normalizaFiltrosEntrada(filtros), esSemanal)
  const filtrosLista = _ff.lista
  if (_ff.forzados.length) console.log(`[filtros] ${simbolo}: estrategia semanal, filtros forzados a semanal: ${_ff.forzados.join(', ')}`)

  const { desde, hasta, modo } = normalizaPeriodo({ years, fromDate, toDate })
  const nCal = p.calentamiento != null ? p.calentamiento
    : conHistoriaFuente(velasCalentamiento(_efectivos ?? stratParams, filtrosLista, esSemanal ? 'semanal' : 'diario', _ventanas ?? null), codeJs, _efectivos ?? stratParams)
  // Años que hay que pedir: los que van de hoy a la fecha de inicio, más el calentamiento
  // traducido a años, más uno de margen por festivos y por activos que empiezan tarde.
  const porAnio = esSemanal ? 52 : 252
  const aniosHastaDesde = Math.max(0, (Date.now() - Date.parse(desde)) / (365.25 * 86400000))
  const aniosPedir = Math.ceil(aniosHastaDesde + nCal / porAnio) + 1
  const allData = await fetchAV(simbolo, aniosPedir, assetInterval)
  const _corte = recortaConCalentamiento(allData, desde, hasta, nCal)
  if (!_corte.periodo.length) throw new Error('Sin datos para ' + simbolo + ' entre ' + desde + ' y ' + hasta)
  // `data` es el PERIODO: gráfico, curvas, métricas y mapa de filtros. `dataConCal` lleva
  // además el calentamiento y es lo único que ve la estrategia.
  const data = _corte.periodo
  const dataConCal = _corte.conCalentamiento
  console.log(`[periodo] ${simbolo} (${assetInterval}): ${modo} ${desde}→${hasta} · ${data.length} velas · calentamiento ${_corte.calentamientoReal}/${nCal} · ${aniosPedir}y pedidos`)
  const anyFiltroOn = hayFiltrosActivos(filtrosLista)
  let sp500Data = null
  const sp500Map = {}
  const auxDataMap = {} // ticker -> data (para todos los filtros no-GSPC, dedupado)
  // Fase 2C: SP500 en el timeframe del activo (assetInterval), SOLO para el sp500Close visual del RS
  // de cabecera. NO sustituye a sp500Data (diaria), que sigue alimentando filtros de mercado y B&H,
  // ni a d.sp500Close (que consumen las estrategias con filtro SP500). En diario se reutiliza sp500Data.
  let sp500DataTf = null
  // Serie SEMANAL del propio activo, para los filtros de ámbito activo que la pidan estando el
  // backtest en diario. Si el backtest ya corre en semanal, `data` YA son esas velas y no se pide
  // nada. Si la descarga falla queda a null → el filtro no deja comprar (§473) y el símbolo se
  // anota en avisosFiltros para que el usuario sepa por qué no operó.
  let activoSemanal = null
  const sinSerieSemanal = []
  const pideSemanalActivo = requiereSemanalDelActivo(filtrosLista) && assetInterval !== 'w'

  // TODAS las series auxiliares se recortan desde el inicio del CALENTAMIENTO, no del periodo:
  // las EMAs de los filtros de mercado se calculan sobre la serie alineada a `assetDates`, que
  // ahora incluye el calentamiento. Si la serie del índice empezara en la primera vela del
  // periodo, su EMA arrancaría en frío y el filtro decidiría con un valor que no es el suyo.
  const _desdeCal = dataConCal[0].date
  // §473: las series con las que se miran los FILTROS llevan su propio calentamiento (nCal velas SUYAS antes de `desde`), como en
  // multibacktest: ni se recortan al primer día de un valor joven (el índice sí tiene historia) ni se quedan cortas en semanal.
  const aniosPedirSem = Math.ceil(aniosHastaDesde + nCal / 52) + 1
  const _conSuHistoria = (r) => recortaConCalentamiento(r, desde, hasta, nCal).conCalentamiento
  let sp500Filtro = null
  const fetchJobs = [
    fetchAV('^GSPC', aniosPedir)
      .then(r => { sp500Filtro = _conSuHistoria(r); sp500Data = r.filter(d => d.date >= _desdeCal && d.date <= hasta); sp500Data.forEach(d => { sp500Map[d.date] = d.close }) })
      .catch(() => {}),
  ]
  // Segunda descarga SOLO en semanal (en diario, sp500DataTf = sp500Data → sin doble descarga)
  if (esSemanal) {
    fetchJobs.push(
      fetchAV('^GSPC', aniosPedir, 'w')
        .then(r => { sp500DataTf = r.filter(d => d.date >= _desdeCal && d.date <= hasta) })
        .catch(() => {})
    )
  }
  if (anyFiltroOn) {
    // Series externas únicas que piden los filtros de ámbito mercado (los de ámbito activo se
    // evalúan sobre `data`, ya descargada, así que no añaden ninguna petición).
    const auxKeys = clavesAuxiliares(filtrosLista, 'w', 'd')
    for (const akey of auxKeys) {
      const colonIdx = akey.lastIndexOf(':')
      const ticker = akey.slice(0, colonIdx), iv = akey.slice(colonIdx + 1)
      fetchJobs.push(fetchAV(ticker, iv === 'w' ? aniosPedirSem : aniosPedir, iv).then(r => { auxDataMap[akey] = _conSuHistoria(r) }).catch(() => {}))
    }
  }
  // Estrategia del editor con filtro de mercado (V9.1014): las velas de su ticker, en el intervalo del activo.
  const referencias = {}   // §149: también los de las filas de filtro extra
  for (const _tickerFm of tickersReferencia(codeJs)) fetchJobs.push(fetchAV(_tickerFm, aniosPedir, assetInterval).then(r => { referencias[_tickerFm] = r.filter(d => d.date <= hasta) }).catch(() => {}))
  // Una descarga más, en paralelo con las que ya hay: no alarga el camino crítico.
  if (pideSemanalActivo) {
    fetchJobs.push(
      fetchAV(simbolo, aniosPedirSem, 'w')
        // Desde el inicio del CALENTAMIENTO, no del periodo: el filtro también necesita que su
        // propia EMA esté convergida en la primera vela del periodo.
        .then(r => { activoSemanal = _conSuHistoria(r) })
        .catch(() => { sinSerieSemanal.push(simbolo) })
    )
  }
  await Promise.all(fetchJobs)
  if (pideSemanalActivo && !activoSemanal?.length && !sinSerieSemanal.includes(simbolo)) sinSerieSemanal.push(simbolo)

  // ── Compute filtroActivo per date ──
  // Con el calentamiento incluido: la EMA del filtro también tiene que llegar convergida al
  // primer día del periodo, y además así la regla de «el cierre anterior» tiene un cierre
  // anterior de verdad el primer día, en vez de caer en el fail-open de la primera vela.
  const assetDates = dataConCal.map(d => d.date)
  const filtroActivoMap = {} // date -> boolean (true = entrada permitida)
  // Las opciones con las que se construye el mapa, guardadas para poder explicar después qué filtro
  // bloqueaba cada entrada de `grafico` (motivosDeBloqueo), con las mismas series.
  let _optsFiltro = null, _justa = null
  let filterZonesFromFiltros = []

  if (anyFiltroOn) {
    // Resuelve el dataset para un ticker+interval (^GSPC diario → sp500Data, resto → auxDataMap)
    const resolveData = (ticker, iv) =>
      (ticker === '^GSPC' && iv !== 'w') ? sp500Filtro : (auxDataMap[`${ticker}:${iv}`] ?? sp500Filtro)


    _optsFiltro = {
      // `dataConCal`, no `data`: un filtro de ambito activo en diario se evalua sobre ESTA serie,
      // y alineada sobre `assetDates` (calentamiento incluido) una serie que empiece en la primera
      // vela del periodo deja la EMA del filtro en null justo donde tenia que estar convergida.
      assetBars: dataConCal, assetDates,
      assetSymbol: simbolo,
      assetInterval: assetInterval === 'w' ? 'semanal' : 'diario',
      resolveMercado: (ticker, semanal) => resolveData(ticker, semanal ? 'w' : 'd'),
      resolveSemanalActivo: () => activoSemanal,
    }
    Object.assign(filtroActivoMap, construirFiltroActivoMap(filtrosLista, _optsFiltro))
    _justa = comparacionJusta(filtrosLista, _optsFiltro, data[0].date)   // §475

    // Serie de visualización del índice: la del primer filtro de mercado que la use.
    const fIndice = filtrosActivos(filtrosLista).find(f => f.tipo === 'indiceEma' && f.ambito === 'mercado')
    const indiceMap = {}
    if (fIndice) {
      const src = resolveData(fIndice.params?.ticker, fIndice.params?.intervalo === 'semanal' ? 'w' : 'd')
      if (src) src.forEach(d => { indiceMap[d.date] = d.close })
    }
    // Sobre dataConCal: `data` es un slice suyo y comparte los mismos objetos, asi que el periodo
    // queda igual y las velas de calentamiento tambien reciben el dato.
    for (const d of dataConCal) d.indiceClose = indiceMap[d.date] ?? null

    // Build filterZones (franjas donde filtroActivo = false)
    let zoneStart = null
    for (const bar of data) {
      const blocked = !filtroActivoMap[bar.date]
      if (blocked && zoneStart === null)        zoneStart = bar.date
      else if (!blocked && zoneStart !== null) { filterZonesFromFiltros.push({ from: zoneStart, to: bar.date }); zoneStart = null }
    }
    if (zoneStart !== null) filterZonesFromFiltros.push({ from: zoneStart, to: data[data.length - 1].date })
  }

  // ── Inyectar sp500Close + filtroActivo en cada barra ──
  // sp500Close: serie diaria con match exacto — SIN CAMBIOS (la consumen las estrategias con filtro SP500).
  // sp500CloseTf: SP500 en el timeframe del activo con forward-fill, SOLO para el RS visual de la cabecera.
  //   En diario: idéntico a sp500Close (mismo valor exacto). En semanal: forward-fill de la serie semanal.
  // sp500CloseTf se alinea sobre las fechas del PERIODO porque solo lo lee la cabecera del
  // grafico, que vive en el periodo. Alinearlo sobre assetDates —calentamiento incluido— y
  // leerlo con el indice de `data` lo desplazaba `iDesde` velas.
  const sp500CloseTfAligned = assetInterval === 'w' ? buildAlignedCloses(sp500DataTf, data.map(d => d.date)) : null
  // La inyeccion recorre la serie CON calentamiento: `data` es un slice de `dataConCal` y comparte
  // los mismos objetos, asi que el periodo queda inyectado igual y ademas las velas de
  // calentamiento llegan a run() con su sp500Close y su filtroActivo. Sin esto, una estrategia que
  // mira sp500Close veia `undefined` justo en las velas con las que calienta sus indicadores.
  dataConCal.forEach(d => {
    d.sp500Close    = sp500Map[d.date] ?? null
    d.filtroActivo  = anyFiltroOn ? (filtroActivoMap[d.date] ?? true) : true
  })
  data.forEach((d, i) => { d.sp500CloseTf = assetInterval === 'w' ? (sp500CloseTfAligned[i] ?? null) : d.sp500Close })

  // ── rsPercentil (V9.1005, lib/fuerzaRelativa.js) ──
  // SOLO si el code_js nombra el campo: el percentil de la fuerza relativa del activo entre los miembros del Nasdaq-100 de
  // cada día, con datos hasta el cierre de la vela. deps.fuerzaRelativa (lib/fuerzaRelativaServidor.js) lo lee de la caché;
  // sin él, o si no se puede calcular, el campo va a null y se avisa.
  let avisoFuerzaRelativa = null
  if (usaFuerzaRelativa(codeJs)) {
    let porFecha = null
    try { porFecha = fuerzaRelativa ? await fuerzaRelativa(simbolo, dataConCal[0].date, hasta) : null } catch (e) { console.log(`[fuerza-relativa] ${simbolo}: ${e.message}`) }
    const vals = porFecha ? percentilesParaBarras(dataConCal, porFecha, esSemanal) : dataConCal.map(() => null)
    dataConCal.forEach((d, i) => { d.rsPercentil = vals[i] })
    if (!porFecha) avisoFuerzaRelativa = `Sin fuerza relativa para ${simbolo}: hace falta la caché de precios (las velas del activo y de los miembros del Nasdaq-100) y la sesión. rsPercentil va a null.`
  }

  // ── Execute strategy in sandbox ──
  // COMPILAR y EJECUTAR el code_js van en su propio try, y no por capricho: hasta ahora un fallo
  // aquí caía en el MISMO catch que una descarga que no llega o un cálculo que revienta, salía
  // como 500 y el cliente lo apuntaba como «fallo de descarga». Así se perdieron cuatro días
  // buscando un problema de red que era una valla de Markdown en el código de una estrategia.
  //
  // El orden se conserva exactamente —compilar, leer los params, ejecutar— para no cambiar qué
  // error gana cuando hay varios. Y JSON.parse de los params se queda FUERA: unos params rotos
  // no son un error de código y siguen saliendo como 500, igual que antes.
  // Una estrategia del editor (V9.1014): su definición, con el intérprete (lib/editor/fuente.js), que devuelve lo mismo.
  let runFn
  // §474: los filtros, dentro de la señal (menos en «Buy&Hold», que entra y sale con el filtro: lib/operacionesPorFiltro.js).
  const _filtroSenal = anyFiltroOn && esFuenteEditor(codeJs) && !esCompraYMantiene(codeJs.definicion) ? filtroDeSenal(filtroActivoMap, motivosDeBloqueo(filtrosLista, _optsFiltro)) : null
  // V9.1068: con el historial del stop de la posición abierta, para dibujarla vela a vela (lib/nucleoBacktest.js lo pasa al cierre ficticio).
  if (esFuenteEditor(codeJs)) runFn = runDeEditor(codeJs, { referencias, historialAbierta: true, desde, ...(_filtroSenal ? { filtro: _filtroSenal } : {}) })
  else {
    const wrappedCode = `"use strict";\n${codeJs}\nreturn run;`
    try {
      const getRunFn = new Function('calcEMA','calcSMA','calcRSI','calcATR','calcMACD', wrappedCode)
      runFn = getRunFn(calcEMA, calcSMA, calcRSI, calcATR, calcMACD)
    } catch (e) { e._tipoFallo = 'codigo_estrategia'; throw e }
  }
  const userParams = _efectivos ?? (stratParams ? JSON.parse(stratParams) : {})
  // Desde aquí hasta las métricas, el NÚCLEO: run() solo con las velas cerradas, grafico, cierre
  // virtual, filtros de entrada, operaciones del periodo y métricas. Ver lib/nucleoBacktest.js.
  const _nucleo = nucleoBacktest(runFn, _corte, userParams, {
    capital_ini, years, allocation_pct, comisiones: _com, desde, hasta, sp500Data, grafico,
    filtros: anyFiltroOn ? { mapa: filtroActivoMap, fechas: assetDates, esNoStrategy: esNoStrategyPorNombre(stratName) || esCompraYMantiene(codeJs?.definicion), mantiene: esCompraYMantiene(codeJs?.definicion), enSenal: !!_filtroSenal,
      motivos: () => motivosDeBloqueo(filtrosLista, _optsFiltro) } : null,
  })

  return { desde, hasta, modo, nCal, data, _corte, anyFiltroOn, filterZonesFromFiltros, sinSerieSemanal, sinMedia: _justa ? [{ symbol: simbolo, ..._justa }] : [], _nucleo, avisoFuerzaRelativa }
}
