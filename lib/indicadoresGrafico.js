// lib/indicadoresGrafico.js — QUÉ INDICADORES USA una estrategia (o unas filas del catálogo) y cómo se dibujan, en el formato `grafico`
// que entiende CandleChart (lib/graficoPaneles.js planDeclarado): series sobre el precio y un panel propio por oscilador (docs/builder.md
// §293). Una sola pieza para todos los gráficos que enseñan una estrategia o una condición (de momento, el Replay). Puro.
//
// De dónde sale cada cosa (nada nuevo: se juntan las dos piezas que ya había):
//   · sobre el precio, las series que declara el intérprete (lib/editor/interprete.js): medias, nivel de ruptura, mínimo de N velas de los
//     stops, swings y SuperTrend;
//   · lo que el intérprete no declara y sí dibuja el paso 1 (lib/builder/senales.js indicadoresDe): las bandas de Bollinger, el máximo y el
//     mínimo de N velas de las condiciones, y los OSCILADORES (RSI, MACD con su histograma, cambio en %, ATR en %), cada uno en su panel con
//     su nivel (la raya del 30 del RSI, el 0 del MACD…).
// Los valores van por POSICIÓN, uno por vela de `bars` (las mismas velas que recibe el gráfico).
import { interpreta } from './editor/interprete'
import { indicadoresDe, lineasBajistasDe, lineasDeCanal, CANALES_NUEVOS } from './builder/senales'
import { bollinger, maximoPrevio, minimoPrevio, maximoHasta, rsi, rsiMedia, macd, impulseMacd, atr, precios, media, lineaBajista, mediaVolumenPrevia, volatilidadAnualizada } from './condiciones/indicadores'

const COLORES = ['#f2cc60', '#79c0ff', '#ff9bce', '#7ee787', '#d2a8ff', '#ffa657']
export const COLORES_OSC = { rsi: '#bc8cff', macd: '#58a6ff', senal: '#f0883e', histograma: '#8b949e', roc: '#79c0ff', atr: '#e3b341', volatilidad: '#d2a8ff', fuerza: '#7ee787', volumen: '#5b6b80', volumenSi: '#f2cc60', listón: '#ff9bce' }
const fmt = (x) => String(x).replace('.', ',')

// Una definición mínima con unas filas del catálogo en «Compro cuando…» (para sacar sus indicadores con el mismo motor).
export function defDeFilas(filas) {
  const ss = (filas || []).map(f => f?.si).filter(Boolean)
  if (!ss.length) return null
  return { tipo: 'editor', formato: 1, motor: 1, nombre: '', parametros: { version: 1, lista: [], restricciones: [] },
    entrada: { senal: ss.length === 1 ? ss[0] : { c: 'Y', de: ss }, orden: { tipo: 'apertura' } }, stops: [], salidas: [] }
}

// Los osciladores como series de su panel ({ clave, nombre, panel, tipo, color, valores, niveles }).
export function seriesOsciladores(osciladores, bars) {
  const c = precios(bars, 'close'), out = []
  // §486: un nivel por cada regla que mira el indicador, el de la compra en verde y el de la venta en naranja.
  const niveles = (o, u = '') => (o.niveles || [{ valor: o.nivel }]).filter(n => Number.isFinite(n.valor)).map(n => ({ valor: n.valor, texto: fmt(n.valor) + u, ...((o.niveles || []).length > 1 ? { color: n.uso === 'venta' ? '#f0883e' : '#3fb950' } : {}) }))
  for (const o of osciladores || []) {
    if (o.tipo === 'volumen') {
      const v = precios(bars, 'volume'), m = mediaVolumenPrevia(bars, o.n), panel = `ind:volumen${o.n}`, k = o.niveles[0].valor
      const cumple = v.map((x, t) => x != null && m[t] != null && (o.lado === 'debajo' ? x < k * m[t] : x > k * m[t]))
      out.push({ clave: `ind_volumen${o.n}`, nombre: 'Volumen', panel, tipo: 'histograma', color: COLORES_OSC.volumen, valores: v, colores: cumple.map(x => x ? COLORES_OSC.volumenSi : COLORES_OSC.volumen) })
      out.push({ clave: `ind_volumenM${o.n}`, nombre: `su media de ${o.n}`, panel, tipo: 'linea', color: COLORES_OSC.macd, valores: m })
      for (const y of o.niveles) if (y.valor !== 1) out.push({ clave: `ind_volumenL${o.n}_${y.valor}`, nombre: `${fmt(y.valor)} veces su media`, panel, tipo: 'linea', color: COLORES_OSC.listón, valores: m.map(x => x == null ? null : x * y.valor) })
      continue
    }
    if (o.tipo === 'volatilidad') { out.push({ clave: `ind_volat${o.periodo}`, nombre: o.nombre, panel: `ind:volat${o.periodo}`, tipo: 'linea', color: COLORES_OSC.volatilidad, valores: volatilidadAnualizada(bars, o.periodo), niveles: niveles(o, ' %') }); continue }
    if (o.tipo === 'fuerza') { const x = bars.map(b => Number.isFinite(b.rsPercentil) ? b.rsPercentil : null); if (x.some(y => y != null)) out.push({ clave: 'ind_fuerza', nombre: o.nombre, panel: 'ind:fuerza', tipo: 'linea', color: COLORES_OSC.fuerza, valores: x, niveles: niveles(o) }); continue }
    if (o.tipo === 'rsi') {
      out.push({ clave: `ind_rsi${o.periodo}`, nombre: `RSI (${o.periodo})`, panel: `ind:rsi${o.periodo}`, tipo: 'linea', color: COLORES_OSC.rsi, valores: rsi(bars, o.periodo),
        niveles: niveles(o) })
      if (o.media) out.push({ clave: `ind_rsiM${o.periodo}_${o.media}`, nombre: `RSI (${o.periodo}) · su media de ${o.media}`, panel: `ind:rsi${o.periodo}`, tipo: 'linea', color: COLORES_OSC.senal, valores: rsiMedia(bars, o.periodo, o.media) })   // §300
    } else if (o.tipo === 'macd') {
      const m = macd(bars, o.rapida, o.lenta, o.senal), panel = `ind:macd${o.rapida}_${o.lenta}_${o.senal}`, nombre = `MACD (${o.rapida}, ${o.lenta}, ${o.senal})`
      out.push({ clave: `ind_macdH${o.rapida}_${o.lenta}_${o.senal}`, nombre: `${nombre} · histograma`, panel, tipo: 'histograma', color: COLORES_OSC.histograma,
        valores: m.linea.map((x, t) => x != null && m.senal[t] != null ? x - m.senal[t] : null), niveles: [{ valor: 0, texto: '0' }] })
      out.push({ clave: `ind_macd${o.rapida}_${o.lenta}_${o.senal}`, nombre, panel, tipo: 'linea', color: COLORES_OSC.macd, valores: m.linea })
      out.push({ clave: `ind_macdS${o.rapida}_${o.lenta}_${o.senal}`, nombre: `${nombre} · señal`, panel, tipo: 'linea', color: COLORES_OSC.senal, valores: m.senal })
    } else if (o.tipo === 'impulse') {   // §443: la línea en barras y su señal
      const m = impulseMacd(bars, o.n, o.senal), panel = `ind:impulse${o.n}_${o.senal}`
      out.push({ clave: `ind_impulse${o.n}_${o.senal}`, nombre: o.nombre, panel, tipo: 'histograma', color: COLORES_OSC.macd, valores: m.linea, niveles: [{ valor: 0, texto: '0' }] })
      out.push({ clave: `ind_impulseS${o.n}_${o.senal}`, nombre: `${o.nombre} · señal`, panel, tipo: 'linea', color: COLORES_OSC.senal, valores: m.senal })
    } else if (o.tipo === 'roc') {
      out.push({ clave: `ind_roc${o.n}`, nombre: o.nombre, panel: `ind:roc${o.n}`, tipo: 'linea', color: COLORES_OSC.roc,
        valores: c.map((x, t) => t >= o.n && x != null && c[t - o.n] != null ? (x / c[t - o.n] - 1) * 100 : null), niveles: niveles(o, ' %') })
    } else if (o.tipo === 'atr') {
      const a = atr(bars, o.periodo)
      out.push({ clave: `ind_atr${o.periodo}`, nombre: o.nombre, panel: `ind:atr${o.periodo}`, tipo: 'linea', color: COLORES_OSC.atr,
        valores: a.map((x, t) => x != null && c[t] != null ? x / c[t] * 100 : null), niveles: niveles(o, ' %') })
    }
  }
  return out
}

// Lo que se dibuja de una definición sobre estas velas: { version, series, eventos, ordenes } o null si no hay nada.
// valores: los de sus parámetros (valoresDe); referencias: las velas de otros símbolos que pida (filtro de mercado…).
export function graficoIndicadores(def, bars, valores = {}, { referencias = {} } = {}) {
  const b = (bars || []).filter(x => x && x.date)
  if (!def || !b.length) return null
  let r = null
  try { r = interpreta(def, b, valores, { referencias }) } catch (_) { r = null }
  const series = (r?.grafico?.series || []).filter(s => (s.panel || 'precio') === 'precio' && Array.isArray(r.indicators?.[s.clave]))
    .map((s, k) => ({ ...s, color: s.color || COLORES[k % COLORES.length], valores: r.indicators[s.clave] }))
  series.push(...seriesQueFaltan(def, b, valores, series))
  return series.length ? { version: 1, series, eventos: [], ordenes: [] } : null
}

// Lo que el intérprete no declara (bandas de Bollinger, máximo y mínimo de N velas, osciladores, la media de un stop y la línea de
// tendencia bajista), sin repetir lo que ya hay (`previas`: las series que ya se dibujan).
function seriesQueFaltan(def, b, valores, previas) {
  const series = [], hay = new Set(previas.map(s => s.clave)), nombres = new Set(previas.map(s => String(s.nombre || '').replace(/\s/g, '')))
  let ind = { medias: [], osciladores: [], canales: [] }
  try { ind = indicadoresDe(def, valores) } catch (_) {}
  for (const k of ind.canales) {
    if (k.tipo === 'bollinger') {
      const bb = bollinger(b, k.periodo, k.desviaciones), clave = `ind_bb${k.periodo}_${k.desviaciones}`
      series.push({ clave: `${clave}s`, nombre: `${k.nombre} · superior`, panel: 'precio', tipo: 'linea', color: k.color, valores: bb.superior })
      series.push({ clave: `${clave}i`, nombre: `${k.nombre} · inferior`, panel: 'precio', tipo: 'linea', color: k.color, valores: bb.inferior })
    } else if (CANALES_NUEVOS.includes(k.tipo)) {   // §486
      lineasDeCanal(b, k).forEach((l, j) => series.push({ clave: `ind_${k.tipo}${k.media || ''}${k.periodo || k.ventana || k.n || ''}_${k.pct}_${j}`, nombre: l.nombre, panel: 'precio', tipo: 'linea', color: l.color || k.color, ...(k.escalera ? { escalera: true } : {}), ...(l.discontinua ? { punteada: true } : {}), valores: l.valores }))
    } else if (['maxPrevio', 'minPrevio', 'maxHasta'].includes(k.tipo)) {
      // El nivel de ruptura y el mínimo de los stops ya los declara el intérprete: no se repiten.
      if (k.tipo === 'maxPrevio' && hay.has('ruptura') && def.entrada?.orden?.nivel?.velas === k.n) continue
      if (k.tipo === 'minPrevio' && hay.has(`minimo${k.n}`)) continue
      const clave = `ind_${k.tipo}${k.n}`
      if (hay.has(clave)) continue
      hay.add(clave)
      series.push({ clave, nombre: k.nombre, panel: 'precio', tipo: 'linea', color: k.color, escalera: true, ...(k.discontinua ? { punteada: true } : {}),
        valores: k.tipo === 'maxPrevio' ? maximoPrevio(b, k.n) : k.tipo === 'minPrevio' ? minimoPrevio(b, k.n) : maximoHasta(b, k.n) })
    }
  }
  // §444: las medias que faltan (p. ej. la EMA de un stop que sube al cerrar bajo ella)
  for (const m of ind.medias || []) if (!nombres.has(`${m.tipo}${m.periodo}`)) series.push({ clave: `ind_${m.tipo}${m.periodo}`, nombre: `${m.tipo}${m.periodo}`, panel: 'precio', tipo: 'linea', color: m.color, valores: media(b, m.tipo, m.periodo) })
  // §444: la línea de tendencia bajista vigente en cada vela; cada línea, un tramo (la primera vela de una nueva, en blanco, los separa)
  let lbs = []; try { lbs = lineasBajistasDe(def, valores) } catch (_) {}
  for (const u of lbs) {
    const lb = lineaBajista(b, u.L, u.R, u.N, u.invalidar), par = (t) => lb.porVela[t] ? `${lb.porVela[t].q}|${lb.porVela[t].p}` : ''
    series.push({ clave: `ind_linea${u.L}_${u.R}_${u.N}${u.invalidar ? 'i' : ''}`, nombre: 'Línea bajista', panel: 'precio', tipo: 'linea', color: '#f2cc60', tramos: true, seguidos: true, valores: b.map((_, t) => t && par(t) === par(t - 1) ? lb.valor[t] : null) })
  }
  series.push(...seriesOsciladores(ind.osciladores, b).filter(s => !hay.has(s.clave)))
  return series
}

// §444: el `grafico` del servidor (/api/datos: Watchlist, Risk Mgmt y Backtest de un valor) con los indicadores que le faltan, para que
// salgan solos al elegir la estrategia. bars: las velas CON calentamiento; iDesde y n: qué trozo es el periodo que se dibuja.
export function completaGrafico(grafico, def, bars, valores, iDesde, n) {
  if (!def || !bars?.length) return grafico
  let faltan = []
  try { faltan = seriesQueFaltan(def, bars, valores || {}, grafico?.series || []).filter(s => !(grafico?.series || []).some(x => x.clave === s.clave)) } catch (_) { return grafico }
  if (!faltan.length) return grafico
  return { ...(grafico || { version: 1, eventos: [], ordenes: [] }), series: [...(grafico?.series || []), ...faltan.map(s => ({ ...s, valores: s.valores.slice(iDesde, iDesde + n), ...(s.colores ? { colores: s.colores.slice(iDesde, iDesde + n) } : {}) }))] }
}
