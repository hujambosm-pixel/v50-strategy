import { tinta, T, THtml } from '../lib/tono'   // §435: el tono claro
import CruzMarcar from './CruzMarcar'
import LupaGrafico from './LupaGrafico'   // §483
import { cargaGraficos } from '../lib/tono/graficos'   // §435
import { useRef, useEffect, useState, useMemo, useCallback } from 'react'
import { MONO, f2, fmtDate } from '../lib/utils'
// §413: velas con hora (15m, 1h, 4h): la fecha es un número de segundos que YA lleva la hora de España sumada (desfaseZona),
// así que se lee en UTC. pasoVelas = separación típica entre velas (la mediana), para el hueco de la derecha.
export const fechaHora = (t) => { const d = new Date(t * 1000), p = n => String(n).padStart(2, '0'); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear()).slice(2)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` }
export const pasoVelas = (data) => { const n = Math.min(data.length - 1, 50); if (n < 1) return 3600; const d = []; for (let i = data.length - n; i < data.length; i++) d.push(data[i].date - data[i - 1].date); d.sort((a, b) => a - b); return d[n >> 1] || 3600 }
import { capitalDeOperacion } from '../lib/capitalOperacion'
// ── Indicadores: UNA sola implementación, la de lib/backtester.js ──────
// Este fichero tenía su propia copia de calcEMA/calcSMA/calcRSI/calcMACD. Con entrada limpia daban
// exactamente los mismos valores que las de lib —comprobado barra a barra—, pero con nulos no: las de
// aquí los sumaban como cero y contaminaban el resultado (el RSI se quedaba clavado en 100 con un
// prefijo de nulos, y la señal del MACD arrancaba pegada a cero). Las de lib los saltan y re-alinean.
// Además, lib es la que se inyecta en el sandbox del code_js de las estrategias, así que tener dos
// implementaciones significaba que el gráfico podía dibujar una curva distinta de la que el motor miró.
// calcMACD de lib devuelve {line, signal} y NO el histograma: se calcula en el punto de uso. No se le
// añade aquí porque esa función se inyecta en el sandbox de las 77 estrategias y su forma es contrato.
import { calcEMA, calcSMA, calcRSI, calcMACD, calcBollinger, calcVolumeAvg } from '../lib/backtester'
// Metadatos, valores por defecto y persistencia de los indicadores del usuario. El CÁLCULO se queda
// aquí (TIPOS_INDICADOR, más abajo); lo que comparten los dos sitios es la cadena `tipo`, así que al
// añadir un tipo hay que tocar los dos.
import { CATALOGO_INDICADORES, rotuloIndicador } from '../lib/indicadores'
import { nivelesCaida, rotuloNivel } from '../lib/nivelesCaida'   // §304
import { patronesDelGrafico, patronesDelGraficoSemanal } from '../lib/patronesGrafico'   // §384 · §400
import { supertrend } from '../lib/condiciones/indicadores'   // §370
import { planDeclarado, planPaneles, flechasDeOperaciones, marcasRazonamiento, quitaDuplicados, campoEnVela,
         etiquetasDeNiveles, altoPanelDe, ALTO_PANEL_MIN, ALTO_PANEL_MAX, coma, lineaOperacion, COLOR_GANA } from '../lib/graficoPaneles'
// Dibujar sobre el gráfico (docs/builder.md §208): solo con la prop `dibujar`; sin ella, nada cambia.
import DibujosGrafico from './DibujosGrafico'
import useVelasMedias from './useVelasMedias'   // §458: medias con su propia temporalidad
import { mediaEnOtrasVelas, modoDeMedia, temporalidadDe, etiquetaTemporalidad } from '../lib/mediasVelas'

// ── Detección del indicador de una estrategia ─────────────────────────
// INALCANZABLE HOY, A PROPÓSITO. Todo este bloque cuelga de la prop `definition`, y los dos únicos
// puntos de uso del componente la pasan como `definition={null}` literal (pages/index.js, el gráfico de
// la watchlist y el de pantalla completa). Con definition null, getActiveIndicator devuelve null y las
// tres ramas de dibujo que dependen de él —RSI en escala secundaria, MACD en panel, VOLUME en el panel
// de MACD— no se ejecutan nunca. Lo que sí se dibuja hoy son las series que el servidor inyecta en las
// velas (d.macdLine, d.rsiLine, d.volume, d.bbUpper…), por ramas distintas marcadas más abajo.
// SE CONSERVA porque contiene los dos patrones que reutilizará el sistema de indicadores propio: la
// escala de precio secundaria sobre el chart principal (priceScaleId + scaleMargins + series ancla para
// fijar el rango 0-100) y los charts apilados sincronizados por rango de fechas.
// QUÉ LO ACTIVARÍA: pasar `definition={estrategiaActiva.definition}` en cualquiera de los dos puntos de
// uso. Antes de hacerlo, cuenta con que ninguna de las 77 estrategias tiene visuals.indicators relleno,
// así que la rama de EMA/SMA por visuals tampoco dibujaría nada y se perdería la EMA que hoy sí se ve
// por la vía legacy (_showEma con !definition).
function _blockInd(block) {
  if (!block) return null
  if (block.indicator) return String(block.indicator).toUpperCase()
  const t = block.type || ''
  if (['ema_cross_up','ema_cross_down','price_above_ma','price_below_ma','close_above_ma','close_below_ma'].includes(t)) return 'EMA'
  if (['rsi_above','rsi_below','rsi_cross_up','rsi_cross_down'].includes(t)) return 'RSI'
  if (['macd_cross_up','macd_cross_down'].includes(t)) return 'MACD'
  if (t === 'volume') return 'VOLUME'
  return null
}
function getActiveIndicator(definition) {
  const fromBlocks = _blockInd(definition?.setup) || _blockInd(definition?.trigger)
  if (fromBlocks) return fromBlocks
  // FIX 1 — fallback para estrategias antiguas con definition.entry
  const t = (definition?.entry?.type || '').toLowerCase()
  if (!t) return null
  if (t.includes('ema') || t.includes('sma') || t.includes('ma_')) return t.includes('sma') ? 'SMA' : 'EMA'
  if (t.includes('rsi'))    return 'RSI'
  if (t.includes('macd'))   return 'MACD'
  if (t.includes('volume')) return 'VOLUME'
  return null
}
function getRsiParams(definition) {
  // Fuente 1: bloques de definición
  const blocks = [
    definition?.setup,
    definition?.trigger,
    definition?.exit,
    definition?.trigger_out,
  ]
  let period = 14
  let entryLevel = null   // nivel de entrada (bajo, zona sobrevendida)
  let exitLevel  = null   // nivel de salida (alto, zona sobrecomprada)
  for (const b of blocks) {
    if (!b || !b.type?.includes('rsi')) continue
    if (period === 14) period = b.rsi_period || b.period || 14
    if (b === definition?.setup || b === definition?.trigger) {
      if (b.level != null) entryLevel = b.level
    }
    if (b === definition?.exit || b === definition?.trigger_out) {
      if (b.level != null) exitLevel = b.level
    }
  }
  // Fuente 2: visuals.indicators — sobreescribe si el usuario editó el nivel
  const visRsi = (definition?.visuals?.indicators || []).filter(i => i.type === 'rsi' && i.visible !== false)
  for (const vi of visRsi) {
    if (vi.level == null) continue
    const src = vi.source?.toLowerCase() || ''
    if (src.includes('setup') || src.includes('trigger in')) {
      entryLevel = vi.level
      period = vi.period || period
    } else if (src.includes('trigger out') || src.includes('exit')) {
      exitLevel = vi.level
    }
  }
  return { period, entryLevel, exitLevel }
}
function getMacdParams(definition) {
  for (const role of ['setup','trigger']) {
    const b = definition?.[role]
    if (!b || _blockInd(b) !== 'MACD') continue
    return { fast: b.fast ?? b.params?.fast ?? 12, slow: b.slow ?? b.params?.slow ?? 26, signal: b.signal ?? b.params?.signal ?? 9 }
  }
  return { fast: 12, slow: 26, signal: 9 }
}

// ── Indicadores DEL USUARIO ─────────────────────────────────────────────────
// Se calculan aquí, en el cliente, sobre las velas que el gráfico ya tiene. No tienen nada que ver con
// los que vienen del code_js de la estrategia, que llegan calculados dentro de las barras
// (d.macdLine, d.rsiLine, d.bbUpper…) y pueden estar en otro intervalo.
//
// Forma de un indicador de usuario:
//   { tipo, color, ...parámetros }
//     tipo          'ema' | 'sma' | 'rsi' | 'macd' | 'bollinger' | 'volumen'
//     color         color de la línea. Con varias líneas —bollinger, macd— es el de la principal.
//     periodo       ema, sma, rsi, bollinger, volumen
//     rapido/lento/senal   macd
//     desviaciones  bollinger
//
// DISTINTIVO VISUAL: los del usuario se dibujan SIEMPRE con TRAZO DISCONTINUO (LineStyle.Dashed); los
// de la estrategia van continuos. Es la diferencia que se lee de un vistazo sin leer ningún rótulo, y
// hace falta porque las dos cosas pueden llamarse igual y no serlo: la EMA20 de una estrategia semanal
// no es la EMA20 sobre las velas diarias de este gráfico. No se usan `title` a propósito:
// lightweight-charts los flota junto al último punto, encima de las velas.
// El enum LineStyle llega dentro del import dinámico, así que aquí van sus valores, que son estables en
// lightweight-charts 4.x.
const DASH_USUARIO = 2   // LineStyle.Dashed
const SOLIDO = 0         // LineStyle.Solid

// EL DISCONTINUO SOLO SOBRE EL PRECIO. Ahí es donde los del usuario conviven con los de la estrategia
// encima de las MISMAS velas y pueden confundirse, y ahí el trazo es lo único que los separa. En un panel
// propio no hace falta: el color ya distingue, y un discontinuo sobre un RSI que oscila mucho deja de
// leerse como una línea y pasa a leerse como puntos sueltos.
// En panel propio SIEMPRE continuo, elija lo que elija el usuario: ahí el color ya distingue y un
// discontinuo sobre un oscilador se lee como puntos sueltos. Sobre el precio manda su preferencia, que
// arranca en discontinuo porque es donde conviven con los de la estrategia.
// §458: cada media elige su trazo (los valores de LineStyle de lightweight-charts 4); sin elegir, manda `discontinuo` como siempre.
const TRAZOS = { continua: 0, puntos: 1, discontinua: 2, rayas: 3 }
const estiloDeTrazo = (destino, ind) =>
  destino === 'precio' ? (TRAZOS[ind?.trazo] ?? (ind?.discontinuo === false ? SOLIDO : DASH_USUARIO)) : SOLIDO

// Escala FIJA de 0 a 100 para el RSI.
//
// Este es el mecanismo que usa la rama VIVA del RSI de la estrategia (ver el descriptor 'rsi' de
// PANELES_INDICADORES): un autoscaleInfoProvider que devuelve el rango, sin series de más.
// NO es el de las series ancla invisibles —rsiAnchorMin/rsiAnchorMax—: esas viven en la rama INALCANZABLE
// del RSI en escala secundaria sobre el gráfico principal, donde hacen falta porque la serie comparte la
// escala con el resto del chart. En un panel propio sobran.
const ESCALA_0_100 = () => ({ priceRange: { minValue: 0, maxValue: 100 }, margins: { above: 0.05, below: 0.05 } })

// Color de cada barra del histograma del MACD, en cuatro tonos al estilo de TradingView: fuerte cuando
// la barra crece en su signo, apagado cuando decrece. Vivía dentro del efecto, usada solo por el MACD de
// la ESTRATEGIA; sube aquí para que el del usuario pinte igual en vez de inventarse una paleta.
// `sube` y `baja` son opcionales: sin ellos devuelve EXACTAMENTE los cuatro colores de siempre, así que
// el MACD de la estrategia no cambia ni un tono. Con ellos, el apagado se deriva por transparencia.
const colorHistograma = (val, prev, sube, baja) => {
  if (val == null) return sube || '#26a69a'
  const crece = (prev == null) || (val >= 0 ? val > prev : val < prev)
  if (val >= 0) return sube ? (crece ? sube : sube + '66') : (crece ? '#26a69a' : '#b2dfdb')
  return baja ? (crece ? baja : baja + '66') : (crece ? '#ef5350' : '#ffcdd2')
}

// Valores de un array a puntos {time,value}, tirando los nulos y los no finitos. Es lo que separa "el
// indicador no se pudo calcular" de "el indicador vale 0".
const aPuntos = (valores, data) => {
  const out = []
  if (!Array.isArray(valores)) return out
  for (let i = 0; i < data.length; i++) {
    const v = valores[i]
    if (v == null || !Number.isFinite(v)) continue
    out.push({ time: data[i].date, value: v })
  }
  return out
}

// Catálogo: qué panel le toca a cada tipo y cómo se calcula. `calcula` devuelve una lista de líneas o
// histogramas listos para dibujar; si devuelve [] el indicador simplemente no se pinta.
const TIPOS_INDICADOR = {
  // UN indicador, hasta cinco líneas. Cada media lleva su tipo, su periodo, su color, su grosor, su
  // trazo y si sale en la barra superior, así que la línea trae todo eso y el constructor de opciones de
  // más abajo lo respeta por encima de lo que diga el indicador.
  medias: { destino: 'precio', calcula: (data, ind, cierres, ctx) => {
    const lista = Array.isArray(ind.medias) ? ind.medias : []
    const out = [], ivGrafico = temporalidadDe(data)
    for (const m of lista) {
      if (!m?.activa) continue
      const periodo = Number(m.periodo) || 20
      const modo = modoDeMedia(m.velas, ivGrafico)   // §458
      if (modo === 'no') continue
      const valores = modo === 'otra' ? mediaEnOtrasVelas(data, ctx?.velasTF?.[m.velas], m.velas, m.tipoMA, periodo)
        : (m.tipoMA === 'sma') ? calcSMA(cierres, periodo) : calcEMA(cierres, periodo)
      const sufijo = m.velas ? ` ${etiquetaTemporalidad(m.velas)}` : ''
      out.push({
        tipo: 'linea',
        color: m.color || ind.color,
        lineWidth: Number(m.grosor) || 2,
        discontinuo: m.discontinuo !== false,
        trazo: m.trazo,
        // Cada media pide su sitio en la barra superior por separado, con su propio rótulo: "EMA20" y
        // "SMA200" son dos cosas distintas y agruparlas bajo "Medias" no diría nada.
        rotuloLeyenda: m.enLeyenda !== false ? `${(m.tipoMA || 'ema').toUpperCase()}${periodo}${sufijo}` : null,
        puntos: aPuntos(valores, data),
      })
    }
    return out
  } },
  bollinger: { destino: 'precio', calcula: (data, ind, cierres) => {
    const b = calcBollinger(cierres, ind.periodo ?? 20, ind.desviaciones ?? 2)
    return [
      { tipo: 'linea', color: ind.color, puntos: aPuntos(b.upper, data) },
      // La banda central es la PRINCIPAL: es la media, y es el valor que tiene sentido leer en la barra
      // superior. Enseñar las tres llenaría la barra con un solo indicador.
      { tipo: 'linea', color: ind.color, lineWidth: 1, principal: true, puntos: aPuntos(b.mid, data) },
      { tipo: 'linea', color: ind.color, puntos: aPuntos(b.lower, data) },
    ]
  } },
  rsi: { destino: 'rsi', calcula: (data, ind, cierres) => [{
    tipo: 'linea', color: ind.color,
    puntos: aPuntos(calcRSI(cierres, ind.periodo ?? 14), data),
    // Mismo eje fijo que el RSI de la estrategia. Sin esto, el panel se autoescala al rango de los datos
    // y un RSI que se mueve entre 40 y 60 llena la ventana de arriba abajo, que es justo lo que no
    // interesa de un oscilador acotado.
    opcionesExtra: { autoscaleInfoProvider: ESCALA_0_100 },
    // Niveles de referencia, como los de la estrategia. 70/30 son la convención del RSI; la estrategia
    // usa los que traigan sus barras, con 75/25 por defecto, que es SU criterio y no tiene por qué ser
    // el de un RSI suelto. Se pueden fijar con sobrecompra/sobreventa.
    // Las tres comparten grosor y estilo, configurables. `punteado` por defecto en las de sobrecompra y
    // sobreventa y no en la del 50, que es el mismo criterio del RSI de la estrategia.
    niveles: [
      { price: ind.sobrecompra ?? 70, color: 'rgba(255,80,80,0.55)',
        grosor: ind.grosorNiveles ?? 1, punteado: ind.nivelesPunteados !== false },
      { price: ind.sobreventa  ?? 30, color: 'rgba(80,200,80,0.55)',
        grosor: ind.grosorNiveles ?? 1, punteado: ind.nivelesPunteados !== false },
      { price: 50,                    color: 'rgba(120,140,160,0.3)',
        grosor: ind.grosorNiveles ?? 1, punteado: ind.nivelesPunteados !== false },
    ],
  }] },
  macd: { destino: 'macd', calcula: (data, ind, cierres) => {
    const m = calcMACD(cierres, ind.rapido ?? 12, ind.lento ?? 26, ind.senal ?? 9)
    // El histograma se deriva aquí: calcMACD entrega línea y señal, que es lo que mira el motor.
    const hist = m.line.map((v, i) => (v != null && m.signal[i] != null) ? v - m.signal[i] : null)
    // El histograma va PRIMERO para que las dos líneas queden por encima, igual que en el MACD de la
    // estrategia. Y con color POR BARRA, no uno plano: es lo que distingue un impulso que crece de uno
    // que se está agotando.
    const puntosHist = []
    const validos = hist.filter(v => v != null)
    let anterior = null
    for (let i = 0; i < data.length; i++) {
      const v = hist[i]
      if (v == null || !Number.isFinite(v)) continue
      puntosHist.push({ time: data[i].date, value: v, color: colorHistograma(v, anterior, ind.colorSube, ind.colorBaja) })
      anterior = v
    }
    return [
      { tipo: 'histograma', puntos: puntosHist, sinTrazo: true },
      { tipo: 'linea', color: ind.color, principal: true, puntos: aPuntos(m.line, data) },
      { tipo: 'linea', color: ind.colorSenal, puntos: aPuntos(m.signal, data) },
    ]
  } },
  // §304: los escalones de caída desde el máximo, una línea escalonada por nivel con su % y su precio en el eje.
  nivelesCaida: { destino: 'precio', calcula: (data, ind) => nivelesCaida(data, { paso: ind.paso, niveles: ind.niveles, velas: ind.historico === false ? Number(ind.velas) : null, conMaximoVela: ind.conMaximoVela !== false })
    .map(n => ({ tipo: 'linea', color: ind.color, lineWidth: ind.grosor ?? 1, puntos: aPuntos(n.valores, data), opcionesExtra: { lineType: 1, lastValueVisible: true, title: rotuloNivel(n.pct) } })) },
  // §370: el SuperTrend. lightweight-charts no corta una línea (ver tramosDe), así que va UNA línea por tramo de la misma tendencia
  // (verde alcista, roja bajista) y una más transparente con todos los valores, solo para la barra de arriba.
  supertrend: { destino: 'precio', calcula: (data, ind) => {
    const st = supertrend(data, Number(ind.periodo) || 10, Number(ind.multiplicador) || 3)
    const out = []
    let cur = null, dir = null
    for (let i = 0; i < data.length; i++) {
      const v = st.linea[i], d = st.tendencia[i]
      if (v == null || !Number.isFinite(v)) { cur = null; continue }
      if (!cur || d !== dir) { cur = []; dir = d; out.push({ tipo: 'linea', color: d === 1 ? (ind.colorSube || '#26a69a') : (ind.colorBaja || '#ef5350'), puntos: cur }) }
      cur.push({ time: data[i].date, value: v })
    }
    const tramos = out.slice(-2 * MAX_TRAMOS)   // muchísimos tramos (caso raro): solo los últimos
    return [...tramos, { tipo: 'linea', color: 'rgba(0,0,0,0)', lineWidth: 1, principal: true, puntos: aPuntos(st.linea, data) }]
  } },
  // §384: los patrones de la app (lib/patronesGrafico.js): una línea de dos puntos por raya y sus ▲ como marcas de las velas.
  // §400: con el gráfico en semanales llegan las diarias del valor (ctx.diarias): los patrones se buscan en ellas y se dibujan en su semana.
  patrones: { destino: 'precio', calcula: (data, ind, _cierres, ctx) => {
    const p = ctx?.diarias ? patronesDelGraficoSemanal(data, ctx.diarias, ind) : patronesDelGrafico(data, ind)
    return [...p.segmentos.map(s => ({ tipo: 'linea', color: s.color, lineWidth: s.grosor, discontinuo: s.discontinuo, puntos: [{ time: s.desde, value: s.y0 }, { time: s.hasta, value: s.y1 }] })),
      ...(p.marcas.length ? [{ tipo: 'marcas', marcas: p.marcas }] : [])]
  } },
  // El tipo 'volumen' dibuja las BARRAS, y la media solo si se pide. Las barras van primero para que la
  // media quede por encima.
  volumen: { destino: 'volumen', calcula: (data, ind) => {
    const salida = []
    const barras = []
    for (const d of data) {
      if (d.volume == null || !Number.isFinite(d.volume) || d.volume <= 0) continue
      barras.push({ time: d.date, value: d.volume,
        color: (d.close >= d.open) ? (ind.colorSube || '#26a69a80') : (ind.colorBaja || '#ef535080') })
    }
    if (barras.length) salida.push({ tipo: 'histograma', puntos: barras, sinTrazo: true })
    if (ind.media) {
      salida.push({ tipo: 'linea', color: ind.color, principal: true,
        puntos: aPuntos(calcVolumeAvg(data.map(d => d.volume), ind.periodo ?? 20), data) })
    }
    return salida
  } },
}

// Calcula TODOS los indicadores del usuario y los agrupa por destino. Cada uno va en su propio try: que
// uno falle o salga vacío no puede llevarse por delante a los demás ni al gráfico.
// Cuántos valores de indicador caben en la barra superior antes de que empuje a los OHLC fuera del
// gráfico. La barra es de una sola línea (whiteSpace: nowrap) a propósito: que crezca hacia abajo taparía
// las velas, que es lo que se está mirando. Pasado el tope se resume con un "+N".
const MAX_EN_LEYENDA = 6

function calculaIndicadoresUsuario(data, lista, ctx = {}) {
  const porDestino = { precio: [], rsi: [], macd: [], volumen: [], leyenda: [], marcas: [] }
  if (!Array.isArray(lista) || !lista.length || !Array.isArray(data) || !data.length) return porDestino
  const cierres = data.map(d => d.close)
  for (const ind of lista) {
    try {
      // Oculto no es borrado: sigue en la lista y se puede volver a mostrar, pero ni se calcula ni se
      // dibuja. Calcular lo que no se ve sería trabajo tirado.
      if (ind?.visible === false) continue
      const tipo = TIPOS_INDICADOR[ind?.tipo]
      if (!tipo) continue
      const lineas = tipo.calcula(data, ind, cierres, ctx) || []
      // Valores en la barra superior. Por defecto SÍ para los de precio y NO para los de panel: los de
      // precio comparten escala con las velas y su valor se compara de un vistazo con el cierre, mientras
      // que un RSI o un MACD ya tienen su propio eje a la vista en su panel. Se puede cambiar por
      // indicador desde su configuración.
      // Dos caminos. Si alguna línea trae su propio rótulo —las medias—, cada una pide su sitio por
      // separado. Si no, se usa la principal del indicador con el rótulo del indicador.
      const conRotuloPropio = lineas.filter(l => l?.rotuloLeyenda && l?.puntos?.length)
      if (conRotuloPropio.length) {
        for (const l of conRotuloPropio) {
          if (porDestino.leyenda.length >= MAX_EN_LEYENDA) break
          const valores = new Map()
          for (const p of l.puntos) valores.set(p.time, p.value)
          porDestino.leyenda.push({ rotulo: l.rotuloLeyenda, color: l.color || '#8aadcc', valores })
        }
      } else {
        const enLeyenda = ind.enLeyenda ?? (tipo.destino === 'precio')
        if (enLeyenda && porDestino.leyenda.length < MAX_EN_LEYENDA) {
          const principal = lineas.find(l => l?.principal && l?.puntos?.length) || lineas.find(l => l?.puntos?.length)
          if (principal) {
            const valores = new Map()
            for (const p of principal.puntos) valores.set(p.time, p.value)
            porDestino.leyenda.push({ rotulo: rotuloIndicador(ind), color: ind.color || '#8aadcc', valores })
          }
        }
      }
      for (const linea of lineas) {
        if (linea?.tipo === 'marcas') { porDestino.marcas.push(...(linea.marcas || [])); continue }   // §384: marcas sobre las velas
        if (!linea?.puntos?.length) continue      // serie vacía: no se dibuja, y no pasa nada
        porDestino[tipo.destino].push({
          tipo: linea.tipo,
          puntos: linea.puntos,
          niveles: linea.niveles || null,
          opciones: {
            // Un histograma con color por barra no lleva color global: se lo pondría a todas.
            ...(linea.sinTrazo ? {} : { color: linea.color || '#8aadcc' }),
            // El grosor propio de la línea manda sobre el del indicador: la banda central de Bollinger
            // va siempre más fina que las exteriores.
            lineWidth: linea.lineWidth ?? ind.grosor ?? 2,
            lineStyle: estiloDeTrazo(tipo.destino, linea.discontinuo !== undefined || linea.trazo ? linea : ind),
            lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false,
            ...(linea.opcionesExtra || {}),
          },
        })
      }
    } catch (e) {
      console.warn('[CandleChart] indicador de usuario descartado:', ind?.tipo, e?.message)
    }
  }
  return porDestino
}

// ── Paneles de indicadores: una lista, no tres condiciones cableadas ────────
// Cada entrada describe un panel ENTERO: cuándo aparece, qué alto tiene, qué rótulo lleva y qué series
// dibuja. El div, la creación del chart, la sincronía y la limpieza salen todos de esta lista, así que
// añadir un panel es añadir una entrada y no tocar cinco sitios.
//
// Los tres de hoy son estas tres entradas, con LAS MISMAS condiciones de aparición que tenían sueltas.
// Este commit no añade ni quita nada: lo que se ve tiene que ser idéntico.
//
// Forma de cada serie:
//   tipo      'linea' | 'histograma'
//   nombre    para poder referirse a ella desde `extras`
//   opciones  se pasan TAL CUAL a addLineSeries/addHistogramSeries
//   datos     (filas, ctx) => array para setData. El color por barra del histograma vive aquí.
//   cuando    (filas, ctx) => bool. Series opcionales, como la media del RSI o la del volumen.
//   sync      la serie que se le pasa a _syncPanels para el crosshair
//
// `extras(chart, series, ctx)` es la escotilla para lo que no es declarativo: marcadores y líneas de
// precio. Meter eso en el descriptor exigiría un lenguaje propio para algo que se usa una vez.
export const PANELES_INDICADORES = [
  {
    id: 'macd',
    alto: 120,
    etiqueta: null,
    // El div del MACD lo comparten dos ramas INALCANZABLES (_indType 'MACD' y 'VOLUME', ver la cabecera
    // del fichero). Su condición de render y su alto se conservan tal cual para no cambiar nada de ellas.
    divExtra: (ind) => ind === 'MACD' || ind === 'VOLUME',
    altoDiv: (ind, hay) => hay ? 120 : ind === 'VOLUME' ? 80 : 100,
    montaje: 'condicional',
    debug: 'MACD-bars',
    // Misma condición que tenía _hasMacdBars.
    hayDatos: (data, ind) => !ind && !!data?.some(d => d.macdLine != null),
    filas: (data) => data.filter(d => d.macdLine != null && d.signalLine != null && d.histogram != null),
    series: [
      { tipo: 'histograma', nombre: 'hist',
        opciones: { lastValueVisible: false, priceLineVisible: false },
        // 4 colores estilo TradingView, y si la estrategia trae el suyo en histColor, manda el suyo.
        datos: (filas, ctx) => filas.map((d, i) => ({ time: d.date, value: d.histogram,
          color: d.histColor || ctx.histColor(d.histogram, filas[i - 1]?.histogram) })) },
      { tipo: 'linea', nombre: 'macd', sync: true,
        opciones: { color: '#2962ff', lineWidth: 1, lastValueVisible: false, priceLineVisible: false },
        datos: (filas) => filas.map(d => ({ time: d.date, value: d.macdLine })) },
      { tipo: 'linea', nombre: 'signal',
        opciones: { color: '#ff6d00', lineWidth: 1, lastValueVisible: false, priceLineVisible: false },
        datos: (filas) => filas.map(d => ({ time: d.date, value: d.signalLine })) },
    ],
    extras: (chart, series, ctx) => {
      if (ctx.slopeChanges?.length) {
        series.macd.setMarkers(ctx.slopeChanges.map(sc => ({
          time: sc.date,
          position: 'inBar',
          color: sc.direction === 'up' ? '#26a69a' : '#ef5350',
          shape: sc.direction === 'up' ? 'arrowUp' : 'arrowDown',
          text: sc.direction === 'up' ? '↑' : '↓',
        })))
      }
      // La línea de cero se crea AQUÍ, y no como una serie más de la lista, para conservar el orden
      // EXACTO del código anterior: primero los marcadores, después la línea. El orden de creación de
      // series es el orden de dibujo, así que no es un detalle cosmético del código.
      // Se traza sobre el PRIMER y el ÚLTIMO día de `data`, no de las filas válidas, para que cruce el
      // panel entero.
      const cero = chart.addLineSeries({ color: 'rgba(120,140,160,0.25)', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false })
      cero.setData([{ time: ctx.data[0].date, value: 0 }, { time: ctx.data[ctx.data.length - 1].date, value: 0 }])
    },
  },
  {
    id: 'rsi',
    alto: 120,
    etiqueta: 'RSI',
    montaje: 'condicional',
    debug: 'RSI',
    // Misma condición que tenía _hasRsiBars.
    hayDatos: (data, ind) => !ind && !!data?.some(d => d.rsiLine != null),
    filas: (data) => data.filter(d => d.rsiLine != null),
    series: [
      // La media va ANTES que el RSI para que el RSI quede encima. El orden de esta lista es el orden
      // de dibujo.
      { tipo: 'linea', nombre: 'ma',
        cuando: (filas) => filas.some(d => d.rsiMA != null),
        opciones: { color: '#f0c040', lineWidth: 1, lastValueVisible: false, priceLineVisible: false,
          autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 }, margins: { above: 0.05, below: 0.05 } }) },
        datos: (filas) => filas.filter(d => d.rsiMA != null).map(d => ({ time: d.date, value: d.rsiMA })) },
      // autoscaleInfoProvider fija la escala en 0-100.
      { tipo: 'linea', nombre: 'rsi', sync: true,
        opciones: { color: '#7E57C2', lineWidth: 2, lastValueVisible: false, priceLineVisible: false,
          autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 }, margins: { above: 0.05, below: 0.05 } }) },
        datos: (filas) => filas.map(d => ({ time: d.date, value: d.rsiLine })) },
    ],
    extras: (chart, series, ctx, filas) => {
      const obLevel = filas[0]?.rsiOB ?? 75
      const osLevel = filas[0]?.rsiOS ?? 25
      // Niveles con createPriceLine, que no distorsiona la escala automática.
      // Si la estrategia declara niveles para este panel en `grafico`, mandan los suyos y estos no se
      // pintan (ver lib/graficoPaneles.js). Sin `grafico`, nivelesDeclarados no existe y todo sigue igual.
      if (!ctx.nivelesDeclarados) {
        series.rsi.createPriceLine({ price: obLevel, color: 'rgba(255,80,80,0.55)', lineWidth: 1, lineStyle: ctx.LineStyle.Dashed, axisLabelVisible: false })
        series.rsi.createPriceLine({ price: osLevel, color: 'rgba(80,200,80,0.55)', lineWidth: 1, lineStyle: ctx.LineStyle.Dashed, axisLabelVisible: false })
        series.rsi.createPriceLine({ price: 50, color: 'rgba(120,140,160,0.3)', lineWidth: 1, lineStyle: ctx.LineStyle.Solid, axisLabelVisible: false })
      }
      // Cruces ▲/▼ del RSI con su media.
      const marcas = []
      for (let i = 1; i < filas.length; i++) {
        const rP = filas[i - 1].rsiLine, mP = filas[i - 1].rsiMA
        const rC = filas[i].rsiLine, mC = filas[i].rsiMA
        if (rP == null || mP == null || rC == null || mC == null) continue
        if (rP <= mP && rC > mC) marcas.push({ time: filas[i].date, position: 'belowBar', color: '#00e5a0', shape: 'arrowUp', text: '' })
        if (rP >= mP && rC < mC) marcas.push({ time: filas[i].date, position: 'aboveBar', color: '#ff4d6d', shape: 'arrowDown', text: '' })
      }
      if (marcas.length) series.rsi.setMarkers(marcas)
    },
  },
]

// ── Risk primitive: bands + labels + R:R (TradingView Long Position style) ──
function createRiskPrimitive(configRef) {
  return {
    _configRef: configRef,
    _series: null,
    attached(p) { this._series = p.series },
    detached()  { this._series = null },
    paneViews() {
      const self = this
      return [{
        renderer() {
          return {
            draw(target) {
              if (!self._series) return
              const cfg = self._configRef.current
              if (!cfg?.entry) return
              const { entry, stop, tp, shares=0, tradeRiskEur=0, rrRatio=0 } = cfg
              target.useBitmapCoordinateSpace(scope => {
                const ctx = scope.context
                const vpr = scope.verticalPixelRatio
                const hpr = scope.horizontalPixelRatio
                const W = scope.bitmapSize.width
                const yE = self._series.priceToCoordinate(entry)
                const yS = stop ? self._series.priceToCoordinate(stop) : null
                const yT = tp   ? self._series.priceToCoordinate(tp)   : null
                if (yE == null) return
                // ── Shaded bands ──
                const band = (y1, y2, color) => {
                  if (y1==null||y2==null) return
                  ctx.globalAlpha = 0.13
                  ctx.fillStyle = tinta(color)
                  ctx.fillRect(0, Math.min(y1,y2)*vpr, W, Math.abs(y1-y2)*vpr)
                  ctx.globalAlpha = 1
                }
                if (yS!=null) band(yE, yS, '#ff4d6d')
                if (yT!=null) band(yE, yT, '#00e5a0')
                // ── Label boxes: RETIRADAS ──
                // Este primitivo pintaba sobre las velas una caja por nivel ("↔ ENTRADA 294.30",
                // "▼ STOP 275.80", "▲ TP …") con su distancia en % y el importe en €. Tapaban
                // justo la zona que hace falta ver para colocar los niveles, y el precio ya sale
                // en el eje derecho por la vía de createPriceLine (title + axisLabelVisible), que
                // es otro mecanismo y sigue intacto. El % y el € siguen estando en el panel.
                // Se conservan las bandas de arriba y el R:R de abajo.
                // ── R:R ratio ──
                if (yT!=null && rrRatio>0) {
                  const my = ((yE+yT)/2) * vpr
                  ctx.font = `bold ${Math.round(10*hpr)}px monospace`
                  ctx.fillStyle = tinta('rgba(0,229,160,0.85)')
                  ctx.textAlign = 'center'
                  ctx.textBaseline = 'middle'
                  ctx.fillText(`R:R  1 : ${coma(rrRatio,2)}`, W*0.38, my)
                }
              })
            }
          }
        },
        zOrder() { return 'normal' }
      }]
    }
  }
}

// ── Tramos contiguos de una serie con huecos ──────────────────────────────────
// Devuelve un array de tramos; cada tramo es un array contiguo de puntos {time, value} sin nulos, y
// entre dos tramos hay al menos una barra sin valor.
// Existe porque lightweight-charts NO sabe cortar una línea. Verificado sobre la 4.2.0 que usa el
// proyecto: omitir los puntos nulos y pasarlos como whitespace ({time} sin `value`) dibujan
// EXACTAMENTE lo mismo —une el último punto con valor con el siguiente y cruza el hueco con una
// diagonal—, y `value:null` pinta un pico hasta cero. Tampoco hay ninguna opción tipo `connectNulls`
// en la API. Una LineSeries por tramo es la única forma de que un hueco se vea como un hueco.
// Un tramo de un solo punto se conserva: no dibuja trazo (una línea necesita dos puntos) pero no se
// descarta el dato.
const tramosDe = (bars, campo) => {
  const out = []
  let cur = null
  for (const b of bars) {
    const v = b[campo]
    if (v == null || Number.isNaN(v)) { cur = null; continue }
    if (!cur) { cur = []; out.push(cur) }
    cur.push({ time: b.date, value: v })
  }
  return out
}
// Por encima de este número de tramos se deja de trocear. Es un caso patológico —una serie que
// alterna valor y hueco barra a barra—, y vale más una diagonal que centenares de series.
const MAX_TRAMOS = 200

// Los textos del razonamiento los escribe el code_js de cada estrategia y acaban en innerHTML: se escapan.
const escapaHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// ── Envoltorio (§213): con `dibujar`, el ojo de la barra de dibujos oculta lo que pinta la ESTRATEGIA (operaciones con sus etiquetas,
// flechas y líneas de entrada y salida, eventos y marcas del razonamiento, zonas de filtro y cambios de pendiente) para dibujar más
// limpio. Sus medias e indicadores se quedan. Se recuerda en el navegador. Sin `dibujar`, pasa las props tal cual (nada cambia).
const CLAVE_SIN_ESTRATEGIA='dibujos.sinEstrategia'
export default function CandleChart(props){
  const [sinEstrategia,setSinEstrategia]=useState(false)
  useEffect(()=>{ if(!props.dibujar) return; try{ if(localStorage.getItem(CLAVE_SIN_ESTRATEGIA)==='1') setSinEstrategia(true) }catch(_){} },[props.dibujar])
  const ponSin=useCallback(v=>{ setSinEstrategia(v); try{ localStorage.setItem(CLAVE_SIN_ESTRATEGIA,v?'1':'0') }catch(_){} },[])
  const [apuntando,setApuntando]=useState(false)   // §366: con la 🎯 elegida, lo de la estrategia se oculta como con el 👁
  return <CandleChartBase {...propsDelGrafico(props,sinEstrategia,ponSin,apuntando,setApuntando)}/>
}
const VACIO=[]
// Las props con las que se pinta el gráfico: sin `dibujar`, las mismas; con el ojo tachado, sin lo que pinta la estrategia.
export function propsDelGrafico(props,sinEstrategia,ponSin,apuntando=false,ponApuntando=null){
  if(!props.dibujar) return props
  const p={...props,sinEstrategia,onSinEstrategia:ponSin,onApuntando:ponApuntando}
  // §234: en el Replay (lineasReplay), las operaciones y marcas son las tuyas, no las de la estrategia: el 👁 no las oculta.
  if((sinEstrategia||apuntando)&&(!props.lineasReplay||props.lineasFijas)) Object.assign(p,{trades:VACIO,customMarkers:VACIO,slopeChanges:VACIO,filterZones:VACIO,razonamiento:false})
  return p
}
function CandleChartBase({ lineasFijas=false, cruzFina=false, cajasDesde=8, data, emaRPeriod, emaLPeriod, trades, labelMode, rulerActive, onChartReady, onPriceAlarm, onAlarmPriceDrag, syncRef, savedRangeRef, isNewResultRef=null, chartHeight=480, priceAlarms=[], tlOpenTrades=[], ackedAlarms, externalLegendRef, riskMode=null, onRiskPrice, riskLevels=null, riskLineActive=null, onRiskLevelChange, fillHeight=false, definition=null, isBareChart=false, visuals=null, filterZones=[], slopeChanges=[], customMarkers=[], pendingOrders=[], simbolo=null, riskPanelOpen=false, onRiskLineFocus=null, indicadoresUsuario=[], onIndicadores=null, onConfigurarIndicador=null, nombresIndicadores=null, grafico=null, razonamiento=true, dibujar=false, dibujarArriba=0, onAlertaPrecio=null, arriesgoDefecto=null, sinEstrategia=false, onSinEstrategia=null, onApuntando=null, onAlarmaElegida=null, estiloAlertas=null, alarmaElegidaId, onAlarmaBorrar=null, lineasReplay=null, onLineaReplay=null, textoCaptura=null, margenDerecha=0, anchoReplayRef=null, onAnchoReplay=null, cajasReplay=null, mini=false, onAlertaDibujo=null, alertasDibujo=null, diariasPatrones=null, rangoBarras=null, vistaVivaRef=null, dibujoResaltado=null, marcasAlerta=null }) {
  const containerRef=useRef(null), svgRef=useRef(null), legendRef=useRef(null), tooltipRef=useRef(null)
  // Dibujar (§208): el contenedor de las velas (para los clics) y el hueco de la izquierda donde va su barra lateral.
  const wrapRef=useRef(null), barraDibujosRef=useRef(null)
  const activeLegendRef = externalLegendRef || legendRef
  const chartRef=useRef(null), candlesRef=useRef(null)
  // §415: vistaVivaRef.current sube en 1 cada vez que se pone al día la vela en curso (pages/index.js): si este gráfico aún no la había visto, se rehace por eso: se queda donde estaba
  // (mismas velas a la vista, en número de vela; si ha empezado una vela nueva y se veía la última, corre una).
  const ultimoLogicoRef=useRef(null), largoAntesRef=useRef(0), vistoVivaRef=useRef(0)
  const fotoRef=useRef(null)   // §239 (Replay): foto del gráfico anterior mientras se crea el nuevo (sin destellos al avanzar)
  // Series de línea sobre el precio (EMAs y Bollinger). Son VARIAS por campo —una por tramo, ver
  // tramosDe—, así que se registran en un array en vez de en refs sueltas.
  const overlaySeriesRef=useRef([])
  const rsiChartRef=useRef(null), macdChartRef=useRef(null)
  // Charts creados por el motor de PANELES_INDICADORES, en el mismo orden que la lista. Sustituye al uso
  // de los tres refs de arriba para las ramas VIVAS; esos tres siguen ahí porque los necesitan las ramas
  // inalcanzables y la limpieza grande del efecto.
  const panelChartsRef=useRef([])
  const rsiContainerRef=useRef(null), macdContainerRef=useRef(null)
  // Los divs de los paneles siguen siendo los MISMOS de siempre: el motor los busca por id en vez de
  // nombrarlos uno a uno, pero no se crea un sistema de refs paralelo.
  //
  // VA DESPUÉS DE LOS REFS, Y NO ANTES. Un `const` no existe hasta que se ejecuta su línea: leer
  // macdContainerRef una línea por encima de su declaración lanza
  // "ReferenceError: Cannot access 'macdContainerRef' before initialization" en CADA render, y tumba la
  // aplicación entera. Es exactamente lo que pasó en 10a52520, que hubo que revertir en producción. El
  // build no lo ve, porque sintácticamente es correcto.
  // Sin 'volumen': ese panel ya no existe. El volumen se dibuja al pie del gráfico de precios, sobre su
  // propia escala, como en TradingView.
  const divDePanel={macd:macdContainerRef,rsi:rsiContainerRef}
  // Divs de los paneles que crea la ESTRATEGIA con `grafico` (cualquier panel que no sea macd ni rsi). No
  // se sabe cuántos hay hasta tener los datos, así que van por id en un objeto y no en refs con nombre.
  const divsDeclaradosRef=useRef({})
  // ALTO DE CADA PANEL, por tipo ('rsi', 'macd' o el id de un panel propio). Arranca vacío —todos al alto
  // por defecto— y se rellena en el montaje desde localStorage, como los indicadores: en el servidor no
  // hay localStorage. Se cambia arrastrando el borde superior del panel.
  const [altosPanel,setAltosPanel]=useState({})
  const altosPanelRef=useRef({})
  const panelesPorIdRef=useRef({})   // id → chart del panel, para cambiarle el alto sin rehacerlo
  useEffect(()=>{ try{ const g=JSON.parse(localStorage.getItem('v50_altos_panel')||'{}'); if(g&&typeof g==='object') setAltosPanel(g) }catch(_){} },[])
  // Declarado ANTES del efecto que crea los charts, para que este lea ya el alto bueno en el ref.
  useEffect(()=>{
    altosPanelRef.current=altosPanel
    for(const [id,c] of Object.entries(panelesPorIdRef.current)){ try{ c.applyOptions({height:altoPanelDe(altosPanel,id)}) }catch(_){} }
  },[altosPanel])
  const empiezaArrastrePanel=(e,id)=>{
    e.preventDefault()
    const y0=e.clientY, h0=altoPanelDe(altosPanelRef.current,id)
    // Hacia arriba crece: el borde que se arrastra es el de arriba.
    const mueve=ev=>{
      const h=Math.round(Math.min(ALTO_PANEL_MAX,Math.max(ALTO_PANEL_MIN,h0+(y0-ev.clientY))))
      setAltosPanel(p=>p[id]===h?p:{...p,[id]:h})
    }
    const suelta=()=>{
      window.removeEventListener('mousemove',mueve); window.removeEventListener('mouseup',suelta)
      try{ localStorage.setItem('v50_altos_panel',JSON.stringify(altosPanelRef.current)) }catch(_){}
    }
    window.addEventListener('mousemove',mueve); window.addEventListener('mouseup',suelta)
  }
  // Asa para arrastrar: una franja de 7 px sobre el borde superior del panel.
  const asaPanel=(id)=>(
    <div onMouseDown={e=>empiezaArrastrePanel(e,id)} title="Arrastra para cambiar la altura del panel"
      style={{position:'absolute',top:-3,left:0,right:0,height:7,cursor:'ns-resize',zIndex:11}}/>
  )
  // Indicadores del usuario, ya calculados y agrupados por destino. Memorizado porque recalcular seis
  // series sobre 10.000 velas en cada render sería tirar el trabajo a la basura: depende SOLO de las
  // velas y de la lista.
  // Declarado aquí, después de los refs de panel y antes de cualquier uso: el efecto lo consume unas
  // 400 líneas más abajo y el render unas 1.400.
  // FIRMA DEL CONTENIDO, no la identidad del array. Es lo que decide cuándo se recalcula y cuándo se
  // redibuja, y hace las dos cosas a prueba de los dos extremos:
  //   · Si el padre entrega un array nuevo en cada render con el MISMO contenido —un literal en el JSX,
  //     un map()—, la firma no cambia y no se recalcula nada. Comparar por identidad sí recalcularía.
  //   · Si cambia un periodo, un color o una casilla, la firma cambia y se recalcula y se redibuja.
  // Serializar seis objetos pequeños en cada render no cuesta nada medible al lado de rehacer el chart.
  const firmaIndicadores=JSON.stringify(indicadoresUsuario||[])
  // DUPLICADOS. Si la estrategia declara en `grafico` un indicador que el usuario también tiene activado
  // —mismo tipo, parámetros e intervalo—, se dibuja solo el suyo: el del usuario se quita de la lista que se
  // CALCULA, no de la suya, que sigue igual. Sin `grafico`, la lista es la misma. Ver lib/graficoPaneles.js.
  const duplicados=useMemo(
    ()=>quitaDuplicados(indicadoresUsuario,grafico,data),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data,firmaIndicadores,grafico])
  const velasMedias=useVelasMedias(simbolo,indicadoresUsuario,data)   // §458
  const indicadoresCalculados=useMemo(
    ()=>calculaIndicadoresUsuario(data,duplicados.lista,{diarias:diariasPatrones,velasTF:velasMedias?.velas}),   // §400
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data,firmaIndicadores,duplicados,diariasPatrones,velasMedias])
  // Series que declara la estrategia en `grafico`, ya repartidas por panel (ver lib/graficoPaneles.js).
  // `grafico` llega con el resultado y no cambia de identidad mientras no cambie el resultado. Sin él, el
  // plan sale vacío y nada de lo que sigue cambia.
  const planGrafico=useMemo(()=>planDeclarado(data,grafico),[data,grafico])
  // Razonamiento (botón de la barra): eventos de la estrategia por panel, cambios de stop y motivo de
  // salida, más el texto completo de cada vela para el tooltip. Apagado, todo vacío. Ver
  // lib/graficoPaneles.js.
  const marcasRazon=useMemo(
    ()=>marcasRazonamiento(data,trades,grafico,razonamiento,new Set(planGrafico.paneles.map(p=>p.id))),
    [data,trades,grafico,razonamiento,planGrafico])
  // Qué indicadores trae la ESTRATEGIA dentro de las barras. Solo para listarlos, separados y sin
  // controles: se calculan en el servidor y pueden venir en otro intervalo.
  // UNA ENTRADA POR SERIE REALMENTE DIBUJADA, no una por familia.
  //
  // Antes esto agrupaba emaR, emaL y ema3 en un único 'EMA', así que una estrategia con tres medias
  // distintas mostraba "estrategia · EMA" y parecía que dibujaba una sola. La causa NO era
  // getActiveIndicator —eso ya no se usa aquí—: era esta agrupación.
  //
  // La fuente es lo que traen las BARRAS, que es lo único que dice qué se está dibujando de verdad. Y el
  // color es el MISMO con el que cada serie se pinta más abajo, para que la fila y la línea se
  // reconozcan entre sí.
  //
  // El nombre con su periodo llega en `nombresIndicadores`, que construye quien use el componente a
  // partir de los params de la estrategia (ver nombreIndicador en pages/index.js): es el único sitio
  // donde está el periodo real. Sin esa prop se queda el tipo a secas, que sigue siendo honesto.
  const indicadoresDeEstrategia=useMemo(()=>{
    if(!Array.isArray(data)||!data.length) return []
    const SERIES_ESTRATEGIA=[
      ['emaR',      'EMA',                '#ffd166'],
      ['emaL',      'EMA',                '#ff4d6d'],
      ['ema3',      'EMA',                '#9C27B0'],
      ['bbUpper',   'BB sup',             '#2196F3'],
      ['bbMid',     'BB media',           '#FF6D00'],
      ['bbLower',   'BB inf',             '#2196F3'],
      ['macdLine',  'MACD',               '#2962ff'],
      ['signalLine','Señal MACD',         '#ff6d00'],
      ['rsiLine',   'RSI',                '#7E57C2'],
      ['rsiMA',     'MA del RSI',         '#f0c040'],
      ['volumeAvg', 'Media de volumen',   '#FFB300'],
    ]
    const deSiempre=SERIES_ESTRATEGIA
      .filter(([clave])=>data.some(d=>d[clave]!=null))
      .map(([clave,tipo,color])=>({clave,color,rotulo:nombresIndicadores?.[clave]||tipo}))
    // Más las que declara en `grafico` y se dibujan aparte, con su nombre y su color. Sin `grafico` no
    // hay ninguna y la lista es la de siempre.
    const declaradas=[...planGrafico.precio,...planGrafico.paneles.flatMap(p=>p.series)]
      .map(s=>({clave:'g:'+s.clave,color:s.color,rotulo:s.nombre}))
    const filas=declaradas.length?[...deSiempre,...declaradas]:deSiempre
    // Las que el usuario también tenía activadas lo dicen: la suya está oculta en este gráfico.
    if(!duplicados.tambien.size) return filas
    const marcadas=new Set([...duplicados.tambien].flatMap(c=>['g:'+c,campoEnVela(c)].filter(Boolean)))
    return filas.map(f=>marcadas.has(f.clave)?{...f,rotulo:f.rotulo+' · estrategia (también activado por ti)'}:f)
  },[data,nombresIndicadores,planGrafico,duplicados])
  const chartAliveRef=useRef(true)
  const innerCleanupRef=useRef(null)
  const rulerStart=useRef(null), rulerActiveR=useRef(rulerActive)
  const priceAlarmLinesRef=useRef([])    // [{alarmId, priceLine, price}]
  // §219: lo último de la página, para los oyentes del gráfico (se montan una vez: sin esto usaban la primera versión de las funciones
  // y, p. ej., arrastrar una alerta no encontraba la alerta). alarmaElegidaRef: la línea elegida (flechas ↑ ↓ la mueven).
  const alarmaCbRef=useRef({}); alarmaCbRef.current={drag:onAlarmPriceDrag,elegida:onAlarmaElegida,borrar:onAlarmaBorrar}
  const alarmaElegidaRef=useRef(null), alarmaTeclaT=useRef(null)
  // §420: la elegida, más gruesa y continua; una lejana (a más de un 15 % del precio) no cuenta para la escala, salvo mientras está elegida.
  const formaAlarma=(alarm,elegida)=>({lineWidth:Math.min(4,(estiloAlertasRef.current?.grosor||1)+(elegida?2:0)),lineStyle:elegida?0:(estiloAlertasRef.current?.trazo??2),autoscaleInfoProvider:alarm.lejos&&!elegida?()=>null:base=>base()})
  const anchoAlarma=(lo,elegida)=>{ if(!estiloAlertasRef.current) return; try{lo.lineSeries.applyOptions(formaAlarma(lo.alarm,elegida))}catch(_){} }
  const [alarmaVista,setAlarmaVista]=useState(null)   // la elegida, para las etiquetas del borde
  const estiloAlertasRef=useRef(estiloAlertas); estiloAlertasRef.current=estiloAlertas
  const eligeAlarma=(id)=>{
    const antes=alarmaElegidaRef.current; if(antes===id) return
    alarmaElegidaRef.current=id; setAlarmaVista(id||null)
    priceAlarmLinesRef.current.forEach(lo=>{ if(lo.alarmId===antes||lo.alarmId===id) anchoAlarma(lo,lo.alarmId===id) })
  }
  // §221: la página también la elige (al crear una alerta o al pulsarla en la lista). undefined = no la controla la página.
  useEffect(()=>{ if(alarmaElegidaId!==undefined) eligeAlarma(alarmaElegidaId||null) },[alarmaElegidaId]) // eslint-disable-line
  useEffect(()=>{
    const tecla=e=>{
      const id=alarmaElegidaRef.current; if(!id) return
      const tg=e.target; if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'||tg.tagName==='SELECT'||tg.isContentEditable)) return
      if(e.key==='Escape'){ e.preventDefault(); eligeAlarma(null); alarmaCbRef.current.elegida?.(null); return }
      // §221: Supr borra la alerta de la línea elegida (sin preguntar, decisión de Sergi).
      if(e.key==='Delete'&&alarmaCbRef.current.borrar){ e.preventDefault(); e.stopPropagation(); clearTimeout(alarmaTeclaT.current); eligeAlarma(null); alarmaCbRef.current.borrar(id); return }
      if(e.key!=='ArrowUp'&&e.key!=='ArrowDown') return
      const lo=priceAlarmLinesRef.current.find(l=>l.alarmId===id); if(!lo) return
      e.preventDefault(); e.stopPropagation()
      // Cada pulsación, un 0,1 % del precio (con Mayúsculas, un 1 %); como poco 0,01.
      const paso=Math.max(0.01,Math.round(lo.price*(e.shiftKey?0.01:0.001)*100)/100)
      const np=Math.round((lo.price+(e.key==='ArrowUp'?paso:-paso))*100)/100; if(!(np>0)) return
      lo.price=np; try{lo.lineSeries.setData([{time:lo.firstDate,value:np},{time:lo.lastDate,value:np}])}catch(_){}
      clearTimeout(alarmaTeclaT.current); alarmaTeclaT.current=setTimeout(()=>{ const f=alarmaCbRef.current.drag; if(f) f(id,np) },500)
    }
    window.addEventListener('keydown',tecla,true)
    return()=>{ window.removeEventListener('keydown',tecla,true); clearTimeout(alarmaTeclaT.current) }
  },[]) // eslint-disable-line
  const pendingPriceLinesRef=useRef([])  // price lines de órdenes pendientes (hasta 3 por orden: entrada+stop+TP)
  const openTradeLinesRef=useRef([])     // price lines SÓLIDAS de entrada de posiciones abiertas (tlOpenTrades)
  // Lista de indicadores sobre el gráfico: fila con el cursor encima, y menú de añadir abierto.
  const [indHover,setIndHover]=useState(null)
  const indClicRef=useRef(null)   // temporizador del clic simple, para que el doble clic pueda cancelarlo
  // §256 (mini, minigráficos del Replay con varios valores): la rueda no acerca ni mueve el gráfico hasta hacer clic en él (así se baja por
  // la página con la rueda); al salir del gráfico se vuelve a apagar, como ruedaTrasClic de AssetSignalChart (§167). Sin mini, como siempre.
  const [ruedaActiva,setRuedaActiva]=useState(false)
  const ruedaRef=useRef(false), miniRef=useRef(mini); miniRef.current=mini
  const opcRueda=(si)=>({handleScroll:{mouseWheel:si,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},handleScale:{mouseWheel:si,pinch:true,axisPressedMouseMove:true,axisDoubleClickReset:true}})
  const ponRueda=(si)=>{ ruedaRef.current=si; setRuedaActiva(si); try{chartRef.current?.applyOptions(opcRueda(si))}catch(_){} }
  const [chartReadyTick,setChartReadyTick]=useState(0)  // nonce: se incrementa al recrear el chart → re-dibuja pendientes con candlesRef fresco
  const dragRef=useRef(null)             // {lineObj} while dragging
  const priceAlarmTimersRef=useRef([])   // setInterval IDs for blinking
  const lastCloseRef=useRef(null)        // último close cargado
  const riskLinesRef=useRef([null,null,null]) // [entryLine, stopLine, tpLine]
  const riskBandSeriesRef=useRef(null)         // dummy LineSeries hosting risk primitive
  const riskConfigRef=useRef({entry:null,stop:null,tp:null,shares:0,tradeRiskEur:0,rrRatio:0})
  const riskTickRef=useRef(chartReadyTick)     // último chartReadyTick visto por el efecto de riskLevels
  const onRiskLevelChangeRef=useRef(onRiskLevelChange)
  // Mismo patrón por ref: el efecto de arrastre tiene deps [data], así que una prop capturada
  // directamente en su closure se quedaría obsoleta al re-renderizar.
  const onRiskLineFocusRef=useRef(onRiskLineFocus)
  const fillHeightRef=useRef(fillHeight)
  useEffect(()=>{ fillHeightRef.current=fillHeight },[fillHeight])
  const labelModeRef=useRef(labelMode)
  useEffect(()=>{ labelModeRef.current=labelMode },[labelMode])
  const filterZonesRef=useRef(filterZones)
  useEffect(()=>{ filterZonesRef.current=filterZones },[filterZones])
  useEffect(()=>{
    if(!fillHeight||!containerRef.current) return
    const forceResize=()=>{
      if(!chartRef.current||!containerRef.current) return
      const cont=containerRef.current
      const w=cont.clientWidth||window.innerWidth
      // Sin fallback a la ventana: usa clientHeight; si aún es 0, la altura REAL del padre (chart-wrap con height:velasH,
      // definido); si tampoco hay, NO redimensiona y espera al ResizeObserver. Nunca innerHeight-30 (estiraba el canvas).
      const h=cont.clientHeight||cont.parentElement?.getBoundingClientRect().height||0
      if(w>0&&h>0) chartRef.current.resize(w,h)
    }
    setTimeout(forceResize,0)
    setTimeout(forceResize,50)
    setTimeout(forceResize,150)
    window.addEventListener('resize',forceResize)
    return()=>window.removeEventListener('resize',forceResize)
  },[fillHeight])
  useEffect(()=>{ onRiskLevelChangeRef.current=onRiskLevelChange },[onRiskLevelChange])
  useEffect(()=>{ onRiskLineFocusRef.current=onRiskLineFocus },[onRiskLineFocus])
  useEffect(()=>{
    rulerActiveR.current=rulerActive
    if(!rulerActive){
      rulerStart.current=null
      svgRef.current?.querySelectorAll('.ruler-el').forEach(el=>el.remove())
    }
  },[rulerActive])

  useEffect(()=>{
    // Limpiar SVG inmediatamente si labelMode=0 para no dejar residuos de modos anteriores
    if(labelMode===0&&svgRef.current){
      svgRef.current.querySelectorAll('.trade-label,.obl-marker').forEach(el=>el.remove())
    }
    if(typeof window==='undefined'||!containerRef.current) return
    // §232: si el efecto se rehace antes de que llegue la librería (justo al abrir la página), esta creación ya no vale: sin esta guarda
    // terminaba tarde y sus etiquetas (las de la estrategia) se colaban en el gráfico nuevo, también en el Replay.
    let efectoVivo=true
    cargaGraficos().then(({createChart,CrosshairMode,LineStyle})=>{
      if(!efectoVivo) return
      let disposed=false
      if(chartRef.current){chartRef.current.remove();chartRef.current=null}
      overlaySeriesRef.current=[]   // se fueron con el gráfico que acaba de destruirse
      if(!containerRef.current||containerRef.current.clientWidth<=0) return
      const chart=createChart(containerRef.current,{
        width:containerRef.current.clientWidth,height:chartHeight,
        layout:{background:{color:visuals?.chartBg||'#080c14'},textColor:'#7a9bc0',fontFamily:'-apple-system, BlinkMacSystemFont, Trebuchet MS, Roboto, Ubuntu, sans-serif',...(mini?{fontSize:10}:{})},
        grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},
        crosshair:{mode:CrosshairMode.Normal},
        rightPriceScale:{borderColor:'#1a2d45',minimumWidth:mini?40:70},
        timeScale:{borderColor:'#1a2d45',timeVisible:true},
        ...opcRueda(ruedaRef.current),   // §362: la rueda, solo tras un clic en el gráfico (antes solo en los mini)
        // Coma decimal en el eje, en el cursor y en las etiquetas de las líneas de precio.
        localization:{priceFormatter:p=>coma(p,2),...(typeof data[0]?.date==='number'?{timeFormatter:fechaHora}:{})},   // §413: velas con hora
      })
      chartRef.current=chart

      const candles=chart.addCandlestickSeries({
        upColor:'#00e5a0',downColor:'#ff4d6d',
        borderUpColor:'#00e5a0',borderDownColor:'#ff4d6d',
        wickUpColor:'#00e5a0',wickDownColor:'#ff4d6d'
      })
      candles.setData(data.map(d=>({time:d.date,open:d.open,high:d.high,low:d.low,close:d.close})))
      candlesRef.current=candles
      // Chart recreado y candlesRef fresco → bump del nonce para que el efecto de pendientes re-dibuje
      // sobre las velas nuevas (no en el candlesRef viejo/muerto de la recreación async).
      setChartReadyTick(t=>t+1)

      // ── Dynamic indicator overlay ──────────────────────────────────
      const _closes=data.map(d=>d.close)
      const _indType=getActiveIndicator(definition)
      // visuals.indicators es la fuente de verdad para EMA/SMA overlay.
      // Si no hay definition (legacy sin estrategia) se usan emaR/emaL precomputados.
      const _emaIndicators=(definition?.visuals?.indicators||[])
        .filter(i=>(i.type==='ema'||i.type==='sma')&&i.visible!==false)
        .sort((a,b)=>(a.period||0)-(b.period||0))
      // Dibuja un campo de chartData como línea sobre el precio, TROCEADA en tramos contiguos para
      // que los huecos se vean como huecos y no como diagonales. Todas las series del campo
      // comparten opciones y quedan registradas en overlaySeriesRef.
      const pintarLinea=(campo,opts)=>{
        const tramos=tramosDe(data,campo)
        if(!tramos.length) return
        if(tramos.length>MAX_TRAMOS){
          // Vuelta al dibujo de siempre: una sola serie con los nulos omitidos. Los huecos saldrán
          // otra vez como diagonales, que es preferible a crear centenares de series.
          console.warn(`[CandleChart] ${campo}: ${tramos.length} tramos (máx ${MAX_TRAMOS}) — se dibuja en UNA sola serie, así que los huecos saldrán como diagonales`)
          const s=chart.addLineSeries(opts)
          s.setData(tramos.flat())
          overlaySeriesRef.current.push(s)
          return
        }
        // Solo el primer tramo lleva `title`: los demás son continuación visual de la misma línea y
        // no deben anunciarse por separado.
        tramos.forEach((t,i)=>{
          const s=chart.addLineSeries(i===0?opts:{...opts,title:''})
          s.setData(t)
          overlaySeriesRef.current.push(s)
        })
      }

      const _showEma=!isBareChart&&(!definition||_emaIndicators.length>0)
      if(_showEma){
        if(!definition){
          // Ruta legacy: sin definition, usar emaR/emaL precomputados del chartData
          pintarLinea('emaR',{color:'#ffd166',lineWidth:1,lastValueVisible:false,priceLineVisible:false})
          pintarLinea('emaL',{color:'#ff4d6d',lineWidth:1,lastValueVisible:false,priceLineVisible:false})
          pintarLinea('ema3',{color:'#9C27B0',lineWidth:2,lastValueVisible:false,priceLineVisible:false,title:''})
        } else {
          _emaIndicators.forEach((ind,idx)=>{
            const mtype=(ind.type||'ema').toUpperCase()
            const p=ind.period
            // Reutilizar arrays precomputados si el período coincide
            const vals=(p===emaRPeriod&&data[0]?.emaR!=null)?data.map(d=>d.emaR):
                       (p===emaLPeriod&&data[0]?.emaL!=null)?data.map(d=>d.emaL):
                       (mtype==='SMA'?calcSMA(_closes,p):calcEMA(_closes,p))
            const defColor=idx===0?'#ffd166':'#ff4d6d'
            const series=chart.addLineSeries({color:ind.color||defColor,lineWidth:ind.lineWidth||1,lastValueVisible:false,priceLineVisible:false})
            series.setData(data.map((d,j)=>({time:d.date,value:vals[j]})).filter(x=>x.value!=null))
          })
        }
      }

      // ── Bandas de Bollinger (bbUpper, bbMid, bbLower desde chartData) ──
      if (data.some(d => d.bbUpper != null)) {
        pintarLinea('bbUpper', { color: '#2196F3', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, title: 'BB Upper' })
        pintarLinea('bbMid',   { color: '#FF6D00', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, title: 'BB Mid' })
        pintarLinea('bbLower', { color: '#2196F3', lineWidth: 1, lastValueVisible: false, priceLineVisible: false, title: 'BB Lower' })
      }

      // ── Series de la ESTRATEGIA declaradas en `grafico` sobre el precio ──
      // Después de las de siempre y antes de las del usuario, que así quedan por encima. Continuas: sobre
      // el precio, el discontinuo es la marca de las del usuario. Sin `grafico` no da ni una vuelta.
      for(const s of planGrafico.precio){
        try{
          const op={color:s.color,lineWidth:2,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,...(s.escalera?{lineType:1}:{}),...(s.punteada?{lineStyle:LineStyle.Dotted}:{}),...(s.etiqueta?{lastValueVisible:true,title:s.etiqueta,lineWidth:1}:{})}   // V9.1059: escalera; V9.1062: punteada (el swing sin confirmar)
          const serie=s.tipo==='histograma'?chart.addHistogramSeries(op):chart.addLineSeries(op)
          serie.setData(s.puntos)
          overlaySeriesRef.current.push(serie)
          // V9.1062: los tramos de una sola vela (lib/graficoPaneles.js tramosLinea), cada uno en su serie.
          for(const p of s.sueltos||[]){ const x=chart.addLineSeries(op); x.setData([p]); overlaySeriesRef.current.push(x) }
        }catch(e){ console.warn('[CandleChart] no se pudo dibujar una serie declarada:',s.clave,e?.message) }
      }

      // ── Volumen del usuario, AL PIE del gráfico de precios ──
      // Mismo mecanismo que la rama inalcanzable del RSI en escala secundaria: una priceScaleId propia
      // con sus scaleMargins. El volumen ocupa la franja inferior y las velas se recogen por arriba, que
      // es como lo hace TradingView. La escala se deja invisible: las cifras de volumen en el eje no
      // aportan y le robarían sitio al precio.
      // YA NO HAY PANEL DE VOLUMEN. Antes se encendía solo con que las barras trajeran volumen; ahora
      // solo aparece si el usuario añade el indicador.
      if(indicadoresCalculados.volumen.length){
        // MÁRGENES.
        // `bottom: 0.12` en vez de 0.22: el volumen se aplana al pie y las velas pierden la mitad de
        // sitio que antes, que es como se ve en TradingView.
        // `top: 0.2` y NO 0.02, que es lo que había: 0.02 lo copié del RSI overlay sin caer en que el
        // margen superior POR DEFECTO de lightweight-charts es 0.2. Subirlo a 0.02 pegaba las velas al
        // borde de arriba y las mechas más altas salían cortadas — el fallo de las velas cortadas. Al
        // dejarlo en el valor por defecto, encender el volumen ya no mueve nada por arriba.
        // Cuando el volumen NO está activo no se toca la escala en absoluto, así que se queda con los
        // márgenes de fábrica: el chart se recrea entero en cada pasada del efecto, de modo que no hay
        // nada que restaurar a mano.
        chart.priceScale('right').applyOptions({scaleMargins:{top:0.2,bottom:0.12}})
        for(const spec of indicadoresCalculados.volumen){
          try{
            const op={...spec.opciones,priceScaleId:'volumen'}
            const s=spec.tipo==='histograma'?chart.addHistogramSeries(op):chart.addLineSeries(op)
            s.setData(spec.puntos)
            overlaySeriesRef.current.push(s)
          }catch(e){ console.warn('[CandleChart] no se pudo dibujar el volumen:',e?.message) }
        }
        chart.priceScale('volumen').applyOptions({scaleMargins:{top:0.88,bottom:0},visible:false})
      }

      // ── Indicadores del usuario de escala de PRECIO (ema, sma, bollinger) ──
      // Van DESPUÉS de los de la estrategia para quedar por encima, y quedan registrados en
      // overlaySeriesRef, que es lo que ya suelta estas series en la limpieza. Con la lista vacía este
      // bucle no da ni una vuelta y el gráfico es exactamente el de antes.
      for(const spec of indicadoresCalculados.precio){
        try{
          const s=chart.addLineSeries(spec.opciones)
          s.setData(spec.puntos)
          overlaySeriesRef.current.push(s)
        }catch(e){ console.warn('[CandleChart] no se pudo dibujar un indicador de usuario:',e?.message) }
      }

      // Líneas de trades — diagonal P&L + horizontales entrada/stop estilo TV
      trades.forEach(t=>{
        if(!t.entryDate||!t.exitDate) return
        if(visuals?.lines!==false){
          const l=lineaOperacion(t,visuals?.linesColor||COLOR_GANA)   // V9.1063: la misma de «Señales en el gráfico» (lib/graficoPaneles.js)
          const ls=chart.addLineSeries({color:l.color,lineWidth:2,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false})
          ls.setData(l.puntos)
        }
        if(visuals?.entryLine!==false){
          const entryLine=chart.addLineSeries({color:visuals?.entryLineColor||'rgba(255,255,255,0.65)',lineWidth:1,lineStyle:LineStyle.Dashed,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false})
          entryLine.setData([{time:t.entryDate,value:t.entryPrice},{time:t.exitDate,value:t.entryPrice}])
        }
        if(visuals?.lines!==false){
          // Línea de stop: escalonada (lineType:1=WithSteps) si hay historial, horizontal si stopPx simple
          const hist=t.stopHistory
          const hasHist=Array.isArray(hist)&&hist.length>0
          const hasSimple=t.stopPx!=null
          if(hasHist||hasSimple){
            // lineType:1 (LineType.WithSteps) → horizontal primero, luego escalón vertical automático
            const stopLine=chart.addLineSeries({color:'rgba(255,77,109,0.9)',lineWidth:2,lineStyle:LineStyle.Solid,lineType:1,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false})
            if(hasHist){
              const sorted=[...hist].sort((a,b)=>a.date.localeCompare(b.date)).filter(h=>h.stopPx!=null)
              if(sorted.length){
                const pts=[]
                // Arrancar en entryDate con el primer nivel de stop
                pts.push({time:t.entryDate,value:sorted[0].stopPx})
                // Un punto por cada cambio de nivel posterior a entryDate
                for(const h of sorted) if(h.date>t.entryDate) pts.push({time:h.date,value:h.stopPx})
                // Extender último nivel hasta exitDate
                if(pts[pts.length-1].time<t.exitDate) pts.push({time:t.exitDate,value:sorted[sorted.length-1].stopPx})
                stopLine.setData(pts)
              }
            } else {
              // Sin historial — línea horizontal simple
              stopLine.setData([{time:t.entryDate,value:t.stopPx},{time:t.exitDate,value:t.stopPx}])
            }
          }
        }
      })

      // ── Órdenes pendientes de la ESTRATEGIA (grafico.ordenes), con el botón Razonamiento ──
      // Escalonadas como el stop, pero discontinuas y naranjas; la abierta lleva su etiqueta en el eje
      // («orden estrategia» y su nivel). Las órdenes reales del usuario van por su efecto propio y no
      // cambian. Sin órdenes, o con el botón apagado, la lista viene vacía. Ver lib/graficoPaneles.js.
      for(const o of marcasRazon.ordenes){
        try{
          const s=chart.addLineSeries({color:o.color,lineWidth:2,lineStyle:LineStyle.Dashed,lineType:1,
            lastValueVisible:o.abierta,priceLineVisible:false,crosshairMarkerVisible:false,title:o.titulo})
          s.setData(o.puntos)
        }catch(e){ console.warn('[CandleChart] no se pudo dibujar una orden de la estrategia:',o.id,e?.message) }
      }

      // ── Marcadores: flechas entrada/salida + círculos cruces EMA ──
      const allMarkers=[]
      const oblMarkers=[]  // emoji ↗/↘ dibujados en SVG overlay, sin shape nativo
      // Flechas de entrada y salida, SIEMPRE que visuals no las apague. Hasta ahora se suprimían si las
      // velas traían un RSI (`_isRsiMode`, V9.279): en «13 RSI 9 (cruces)» las entradas caen en los cruces
      // RSI/media, que ya se marcan con ↗/↘ a partir de slopeChanges, y se quitaron para no repetir marca.
      // Pero así cualquier estrategia con RSI se quedaba sin saber dónde entró y dónde salió, que es lo
      // primero que hay que poder comprobar. El cálculo vive en lib/graficoPaneles.js, igual que antes.
      // Con el Razonamiento encendido, la flecha de salida lleva su motivo en corto.
      const _flechas=flechasDeOperaciones(trades,visuals,razonamiento)
      allMarkers.push(..._flechas.nativas)
      oblMarkers.push(..._flechas.oblicuas)
      // Eventos de la estrategia sobre el precio y marcas de cambio de stop. Vacío con el botón apagado.
      allMarkers.push(...marcasRazon.precio)
      allMarkers.push(...(indicadoresCalculados.marcas || []))   // §384: los ▲ de «Patrones»
      for(let j=1;j<data.length;j++){
        const er=data[j].emaR,el=data[j].emaL,erP=data[j-1].emaR,elP=data[j-1].emaL
        if(er==null||el==null||erP==null||elP==null) continue
        if(visuals?.emaCrossUp===true&&erP<elP&&er>=el){
          const _su=visuals?.emaCrossUpShape||'circle'
          if(_su==='oblicua') oblMarkers.push({date:data[j].date,anchor:'low', text:'↗',color:visuals?.emaCrossUpColor||'#00e5a0'})
          else allMarkers.push({time:data[j].date,position:'belowBar',color:visuals?.emaCrossUpColor||'#00e5a0',shape:_su,text:''})}
        if(visuals?.emaCrossDown===true&&erP>elP&&er<=el){
          const _sd=visuals?.emaCrossDownShape||'circle'
          if(_sd==='oblicua') oblMarkers.push({date:data[j].date,anchor:'high',text:'↘',color:visuals?.emaCrossDownColor||'#ff4d6d'})
          else allMarkers.push({time:data[j].date,position:'aboveBar',color:visuals?.emaCrossDownColor||'#ff4d6d',shape:_sd,text:''})}
      }
      // ── Marcadores personalizados desde code_js → customMarkers ──
      // Si tiene shape (y opcionalmente text): marcador nativo LW-Charts (circle, arrowUp, arrowDown, square)
      // Si tiene solo text: marcador SVG oblicuo (emoji/texto)
      if(customMarkers?.length){
        const VALID_SHAPES=new Set(['circle','arrowUp','arrowDown','square'])
        customMarkers.forEach(m=>{
          if(!m?.date) return
          const hasShape=m.shape&&VALID_SHAPES.has(m.shape)
          // Normalizar fecha: string 'YYYY-MM-DD' o timestamp Unix → string
          const _mDate = typeof m.date === 'number' && typeof data[0]?.date !== 'number'   // §416: en velas con hora, la hora se queda
            ? new Date(m.date * 1000).toISOString().slice(0,10)
            : m.date
          if(hasShape){
            // Marcador nativo: soporta circle, arrowUp, arrowDown, square
            allMarkers.push({
              time:_mDate,
              position:m.position||(m.anchor==='high'?'aboveBar':'belowBar'),
              color:m.color??'#ffffff',
              shape:m.shape,
              text:m.text??'',
              ...(m.size!=null?{size:m.size}:{}),
            })
          } else if(m.text){
            // Marcador de texto/emoji via SVG overlay
            oblMarkers.push({date:_mDate,anchor:m.anchor??'low',text:m.text,color:m.color??'#ffffff'})
          }
        })
      }
      // setMarkers siempre DESPUÉS de añadir customMarkers
      if(allMarkers.length) candles.setMarkers(allMarkers.sort((a,b)=>typeof a.time==='number'?a.time-b.time:a.time.localeCompare(b.time)))
      // ── Flechas oblicuas RSI: cruces RSI/MA → ↗/↘ en gráfico principal ──
      if(!_indType&&data.some(d=>d.rsiLine!=null)&&slopeChanges?.length){
        slopeChanges.forEach(sc=>{
          const _dir=sc.direction||sc.type
          oblMarkers.push({date:sc.date,anchor:_dir==='up'?'low':'high',text:_dir==='up'?'↗':'↘',color:_dir==='up'?'#00e5a0':'#ff4d6d'})
        })
      }

      // ── Paneles secundarios (RSI / MACD / VOLUME) ─────────────────────
      const _panelOpts=(h)=>({
        width:containerRef.current?.clientWidth||400, height:h,
        layout:{background:{color:'#080c14'},textColor:'#7a9bc0',fontFamily:'-apple-system,BlinkMacSystemFont,Trebuchet MS,Roboto,Ubuntu,sans-serif',...(mini?{fontSize:10}:{})},
        grid:{vertLines:{color:'#0d1520'},horzLines:{color:'#0d1520'}},
        rightPriceScale:{borderColor:'#1a2d45',scaleMargins:{top:0.1,bottom:0.1},minimumWidth:mini?40:70},
        leftPriceScale:{visible:false},
        timeScale:{borderColor:'#1a2d45',timeVisible:true,visible:false},
        crosshair:{mode:CrosshairMode.Normal},
        handleScroll:false,handleScale:false,
        localization:{priceFormatter:p=>coma(p,2)},
      })
      // Alias de la de módulo: la usan las ramas de MACD de la estrategia, y ahora también el MACD del
      // usuario a través del catálogo. Una sola definición, un solo criterio de color.
      const _histColor=colorHistograma
      // §297: el eje de precios del gráfico y el de cada panel con el MISMO ancho. Cada eje mide lo que piden sus etiquetas (un precio
      // «1.234,56» pide más que un RSI «70,00»), y si son distintos las velas y los paneles no quedan una encima de otra (se veía en los
      // minigráficos del Replay, con minimumWidth 40). Se mide tras pintar y al mover el gráfico, y se pone a todos el más ancho.
      const _panelesEje=[]
      const _igualaEjes=()=>{ if(disposed||!_panelesEje.length) return; try{
        const cs=[chart,..._panelesEje], ws=cs.map(c=>c.priceScale('right').width()), w=Math.ceil(Math.max(...ws))
        if(w>0&&ws.some(x=>Math.abs(x-w)>0.5)) cs.forEach(c=>c.priceScale('right').applyOptions({minimumWidth:w}))
      }catch(_){} }
      const _syncPanels=(panelChart,panelSeries)=>{
        if(!_panelesEje.length){ chart.timeScale().subscribeVisibleLogicalRangeChange(()=>setTimeout(_igualaEjes,0)) }
        _panelesEje.push(panelChart); setTimeout(_igualaEjes,0); setTimeout(_igualaEjes,300)
        // §234 (Replay, margenDerecha): con hueco a la derecha de la última vela, el rango de FECHAS no sirve (el panel no tiene fechas
        // más allá de su último dato y se queda corto: los paneles salían desplazados frente a las velas). Se sincroniza por POSICIÓN
        // (rango lógico), con una serie vacía en el panel que tiene una posición por cada vela del gráfico. Sin margenDerecha, como siempre.
        if(margenDerechaRef.current>0){
          try{ const ancla=panelChart.addLineSeries({lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false}); ancla.setData(data.map(d=>({time:d.date}))) }catch(_){}
          // El panel nace con su zoom por defecto y, al principio, solo RECIBE el del gráfico: si lo mandara, se lo devolvería al
          // gráfico principal y le quitaría el zoom (§235). Pasado el arranque, mover el panel mueve también el gráfico.
          let _mov=false, _listo=false
          setTimeout(()=>{ _listo=true },400)
          const pasa=(de,a,siempre)=>r=>{ if(!r||_mov||(!siempre&&!_listo)) return; _mov=true; try{a.timeScale().setVisibleLogicalRange(r)}catch(_){} _mov=false }
          chart.timeScale().subscribeVisibleLogicalRangeChange(pasa(chart,panelChart,true))
          panelChart.timeScale().subscribeVisibleLogicalRangeChange(pasa(panelChart,chart,false))
          try{ const r=chart.timeScale().getVisibleLogicalRange(); if(r) panelChart.timeScale().setVisibleLogicalRange(r) }catch(_){}
        } else {
        // Sync visible range (zoom / scroll)
        chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(range)try{panelChart.timeScale().setVisibleRange(range)}catch(_){}
        })
        panelChart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(range)try{chart.timeScale().setVisibleRange(range)}catch(_){}
        })
        }
        // Sync crosshair vertical line (optional — only when panelSeries provided)
        if(panelSeries){
          let _syncing=false
          chart.subscribeCrosshairMove(param=>{
            if(_syncing)return
            if(param.time){_syncing=true;try{panelChart.setCrosshairPosition(50,param.time,panelSeries)}catch(_){};_syncing=false}
            else try{panelChart.clearCrosshairPosition()}catch(_){}
          })
          panelChart.subscribeCrosshairMove(param=>{
            if(_syncing)return
            const cs=candlesRef.current
            if(param.time&&cs){_syncing=true;try{chart.setCrosshairPosition(0,param.time,cs)}catch(_){};_syncing=false}
            else try{chart.clearCrosshairPosition()}catch(_){}
          })
        }
      }

      // ── RSI en escala secundaria — INALCANZABLE (_indType siempre null, ver cabecera del fichero) ──
      // Patrón a reutilizar: priceScaleId propio + scaleMargins que reparten el alto entre velas y
      // subventana + dos series ancla transparentes que fijan el rango 0-100 sin distorsionar nada.
      if(_indType==='RSI'){
        rsiChartRef.current=null  // chart es nuevo; series anteriores ya destruidas
        const rp=getRsiParams(definition)
        const rsiVals=calcRSI(_closes,rp.period)
        const entryLevel=rp.entryLevel??30
        const exitLevel=rp.exitLevel??70
        const visRsiInd=(definition?.visuals?.indicators||[]).find(i=>i.type==='rsi'&&i.visible!==false)
        const rsiS=chart.addLineSeries({
          priceScaleId:'rsi',
          color:visRsiInd?.color||'#a78bfa',
          lineWidth:visRsiInd?.lineWidth||1,
          lastValueVisible:true,
          priceLineVisible:false,
          crosshairMarkerVisible:true,
          title:'',
        })
        chart.priceScale('rsi').applyOptions({
          scaleMargins:{top:0.72,bottom:0.02},
          visible:true,
          borderVisible:true,
          borderColor:'#1a2d45',
          entireTextOnly:true,
          position:'left',
        })
        // Empujar las velas al 70% superior para que no solapen con el RSI
        chart.priceScale('right').applyOptions({
          scaleMargins:{top:0.02,bottom:0.32},
        })
        const d0=data[0].date,dN=data[data.length-1].date
        rsiS.setData(data.map((d,i)=>({time:d.date,value:rsiVals[i]})).filter(x=>x.value!=null))
        // Niveles de entrada/salida como priceLines sobre rsiS
        // Se destruyen automáticamente al hacer removeSeries(rsiS)
        rsiS.createPriceLine({price:entryLevel,color:'rgba(0,200,80,0.8)',lineWidth:1,lineStyle:LineStyle.Dashed,axisLabelVisible:true,title:`${entryLevel}`})
        rsiS.createPriceLine({price:exitLevel,color:'rgba(255,100,100,0.8)',lineWidth:1,lineStyle:LineStyle.Dashed,axisLabelVisible:true,title:`${exitLevel}`})
        // Series ancla visibles (color transparente) para forzar rango 0-100
        // visible:false las excluye del cálculo de escala — se omite intencionalmente
        const rsiAnchorMin=chart.addLineSeries({priceScaleId:'rsi',color:'rgba(0,0,0,0.004)',lineWidth:1,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false})
        rsiAnchorMin.setData([{time:d0,value:0},{time:dN,value:0}])
        const rsiAnchorMax=chart.addLineSeries({priceScaleId:'rsi',color:'rgba(0,0,0,0.004)',lineWidth:1,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false})
        rsiAnchorMax.setData([{time:d0,value:100},{time:dN,value:100}])
        rsiChartRef.current={_isOverlay:true,_series:[rsiS,rsiAnchorMin,rsiAnchorMax]}
      }

      // ── MACD en panel propio — INALCANZABLE (_indType siempre null, ver cabecera del fichero) ──
      // Patrón a reutilizar: createChart aparte + _panelOpts + _syncPanels. La rama VIVA equivalente es
      // la de más abajo, que dibuja lo mismo a partir de las barras que inyecta el servidor.
      if(_indType==='MACD'&&macdContainerRef.current){
        const mp=getMacdParams(definition)
        // El histograma se deriva aquí: calcMACD de lib entrega línea y señal, que es lo que consume el
        // motor, y la diferencia entre ambas solo la necesita el dibujo.
        const {line:macdLine,signal:signalLine}=calcMACD(_closes,mp.fast,mp.slow,mp.signal)
        const histogram=macdLine.map((v,i)=>(v!=null&&signalLine[i]!=null)?v-signalLine[i]:null)
        if(macdChartRef.current){try{macdChartRef.current.remove()}catch(_){};macdChartRef.current=null}
        if(macdContainerRef.current.clientWidth<=0) return
        console.log('[CHART-DEBUG] CandleChart MACD-indicator',macdContainerRef.current?.clientWidth,macdContainerRef.current?.clientHeight)
        const macdChart=createChart(macdContainerRef.current,_panelOpts(100))
        macdChartRef.current=macdChart
        const histS=macdChart.addHistogramSeries({lastValueVisible:false,priceLineVisible:false})
        histS.setData(data.map((d,i)=>({time:d.date,value:histogram[i],color:_histColor(histogram[i],histogram[i-1])})).filter(x=>x.value!=null))
        const macdS=macdChart.addLineSeries({color:'#06b6d4',lineWidth:1,lastValueVisible:false,priceLineVisible:false,title:`MACD ${mp.fast}/${mp.slow}`})
        macdS.setData(data.map((d,i)=>({time:d.date,value:macdLine[i]})).filter(x=>x.value!=null))
        const sigS=macdChart.addLineSeries({color:'#ff8c00',lineWidth:1,lastValueVisible:false,priceLineVisible:false,title:`Signal ${mp.signal}`})
        sigS.setData(data.map((d,i)=>({time:d.date,value:signalLine[i]})).filter(x=>x.value!=null))
        _syncPanels(macdChart,macdS)
      }

      // ── VOLUME en el panel de MACD — INALCANZABLE (_indType siempre null, ver cabecera del fichero) ──
      // El volumen que sí se ve hoy es el panel propio del final del efecto, que no depende de definition.
      if(_indType==='VOLUME'&&macdContainerRef.current){
        if(macdChartRef.current){try{macdChartRef.current.remove()}catch(_){};macdChartRef.current=null}
        const volData=data.filter(d=>d.volume!=null)
        if(volData.length&&macdContainerRef.current.clientWidth>0){
          console.log('[CHART-DEBUG] CandleChart VOLUME-macd',macdContainerRef.current?.clientWidth,macdContainerRef.current?.clientHeight)
          const volChart=createChart(macdContainerRef.current,_panelOpts(80))
          macdChartRef.current=volChart
          const volS=volChart.addHistogramSeries({lastValueVisible:false,priceLineVisible:false,title:'Volume'})
          volS.setData(volData.map(d=>({time:d.date,value:d.volume,color:d.close>=d.open?'rgba(0,229,160,0.5)':'rgba(255,77,109,0.5)'})))
          _syncPanels(volChart)
        }
      }

      // ── Paneles de indicadores — RAMAS VIVAS, ahora por lista ──
      // Antes eran tres bloques cableados (_hasMacdBars, _hasRsiBars, _hasVolume) con tres refs con
      // nombre. Ahora salen de PANELES_INDICADORES: mismas condiciones, mismos altos, mismos colores,
      // misma sincronía. Lo único que cambia es de dónde sale la lista.

      // El caso especial _isOverlay: NO se porta al motor. Pertenece a la rama de RSI en escala
      // secundaria, que es INALCANZABLE (ver la cabecera del fichero), y su limpieza tiene que seguir
      // existiendo porque rsiChartRef puede guardar ese objeto y no un chart. Se queda aquí, tal cual
      // estaba, fuera del bucle.
      if(rsiChartRef.current){
        if(rsiChartRef.current._isOverlay){
          try{const c=chartRef.current;if(c){for(const s of rsiChartRef.current._series){c.removeSeries(s)};c.priceScale('rsi').applyOptions({visible:false});c.priceScale('right').applyOptions({scaleMargins:{top:0.02,bottom:0.02}})}}catch(_){}
        }else{try{rsiChartRef.current.remove()}catch(_){}}
        rsiChartRef.current=null
      }

      // Los charts de la vuelta anterior se destruyen ANTES de crear ninguno. Cubre también el caso que
      // antes necesitaba un `else` propio: un panel que deja de tener datos se queda sin chart, no
      // huérfano.
      panelChartsRef.current.forEach(c=>{try{c.remove()}catch(_){}})
      panelChartsRef.current=[]
      if(macdChartRef.current){try{macdChartRef.current.remove()}catch(_){};macdChartRef.current=null}

      // Contexto común de las series. `histColor` y `LineStyle` viajan aquí para que los descriptores
      // sean datos y no dependan de qué haya en el ámbito del efecto.
      const ctxPanel={data,slopeChanges,histColor:_histColor,LineStyle}
      // for...of y no forEach: el `return` de ancho cero tiene que abortar el EFECTO entero, como hacía
      // el código de antes, no solo la vuelta del bucle.
      // El PLAN dice qué paneles hay: los de siempre (MACD y RSI) y, detrás, los propios que declare la
      // estrategia en `grafico`. El render recorre el mismo plan, así que no puede haber un div sin chart
      // ni un chart sin div. Sin `grafico` son exactamente los paneles y las condiciones de antes.
      panelesPorIdRef.current={}
      for(const pp of planPaneles(PANELES_INDICADORES,data,_indType,planGrafico,indicadoresCalculados)){
        // El panel existe si lo pide la ESTRATEGIA —con sus series de siempre o con las declaradas— o si
        // lo pide el USUARIO. Cuando lo piden varios, es UN solo panel con las series de todos: un RSI de
        // la estrategia y otro del usuario comparten eje, que es justo lo que hace falta para compararlos.
        const panel=pp.base
        const propias=pp.propias
        const delUsuario=pp.usuario
        const dec=pp.declarado
        if(!pp.hay) continue
        const div=panel?divDePanel[panel.id]?.current:divsDeclaradosRef.current[pp.id]
        if(!div) continue
        // Mismo freno de siempre: con ancho 0 el chart nace roto, así que se aborta y se reintenta en el
        // siguiente pase, cuando la maqueta esté asentada.
        if(div.clientWidth<=0) return
        console.log('[CHART-DEBUG] CandleChart '+(panel?panel.debug:pp.id),div.clientWidth,div.clientHeight)
        const altoEste=altoPanelDe(altosPanelRef.current,pp.id)
        const chart=createChart(div,_panelOpts(altoEste))
        panelChartsRef.current.push(chart)
        panelesPorIdRef.current[pp.id]=chart
        if(panel?.ajustes) chart.applyOptions(panel.ajustes)
        const filas=panel?panel.filas(data):[]
        const creadas={}
        let serieSync=null
        // Series a las que colgar los niveles declarados: la primera que exista en el panel.
        let anclaNiveles=null
        // Las series de la estrategia solo si es ella quien pide el panel: con `propias` en falso,
        // `filas` vendría vacío y se crearían series sin un punto.
        if(propias){
          for(const spec of panel.series){
            if(spec.cuando&&!spec.cuando(filas,ctxPanel)) continue
            const s=spec.tipo==='histograma'?chart.addHistogramSeries(spec.opciones):chart.addLineSeries(spec.opciones)
            s.setData(spec.datos(filas,ctxPanel))
            creadas[spec.nombre]=s
            if(spec.sync) serieSync=s
            if(!anclaNiveles) anclaNiveles=s
          }
          panel.extras?.(chart,creadas,pp.nivelesDeclarados?{...ctxPanel,nivelesDeclarados:true}:ctxPanel,filas)
        }
        // Las declaradas en `grafico`, detrás de las de siempre y delante de las del usuario. Con su escala
        // fija si la traen —un RSI de 0 a 100—, igual que el RSI de siempre.
        for(const s of dec?.series||[]){
          try{
            const op={color:s.color,lineWidth:2,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,
              ...(s.escala?{autoscaleInfoProvider:()=>({priceRange:{minValue:s.escala.min,maxValue:s.escala.max},margins:{above:0.05,below:0.05}})}:{})}
            const serie=s.tipo==='histograma'?chart.addHistogramSeries(op):chart.addLineSeries(op)
            serie.setData(s.puntos)
            if(!serieSync) serieSync=serie
            if(!anclaNiveles) anclaNiveles=serie
          }catch(e){ console.warn('[CandleChart] no se pudo dibujar una serie declarada:',s.clave,e?.message) }
        }
        // Y detrás, las del usuario, para que queden por encima. Si el panel es suyo y solo suyo, la
        // primera de sus series se lleva el crosshair.
        for(const spec of delUsuario){
          try{
            const s=spec.tipo==='histograma'?chart.addHistogramSeries(spec.opciones):chart.addLineSeries(spec.opciones)
            s.setData(spec.puntos)
            // Los niveles de referencia SOLO si el panel es del usuario y de nadie más: si la estrategia
            // ya lo ocupa, los suyos están dibujados y repetirlos sería pintar dos rayas casi encima.
            // Y tampoco si la estrategia declara niveles para el panel: los suyos mandan.
            if(!propias&&!pp.nivelesDeclarados&&spec.niveles){
              for(const n of spec.niveles){
                s.createPriceLine({price:n.price,color:n.color,lineWidth:n.grosor??1,
                  lineStyle:n.punteado?LineStyle.Dashed:LineStyle.Solid,axisLabelVisible:false})
              }
            }
            if(!serieSync) serieSync=s
            if(!anclaNiveles) anclaNiveles=s
          }catch(e){ console.warn('[CandleChart] no se pudo dibujar un indicador de usuario:',e?.message) }
        }
        // Niveles declarados por la estrategia: líneas horizontales con su texto en el eje.
        // Si dos caerían a menos de 16 px en el eje, solo el primero —el que la estrategia pone antes— lleva
        // etiqueta y texto; los demás se quedan en la línea. Ver etiquetasDeNiveles.
        const conEtiqueta=etiquetasDeNiveles(dec?.niveles,dec?.escala,altoEste)
        ;((anclaNiveles&&dec?.niveles)||[]).forEach((n,k)=>{
          try{ anclaNiveles.createPriceLine({price:n.valor,color:n.color||'rgba(240,192,64,0.85)',lineWidth:1,
            lineStyle:LineStyle.Dashed,axisLabelVisible:conEtiqueta[k],title:conEtiqueta[k]?(n.texto||''):''}) }catch(_){}
        })
        // Eventos de la estrategia en ESTE panel. Se SUMAN a los marcadores que ya tenga la serie —el RSI
        // de siempre pone los cruces con su media—: setMarkers sustituye, así que se leen antes.
        const marcasPanel=marcasRazon.paneles[pp.id]
        if(marcasPanel?.length&&anclaNiveles){
          try{
            const previas=typeof anclaNiveles.markers==='function'?anclaNiveles.markers():[]
            anclaNiveles.setMarkers([...previas,...marcasPanel].sort((a,b)=>a.time<b.time?-1:a.time>b.time?1:0))
          }catch(e){ console.warn('[CandleChart] no se pudieron marcar los eventos del panel',pp.id,e?.message) }
        }
        _syncPanels(chart,serieSync)
      }

      // ── Línea amarilla de entrada (tlOpenTrades): gestionada en efecto separado (patrón A.6) ──
      // ── Líneas de alertas de precio — gestionadas en efecto separado ──

      const ohlcMap={},erMap={},elMap={}
      data.forEach(d=>{ohlcMap[d.date]=d;if(d.emaR!=null)erMap[d.date]=d.emaR;if(d.emaL!=null)elMap[d.date]=d.emaL})

      // ── Imán Ctrl — snap al O/H/L/C más cercano (independiente de la regla) ──
      const snapToOHLC=(px,py,isCtrl)=>{
        if(!isCtrl) return {
          x:px, y:py,
          price:candlesRef.current?.coordinateToPrice(py),
          time:chart.timeScale().coordinateToTime(px)
        }
        const time=chart.timeScale().coordinateToTime(px)
        const bar=time&&ohlcMap[time]
        if(!bar) return {
          x:px, y:py,
          price:candlesRef.current?.coordinateToPrice(py),
          time
        }
        const candidates=[bar.open,bar.high,bar.low,bar.close]
        const snappedPrice=candidates.reduce((best,p)=>{
          const coord=candlesRef.current?.priceToCoordinate(p)
          const bestCoord=candlesRef.current?.priceToCoordinate(best)
          if(coord==null) return best
          return Math.abs(coord-py)<Math.abs(bestCoord-py)?p:best
        })
        const sy=candlesRef.current?.priceToCoordinate(snappedPrice)??py
        return {x:px, y:sy, price:snappedPrice, time}
      }

      // Punto visual del imán en SVG
      const NS2='http://www.w3.org/2000/svg'
      const snapDot=document.createElementNS(NS2,'circle')
      Object.entries({r:'4',fill:'none',stroke:'#ffd166','stroke-width':'1.5',display:'none',class:'snap-dot','pointer-events':'none'}).forEach(([k,v])=>snapDot.setAttribute(k,T(v)))
      svgRef.current?.appendChild(snapDot)

      const ctrlState={pressed:false}
      const onKeyDown=(e)=>{if(e.key==='Control'){ctrlState.pressed=true}}
      const onKeyUp=(e)=>{if(e.key==='Control'){ctrlState.pressed=false;snapDot.setAttribute('display','none')}}
      window.addEventListener('keydown',onKeyDown)
      window.addEventListener('keyup',onKeyUp)
      const drawTradeLabels=()=>{
        const svg=svgRef.current; if(!svg||!candlesRef.current||!chartRef.current) return
        const NS='http://www.w3.org/2000/svg'
        // BUG 1 FIX: si ningún trade tiene coordenadas válidas, es un estado transitorio
        // (chart en resize/applyOptions) — no limpiar para evitar que queden vacías
        const hasValidCoords=trades.some(t=>{
          if(!t.entryDate&&!t.exitDate) return false
          const ts=chartRef.current?.timeScale()
          const x1=ts?.timeToCoordinate(t.entryDate)
          const x2=ts?.timeToCoordinate(t.exitDate)
          return x1!=null||x2!=null
        })
        // Guard solo cuando labelMode>0: si es transitorio, conservar labels existentes
        // Cuando labelMode===0, SIEMPRE limpiar (nunca dejar residuos de modos anteriores)
        if(labelMode>0&&trades.length>0&&!hasValidCoords) return
        svg.querySelectorAll('.trade-label').forEach(el=>el.remove())
        svg.querySelectorAll('.obl-marker').forEach(el=>el.remove())
        // Dibujar marcadores oblicuos (independiente del toggle labels)
        if(oblMarkers.length){
          const ts=chartRef.current.timeScale()
          oblMarkers.forEach(m=>{
            try{
              const x=ts.timeToCoordinate(m.date); if(x==null) return
              const bar=data.find(d=>d.date===m.date); if(!bar) return
              const anchorPx=m.anchor==='low'?bar.low:bar.high
              const y0=candlesRef.current.priceToCoordinate(anchorPx); if(y0==null) return
              const y=m.anchor==='low'?y0+18:y0-4
              const el=document.createElementNS(NS,'text')
              Object.entries({x,y,'font-size':'14','font-family':'sans-serif',
                'text-anchor':'middle',fill:m.color,class:'obl-marker','pointer-events':'none'
              }).forEach(([k,v])=>el.setAttribute(k,T(v)))
              el.textContent=m.text; svg.appendChild(el)
            }catch(_){}
          })
        }
        if(visuals?.labels===false) return
        trades.forEach((t,idx)=>{
          if(!t.entryDate||!t.exitDate) return
          try {
            const ts=chartRef.current.timeScale()
            const x1=ts.timeToCoordinate(t.entryDate), x2=ts.timeToCoordinate(t.exitDate)
            if(x1==null&&x2==null) return  // CAMBIO 3: skip solo si ambas coords son null
            const midX=x1!=null&&x2!=null?(x1+x2)/2:(x1??x2)  // fallback a la coord disponible
            // Precio medio del trade para la posición Y base
            const midPrice=(t.entryPrice+t.exitPrice)/2
            const pyBase=candlesRef.current.priceToCoordinate(midPrice)
            if(pyBase==null) return
            const isWin=t.pnlPct>=0
            const winC=isWin?'#00e5a0':'#ff4d6d'
            const bc=visuals?.labelsColor||winC
            const g=document.createElementNS(NS,'g'); g.setAttribute('class','trade-label')

            const chartH=containerRef.current?.clientHeight||480
            const mkConnector=(y1start,y2end)=>{
              const l=document.createElementNS(NS,'line')
              Object.entries({x1:midX,y1:y1start,x2:midX,y2:y2end,
                stroke:bc,'stroke-width':'1','stroke-dasharray':'3,3','opacity':'0.45'
              }).forEach(([k,v])=>l.setAttribute(k,T(v)))
              return l
            }
            // Helpers compartidos CAMBIO 2
            const mkRect=(x,y,w,h,fill,stroke)=>{
              const r=document.createElementNS(NS,'rect')
              Object.entries({x,y,width:w,height:h,fill,rx:'4',stroke,
                'stroke-width':'1','pointer-events':'none'}).forEach(([k,v])=>r.setAttribute(k,T(v)))
              return r
            }
            const mkTxt=(txt,x,y,sz,anchor='middle')=>{
              const el=document.createElementNS(NS,'text')
              Object.entries({x,y,'font-size':sz,'font-family':MONO,'text-anchor':anchor,
                fill:'#ffffff','font-weight':'600','pointer-events':'none'}).forEach(([k,v])=>el.setAttribute(k,T(v)))
              el.textContent=txt; return el
            }

            const BAND_TOP=cajasDesde, BAND_H=112  // zona fija y=8..120px, nunca sobre velas (§482: en el Replay, más abajo: la barra de arriba tapaba la primera)
            const fillC=isWin?'rgba(0,229,160,0.40)':'rgba(255,77,109,0.40)'
            const strokeC=isWin?'rgba(0,229,160,0.80)':'rgba(255,77,109,0.80)'

            if(labelMode===2){
              // ── Modo completo: caja multi-línea compacta ──
              // TODO en capital COMPUESTO y de la MISMA fuente que el historial. Esta caja enseñaba
              // capitalTras (compuesto) junto a pnlSimple (simple): dos magnitudes que no describen
              // la misma operación, así que la etiqueta y el historial decían cosas distintas de
              // ella. El por qué y la regla, en lib/capitalOperacion.js.
              const {inversion:capIni,resultado:capFin}=t.capIni!=null?{inversion:t.capIni,resultado:t.capFin}:capitalDeOperacion(t)   // §482: las del Replay ya lo traen
              const pnlComp=(capIni!=null&&capFin!=null)?capFin-capIni:null
              const eur=v=>v==null?'-':`€${Math.round(v).toLocaleString('es-ES')}`
              const eurFirmado=v=>v==null?'-':`€${v<0?'-':'+'}${Math.abs(Math.round(v)).toLocaleString('es-ES')}`
              // Drawdown DE ESTA OPERACION, calculado en el servidor (lib/ddOperacion.js). Un guion
              // si no se pudo calcular: inventarse un cero diría que la operación no sufrió nada.
              const pct=v=>v==null?'-':`${coma(v,2)}%`
              const lines=[
                `#${t.num??idx+1}`,
                `Cap.ini: ${eur(capIni)}`,
                `Cap.fin: ${eur(capFin)}`,
                `Profit:  ${coma(t.pnlPct,2)}%`,
                `P&L:     ${eurFirmado(pnlComp)}`,
                `DD oper: ${pct(t.ddOperacion)}`,
                `${t.dias}d`,
              ]
              const W=Math.max(...lines.map(l=>l.length))*5.8+20
              const ROW_H=11, BOX_H=lines.length*ROW_H+8
              const boxY=BAND_TOP+(idx%5)*(BAND_H/5)
              g.appendChild(mkRect(midX-W/2,boxY,W,BOX_H,fillC,strokeC))
              g.appendChild(mkConnector(boxY+BOX_H+2,Math.max(boxY+BOX_H+4,pyBase-4)))
              lines.forEach((line,i)=>g.appendChild(mkTxt(line,midX-W/2+10,boxY+10+i*ROW_H,'9','start')))

            } else if(labelMode===1){
              // ── Modo solo %: caja simple compacta ──
              const lbl=`#${t.num??idx+1} ${coma(t.pnlPct,1)}%`   // §234: t.num = el número de la operación en el Replay
              const W=lbl.length*6.2+16, BOX_H=18
              const boxY=BAND_TOP+(idx%5)*(BAND_H/5)
              g.appendChild(mkRect(midX-W/2,boxY,W,BOX_H,fillC,strokeC))
              g.appendChild(mkConnector(boxY+BOX_H+2,Math.max(boxY+BOX_H+4,pyBase-4)))
              g.appendChild(mkTxt(lbl,midX,boxY+BOX_H/2+4,'10'))
            }
            // labelMode===0 → no se añade nada al svg
            svg.appendChild(g)
          } catch(_){}
        })
      }

      // ── Zonas de filtro SP500 — bandas de fondo rojas ──
      const drawFilterZones=()=>{
        const svg=svgRef.current; if(!svg||!chartRef.current) return
        if(visuals?.filterZones===false) { svg.querySelectorAll('.filter-zone').forEach(el=>el.remove()); return }
        svg.querySelectorAll('.filter-zone').forEach(el=>el.remove())
        const zones=filterZonesRef.current; if(!zones?.length) return
        const ts=chartRef.current.timeScale()
        const chartW=containerRef.current?.clientWidth||800
        const chartH=containerRef.current?.clientHeight||480
        const NS2='http://www.w3.org/2000/svg'
        const zoneFill=(()=>{
          const hex=(visuals?.filterZonesColor||'#ff5050').replace('#','')
          const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16)
          return `rgba(${r},${g},${b},0.13)`
        })()
        zones.forEach(zone=>{
          try{
            const rawX1=ts.timeToCoordinate(zone.from)
            const rawX2=ts.timeToCoordinate(zone.to)
            if(rawX1==null&&rawX2==null) return
            const left=rawX1!=null?Math.max(0,rawX1):0
            const right=rawX2!=null?Math.min(chartW,rawX2):chartW
            if(right<=left) return
            const rect=document.createElementNS(NS2,'rect')
            Object.entries({x:String(left),y:'0',width:String(right-left),
              height:String(chartH),fill:zoneFill,
              class:'filter-zone','pointer-events':'none'
            }).forEach(([k,v])=>rect.setAttribute(k,T(v)))
            svg.insertBefore(rect,svg.firstChild)  // detrás de labels/markers
          }catch(_){}
        })
      }

      // Redibujar etiquetas al hacer zoom/scroll — guardamos unsub para cleanup
      chartAliveRef.current=true
      const unsubLabels=chart.timeScale().subscribeVisibleTimeRangeChange(()=>{ if(!disposed&&chartAliveRef.current) setTimeout(()=>{ if(!disposed&&chartAliveRef.current){drawTradeLabels();drawFilterZones()} },30) })

      // ── Regla SVG ──
      const svg=svgRef.current, NS='http://www.w3.org/2000/svg'
      const mk=(tag,attrs)=>{const el=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,T(v)));return el}
      const clearRuler=()=>{svg?.querySelectorAll('.ruler-el').forEach(el=>el.remove())}
      const drawRuler=(s,e)=>{
        clearRuler(); if(!svg) return
        const {x:x1,y:y1}=s,{x:x2,y:y2,price:pe,time:te}=e
        const diff=pe-s.price, pct=s.price>0?(diff/s.price)*100:0
        let days=0
        if(s.time&&te){
          const t1=typeof s.time==='string'?new Date(s.time).getTime():s.time*1000
          const t2=typeof te==='string'?new Date(te).getTime():te*1000
          days=Math.round(Math.abs(t2-t1)/86400000)
        }
        const addC=(el)=>{el.setAttribute('class','ruler-el');svg.appendChild(el);return el}
        addC(mk('line',{x1,y1,x2,y2:y1,stroke:'rgba(255,209,102,0.22)','stroke-width':'1','stroke-dasharray':'4,3'}))
        addC(mk('line',{x1:x2,y1,x2,y2,stroke:'rgba(255,209,102,0.22)','stroke-width':'1','stroke-dasharray':'4,3'}))
        addC(mk('line',{x1,y1,x2,y2,stroke:'#ffd166','stroke-width':'1.8'}))
        ;[[x1,y1],[x2,y2]].forEach(([cx,cy])=>addC(mk('circle',{cx,cy,r:'3',fill:'#ffd166',stroke:'#080c14','stroke-width':'1'})))
        const mx=(x1+x2)/2, lineAngle=Math.atan2(y2-y1,x2-x1)
        // Label: 26px perpendicular above the midpoint of the line
        const perp = lineAngle - Math.PI/2
        const lx = mx + Math.cos(perp)*26, ly = (y1+y2)/2 + Math.sin(perp)*26
        const label=`${days}d  ${diff>=0?'+':''}${coma(pct,2)}%`
        const bw=label.length*7+14
        addC(mk('rect',{x:lx-bw/2,y:ly-10,width:bw,height:16,fill:'rgba(8,12,20,0.96)',rx:'3',stroke:'#ffd166','stroke-width':'0.8'}))
        const txt=addC(mk('text',{x:lx,y:ly+1,fill:'#ffd166','font-size':'10','font-family':MONO,'text-anchor':'middle','dominant-baseline':'middle'}))
        txt.textContent=label
      }

      const getPoint=(px,py)=>snapToOHLC(px,py,ctrlState.pressed)
      const cnt=containerRef.current

      // ── Ruler: click sets start/end; dblclick anywhere clears; dblclick outside ruler = price alarm ──
      const rulerFixed=svgRef.current  // frozen ruler lives in svg; check if line exists
      const rulerExists=()=>svgRef.current?.querySelector('.ruler-el')!=null
      chart.subscribeClick(param=>{
        if(!rulerActiveR.current) return
        if(param.point==null) return
        const px=param.point.x, py=param.point.y
        const price=candlesRef.current?.coordinateToPrice(py)
        const time=param.time
        if(!rulerStart.current){
          rulerStart.current={x:px,y:py,price,time}
        } else {
          // freeze: keep SVG, clear start ref
          rulerStart.current=null
        }
      })
      chart.subscribeDblClick(param=>{
        if(rulerActiveR.current){
          // dblclick while ruler active → clear ruler
          rulerStart.current=null; clearRuler(); return
        }
        // dblclick while ruler inactive → price alarm
        if(onPriceAlarm&&param.point&&param.point.y!=null){
          const price=candlesRef.current?.coordinateToPrice(param.point.y)
          if(price!=null) onPriceAlarm(Math.round(price*100)/100)
        }
      })

      // ── Drag de líneas de precio de alarma ──
      const DRAG_HIT=8 // px de tolerancia
      const onMouseDown=e=>{
        if(rulerActiveR.current) return
        const rect=containerRef.current.getBoundingClientRect()
        const py=e.clientY-rect.top
        let nearest=null,nearestDist=Infinity
        if(candlesRef.current){
          priceAlarmLinesRef.current.forEach(lineObj=>{
            const lineY=candlesRef.current.priceToCoordinate(lineObj.price)
            if(lineY==null) return
            const dist=Math.abs(py-lineY)
            if(dist<DRAG_HIT&&dist<nearestDist){nearest=lineObj;nearestDist=dist}
          })
        }
        eligeAlarma(nearest?nearest.alarmId:null)   // §219: pulsar una línea la elige
        alarmaCbRef.current.elegida?.(nearest?nearest.alarmId:null)   // §221: y pulsar fuera de ellas también se dice (la página vuelve a «Resumen»)
        if(nearest){
          dragRef.current={lineObj:nearest}
          // Deshabilitar scroll/zoom del chart mientras dura el drag
          chart.applyOptions({handleScroll:false,handleScale:false})
          e.preventDefault();e.stopPropagation()
        }
      }
      const onMouseUp=()=>{
        // Siempre restaurar scroll (safety net aunque no haya drag activo)
        try{chart.applyOptions(opcRueda(ruedaRef.current))}catch(_){}
        if(dragRef.current){
          const{lineObj}=dragRef.current
          const _arrastra=alarmaCbRef.current.drag   // §219: la de ahora, no la del montaje
          if(_arrastra) _arrastra(lineObj.alarmId,Math.round(lineObj.price*100)/100)
          dragRef.current=null
          if(containerRef.current) containerRef.current.style.cursor=''
        }
      }
      cnt.addEventListener('mousedown',onMouseDown)
      // mouseup en window para capturarlo aunque el ratón salga del chart
      window.addEventListener('mouseup',onMouseUp)

      const onMove=e=>{
        const rect=containerRef.current.getBoundingClientRect()
        const px=e.clientX-rect.left,py=e.clientY-rect.top
        // Drag activo: mover línea de precio
        if(dragRef.current&&candlesRef.current){
          const newPrice=candlesRef.current.coordinateToPrice(py)
          if(newPrice!=null){
            const rounded=Math.round(newPrice*100)/100
            const{lineSeries,firstDate,lastDate}=dragRef.current.lineObj
            try{lineSeries.setData([{time:firstDate,value:rounded},{time:lastDate,value:rounded}])}catch(_){}
            dragRef.current.lineObj.price=rounded
          }
          return
        }
        // Cursor hint cuando estamos cerca de una línea de alarma
        if(candlesRef.current&&!rulerActiveR.current){
          let nearAlarm=false
          priceAlarmLinesRef.current.forEach(lineObj=>{
            const lineY=candlesRef.current.priceToCoordinate(lineObj.price)
            if(lineY!=null&&Math.abs(py-lineY)<DRAG_HIT) nearAlarm=true
          })
          containerRef.current.style.cursor=nearAlarm?'ns-resize':''
        }
        if(ctrlState.pressed){
          const snapped=snapToOHLC(px,py,true)
          snapDot.setAttribute('cx',String(snapped.x))
          snapDot.setAttribute('cy',String(snapped.y))
          snapDot.setAttribute('display','block')
        } else { snapDot.setAttribute('display','none') }
        if(rulerActiveR.current&&rulerStart.current) drawRuler(rulerStart.current,getPoint(px,py))
      }
      cnt.addEventListener('mousemove',onMove)

      // ── Leyenda OHLC + EMAs + indicadores del usuario ──
      // Se leen aquí, fuera del callback, para no rehacer la lista en cada movimiento del cursor.
      const legUsuario=indicadoresCalculados.leyenda||[]
      // Cuántos se han quedado fuera por el tope: se resumen con un "+N" en vez de desbordar la barra.
      const sobranLeyenda=(duplicados.lista||[]).filter(i=>i&&i.visible!==false&&(i.enLeyenda??(CATALOGO_INDICADORES[i.tipo]?.destino==='precio'))).length-legUsuario.length
      chart.subscribeCrosshairMove(param=>{
        const leg=activeLegendRef.current
        if(leg){
          if(param.time){
            const b=ohlcMap[param.time],er=erMap[param.time],el=elMap[param.time]
            if(b){
              const chg=b.close-b.open,pct=(chg/b.open)*100,cc=chg>=0?'#00e5a0':'#ff4d6d'
              leg.innerHTML=
                THtml(`<span style="margin-right:7px">O <b>${f2(b.open)}</b></span>`+
                `<span style="margin-right:7px">H <b style="color:#00e5a0">${f2(b.high)}</b></span>`+
                `<span style="margin-right:7px">L <b style="color:#ff4d6d">${f2(b.low)}</b></span>`+
                `<span style="margin-right:10px">C <b>${f2(b.close)}</b></span>`+
                `<span style="color:${cc};margin-right:12px">${chg>=0?'+':''}${f2(chg)} (${pct>=0?'+':''}${coma(pct,2)}%)</span>`+
                (er!=null?`<span style="margin-right:7px">EMA${emaRPeriod} <b style="color:#ffd166">${f2(er)}</b></span>`:'')+
                (el!=null?`<span style="margin-right:7px">EMA${emaLPeriod} <b style="color:#ff4d6d">${f2(el)}</b></span>`:'')+
                // Indicadores del USUARIO, con el color de su línea. Se añaden al mismo innerHTML que ya
                // construye esta barra: no hay un segundo mecanismo que pueda desincronizarse.
                // El mapa por fecha lo trae calculado el memo, así que aquí solo hay una búsqueda.
                legUsuario.map(u=>{
                  const v=u.valores.get(param.time)
                  return v==null?'':`<span style="margin-right:7px">${u.rotulo} <b style="color:${u.color}">${f2(v)}</b></span>`
                }).join('')+
                (sobranLeyenda>0?`<span style="color:#3d5a7a">+${sobranLeyenda}</span>`:''))
            }
          } else leg.innerHTML=''
          // §396: la cajita de las cifras de la vela (arriba a la izquierda, dentro del gráfico) solo se ve con algo dentro.
          if(!externalLegendRef&&!mini) leg.style.display=leg.innerHTML?'block':'none'
        }
        // Tooltip de trade (solo cuando etiquetas OFF)
        const tt=tooltipRef.current
        if(tt){
          if(!param.time||!param.point){tt.style.display='none';return}
          const trade=trades.find(t=>t.entryDate<=param.time&&param.time<=t.exitDate)
          // Razonamiento de esta vela (eventos, stops, motivo de salida), con el texto completo: en la
          // marca va cortado si no cabe. Sin notas —o con el botón apagado— el tooltip es el de siempre.
          const notas=marcasRazon.notas.get(param.time)
          const htmlNotas=notas?.length
            ?`<div style="margin-top:6px;padding-top:5px;border-top:1px solid #1a2d45">`+
              notas.map(n=>`<div style="color:${n.color};font-size:11px;white-space:nowrap">${escapaHtml(n.texto)}</div>`).join('')+`</div>`
            :''
          if(!trade&&htmlNotas){
            const w=containerRef.current?.clientWidth||600
            tt.style.display='block'
            tt.style.left=((param.point.x+210>w)?param.point.x-220:param.point.x+16)+'px'
            tt.style.top=Math.max(8,param.point.y-40)+'px'
            tt.style.borderColor=T('#2a3d55')
            tt.innerHTML=THtml(`<div style="font-size:10px;color:#7a9bc0">${fmtDate(param.time)}</div>`+htmlNotas)
            return
          }
          if(!trade){tt.style.display='none';return}
          // El mismo capital compuesto que la caja de etiquetas y que el historial.
          const {inversion:capIni,resultado:capFin}=trade.capIni!=null?{inversion:trade.capIni,resultado:trade.capFin}:capitalDeOperacion(trade)   // §482
          const pnlComp=(capIni!=null&&capFin!=null)?capFin-capIni:null
          const bc=trade.pnlPct>=0?'#00e5a0':'#ff4d6d'
          const w=containerRef.current?.clientWidth||600
          tt.style.display='block'
          tt.style.left=((param.point.x+210>w)?param.point.x-220:param.point.x+16)+'px'
          tt.style.top=Math.max(8,param.point.y-70)+'px'
          tt.style.borderColor=T(bc)
          tt.innerHTML=
            THtml(`<div style="font-size:10px;color:#7a9bc0;margin-bottom:4px">${typeof trade.entryDate==='number'?fechaHora(trade.entryDate):fmtDate(trade.entryDate)} → ${typeof trade.exitDate==='number'?fechaHora(trade.exitDate):fmtDate(trade.exitDate)}</div>`+
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">Capital inicial</span><b style="color:#e2eaf5">${capIni==null?'-':'€'+f2(capIni)}</b></div>`+
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">Capital final</span><b style="color:#e2eaf5">${capFin==null?'-':'€'+f2(capFin)}</b></div>`+
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">Profit</span><b style="color:${bc}">${trade.pnlPct>=0?'+':''}${coma(trade.pnlPct,2)}%</b></div>`+
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">P&L</span><b style="color:${bc}">${pnlComp==null?'-':(pnlComp>=0?'€+':'€-')+f2(Math.abs(pnlComp))}</b></div>`+
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">Días</span><span>${trade.dias}</span></div>`+
            // DD DE LA OPERACIÓN, no de la estrategia. Aquí había un «Max DD estrategia» que era el
            // drawdown de la curva ENTERA: el mismo número en la etiqueta de todas las operaciones,
            // que no decía nada de la que el cursor estaba señalando. Ese sigue en el resumen, que
            // es su sitio. Esto es lo que llegó a sufrir ESTA operación mientras estaba abierta:
            // desde su máximo hasta el mínimo posterior. La regla, en lib/ddOperacion.js.
            `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#7a9bc0">DD operación</span><span style="color:#ff4d6d">${trade.ddOperacion==null?'-':coma(trade.ddOperacion,2)+'%'}</span></div>`+
            htmlNotas)
        }
      })

      // addDays: extend 'to' past last bar → permanent right gap, immune to resets
      const GAP_DAYS = 12  // calendar days of right margin
      const addDays=(dateStr,n)=>{ if(typeof dateStr==='number') return dateStr+n*pasoVelas(data); const d=new Date(dateStr); d.setDate(d.getDate()+n); return d.toISOString().split('T')[0] }   // §413: con hora, n velas
      // Read recentMonths once (used later in applyInitialRange)
      const _recentM=(()=>{try{return JSON.parse(localStorage.getItem('v50_settings')||'{}')?.chart?.recentMonths??3}catch(_){return 3}})()
      // applyInitialRange: called after ResizeObserver settles so it's the last range op
      // §361: hasta que applyInitialRange ha colocado el gráfico, el rango que se ve es el que pone la librería sola (TODO el periodo,
      // al cargar las velas): no es un zoom tuyo y no se guarda en savedRangeRef. Antes se guardaba, y si el gráfico se rehacía antes de
      // colocarse, la Watchlist se abría con todo el periodo en lugar de los meses de Configuración › Gráfico.
      let rangoColocado=false
      const applyInitialRange=()=>{
        if(disposed) return
        rangoColocado=true
        try{
          if(vistaVivaRef&&vistaVivaRef.current!==vistoVivaRef.current){ vistoVivaRef.current=vistaVivaRef.current; const r=ultimoLogicoRef.current, antes=largoAntesRef.current
            if(r&&antes){ const corre=data.length>antes&&r.to>=antes-1?data.length-antes:0
              chart.timeScale().setVisibleLogicalRange({from:r.from+corre,to:r.to+corre}); largoAntesRef.current=data.length; ponMargen()
              if(fotoRef.current){ const f=fotoRef.current; setTimeout(()=>{ f.remove(); if(fotoRef.current===f) fotoRef.current=null },40) }
              return } }
          largoAntesRef.current=data.length
          // isNewResultRef.current=true → new strategy/asset loaded; ignore saved zoom, apply recentMonths
          const forceRecent = isNewResultRef?.current === true
          if(rangoBarras){ if(isNewResultRef) isNewResultRef.current=false; const ult=data.length-1; chart.timeScale().setVisibleLogicalRange({from:ult-rangoBarras+1,to:ult+Math.round(rangoBarras*0.08)}); ponMargen(); if(fotoRef.current){ const f=fotoRef.current; setTimeout(()=>{ f.remove(); if(fotoRef.current===f) fotoRef.current=null },40) }; return }   // §413: velas de 15m/1h/4h/mensuales, las N últimas
          if(forceRecent && isNewResultRef) isNewResultRef.current=false
          if(typeof data[0]?.date==='number'&&anchoReplayRef?.current>0){ /* §416 (Replay con horas): el zoom va en velas, más abajo */ }
          else if(!forceRecent && savedRangeRef?.current){
            const r=savedRangeRef.current
            const lastBar=data[data.length-1]
            const minTo=lastBar?addDays(lastBar.date,GAP_DAYS):r.to
            const finalTo=r.to>=minTo?r.to:minTo
            chart.timeScale().setVisibleRange({from:r.from, to:finalTo})
          } else {
            const lastBar=data[data.length-1]
            if(lastBar){
              const from=new Date(lastBar.date)
              from.setMonth(from.getMonth()-_recentM)
              const fromStr=from.toISOString().split('T')[0]
              chart.timeScale().setVisibleRange({
                from:fromStr,
                to:addDays(lastBar.date,GAP_DAYS)
              })
            }
          }
        }catch(_){ try{chart.timeScale().fitContent()}catch(__){} }
        ponMargen()
        // §239: el gráfico nuevo ya está colocado: fuera la foto del anterior (tras pintarse, ~2 fotogramas).
        if(fotoRef.current){ const f=fotoRef.current; setTimeout(()=>{ f.remove(); if(fotoRef.current===f) fotoRef.current=null },40) }
        // §235 (Replay): el zoom se recuerda en VELAS (anchoReplayRef: cuántas se ven): al avanzar, el gráfico se rehace y vuelve a
        // enseñar las mismas velas, pegadas a la última, sin alejarse. Después, cada zoom o desplazamiento tuyo cambia ese número.
        const ar=anchoReplayRef
        if(ar&&ar.current>0&&data?.length){
          try{ const ult=data.length-1, m=margenDerechaRef.current>=1?margenDerechaRef.current:0; chart.timeScale().setVisibleLogicalRange({from:ult-ar.current+1,to:ult+m}) }catch(_){}
        }
        if(ar) setTimeout(()=>{ if(disposed) return
          chart.timeScale().subscribeVisibleLogicalRangeChange(lr=>{ if(disposed||!lr) return
            const m=margenDerechaRef.current>=1?margenDerechaRef.current:0, w=Math.max(5,Math.round(lr.to-lr.from-m+1))
            if(w!==ar.current){ ar.current=w; onAnchoReplayRef.current?.(w) } }) },60)
      }
      // §230 (Replay): hueco vacío a la derecha de la última vela, una fracción (margenDerecha) del ancho visible, para que las etiquetas
      // de las líneas y la del precio no tapen las últimas velas. margenDerecha ≥ 1: ese número de velas vacías; menor que 1: fracción del ancho. Se mantiene el principio de la ventana; sin margenDerecha, nada.
      const ponMargen=()=>{
        const m=margenDerechaRef.current
        if(disposed||!(m>0)||(m<1&&m>=0.9)||!data?.length) return
        try{
          const ts=chart.timeScale(), lr=ts.getVisibleLogicalRange(), ult=data.length-1
          if(!lr) return
          const visibles=Math.max(5,ult-lr.from)
          ts.setVisibleLogicalRange({from:lr.from,to:m>=1?ult+m:ult+visibles*m/(1-m)})   // §233: m ≥ 1 = ese número de velas (el Replay deja 10)
        }catch(_){}
      }
      chart.timeScale().subscribeVisibleLogicalRangeChange(lr=>{ if(!disposed&&lr&&rangoColocado) ultimoLogicoRef.current={from:lr.from,to:lr.to} })   // §415
      // Save range whenever user zooms/scrolls — always bake in GAP_DAYS on 'to'
      chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
        if(disposed) return  // guard: skip if chart being torn down
        if(range && savedRangeRef && rangoColocado && !(anchoReplayRef&&typeof data[0]?.date==='number')){
          const lastBar=data[data.length-1]
          const toStr = typeof range.to==='object'
            ? `${range.to.year}-${String(range.to.month).padStart(2,'0')}-${String(range.to.day).padStart(2,'0')}`
            : String(range.to)
          const fromStr = typeof range.from==='object'
            ? `${range.from.year}-${String(range.from.month).padStart(2,'0')}-${String(range.from.day).padStart(2,'0')}`
            : String(range.from)
          // Always ensure 'to' is at least lastBar.date + GAP_DAYS
          const minTo = lastBar ? addDays(lastBar.date, GAP_DAYS) : toStr
          const finalTo = toStr >= minTo ? toStr : minTo
          savedRangeRef.current = {from: fromStr, to: finalTo}
        }
      })

      // ── Cross-chart time sync ──
      if(syncRef?.current){
        const syncId=Symbol()
        const unsub=chart.timeScale().subscribeVisibleTimeRangeChange(range=>{
          if(!range||syncRef.current.syncing) return
          syncRef.current.syncing=true
          syncRef.current.listeners.forEach(fn=>{if(fn.id!==syncId)try{fn.handler(range)}catch(_){}})
          syncRef.current.syncing=false
        })
        const handler=(range)=>{try{chart.timeScale().setVisibleRange(range)}catch(_){}}
        syncRef.current.listeners.push({id:syncId,handler})
        chart.__syncCleanup=()=>{
          try{unsub()}catch(_){}
          if(syncRef.current) syncRef.current.listeners=syncRef.current.listeners.filter(e=>e.id!==syncId)
        }
      }

      // Exponer navigateTo + fitAll + captureChart
      if(onChartReady) onChartReady({
        captureJpg:(wrapEl, captureSymbol, entryPrice)=>{
          try {
            // chart.takeScreenshot() returns HTMLCanvasElement with full chart (axes + candles)
            const chartCanvas = chart.takeScreenshot()
            if(!chartCanvas) return null

            const cw = chartCanvas.width, ch = chartCanvas.height

            // Build final canvas: background + chart + legend overlay
            const out = document.createElement('canvas')
            // Add header height (≈36px) on top
            const HEADER_H = 36
            out.width  = cw
            out.height = ch + HEADER_H
            const ctx = out.getContext('2d')

            // Background
            ctx.fillStyle = tinta('#080c14')
            ctx.fillRect(0, 0, out.width, out.height)

            // Header bar with symbol + price info
            ctx.fillStyle = tinta('#0d1520')
            ctx.fillRect(0, 0, out.width, HEADER_H)
            ctx.fillStyle = tinta('#1a2d45')
            ctx.fillRect(0, HEADER_H - 1, out.width, 1)

            // Header text: SYMBOL  |  date  O H L C
            const lastBar = data[data.length - 1]
            if(lastBar) {
              ctx.font = 'bold 13px "JetBrains Mono", monospace'
              ctx.fillStyle = tinta('#00d4ff')
              const displaySym = captureSymbol || emaRPeriod+'·'+emaLPeriod
              ctx.fillText(displaySym, 10, 22)
              const symEnd = ctx.measureText(displaySym).width + 16
              ctx.font = '10px "JetBrains Mono", monospace'
              ctx.fillStyle = tinta('#3d5a7a')
              const _fechaCap = typeof lastBar.date === 'number' ? fechaHora(lastBar.date) : (lastBar.date || '')   // §413
              ctx.fillText(_fechaCap, symEnd, 22)
              const dateEnd = symEnd + ctx.measureText(_fechaCap).width + 14
              ctx.font = '11px "JetBrains Mono", monospace'
              const chg = lastBar.close - lastBar.open
              const pct = coma(chg / lastBar.open * 100, 2)
              const ohlc = [
                ['O', coma(lastBar.open, 2), '#e2eaf5'],
                ['H', coma(lastBar.high, 2), '#00e5a0'],
                ['L', coma(lastBar.low, 2),  '#ff4d6d'],
                ['C', coma(lastBar.close, 2),'#e2eaf5'],
                [chg>=0?`+${pct}%`:`${pct}%`, '', chg>=0?'#00e5a0':'#ff4d6d'],
              ]
              let x = dateEnd + 8
              ohlc.forEach(([label, val, col])=>{
                if(val) {
                  ctx.fillStyle = tinta('#5a7a95')
                  ctx.fillText(label+' ', x, 22)
                  x += ctx.measureText(label+' ').width
                  ctx.fillStyle = tinta(col)
                  ctx.fillText(val+'  ', x, 22)
                  x += ctx.measureText(val+'  ').width
                } else {
                  ctx.fillStyle = tinta(col)
                  ctx.fillText(label+'  ', x, 22)
                  x += ctx.measureText(label+'  ').width
                }
              })
            }

            // Draw chart below header
            ctx.drawImage(chartCanvas, 0, HEADER_H)

            // Línea amarilla de precio de entrada
            if(entryPrice && candlesRef.current) {
              try {
                const py = candlesRef.current.priceToCoordinate(entryPrice)
                if(py != null) {
                  const lineY = HEADER_H + py
                  ctx.strokeStyle = tinta('#ffd166')
                  ctx.lineWidth = 1.5
                  ctx.setLineDash([6, 4])
                  ctx.beginPath()
                  ctx.moveTo(0, lineY)
                  ctx.lineTo(cw, lineY)
                  ctx.stroke()
                  ctx.setLineDash([])
                  // Etiqueta precio
                  ctx.font = 'bold 10px "JetBrains Mono", monospace'
                  const priceLabel = coma(entryPrice, 2)
                  const lw = ctx.measureText(priceLabel).width + 8
                  ctx.fillStyle = tinta('rgba(255,209,102,0.18)')
                  ctx.fillRect(4, lineY - 9, lw, 13)
                  ctx.strokeStyle = tinta('#ffd166')
                  ctx.lineWidth = 0.7
                  ctx.setLineDash([])
                  ctx.strokeRect(4, lineY - 9, lw, 13)
                  ctx.fillStyle = tinta('#ffd166')
                  ctx.fillText(priceLabel, 8, lineY + 2)
                }
              } catch(_){}
            }

            return out.toDataURL('image/jpeg', 0.93)
          } catch(e) {
            // Fallback: composite ALL canvases in the container
            try {
              const canvases = Array.from(containerRef.current?.querySelectorAll('canvas')||[])
              if(!canvases.length) return null
              // Find the largest canvas (main chart canvas)
              const main = canvases.reduce((a,b)=>b.width*b.height>a.width*a.height?b:a)
              const w = main.width, h = main.height
              const out = document.createElement('canvas')
              out.width = w; out.height = h
              const ctx = out.getContext('2d')
              ctx.fillStyle = tinta('#080c14')
              ctx.fillRect(0,0,w,h)
              // Draw all same-size canvases (layers)
              canvases.filter(c=>c.width===w&&c.height===h)
                .forEach(c=>{ try{ ctx.drawImage(c,0,0) }catch(_){} })
              return out.toDataURL('image/jpeg', 0.93)
            } catch(_){ return null }
          }
        },
        scrollBy:(bars)=>{ try{ chart.timeScale().scrollToPosition(chart.timeScale().scrollPosition()-bars, false) }catch(_){} },
        navigateTo:(entryDate,exitDate)=>{
          try{
            const pad=Math.max(5,Math.round((new Date(exitDate)-new Date(entryDate))/86400000*0.3))
            const d1=new Date(entryDate); d1.setDate(d1.getDate()-pad)
            const d2=new Date(exitDate); d2.setDate(d2.getDate()+pad+6)
            chart.timeScale().setVisibleRange({from:d1.toISOString().split('T')[0],to:d2.toISOString().split('T')[0]})
          }catch(_){}
        },
        fitAll:()=>{ try{ const lb=data[data.length-1]; if(lb){ const fr=data[0]; chart.timeScale().setVisibleRange({from:fr.date,to:addDays(lb.date,GAP_DAYS)}) } else chart.timeScale().fitContent() }catch(_){} },
        showRecent:(months)=>{
          if(rangoBarras){ try{ const ult=data.length-1; chart.timeScale().setVisibleLogicalRange({from:ult-rangoBarras+1,to:ult+Math.round(rangoBarras*0.08)}) }catch(_){}; return }   // §413
          try{
            const lastBar=data[data.length-1]
            if(!lastBar) return
            const from=new Date(lastBar.date)
            from.setMonth(from.getMonth()-(months||3))
            chart.timeScale().setVisibleRange({from:from.toISOString().split('T')[0],to:addDays(lastBar.date,GAP_DAYS)})
          }catch(_){}
        },
        setRange:(from,to)=>{ try{ chart.timeScale().setVisibleRange({from,to}) }catch(_){}; ponMargen() },
        // §235 (Replay): enseñar las n últimas velas (más el hueco de la derecha).
        verVelas:(n)=>{ try{ const ult=data.length-1, m=margenDerechaRef.current>=1?margenDerechaRef.current:0; chart.timeScale().setVisibleLogicalRange({from:ult-n+1,to:ult+m}) }catch(_){} },
        showEntryLine:(entryDate, entryPrice, opts={})=>{
          // opts.permanent=true → no auto-remove; opts.label → texto eje precio
          if(!entryDate||!entryPrice) return
          try{
            const ep = parseFloat(entryPrice)
            const label = opts.label || '● ENTRADA'
            const color = opts.color || '#ffd166'
            // Línea horizontal fina en el precio de entrada
            const priceLine = candlesRef.current.createPriceLine({
              price: ep,
              color,
              lineWidth: 1,
              lineStyle: 0,   // sólida
              axisLabelVisible: true,
              title: label,
            })
            if(opts.permanent) return priceLine  // caller keeps reference for cleanup
            // No-permanent: auto-limpiar después de 6s
            setTimeout(()=>{ try{ candlesRef.current.removePriceLine(priceLine) }catch(_){} }, 6000)
          }catch(e){}
        },
        // Dibuja líneas permanentes de entradas abiertas del símbolo actual
        openEntryLinesRef: { current: [] },
        setOpenTradeLines:(openTrades)=>{
          if(!candlesRef.current) return
          // Limpiar líneas anteriores
          const prevLines = chartRef.current?._openEntryLines || []
          prevLines.forEach(pl=>{ try{ candlesRef.current.removePriceLine(pl) }catch(_){} })
          const newLines = openTrades.map(t=>{
            try{
              const ep = parseFloat(t.entry_price)
              if(!ep) return null
              const sym = t.symbol?.toUpperCase()
              return candlesRef.current.createPriceLine({
                price: ep,
                color: '#ffd166',
                lineWidth: 1,
                lineStyle: 0,
                axisLabelVisible: true,
                title: `${sym} ${coma(ep,2)} ●`,
              })
            }catch(_){ return null }
          }).filter(Boolean)
          if(chartRef.current) chartRef.current._openEntryLines = newLines
        }
      })

      const ro=new ResizeObserver(()=>{
        if(disposed||!chartAliveRef.current) return  // callback zombie post-dispose/disconnect — ignorar
        if(!containerRef.current||!chartRef.current) return
        try{
          const opts={width:containerRef.current.clientWidth}
          if(fillHeightRef.current){const h=containerRef.current.clientHeight;if(h>0)opts.height=h}
          chart.applyOptions(opts)
        }catch(_){}
        // labelMode=0: solo limpiar SVG, nunca redibujar
        if(labelModeRef.current===0){
          svgRef.current?.querySelectorAll('.trade-label,.obl-marker').forEach(el=>el.remove())
          drawFilterZones()
          return
        }
        setTimeout(()=>{drawTradeLabels();drawFilterZones()},50)
      })
      ro.observe(containerRef.current)
      // Apply initial range AFTER ResizeObserver (setTimeout 0 = next task, after any RO callback)
      // This guarantees setVisibleRange wins over any applyOptions/fitContent from RO
      setTimeout(()=>applyInitialRange(), 0)
      setTimeout(()=>{if(disposed)return;drawTradeLabels();drawFilterZones()},200)

      // FIX 2: si el chart se crea en modo fillHeight, forzar un resize inicial a la altura REAL del
      // contenedor (el mismo clientHeight que lee el ResizeObserver). Antes usaba window.innerHeight-30,
      // válido solo a pantalla completa; en el individual embebido (fillHeight sobre un contenedor de
      // altura velasH) sobredimensionaba el canvas y recortaba las velas inferiores (overflow:hidden).
      // clientHeight es correcto en AMBOS casos: en fullscreen el contenedor ya mide ~100dvh-30-subpaneles.
      if(fillHeightRef.current){
        setTimeout(()=>{
          if(disposed) return
          const cont=containerRef.current
          const w=cont?.clientWidth||window.innerWidth
          // Sin fallback a la ventana: clientHeight, o la altura REAL del padre (chart-wrap); si 0, esperar al RO. Nunca innerHeight-30.
          const h=cont?.clientHeight||cont?.parentElement?.getBoundingClientRect().height||0
          if(w>0&&h>0) chartRef.current?.resize(w,h)
        },50)
      }

      innerCleanupRef.current=()=>{disposed=true;chartAliveRef.current=false;try{unsubLabels()}catch(_){};cnt.removeEventListener('mousemove',onMove);cnt.removeEventListener('mousedown',onMouseDown);window.removeEventListener('mouseup',onMouseUp);window.removeEventListener('keydown',onKeyDown);window.removeEventListener('keyup',onKeyUp);ro.disconnect()}
    })
    return()=>{
      // §239 (Replay): en cada vela el gráfico se rehace; antes de borrarlo se deja encima una FOTO suya (takeScreenshot) que se quita en
      // cuanto el nuevo está colocado (applyInitialRange). Así no queda un instante en blanco (los destellos al reproducir).
      if((margenDerechaRef.current>0||(vistaVivaRef&&vistaVivaRef.current!==vistoVivaRef.current))&&chartRef.current&&containerRef.current?.parentElement){ try{
        fotoRef.current?.remove()
        const c=chartRef.current.takeScreenshot(), dpr=window.devicePixelRatio||1, ct=containerRef.current
        Object.assign(c.style,{position:'absolute',left:ct.offsetLeft+'px',top:ct.offsetTop+'px',width:(c.width/dpr)+'px',height:(c.height/dpr)+'px',pointerEvents:'none',zIndex:3})
        ct.parentElement.appendChild(c); fotoRef.current=c; setTimeout(()=>{ if(fotoRef.current===c){ c.remove(); fotoRef.current=null } },1500)
      }catch(_){} }
      efectoVivo=false;innerCleanupRef.current?.();innerCleanupRef.current=null;chartAliveRef.current=false;if(rsiChartRef.current){if(rsiChartRef.current._isOverlay){try{const c=chartRef.current;if(c){for(const s of rsiChartRef.current._series){c.removeSeries(s)};c.priceScale('rsi').applyOptions({visible:false});c.priceScale('right').applyOptions({scaleMargins:{top:0.02,bottom:0.02}})}}catch(_){}}else{try{rsiChartRef.current.remove()}catch(_){}};rsiChartRef.current=null};if(macdChartRef.current){try{macdChartRef.current.remove()}catch(_){};macdChartRef.current=null};panelChartsRef.current.forEach(c=>{try{c.remove()}catch(_){}});panelChartsRef.current=[];overlaySeriesRef.current.forEach(s=>{try{chartRef.current?.removeSeries(s)}catch(_){}});overlaySeriesRef.current=[];if(chartRef.current){try{chartRef.current.__syncCleanup?.()}catch(_){};chartRef.current.remove();chartRef.current=null};candlesRef.current=null}
    // firmaIndicadores: SIN ESTO el gráfico no reflejaba los cambios de configuración. El memo se
    // recalculaba, pero este efecto —el que crea las series— no dependía de él, así que las líneas
    // seguían siendo las de antes hasta que cambiaba `data`, es decir, hasta cambiar de activo.
    // Rehacer el chart no pierde el zoom: savedRangeRef guarda el rango visible y se restaura al crearlo.
  },[data,emaRPeriod,emaLPeriod,trades,labelMode,definition,isBareChart,firmaIndicadores,planGrafico,marcasRazon,velasMedias])

  // ── isBareChart: ajustar altura al resize de ventana ──
  const updateHeightRef=useRef(null)
  useEffect(()=>{
    if(!isBareChart) return
    const updateHeight=()=>{
      if(!chartRef.current) return
      const h=window.innerHeight-chartHeight
      if(h>100){try{chartRef.current.applyOptions({height:h})}catch(_){}}
    }
    updateHeightRef.current=updateHeight
    window.addEventListener('resize',updateHeight)
    return()=>window.removeEventListener('resize',updateHeight)
  },[isBareChart,chartHeight])

  // Mantener lastCloseRef actualizado sin recrear el chart
  useEffect(()=>{
    if(data?.length) lastCloseRef.current=data[data.length-1]?.close
  },[data])

  // Apply height changes without recreating chart
  useEffect(()=>{
    if(chartRef.current) try{chartRef.current.applyOptions({height:chartHeight})}catch(_){}
  },[chartHeight])

  // ── Líneas de alertas de precio — addLineSeries para forzar eje a incluir el nivel ──
  useEffect(()=>{
    const chart=chartRef.current
    if(!chart||!data?.length) return
    // Limpiar timers y series anteriores
    priceAlarmTimersRef.current.forEach(id=>clearInterval(id))
    priceAlarmTimersRef.current=[]
    priceAlarmLinesRef.current.forEach(({lineSeries})=>{try{chart.removeSeries(lineSeries)}catch(_){}})
    const firstDate=data[0]?.date
    const lastDate=data[data.length-1]?.date
    if(!firstDate||!lastDate){priceAlarmLinesRef.current=[];return}
    const lastClose=lastCloseRef.current
    priceAlarmLinesRef.current=priceAlarms
      .filter(a=>a.price_level)
      .map(alarm=>{
        const isAbove=alarm.condition_detail==='price_above'
        const est=estiloAlertas   // §219: con estilo (alertas nuevas), su color, grosor y trazo (§220: sin ▲/▼ en la etiqueta: tapaba las velas)
        const actualColor=est?(est.color||'#ffd166'):isAbove?'#00e5a0':'#ff4d6d'
        const level=Number(alarm.price_level)
        const triggered=lastClose!=null&&(isAbove?lastClose>=level:lastClose<=level)
        const ackKey=`${alarm.symbol}::${alarm.id}`
        const isAcked=ackedAlarms instanceof Set&&ackedAlarms.has(ackKey)
        const shouldBlink=triggered&&!isAcked
        // addLineSeries: la serie forma parte de los datos → el eje siempre incluye el nivel
        const lineSeries=chart.addLineSeries(est?{
          color:actualColor,...formaAlarma(alarm,alarmaElegidaRef.current===alarm.id),
          lastValueVisible:true,priceLineVisible:false,crosshairMarkerVisible:false,
        }:{
          color:actualColor,lineWidth:2,
          lastValueVisible:true,priceLineVisible:false,crosshairMarkerVisible:false,
        })
        lineSeries.setData([{time:firstDate,value:level},{time:lastDate,value:level}])
        if(shouldBlink){
          let vis=true
          const tid=setInterval(()=>{
            try{lineSeries.applyOptions({color:vis?actualColor:'rgba(0,0,0,0)'})}catch(_){}
            vis=!vis
          },500)
          priceAlarmTimersRef.current.push(tid)
        }
        return{alarmId:alarm.id,alarm,lineSeries,price:level,firstDate,lastDate}
      })
    return()=>{
      priceAlarmTimersRef.current.forEach(id=>clearInterval(id))
      priceAlarmTimersRef.current=[]
    }
    // chartReadyTick (§214): el gráfico se rehace entero al cambiar operaciones, etiquetas o razonamiento; sin esto las líneas de alarma
    // se perdían (como ya hacen las órdenes, las operaciones reales y Risk).
  },[priceAlarms,ackedAlarms,data,chartReadyTick,estiloAlertas])

  // §420: 🔔 en las velas en las que saltó la alerta elegida (marcasAlerta = fechas de velas de este gráfico): una serie invisible con marcas,
  // sin rehacer el gráfico ni tocar las de la estrategia.
  useEffect(()=>{
    const chart=chartRef.current
    if(!chart||!data?.length||!marcasAlerta?.length) return
    const ya=new Set(marcasAlerta), velas=data.filter(d=>ya.has(d.date))
    if(!velas.length) return
    let serie=null
    try{
      serie=chart.addLineSeries({color:'rgba(0,0,0,0)',lineWidth:1,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>null})
      serie.setData(velas.map(d=>({time:d.date,value:d.high})))
      serie.setMarkers(velas.map(d=>({time:d.date,position:'aboveBar',shape:'arrowDown',color:'#ffd166',text:'🔔'})))
    }catch(_){}
    return()=>{ try{ if(serie) chart.removeSeries(serie) }catch(_){} }
  },[marcasAlerta,data,chartReadyTick])

  // ── Órdenes pendientes: LÍNEAS DE PRECIO discontinuas que cruzan todo el gráfico (createPriceLine,
  //    mismo patrón que las alarmas). Entrada naranja + stop rojo. createPriceLine NO distorsiona el
  //    autoescalado del eje. Guard por símbolo (defensa en profundidad: no dibuja la orden ajena).
  //    Deps incluyen `data` porque candlesRef se RECREA al cambiar data (efecto principal); sin él
  //    las price lines quedarían colgadas de la serie destruida tras un refresh del mismo símbolo. ──
  useEffect(()=>{
    const candles=candlesRef.current
    // Limpiar price lines previas SIEMPRE (aunque no haya órdenes)
    pendingPriceLinesRef.current.forEach(pl=>{try{candles&&candles.removePriceLine(pl)}catch(_){}})
    pendingPriceLinesRef.current=[]
    if(!candles) return
    // Con el panel Risk abierto, la vía riskLevels ya dibuja estos MISMOS tres niveles (sólidas, en
    // vivo desde riskCalc): dibujar además las persistentes duplicaría la información. Se sale
    // DESPUÉS de la limpieza de arriba, así que las que hubiera ya pintadas se retiran, no quedan
    // huérfanas. No se usa `riskLevels!=null` como señal porque también es null con el panel abierto
    // y los tres campos vacíos (tras ✕ o Escape), y ahí reaparecerían.
    if(riskPanelOpen) return
    const _symUp=(simbolo||'').toUpperCase()
    ;(pendingOrders||[]).filter(o=>(o.symbol||'').toUpperCase()===_symUp).forEach(o=>{
      const entry=parseFloat(o.entry_price), stop=parseFloat(o.stop_price), tp=parseFloat(o.tp_price)
      const line=(price,color,title)=>{
        if(price==null||isNaN(price)) return
        try{ pendingPriceLinesRef.current.push(candles.createPriceLine({price,color,lineWidth:2,lineStyle:3,axisLabelVisible:true})) }catch(_){}
      }
      line(entry,'#8b5a2b','Entrada')   // entrada — marrón tierra, discontinua
      line(stop, '#e53935','Stop')      // stop — rojo, discontinua
      // TP — verde, discontinua. Mismo verde que la línea de edición en vivo de riskLevels, para que
      // se reconozca como el mismo nivel. tp_price es opcional: sin él, parseFloat da NaN y `line`
      // retorna sin dibujar. Antes no se leía, así que el objetivo solo existía con el panel abierto.
      line(tp,   '#00e5a0','Objetivo')
    })
    return()=>{
      pendingPriceLinesRef.current.forEach(pl=>{try{candles&&candles.removePriceLine(pl)}catch(_){}})
      pendingPriceLinesRef.current=[]
    }
  },[pendingOrders,simbolo,data,chartReadyTick,riskPanelOpen])

  // ── Entradas reales (posiciones abiertas): LÍNEA DE PRECIO SÓLIDA amarilla que cruza todo el gráfico
  //    (createPriceLine, mismo patrón A.6 que las pendientes). Se dibuja en efecto propio — NO one-shot
  //    dentro del .then() — para redibujar sobre el candlesRef fresco tras la recreación async del chart
  //    (chartReadyTick) y cuando tlOpenTrades llega tarde. Guard por símbolo (defensa en profundidad). ──
  useEffect(()=>{
    const candles=candlesRef.current
    // Limpiar price lines previas SIEMPRE (aunque no haya posiciones)
    openTradeLinesRef.current.forEach(pl=>{try{candles&&candles.removePriceLine(pl)}catch(_){}})
    openTradeLinesRef.current=[]
    if(!candles) return
    const _symUp=(simbolo||'').toUpperCase()
    ;(tlOpenTrades||[]).filter(t=>(t.symbol||'').toUpperCase()===_symUp).forEach(t=>{
      const px=parseFloat(t.entry_price)
      if(!px||isNaN(px)) return
      try{ openTradeLinesRef.current.push(candles.createPriceLine({price:px,color:'#ffe500',lineWidth:2,lineStyle:0,axisLabelVisible:true,title:''})) }catch(_){}
    })
    return()=>{
      openTradeLinesRef.current.forEach(pl=>{try{candles&&candles.removePriceLine(pl)}catch(_){}})
      openTradeLinesRef.current=[]
    }
  },[tlOpenTrades,simbolo,data,chartReadyTick])

  // ── Risk levels: price lines + labels + bands (update-in-place to avoid flicker) ──
  useEffect(()=>{
    const chart   = chartRef.current
    const candles = candlesRef.current
    if (!chart || !candles) return

    // Chart recreado (nonce nuevo): las price lines y la serie dummy de la banda pertenecían al
    // chart destruido por el import() async. Se SUELTAN las referencias —sin intentar removerlas,
    // porque el objeto que las contenía ya no existe— para que abajo se reconstruyan sobre las
    // velas nuevas. Sin esto, upsertLine haría applyOptions sobre una línea huérfana (que puede no
    // lanzar, así que el catch no la nulificaría) y la guarda de la banda seguiría creyendo que
    // existe: el resultado era que las líneas de edición desaparecían y no volvían.
    // Los dos efectos hermanos resuelven lo mismo limpiando su array en cada pasada; aquí no vale,
    // porque este efecto corre en CADA render (riskLevels es un objeto nuevo) y actualiza in-place
    // para no parpadear. De ahí que el reseteo se acote al cambio de nonce.
    if (riskTickRef.current !== chartReadyTick) {
      riskTickRef.current = chartReadyTick
      riskLinesRef.current = [null,null,null]
      riskBandSeriesRef.current = null
    }

    const cleanup = () => {
      riskLinesRef.current.forEach((pl,i)=>{ if(pl){ try{candles.removePriceLine(pl)}catch(_){}; riskLinesRef.current[i]=null } })
      if(riskBandSeriesRef.current){ try{chart.removeSeries(riskBandSeriesRef.current)}catch(_){}; riskBandSeriesRef.current=null }
      Object.assign(riskConfigRef.current,{entry:null,stop:null,tp:null,shares:0,tradeRiskEur:0,rrRatio:0})
    }

    if (!riskLevels?.entry && !riskLevels?.stop && !riskLevels?.tp) { cleanup(); return }

    const { entry=null, stop=null, tp=null, shares=0, tradeRiskEur=0, rrRatio=0 } = riskLevels
    Object.assign(riskConfigRef.current, { entry, stop, tp, shares, tradeRiskEur, rrRatio })

    // Update or create a price line (update-in-place avoids flicker)
    const upsertLine = (idx, price, color, title) => {
      if (!price) {
        if (riskLinesRef.current[idx]) { try{candles.removePriceLine(riskLinesRef.current[idx])}catch(_){}; riskLinesRef.current[idx]=null }
        return
      }
      if (riskLinesRef.current[idx]) {
        try { riskLinesRef.current[idx].applyOptions({ price, title }); return } catch(_) { riskLinesRef.current[idx]=null }
      }
      try {
        riskLinesRef.current[idx]=candles.createPriceLine({price,color,lineWidth:2,lineStyle:0,axisLabelVisible:true,title})
      } catch(_) {}
    }
    // Sin texto en `title`: lightweight-charts lo pinta DENTRO del panel, pegado al borde derecho
    // pero sobre las velas — era el "Entrada: 294.30" que seguía tapando el gráfico tras retirar
    // las cajas del primitivo. El valor sigue viéndose en la caja de color del eje derecho, que
    // depende de axisLabelVisible:true y es independiente. Mismo criterio que la línea de entradas
    // reales (title:'') y que las pendientes, que directamente no lo pasan.
    upsertLine(0, entry,  '#00d4ff', '')
    upsertLine(1, stop,   '#ff4d6d', '')
    upsertLine(2, tp,     '#00e5a0', '')

    // Create primitive once (it reads from riskConfigRef which we mutate in place)
    if (!riskBandSeriesRef.current && data?.length && entry) {
      const fd=data[0].date, ld=data[data.length-1].date
      try {
        const dummy=chart.addLineSeries({lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,visible:false,color:'transparent'})
        dummy.setData([{time:fd,value:entry},{time:ld,value:entry}])
        dummy.attachPrimitive(createRiskPrimitive(riskConfigRef))
        riskBandSeriesRef.current=dummy
      } catch(_) {}
    }
  // eslint-disable-next-line
  },[riskLevels, riskLineActive, data, chartReadyTick])

  // ── Risk drag: mousedown near a line → drag to update prices ──
  useEffect(()=>{
    const container = containerRef.current
    if (!container) return
    let dragging = null // 'entry'|'stop'|'tp'|null

    const snap = (rawPrice, e, x) => {
      if (!e.ctrlKey || !data?.length || !chartRef.current) return rawPrice
      try {
        const time = chartRef.current.timeScale().coordinateToTime(x)
        if (!time) return rawPrice
        const bar = data.find(d=>d.date===time)
        if (!bar) return rawPrice
        const ohlc = [bar.open, bar.high, bar.low, bar.close]
        return ohlc.reduce((a,b)=>Math.abs(b-rawPrice)<Math.abs(a-rawPrice)?b:a)
      } catch(_) { return rawPrice }
    }

    const onDown = (e) => {
      const cfg = riskConfigRef.current
      if (!cfg?.entry) return
      const rect = container.getBoundingClientRect()
      const y = e.clientY - rect.top
      const THRESH = 8
      const candles = candlesRef.current
      if (!candles) return
      for (const [type, price] of [['entry',cfg.entry],['stop',cfg.stop],['tp',cfg.tp]]) {
        if (!price) continue
        const lineY = candles.priceToCoordinate(price)
        if (lineY!=null && Math.abs(y-lineY)<=THRESH) {
          dragging = type
          e.preventDefault()
          e.stopPropagation()
          container.style.cursor = 'ns-resize'
          break
        }
      }
    }

    const onMove = (e) => {
      if (!dragging) return
      const candles = candlesRef.current
      if (!candles) return
      const rect = container.getBoundingClientRect()
      const y = e.clientY - rect.top
      const x = e.clientX - rect.left
      let price = candles.coordinateToPrice(y)
      if (price==null) return
      price = snap(price, e, x)
      price = parseFloat(price.toFixed(4))

      // Validate: stop must be below entry, tp above
      const cfg = riskConfigRef.current
      if (dragging==='stop'  && cfg.entry && price>=cfg.entry) return
      if (dragging==='tp'    && cfg.entry && price<=cfg.entry) return

      // Update config ref (read by primitive on next repaint)
      riskConfigRef.current[dragging] = price
      // Update price line directly (triggers LWC repaint which redraws primitive)
      const lineIdx = {entry:0,stop:1,tp:2}
      // Solo el precio: reaplicar `title` aquí devolvía el texto sobre las velas en cuanto se
      // arrastraba una línea, aunque se hubiera creado sin él.
      const pl = riskLinesRef.current[lineIdx[dragging]]
      if (pl) try { pl.applyOptions({price}) } catch(_) {}
      // Sync to form (real-time update)
      onRiskLevelChangeRef.current?.(dragging, price)
    }

    const onUp = () => {
      if (dragging) {
        const field = dragging
        dragging=null; container.style.cursor=''
        // Al SOLTAR se devuelve el foco al campo del panel, para poder afinar el precio con las
        // flechas sin volver al ratón. Cubre los dos gestos sin distinguirlos: `dragging` se activa
        // en el mousedown cercano a la línea y se limpia aquí, así que un arrastre real y un clic
        // simple sobre la línea pasan ambos por este punto — y nunca al empezar, para no interferir
        // mientras se arrastra. Un clic lejos de toda línea no llega a poner `dragging`.
        onRiskLineFocusRef.current?.(field)
      }
    }

    container.addEventListener('mousedown', onDown, true)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      container.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  // eslint-disable-next-line
  }, [data])

  // ── §229: líneas del Replay (lib/replay/borrador.js lineasDe): borrador, órdenes vivas y posición; se arrastran ──
  // Prop opcional: sin lineasReplay no se crea nada. Cada línea se actualiza en su sitio por id (sin parpadeo); al rehacerse el gráfico
  // (chartReadyTick) se sueltan las referencias, como en las de riesgo. Al arrastrar: onLineaReplay(id, precio, false) en cada movimiento
  // y onLineaReplay(id, precio, true) al soltar.
  const margenDerechaRef=useRef(margenDerecha); margenDerechaRef.current=margenDerecha
  const onAnchoReplayRef=useRef(onAnchoReplay); onAnchoReplayRef.current=onAnchoReplay
  const lineasReplayRef=useRef(new Map()), lineasReplayTick=useRef(chartReadyTick), datosLineasReplay=useRef([]), onLineaReplayRef=useRef(onLineaReplay)
  useEffect(()=>{ onLineaReplayRef.current=onLineaReplay },[onLineaReplay])
  useEffect(()=>{
    const candles=candlesRef.current
    if(!candles) return
    if(lineasReplayTick.current!==chartReadyTick){ lineasReplayTick.current=chartReadyTick; lineasReplayRef.current=new Map() }
    const m=lineasReplayRef.current, lista=Array.isArray(lineasReplay)?lineasReplay:[]
    datosLineasReplay.current=lineasFijas?[]:lista   // §427: las de «Para hoy» solo se ven: ni se arrastran ni se eligen
    const vistos=new Set()
    for(const l of lista){
      vistos.add(l.id)
      // §236: con las cajas del Replay, la línea solo deja su precio en el eje (la línea, la zona y el texto los dibuja la caja).
      const op={price:l.precio,color:l.color,lineWidth:l.grosor||1,lineStyle:l.estilo||0,axisLabelVisible:true,title:l.soloEje?'':(l.texto||''),lineVisible:!l.soloEje}
      const pl=m.get(l.id)
      if(pl){ try{ pl.applyOptions(op); continue }catch(_){ m.delete(l.id) } }
      try{ m.set(l.id,candles.createPriceLine(op)) }catch(_){}
    }
    for(const [id,pl] of [...m]) if(!vistos.has(id)){ try{candles.removePriceLine(pl)}catch(_){}; m.delete(id) }
  },[lineasReplay,lineasFijas,data,chartReadyTick])
  useEffect(()=>{
    const container=containerRef.current
    if(!container) return
    let arr=null
    const cerca=(e)=>{
      const candles=candlesRef.current; if(!candles) return null
      const y=e.clientY-container.getBoundingClientRect().top
      let mejor=null, d0=8
      for(const l of datosLineasReplay.current){ if(!l.arrastrable) continue; const ly=candles.priceToCoordinate(l.precio); if(ly!=null&&Math.abs(ly-y)<=d0){ d0=Math.abs(ly-y); mejor=l } }
      return mejor
    }
    const precioDe=(e)=>{ const candles=candlesRef.current; if(!candles) return null; const p=candles.coordinateToPrice(e.clientY-container.getBoundingClientRect().top); return p==null?null:(Math.abs(p)<1?Math.round(p*1e4)/1e4:Math.round(p*100)/100) }
    // §234: un clic fuera de las líneas avisa con id null (la línea elegida deja de estarlo).
    const onDown=(e)=>{ if(e.button!==0) return; const l=cerca(e); if(!l){ if(datosLineasReplay.current.length) onLineaReplayRef.current?.(null,null,true); return } arr={id:l.id,precio:l.precio}; e.preventDefault(); e.stopPropagation(); container.style.cursor='ns-resize' }
    const onMove=(e)=>{
      if(!arr){ if(datosLineasReplay.current.length&&!e.buttons) container.style.cursor=cerca(e)?'ns-resize':''; return }
      const p=precioDe(e); if(p==null||!(p>0)) return
      arr.precio=p
      const pl=lineasReplayRef.current.get(arr.id); if(pl) try{ pl.applyOptions({price:p}) }catch(_){}
      onLineaReplayRef.current?.(arr.id,p,false)
    }
    const onUp=()=>{ if(!arr) return; const a=arr; arr=null; container.style.cursor=''; onLineaReplayRef.current?.(a.id,a.precio,true) }
    container.addEventListener('mousedown',onDown,true)
    window.addEventListener('mousemove',onMove)
    window.addEventListener('mouseup',onUp)
    return ()=>{ container.removeEventListener('mousedown',onDown,true); window.removeEventListener('mousemove',onMove); window.removeEventListener('mouseup',onUp) }
  },[data])   // con data, como el arrastre de las de riesgo: al montar puede no haber contenedor todavía

  // ── §236: CAJAS del Replay (lib/replay/borrador.js cajasDe), como «Posición larga / corta» de los dibujos ──
  // Se redibujan en cada fotograma solo si cambia algo (zoom, desplazamiento, precio de una línea que se arrastra). Prop opcional: sin
  // cajasReplay no hay capa ni bucle.
  const cajasSvgRef=useRef(null), cajasReplayRef=useRef(cajasReplay); cajasReplayRef.current=cajasReplay
  useEffect(()=>{
    if(!cajasReplay) return
    let vivo=true, firma='', raf=0, reloj=0
    const NS='http://www.w3.org/2000/svg'
    // Cada fotograma (mientras se ve la página) y, por si el navegador no da fotogramas (pestaña en segundo plano), cada 250 ms.
    const paso=()=>{ if(!vivo) return; raf=requestAnimationFrame(paso); dibuja() }
    const dibuja=()=>{ if(!vivo) return
      const svg=cajasSvgRef.current, chart=chartRef.current, cs=candlesRef.current, cajas=cajasReplayRef.current||[]
      if(!svg||!chart||!cs||!data?.length) return
      const ts=chart.timeScale(), m=margenDerechaRef.current>=1?margenDerechaRef.current:0
      const lineas=lineasReplayRef.current, datos=new Map((datosLineasReplay.current||[]).map(l=>[l.id,l]))
      const precio=(id,def)=>{ const pl=id&&lineas.get(id); if(pl){ try{ return pl.options().price }catch(_){} } return def }
      // El hueco de la derecha no tiene velas: su final se calcula con el ancho de una vela (la última y la anterior).
      const ult=data.length-1, xu=ts.logicalToCoordinate(ult), xa=ult>0?ts.logicalToCoordinate(ult-1):null
      const xFin=xu==null?null:xu+(xa==null?6:xu-xa)*(m+0.5)
      // La vela de cada fecha por su POSICIÓN (la última vela con esa fecha o antes): no depende de cómo guarde las fechas el gráfico.
      const ix=(f)=>{ let lo=0,hi=data.length-1,r=-1; while(lo<=hi){ const k=(lo+hi)>>1; if(data[k].date<=f){ r=k; lo=k+1 } else hi=k-1 } return r }
      const items=[]
      for(const c of cajas){
        const i1=ix(c.desde), i2=c.hasta?ix(c.hasta):null
        if(i1<0) continue
        const x1=ts.logicalToCoordinate(i1), x2=c.hasta?ts.logicalToCoordinate(i2):xFin
        if(x1==null||x2==null) continue
        const e=precio(c.lineas.entrada,c.entrada), k=c.tipo==='viva'&&c.lineas.entrada&&c.entrada>0?e/c.entrada:1   // §478: al arrastrar la entrada de una orden, su stop y su objetivo van con ella
        const sp=precio(c.lineas.stop,c.stop), op=precio(c.lineas.objetivo,c.objetivo), s=sp==null?sp:sp*k, o=op==null?op:op*k
        const y=p=>p==null?null:cs.priceToCoordinate(p)
        items.push({c,x1:Math.min(x1,x2),x2:Math.max(x1,x2)+(c.hasta?0:0),ye:y(e),ys:y(s),yo:y(o)})
      }
      const f=items.map(i=>[i.c.id,i.c.tipo,Math.round(i.x1),Math.round(i.x2),Math.round(i.ye),Math.round(i.ys??-1),Math.round(i.yo??-1),i.c.textos.entrada,i.c.textos.stop,i.c.textos.objetivo,datos.get(i.c.lineas.entrada)?.grosor,datos.get(i.c.lineas.stop)?.grosor,datos.get(i.c.lineas.objetivo)?.grosor].join(',')).join('|')
      if(f===firma) return
      firma=f
      while(svg.firstChild) svg.removeChild(svg.firstChild)
      const el=(tag,at)=>{ const n=document.createElementNS(NS,tag); for(const k in at) n.setAttribute(k,at[k]); svg.appendChild(n); return n }
      for(const {c,x1,x2,ye,ys,yo} of items){
        if(ye==null) continue
        const cerrada=c.tipo==='cerrada', a=cerrada?0.07:c.tipo==='viva'?0.10:0.16, w=Math.max(1,x2-x1)
        if(ys!=null) el('rect',{x:x1,y:Math.min(ye,ys),width:w,height:Math.abs(ys-ye),fill:`rgba(248,81,73,${a})`})
        if(yo!=null) el('rect',{x:x1,y:Math.min(ye,yo),width:w,height:Math.abs(yo-ye),fill:`rgba(63,185,80,${a})`})
        const linea=(yy,col,id,op)=>{ if(yy==null) return; const sel=(datos.get(id)?.grosor||1)>=3; el('line',{x1,x2,y1:yy,y2:yy,stroke:col,'stroke-width':1,'shape-rendering':'crispEdges',opacity:sel?op:op*0.75}) }   // §482: 1 píxel siempre; la elegida, con «▸» y su texto en negrita
        const oc=cerrada?0.35:1
        if(!cerrada) linea(ye,c.tipo==='posicion'?'#f3f3f5':'#58a6ff',c.lineas.entrada,oc)
        linea(ys,'#f85149',c.lineas.stop,oc)
        linea(yo,'#3fb950',c.lineas.objetivo,oc)
        if(cerrada) continue
        const texto=(yy,t,col,id,abajo)=>{ if(yy==null||!t) return; const sel=(datos.get(id)?.grosor||1)>=3
          const n=el('text',{x:x2-4,y:abajo?yy+12:yy-4,'text-anchor':'end','font-size':11,'font-family':'system-ui, "Segoe UI", sans-serif',fill:col,'font-weight':sel?700:500})
          n.textContent=(sel?'▸ ':'')+t }   // §237: sin flechas (ocupaban sitio); la elegida, con «▸» y más gruesa
        const arribaO=yo!=null&&yo<ye
        texto(ye,c.textos.entrada,c.tipo==='posicion'?'#f3f3f5':'#58a6ff',c.lineas.entrada,arribaO)
        texto(ys,c.textos.stop,'#f85149',c.lineas.stop,ys!=null&&ys>ye)
        texto(yo,c.textos.objetivo,'#3fb950',c.lineas.objetivo,yo!=null&&yo>ye)
      }
    }
    raf=requestAnimationFrame(paso); reloj=setInterval(dibuja,250); dibuja()
    return ()=>{ vivo=false; cancelAnimationFrame(raf); clearInterval(reloj); const svg=cajasSvgRef.current; if(svg) while(svg.firstChild) svg.removeChild(svg.firstChild) }
  },[!!cajasReplay,data,chartReadyTick])   // eslint-disable-line

  const activeIndType = definition ? getActiveIndicator(definition) : null
  // hasMacdBars / hasRsiBars / hasVolumeBars: ELIMINADAS. Eran una segunda copia de las condiciones de
  // aparición, la del render, frente a la del efecto. Ahora las dos salen de panel.hayDatos, que es lo
  // que hace imposible que un div aparezca sin su chart o al revés.
  // Con `dibujar`, una fila: la barra lateral de los dibujos a la izquierda y el gráfico de siempre a la derecha. Sin ella, el gráfico tal cual.
  const envuelve=(el)=>!dibujar?el:(
    <div style={{display:'flex',...(fillHeight?{flex:1,minHeight:0}:{})}}>
      <div ref={barraDibujosRef} style={{flexShrink:0,display:'flex'}}/>
      <div style={{flex:1,minWidth:0,display:'flex',flexDirection:'column'}}>{el}</div>
    </div>
  )
  return envuelve(
    <div style={{display:'flex',flexDirection:'column',...(fillHeight?{flex:1,minHeight:0}:{})}}>
    <div ref={wrapRef} style={{position:'relative',...(fillHeight?{flex:1,minHeight:0}:{})}} data-mini={mini?(ruedaActiva?'rueda':'quieto'):undefined}
      onMouseDown={()=>{ if(!ruedaRef.current) ponRueda(true) }} onMouseLeave={()=>{ if(ruedaRef.current) ponRueda(false) }}>
      <div ref={legendRef} style={{position:'absolute',top:8+(externalLegendRef?0:dibujarArriba),left:8,zIndex:12,fontFamily:MONO,fontSize:12,color:'#7a9bc0',background:'rgba(8,12,20,0.82)',padding:'4px 10px',borderRadius:4,pointerEvents:'none',whiteSpace:'nowrap',display:'none'}} data-cifras-vela=""/>
      {ruedaActiva&&<span data-rueda-mini="" style={{position:'absolute',left:6,bottom:30,zIndex:6,pointerEvents:'none',fontSize:10,padding:'1px 5px',borderRadius:4,background:'rgba(0,229,160,0.15)',color:'#00e5a0',border:'1px solid #1a2d45'}}>rueda: acercar</span>}
      {/* ── Lista de indicadores del usuario, al estilo de TradingView ──────────────
          Va DEBAJO de la leyenda de OHLC, que ocupa la esquina de arriba del todo. Solo se monta si
          quien usa el componente pasa onIndicadores: sin ese callback no hay nada que configurar y el
          gráfico queda exactamente como estaba, sin un píxel de diferencia.
          fontSize 10: el mismo de las filas de la estrategia, que van más abajo. Antes iban a 11 y las
          dos listas no se leían como una sola cosa. */}
      {onIndicadores&&!mini&&(
        <div style={{position:'absolute',top:38+(externalLegendRef?0:dibujarArriba),left:8,zIndex:11,fontFamily:MONO,fontSize:10,
          display:'flex',flexDirection:'column',gap:2,alignItems:'flex-start',userSelect:'none'}}>
          {/* Se filtra lo que no sea un indicador reconocible ANTES de pintar: una entrada corrupta en
              localStorage —un null, un tipo que ya no existe— no puede tumbar el gráfico entero. El
              camino del cálculo ya lo hacía; este no, y la prueba de montaje lo destapó. */}
          {indicadoresUsuario.filter(ind=>ind&&CATALOGO_INDICADORES[ind.tipo]).map((ind,i)=>{
            const visible=ind.visible!==false
            const encima=indHover===ind.id
            return (
              <div key={ind.id||i}
                onMouseEnter={()=>setIndHover(ind.id)} onMouseLeave={()=>setIndHover(null)}
                style={{display:'flex',alignItems:'center',gap:6,padding:'2px 8px',borderRadius:4,
                  background:encima?'rgba(8,12,20,0.94)':'rgba(8,12,20,0.82)',
                  border:`1px solid ${encima?'#1e3a52':'transparent'}`,
                  color:visible?'#c8dff5':'#4a6a88',cursor:'default',whiteSpace:'nowrap'}}>
                <span style={{width:7,height:7,borderRadius:'50%',flexShrink:0,
                  background:visible?ind.color:'transparent',border:`1px solid ${ind.color}`,
                  opacity:visible?1:0.45}}/>
                {/* EL TEXTO ES EL INTERRUPTOR. Un clic muestra u oculta; un doble clic configura.
                    Y son dos gestos sobre el MISMO elemento, así que el clic no puede actuar de
                    inmediato: el navegador dispara dos `click` antes del `dblclick`, y el indicador
                    acabaría igual que empezó pero habiendo parpadeado dos veces. Se retrasa 220 ms —por
                    debajo del umbral habitual de doble clic de los sistemas— y el `dblclick` cancela el
                    temporizador pendiente. El temporizador se guarda en un ref, no en estado, porque
                    cambiarlo no tiene que redibujar nada. */}
                <span onClick={()=>{
                    clearTimeout(indClicRef.current)
                    indClicRef.current=setTimeout(()=>{
                      onIndicadores(indicadoresUsuario.map(x=>x.id===ind.id?{...x,visible:!visible}:x))
                    },220)
                  }}
                  onDoubleClick={()=>{ clearTimeout(indClicRef.current); onConfigurarIndicador?.(ind) }}
                  title={(visible?'Ocultar':'Mostrar')+' · doble clic para configurar'}
                  style={{opacity:visible?1:0.55,cursor:'pointer'}}>{rotuloIndicador(ind)}</span>
                {duplicados.ocultos.has(ind.id)&&(
                  <span title="La estrategia ya lo dibuja con los mismos parámetros: el tuyo se oculta en este gráfico, sin quitarlo de tu lista"
                    style={{color:'#5a7a95',fontSize:9}}>· {duplicados.ocultos.get(ind.id).join(', ')} lo dibuja la estrategia</span>
                )}
                {/* Los iconos ocupan sitio siempre, con visibility: si aparecieran y desaparecieran del
                    flujo, la fila cambiaría de ancho al pasar el cursor y bailaría. */}
                <span style={{display:'flex',gap:4,marginLeft:2,visibility:encima?'visible':'hidden'}}>
                  <span onClick={()=>onConfigurarIndicador?.(ind)} title="Configurar"
                    style={{cursor:'pointer',color:'#7a9bc0'}}>⚙</span>
                  <span onClick={()=>onIndicadores(indicadoresUsuario.filter(x=>x.id!==ind.id))}
                    title="Quitar" style={{cursor:'pointer',color:'#ff4d6d'}}>✕</span>
                </span>
              </div>
            )
          })}
          {/* «+ Indicador»: retirado (§212). Se añaden con el botón «📈 Indicadores» de la barra de arriba (components/VentanaIndicadores.js). */}
          {/* ── De la ESTRATEGIA, separados y sin controles ──
              Se listan para que se vea de dónde sale cada línea, pero no se configuran desde aquí: vienen
              calculados dentro de las barras y pueden estar en otro intervalo. */}
          {indicadoresDeEstrategia.length>0&&(
            <div style={{marginTop:4,display:'flex',flexDirection:'column',gap:2}}
              title="Vienen de la estrategia, calculados en el servidor. No se configuran desde aquí.">
              <div style={{padding:'1px 8px',color:'#31506e',fontSize:9,letterSpacing:'0.06em'}}>ESTRATEGIA</div>
              {/* Misma forma que las filas del usuario —punto de color y rótulo— pero sin controles y
                  apagadas, para que se vea de un golpe cuáles se pueden tocar y cuáles no. */}
              {indicadoresDeEstrategia.map(ie=>(
                <div key={ie.clave} style={{display:'flex',alignItems:'center',gap:6,padding:'2px 8px',
                  borderRadius:4,background:'rgba(8,12,20,0.72)',color:'#5a7a95',fontSize:10,whiteSpace:'nowrap'}}>
                  <span style={{width:7,height:7,borderRadius:'50%',flexShrink:0,background:ie.color,opacity:0.8}}/>
                  <span>{ie.rotulo}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div ref={containerRef} style={{minHeight:0,...(fillHeight?{height:'100%'}:{})}}/>
      {cajasReplay&&<svg ref={cajasSvgRef} data-cajas-replay="" style={{position:'absolute',top:0,left:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:4}}/>}
      <svg ref={svgRef} style={{position:'absolute',top:0,left:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:5}}/>
      {dibujar&&<DibujosGrafico chartRef={chartRef} seriesRef={candlesRef} containerRef={containerRef} wrapRef={wrapRef} barraRef={barraDibujosRef} data={data} simbolo={simbolo} arriba={dibujarArriba} onAlerta={onAlertaPrecio} arriesgoDefecto={arriesgoDefecto} sinEstrategia={sinEstrategia} onSinEstrategia={onSinEstrategia} onApuntando={onApuntando} onAlertaDibujo={onAlertaDibujo} alertasDibujo={alertasDibujo} resaltado={dibujoResaltado}/>}
      {(dibujar||cruzFina)&&<LupaGrafico envoltorio={wrapRef} contenedor={containerRef}/>}
      {(dibujar||cruzFina)&&<CruzMarcar sigue={wrapRef} contenedor={containerRef} graficos={()=>[chartRef.current,rsiChartRef.current,macdChartRef.current,...(panelChartsRef.current||[])]} precioDe={y=>{ const p=candlesRef.current?.coordinateToPrice(y); return p==null?null:p }}/>}
      {/* §420: las alertas lejanas, como etiquetas en el borde de arriba o de abajo; pulsarla la enseña */}
      {estiloAlertas&&[true,false].map(arriba=>{ const ls=priceAlarms.filter(a=>a.lejos&&a.id!==alarmaVista&&!!a.arriba===arriba).slice(0,4); return ls.length?(
        <div key={arriba?'s':'b'} data-alertas-lejanas={arriba?'arriba':'abajo'} style={{position:'absolute',right:74,...(arriba?{top:dibujarArriba+6}:{bottom:54}),zIndex:12,display:'flex',flexDirection:'column',alignItems:'flex-end',gap:3}}>
          {ls.map(a=><button key={a.id} data-alerta-lejana={a.id} onClick={()=>{ eligeAlarma(a.id); onAlarmaElegida?.(a.id) }} title="Tienes una alerta lejos del precio: pulsa para verla (el gráfico se encoge mientras está elegida)"
            style={{background:'rgba(8,12,20,0.85)',border:`1px solid ${estiloAlertas.color||'#ffd166'}`,color:estiloAlertas.color||'#ffd166',borderRadius:4,fontFamily:MONO,fontSize:11,padding:'1px 6px',cursor:'pointer'}}>🔔 {Number(a.price_level).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})} {arriba?'↑':'↓'}</button>)}
        </div>):null })}
      <div ref={tooltipRef} style={{position:'absolute',display:'none',pointerEvents:'none',background:'rgba(8,12,20,0.96)',border:'1px solid #00e5a0',borderRadius:6,padding:'8px 12px',fontFamily:MONO,fontSize:12,color:'#e2eaf5',zIndex:15,minWidth:200,boxShadow:'0 4px 20px rgba(0,0,0,0.5)'}}/>
      {/* ── Overlay de captura de clics en modo risk ── */}
      {riskMode&&(
        <div
          onClick={e=>{
            if(!candlesRef.current||!containerRef.current) return
            const rect=containerRef.current.getBoundingClientRect()
            let price=candlesRef.current.coordinateToPrice(e.clientY-rect.top)
            if(price==null) return
            // Magnet: snap to nearest OHLC when Ctrl is held
            if(e.ctrlKey&&data?.length&&chartRef.current){
              try{
                const x=e.clientX-rect.left
                const time=chartRef.current.timeScale().coordinateToTime(x)
                const bar=time&&data.find(d=>d.date===time)
                if(bar){const ohlc=[bar.open,bar.high,bar.low,bar.close];price=ohlc.reduce((a,b)=>Math.abs(b-price)<Math.abs(a-price)?b:a)}
              }catch(_){}
            }
            if(onRiskPrice) onRiskPrice(price)
            e.stopPropagation()
          }}
          data-capa-marcar={cruzFina?'cruz':''}
          style={{position:'absolute',inset:0,zIndex:20,cursor:cruzFina?'none':'crosshair',   /* §482: en el Replay, cruz fina propia */
            display:'flex',alignItems:'flex-end',justifyContent:'center',paddingBottom:10,
            background:'transparent'}}>
          {cruzFina&&<CruzMarcar contenedor={containerRef} precioDe={y=>{ const p=candlesRef.current?.coordinateToPrice(y); return p==null?null:p }}/>}
          <div style={{fontFamily:MONO,fontSize:11,color:'#00d4ff',
            background:'rgba(8,12,20,0.88)',border:'1px solid rgba(0,212,255,0.5)',
            borderRadius:4,padding:'3px 12px',pointerEvents:'none',
            boxShadow:'0 2px 8px rgba(0,0,0,0.5)'}}>
            {textoCaptura||(riskMode==='capture_entry'?'▶ Clic en el gráfico para definir la Entrada':riskMode==='capture_stop'?'▶ Clic en el gráfico para definir el Stop':'▶ Clic en el gráfico para definir el TP')}
          </div>
        </div>
      )}
    </div>
    {/* ── Paneles de indicadores secundarios ── */}
    {/* En bucle sobre PANELES_INDICADORES, la MISMA lista que usa el efecto para crear los charts: así
        no puede haber un div sin chart ni un chart sin div. Cada panel decide si se monta condicional o
        se monta siempre y se oculta con display:none, que es la diferencia que ya tenía el volumen. */}
    {planPaneles(PANELES_INDICADORES,data,activeIndType,planGrafico,indicadoresCalculados).map(pp=>{
      // Panel propio de la estrategia (`grafico`): caja con su div y su rótulo, como el del RSI.
      if(!pp.base) return (
        <div key={'g:'+pp.id} style={{position:'relative',width:'100%',background:'#080c14',borderTop:'1px solid #1a2d45'}}>
          <div ref={el=>{divsDeclaradosRef.current[pp.id]=el}} style={{width:'100%',height:altoPanelDe(altosPanel,pp.id)}}/>
          {asaPanel(pp.id)}
          <span style={{position:'absolute',top:4,left:8,fontFamily:MONO,fontSize:9,color:'#7a9bc0',pointerEvents:'none',zIndex:10,letterSpacing:'0.06em',userSelect:'none'}}>{pp.etiqueta}</span>
        </div>
      )
      const panel=pp.base
      // Mismo criterio que el motor del efecto, y del mismo plan: estrategia (de siempre o declarada) O
      // usuario. Si divergieran, habría un panel sin div donde dibujarse, o un div vacío.
      const hay=pp.hay
      const extra=panel.divExtra?.(activeIndType)||false
      if(panel.montaje==='condicional'&&!hay&&!extra) return null
      // Con datos, el alto recordado de ese tipo de panel (o el de por defecto). El caso sin datos es el de las
      // ramas inalcanzables de `divExtra`, que se queda como estaba.
      const alto=hay?altoPanelDe(altosPanel,panel.id):(panel.altoDiv?panel.altoDiv(activeIndType,hay):panel.alto)
      // `display` va PRIMERO, como estaba: el orden de las propiedades no cambia lo que se ve, pero así
      // el HTML sale carácter por carácter igual que antes y la comprobación de equivalencia puede
      // compararlo sin excepciones que haya que explicar.
      const estiloCaja={...(panel.montaje==='siempre'?{display:hay?'block':'none'}:{}),
        position:'relative',width:'100%',background:'#080c14',borderTop:'1px solid #1a2d45'}
      // SIN RÓTULO, SIN ENVOLTORIO. El panel del MACD era un div a secas, sin caja alrededor, y así se
      // queda: el envoltorio solo existe para poder colocar el rótulo en posición absoluta encima. Meter
      // uno donde no hacía falta cambiaría el DOM sin cambiar nada de lo que se ve, y este fichero acaba
      // de costar una caída en producción: cuanto menos se mueva, mejor.
      // Ahora SÍ lleva envoltorio: el asa para cambiar el alto se coloca encima en posición absoluta, igual
      // que el rótulo en los demás. El chart sigue naciendo en el mismo div, con el mismo alto.
      if(!panel.etiqueta) return (
        <div key={panel.id} style={estiloCaja}>
          <div ref={divDePanel[panel.id]} style={{width:'100%',height:alto}}/>
          {hay&&asaPanel(panel.id)}
        </div>
      )
      return (
        <div key={panel.id} style={estiloCaja}>
          <div ref={divDePanel[panel.id]} style={{width:'100%',height:alto}}/>
          <span style={{position:'absolute',top:4,left:8,fontFamily:MONO,fontSize:9,color:'#7a9bc0',pointerEvents:'none',zIndex:10,letterSpacing:'0.06em',userSelect:'none'}}>{panel.etiqueta}</span>
          {hay&&asaPanel(panel.id)}
        </div>
      )
    })}
    </div>
  )
}
