// lib/replay/senales.js — «Saltar a la señal» del Replay (docs/builder.md §231; boceto bocetos/replay-simulacion.html v2). PURO.
// La señal se busca con TODAS las velas del valor, pero cada fecha solo depende de lo que se sabía al cierre de esa vela (los indicadores
// y las condiciones del catálogo miran hacia atrás; una fila semanal vale lo de la semana ya cerrada). Así, saltar a la señal deja como
// última vela la de la señal y no enseña nada de después.
//   · Condición del catálogo (filas como las de las alertas, unidas con «y además» u «o bien», §240): la vela en que PASA a cumplirse (la anterior no se cumplía).
//     Así una condición «de estado» (cierre sobre la EMA 200) da una señal por tramo, y una «de un momento» (cruce) la suya.
//   · Estrategia de tarjetas: el MISMO criterio que «Da señal de compra con…» del screener (lib/screener/senales.js): con orden al cierre
//     o a la apertura siguiente, la vela en que se cumplen la señal de compra y su filtro de mercado sin tener la operación abierta; con
//     orden en un nivel (ruptura, swing, SuperTrend, línea bajista), la vela en que compró.
import { interpreta } from '../editor/interprete'
import { valoresDe } from '../editor/definicion'
import { ORDENES_NIVEL } from '../screener/senales'
import { serieFilas } from '../planes/pesos'
import { simbolosConPasos } from '../condiciones/conPasos'
import { filasCatalogoConPasos } from './conPasosPantalla'
import { graficoIndicadores, defDeFilas } from '../indicadoresGrafico'   // §293
import { stopInicial } from '../prioridadCartera'   // §295
import { nivelesCaida, rotuloNivel } from '../nivelesCaida'   // §304

const cerradas = (velas) => (velas || []).filter(b => b && b.date && !b.enCurso)

// §240: con «o bien» (union 'O') las filas se parten en grupos ((A y B) o C: «y además» une antes que «o bien») y la señal es la vela en
// que CUALQUIER grupo pasa a cumplirse, mirando cada grupo por separado. Si se mirara la unión entera, «cierre sobre la EMA 20 o bien
// cierre bajo la EMA 20» se cumpliría siempre y daría una sola señal; así da una en cada cruce, hacia arriba y hacia abajo. Con todo
// «y además» hay un solo grupo: lo de siempre.
export function gruposFilas(filas) {
  const gs = []
  ;(filas || []).forEach((f, k) => { const { union, ...r } = f || {}; if (!k || union !== 'O') (gs[gs.length - 1] || gs[gs.push([]) - 1]).push(k ? { ...r, union: 'Y' } : r); else gs.push([r]) })
  return gs
}
export function senalesCondicion(filas, velasDe, fechas) {
  if (!Array.isArray(filas) || !filas.length || !fechas?.length) return []
  const ss = gruposFilas(filas).map(g => serieFilas(g, velasDe, fechas))
  return fechas.filter((f, i) => i > 0 && ss.some(s => s[i] === true && s[i - 1] !== true))
}

// §248: con las SALIDAS (la fecha de venta de cada operación cerrada, en sus velas). senalesEstrategia = solo las entradas, como antes.
export const senalesEstrategia = (o) => entradasYSalidasEstrategia(o).entradas
export function entradasYSalidasEstrategia({ def, params = {}, velas, referencias = {} }) {
  const bars = cerradas(velas)
  if (!bars.length) return { entradas: [], salidas: [] }
  const r = interpreta(def, bars, valoresDe(def, typeof params === 'string' ? JSON.parse(params || '{}') : params), { referencias, senalCompra: true })
  const idx = new Map(bars.map((b, k) => [b.date, k]))
  const ops = [...(r.trades || []), ...(r.openPosition ? [r.openPosition] : [])]
  const tipo = def?.entrada?.orden?.tipo
  const salidas = [...new Set((r.trades || []).map(t => t.exitDate).filter(d => d && idx.has(d)))].sort()
  // §292: sus operaciones tal cual (día y precio de compra y de venta; la abierta, sin venta), para que «Ejecutar solo» las copie.
  const operaciones = ops.filter(t => idx.has(t.entryDate) && Number(t.entryPrice) > 0)
    .map(t => ({ entrada: t.entryDate, pEntrada: Number(t.entryPrice), salida: t.exitDate && idx.has(t.exitDate) ? t.exitDate : null, pSalida: t.exitDate ? Number(t.exitPrice) : null, stop: stopInicial(t) }))
  if (ORDENES_NIVEL.includes(tipo)) return { entradas: [...new Set(ops.map(t => t.entryDate).filter(d => idx.has(d)))].sort(), salidas, operaciones }
  const s = r.senalCompra || [], alCierre = tipo === 'cierre'
  const tramos = ops.map(t => [idx.get(t.entryDate), t.exitDate ? idx.get(t.exitDate) : Infinity]).filter(([e]) => e != null)
  const dentro = (k) => tramos.some(([e, x]) => (alCierre ? e < k : e <= k) && x > k)
  const out = []
  for (let k = 0; k < bars.length; k++) if (s[k] === true && !dentro(k)) out.push(bars[k].date)
  return { entradas: out, salidas, operaciones }
}
// A qué fechas saltan «Señal ⏭» / «⏮ Señal» con una estrategia: 'ambas' (por defecto), 'entradas' o 'salidas'.
export const TIPOS_SALTO = Object.freeze([['ambas', '▲▼ Entradas y salidas'], ['entradas', '▲ Solo entradas'], ['salidas', '▼ Solo salidas']])
export function fechasDeSalto(r, tipo = 'ambas') {
  if (tipo === 'entradas') return r.entradas
  if (tipo === 'salidas') return r.salidas
  return [...new Set([...r.entradas, ...r.salidas])].sort()
}

// La señal siguiente (después de hoy) o la anterior (antes de hoy y no antes del inicio). null si no hay.
export const siguienteSenal = (fechas, hoy) => (fechas || []).find(f => f > hoy) || null
export function anteriorSenal(fechas, hoy, desde) {
  const l = fechas || []
  for (let i = l.length - 1; i >= 0; i--) if (l[i] < hoy && l[i] >= desde) return l[i]
  return null
}

// §234: los indicadores de la señal elegida, para dibujarlos en el gráfico del Replay (prop grafico de CandleChart: solo series sobre el
// precio, sin eventos ni órdenes). bars = las velas que ya se ven (hasta hoy): nada mira al futuro.
//   · Condición del catálogo: las medias (EMA / SMA) de las filas del propio valor (p. ej. las dos EMA de un cruce).
//   · Estrategia de tarjetas: las series sobre el precio que dibuja la estrategia (medias, máximo de la ruptura, swings, SuperTrend…).
// null si no hay nada que dibujar.
export function graficoSenal(senal, bars, simbolo, referencias = {}) {
  const b = (bars || []).filter(x => x && x.date)   // las mismas velas que recibe el gráfico (los valores van por posición)
  if (!senal || !b.length) return null
  // §293: todo lo que usa la señal (medias, Bollinger, máximos y mínimos, swings, SuperTrend sobre el precio; RSI, MACD, cambio en %, ATR
  // en su panel) con la pieza común lib/indicadoresGrafico.js. Con una condición (o con pasos), solo sus filas de este valor en diarias.
  if (senal.tipo === 'condicion' || senal.tipo === 'pasos') {
    const filas = (senal.tipo === 'pasos' ? filasCatalogoConPasos(senal.def) : senal.filas || []).filter(f => (f.quien === simbolo || f.quien === 'valor') && f.velas !== 'semanales')
    const g = graficoIndicadores(defDeFilas(filas), b, {})
    const niveles = senal.tipo === 'pasos' ? seriesNivelesPasos(senal.def, b, simbolo) : []
    if (!niveles.length) return g
    return { version: 1, eventos: [], ordenes: [], ...(g || {}), series: [...(g?.series || []), ...niveles] }
  }
  if (senal.tipo === 'estrategia' && senal.def) {
    let v = {}; try { v = valoresDe(senal.def, typeof senal.params === 'string' ? JSON.parse(senal.params || '{}') : (senal.params || {})) } catch (_) {}
    return graficoIndicadores(senal.def, b, v, { referencias })
  }
  return null
}

// §304: con una «Condición con pasos», los niveles de sus filas «cae (o se mueve) un X % desde su máximo histórico / de las últimas N
// velas» de este valor, con la misma cuenta que la condición (máximo de la vela; «y luego cada X % más» = 4 escalones), cada uno con su
// % y su precio en el eje. El mismo indicador que «Niveles de caída desde el máximo» de la ventana «📈 Indicadores» (lib/nivelesCaida.js).
const SECCIONES_PASOS = ['mientras', 'paso1', 'paso2', 'anula']
export function seriesNivelesPasos(def, bars, simbolo) {
  const out = [], vistos = new Set()
  for (const k of SECCIONES_PASOS) for (const f of def?.[k]?.filas || []) {
    if (!f || (f.mov !== 'cae' && f.mov !== 'mueve') || (f.quien !== simbolo && f.quien !== 'valor')) continue
    if (f.desde !== 'maxHist' && f.desde !== 'maxN') continue
    const velas = f.desde === 'maxN' ? Number(f.n) : null, id = `${f.pct}_${velas}_${f.escalones ? 1 : 0}`
    if (vistos.has(id)) continue
    vistos.add(id)
    for (const n of nivelesCaida(bars, { paso: Number(f.pct), niveles: f.escalones ? 4 : 1, velas, conMaximoVela: true }))
      out.push({ clave: `niv_${id}_${n.k}`, nombre: `${rotuloNivel(n.pct)} desde el máximo`, panel: 'precio', tipo: 'linea', color: '#ff9f43', escalera: true, punteada: true, etiqueta: rotuloNivel(n.pct), valores: n.valores })
  }
  return out
}

// ▲ morado bajo las velas con señal que ya se ven (hasta hoy).
export const COLOR_SENAL = '#bc8cff'
export const marcasSalida = (fechas, hoy) => (fechas || []).filter(f => f <= hoy).map(date => ({ date, position: 'aboveBar', shape: 'arrowDown', color: COLOR_SENAL, text: '' }))
export const marcasSenal = (fechas, hoy) => (fechas || []).filter(f => f <= hoy).map(date => ({ date, position: 'belowBar', shape: 'arrowUp', color: COLOR_SENAL, text: '' }))

// Los símbolos cuyas velas hacen falta, aparte del valor del Replay.
export function simbolosSenal(senal, simbolo, tickersDeDef) {
  if (!senal) return []
  if (senal.tipo === 'condicion') return [...new Set((senal.filas || []).map(f => f.quien).filter(q => q && q !== simbolo && q !== 'valor'))]
  if (senal.tipo === 'pasos') return simbolosConPasos(senal.def).filter(q => q && q !== simbolo && q !== 'valor')
  if (senal.tipo === 'estrategia' && senal.def) return tickersDeDef(senal.def).filter(t => t !== simbolo)
  return []
}
