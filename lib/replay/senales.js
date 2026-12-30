// lib/replay/senales.js — «Saltar a la señal» del Replay (docs/builder.md §231; boceto bocetos/replay-simulacion.html v2). PURO.
// La señal se busca con TODAS las velas del valor, pero cada fecha solo depende de lo que se sabía al cierre de esa vela (los indicadores
// y las condiciones del catálogo miran hacia atrás; una fila semanal vale lo de la semana ya cerrada). Así, saltar a la señal deja como
// última vela la de la señal y no enseña nada de después.
//   · Condición del catálogo (filas como las de las alertas, unidas con «y además» u «o bien», §240): la vela en que PASA a cumplirse (la anterior no se cumplía).
//     Así una condición «de estado» (cierre sobre la EMA 200) da una señal por tramo, y una «de un momento» (cruce) la suya.
//   · Estrategia de tarjetas: el MISMO criterio que «Da señal de compra con…» del screener (lib/screener/senales.js): con orden al cierre
//     o a la apertura siguiente, la vela en que se cumplen la señal de compra y su filtro de mercado sin tener la operación abierta; con
//     orden en un nivel (ruptura, swing, SuperTrend, línea bajista; §477: también en el máximo de la vela de la señal), la vela en que compró.
import { interpreta } from '../editor/interprete'
import { valoresDe, activa } from '../editor/definicion'
import { ORDENES_NIVEL } from '../screener/senales'
import { serieFilas } from '../planes/pesos'
import { simbolosConPasos } from '../condiciones/conPasos'
import { filasCatalogoConPasos } from './conPasosPantalla'
import { graficoIndicadores, defDeFilas } from '../indicadoresGrafico'   // §293
import { stopInicial } from '../prioridadCartera'   // §295
import { nivelesCaida, rotuloNivel } from '../nivelesCaida'   // §304
import { semanalesDesdeDiarias, lunesDeSemana } from '../velasSemanales'   // §394
import { enSuDia } from '../planes/estrategia'   // §394

// §477: órdenes que esperan a que el precio llegue a un nivel: el ▲ va en la vela en que COMPRÓ, no en las que la orden estuvo esperando.
// A las del screener se suman «stop» (en el máximo de la vela de la señal, las 23) y «limite». La lista del screener no cambia (alertas, «Para hoy»).
const ESPERAN_PRECIO = [...ORDENES_NIVEL, 'stop', 'limite']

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
export function senalesCondicion(filas, velasDe, fechas, serieDe = null) {   // serieDe: §416 (lib/replay/horas.js)
  if (!Array.isArray(filas) || !filas.length || !fechas?.length) return []
  const ss = gruposFilas(filas).map(g => serieFilas(g, velasDe, fechas, serieDe))
  return fechas.filter((f, i) => i > 0 && ss.some(s => s[i] === true && s[i - 1] !== true))
}

// §248: con las SALIDAS (la fecha de venta de cada operación cerrada, en sus velas). senalesEstrategia = solo las entradas, como antes.
export const senalesEstrategia = (o) => entradasYSalidasEstrategia(o).entradas
// §394: cada estrategia se calcula con SUS velas (las de sus parámetros: intervalo), aunque el Replay vaya con otras (intervalo = las del
// Replay; sin él, las de la estrategia: lo de siempre).
//   · Estrategia SEMANAL en un Replay DIARIO: semanas hechas con las diarias (también las de las referencias) y cada operación situada
//     en su DÍA con las reglas del plan (lib/planes/estrategia.js enSuDia: apertura = 1.ª sesión de la semana, un nivel = la 1.ª sesión
//     que lo toca, compra «al cierre» = última sesión). La señal de una orden al cierre o a la apertura siguiente se conoce al cierre de
//     la semana: se marca en su ÚLTIMA sesión. La semana en curso (sin cerrar) no da nada.
//   · Estrategia DIARIA en un Replay SEMANAL: se calcula con las diarias (diarias: las del valor; las referencias, diarias) y cada fecha
//     va a su semana (la vela semanal, fechada en su lunes). Sin las diarias, error.
export function entradasYSalidasEstrategia({ def, params = {}, velas, referencias = {}, intervalo = null, diarias = null, desde = null, fechasCompra = null, fechasVenta = null }) {
  const vs = typeof params === 'string' ? JSON.parse(params || '{}') : (params || {})
  const ivE = vs.intervalo === 'semanal' ? 'semanal' : 'diario', ivR = intervalo === 'semanal' || intervalo === 'diario' ? intervalo : ivE
  // §481: desde = la vela en que empieza el Replay: se parte de cero. La primera orden se pone al cierre de esa vela y se ejecuta, como pronto,
  // en la siguiente (con la orden «al cierre», en ella misma). Sin desde, toda la historia (lo de siempre).
  const alCierre = def?.entrada?.orden?.tipo === 'cierre'
  const primera = (l, clave = (f) => f) => (!desde ? null : l.find(b => (alCierre ? clave(b.date) >= clave(desde) : clave(b.date) > clave(desde)))?.date || '9999-12-31')
  if (ivE === ivR) return conSaltos(enSusVelas({ def, vs, velas, referencias, desde: primera(cerradas(velas)), fechasCompra, fechasVenta }))
  if (ivE === 'semanal') {
    const dias = cerradas(velas)
    const sem = semanalesDesdeDiarias(dias).filter(b => !b.enCurso)
    const refs = Object.fromEntries(Object.entries(referencias || {}).map(([t, v]) => [t, semanalesDesdeDiarias(cerradas(v)).filter(b => !b.enCurso)]))
    const r = enSusVelas({ def, vs, velas: sem, referencias: refs, desde: primera(sem, lunesDeSemana) })
    const semanas = new Set(sem.map(b => b.date)), ultimoDia = new Map()
    for (const b of dias) ultimoDia.set(lunesDeSemana(b.date), b.date)
    const dentro = (o) => semanas.has(o.entrada)
    const crudas = (r.operaciones || []).filter(dentro)
    const situadas = enSuDia(crudas.map(o => ({ entryDate: o.entrada, entryPrice: o.pEntrada, exitDate: o.salida, exitPrice: o.pSalida })), dias, def?.entrada?.orden?.tipo === 'cierre')
    const operaciones = situadas.map((t, k) => ({ entrada: t.entryDate, pEntrada: t.entryPrice, salida: t.exitDate, pSalida: t.exitPrice, stop: crudas[k].stop, conPuntoCompra: crudas[k].conPuntoCompra, conPuntoVenta: crudas[k].conPuntoVenta }))
    const salidas = [...new Set(operaciones.map(o => o.salida).filter(Boolean))].sort()
    const entradas = ESPERAN_PRECIO.includes(def?.entrada?.orden?.tipo) ? [...new Set(operaciones.map(o => o.entrada))].sort()
      : [...new Set(r.entradas.map(l => ultimoDia.get(l)).filter(Boolean))].sort()
    const aDia = (l) => [...new Set(l.map(f => ultimoDia.get(f)).filter(Boolean))].sort()
    return conSaltos({ entradas, salidas, operaciones, puntosCompra: aDia(r.puntosCompra), puntosVenta: aDia(r.puntosVenta) })
  }
  if (!diarias || !cerradas(diarias).length) throw new Error('Es una estrategia de velas diarias: para verla en un Replay semanal hacen falta las velas diarias del valor.')
  const semanas = new Set(cerradas(velas).map(b => b.date)), aSemana = (f) => { const l = f ? lunesDeSemana(f) : null; return l && semanas.has(l) ? l : null }
  const r = enSusVelas({ def, vs, velas: diarias, referencias, desde: primera(cerradas(diarias), lunesDeSemana) })
  const operaciones = (r.operaciones || []).filter(o => aSemana(o.entrada)).map(o => ({ ...o, entrada: aSemana(o.entrada), salida: o.salida ? aSemana(o.salida) : null }))
  const unicas = (xs) => [...new Set(xs.map(aSemana).filter(Boolean))].sort()
  return conSaltos({ entradas: unicas(r.entradas), salidas: unicas(r.salidas), operaciones, puntosCompra: unicas(r.puntosCompra), puntosVenta: unicas(r.puntosVenta) })
}
// §481: a dónde saltan los botones: a cada punto (la vela en que se pone o se mueve la orden) y a las compras y ventas que no llevan punto
// (órdenes que siguen a un nivel vela a vela, topes de tiempo, objetivos…).
export function saltosDe({ puntosCompra = [], puntosVenta = [], operaciones = [] }, conCompras = true, conVentas = true) {
  return [...new Set([...(conCompras ? [...puntosCompra, ...operaciones.filter(o => !o.conPuntoCompra).map(o => o.entrada)] : []),
    ...(conVentas ? [...puntosVenta, ...operaciones.filter(o => o.salida && !o.conPuntoVenta).map(o => o.salida)] : [])])].sort()
}
const conSaltos = (r) => ({ ...r, compras: [...new Set((r.operaciones || []).map(o => o.entrada))].sort(), ventas: r.salidas, saltos: saltosDe(r) })
function enSusVelas({ def, vs, velas, referencias, desde = null, fechasCompra = null, fechasVenta = null }) {
  const bars = cerradas(velas)
  if (!bars.length) return { entradas: [], salidas: [], operaciones: [], puntosCompra: [], puntosVenta: [] }
  const idx = new Map(bars.map((b, k) => [b.date, k])), v = valoresDe(def, vs)
  const siguientes = (l) => new Set(l.map(f => idx.get(f)).filter(k => k != null).map(k => k + 1))   // la señal de una vela se ejecuta en la siguiente
  const r = interpreta(def, bars, v, { referencias, senalCompra: true, historialAbierta: true, ...(desde ? { desde } : {}), ...(fechasCompra ? { entradasForzadas: siguientes(fechasCompra) } : {}), ...(fechasVenta ? { salidasForzadas: siguientes(fechasVenta) } : {}) })
  const ops = [...(r.trades || []), ...(r.openPosition ? [r.openPosition] : [])]
  const tipo = def?.entrada?.orden?.tipo
  const salidas = [...new Set((r.trades || []).map(t => t.exitDate).filter(d => d && idx.has(d)))].sort()
  // §292: sus operaciones tal cual (día y precio de compra y de venta; la abierta, sin venta), para que «Ejecutar solo» las copie.
  // §481: los puntos de compra (órdenes en el máximo de una vela o límite: cuando se ponen o cambian de precio) y de venta.
  const cambios = (g) => g.niveles.filter((x, k) => !k || x.precio !== g.niveles[k - 1].precio).map(x => x.decididaEn)
  const deOrden = (lado) => (r.grafico?.ordenes || []).filter(g => g.lado === lado && g.fin !== 'bloqueada').flatMap(cambios)
  const conOrden = !fechasCompra && (tipo === 'stop' || tipo === 'limite')
  const ventaDe = puntosDeVenta(def, v, bars, idx), ptsV = new Map(ops.map(t => [t, ventaDe(t)])), ordV = deOrden('venta')
  const puntosVenta = [...new Set([...ordV, ...[...ptsV.values()].flat()])].sort()
  const operaciones = ops.filter(t => idx.has(t.entryDate) && Number(t.entryPrice) > 0)
    .map(t => ({ entrada: t.entryDate, pEntrada: Number(t.entryPrice), salida: t.exitDate && idx.has(t.exitDate) ? t.exitDate : null, pSalida: t.exitDate ? Number(t.exitPrice) : null, stop: stopInicial(t.exitDate ? t : { ...t, stopHistory: undefined }),
      conPuntoCompra: conOrden || tipo === 'apertura' || !!fechasCompra, conPuntoVenta: ptsV.get(t).length > 0 || ordV.some(f => f >= t.entryDate && (!t.exitDate || f < t.exitDate)) }))
  if (ESPERAN_PRECIO.includes(tipo)) return { entradas: [...new Set(ops.map(t => t.entryDate).filter(d => idx.has(d)))].sort(), salidas, operaciones, puntosCompra: conOrden ? [...new Set(deOrden('compra'))].sort() : [], puntosVenta }
  const dadas = fechasCompra ? new Set(fechasCompra) : null, s = dadas ? bars.map(b => dadas.has(b.date)) : r.senalCompra || [], alCierre = tipo === 'cierre'
  const tramos = ops.map(t => [idx.get(t.entryDate), t.exitDate ? idx.get(t.exitDate) : Infinity]).filter(([e]) => e != null)
  const dentro = (k) => tramos.some(([e, x]) => (alCierre ? e < k : e <= k) && x > k)
  const out = []
  for (let k = 0; k < bars.length; k++) if (s[k] === true && !dentro(k)) out.push(bars[k].date)
  return { entradas: out, salidas, operaciones, puntosCompra: alCierre ? [] : out, puntosVenta }
}
// §481: las velas en que se decide la venta de una operación: cuando un stop «si pasa algo, en el mínimo de esa vela» se pone o sube, y la vela
// anterior a una venta por condición. Los stops que se mueven solos cada vela, el objetivo y el tope de velas no llevan punto (solo la ▼).
function puntosDeVenta(def, v, bars, idx) {
  const stops = (def.stops || []).filter(s => activa(s.activa, v)), sigue = stops.length > 0 && stops.every(s => s.tipo === 'trailing')
  const resta = sigue && stops[0].fechaHistorial === 'anterior' ? 0 : 1
  const motivos = new Set([...(def.ordenVenta ? [] : (def.salidas || []).filter(s => s.tipo === 'condicion').map(s => s.motivo)), 'venta_condicion'])
  return (t) => {
    const out = sigue ? (t.stopHistory || []).map(h => bars[idx.get(h.date) - resta]?.date) : []
    if (t.exitDate && motivos.has(t.exitReason)) out.push(bars[idx.get(t.exitDate) - 1]?.date)
    return out.filter(f => f && f >= t.entryDate)
  }
}
// A qué fechas saltan «Señal ⏭» / «⏮ Señal» con una estrategia: 'ambas' (por defecto), 'entradas' o 'salidas'.
export const TIPOS_SALTO = Object.freeze([['ambas', '▲▼ Entradas y salidas'], ['entradas', '▲ Solo entradas'], ['salidas', '▼ Solo salidas']])
export function fechasDeSalto(r, tipo = 'ambas') {
  if (tipo === 'entradas') return r.entradas
  if (tipo === 'salidas') return r.salidas
  return [...new Set([...r.entradas, ...r.salidas])].sort()
}

// §477: cuántas van desde que empezó el Replay hasta hoy (contarlas en toda la historia no decía nada de este Replay y miraba al futuro).
export const cuantasVan = (fechas, desde, hoy) => (fechas || []).filter(f => f >= desde && f <= hoy).length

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
export function graficoSenal(senal, bars, simbolo, referencias = {}, { intervalo = null, diarias = null } = {}) {
  const b = (bars || []).filter(x => x && x.date)   // las mismas velas que recibe el gráfico (los valores van por posición)
  if (!senal || !b.length) return null
  // §293: todo lo que usa la señal (medias, Bollinger, máximos y mínimos, swings, SuperTrend sobre el precio; RSI, MACD, cambio en %, ATR
  // en su panel) con la pieza común lib/indicadoresGrafico.js. Con una condición (o con pasos), solo sus filas de este valor en diarias.
  if (senal.tipo === 'condicion' || senal.tipo === 'pasos') {
    const filas = (senal.tipo === 'pasos' ? filasCatalogoConPasos(senal.def) : senal.filas || []).filter(f => (f.quien === simbolo || f.quien === 'valor') && f.velas !== 'semanales' && f.velas !== 'dias')
    const g = graficoIndicadores(defDeFilas(filas), b, {})
    const niveles = senal.tipo === 'pasos' ? seriesNivelesPasos(senal.def, b, simbolo) : []
    if (!niveles.length) return g
    return { version: 1, eventos: [], ordenes: [], ...(g || {}), series: [...(g?.series || []), ...niveles] }
  }
  if (senal.tipo === 'estrategia' && senal.def) {
    let ps = {}, v = {}; try { ps = typeof senal.params === 'string' ? JSON.parse(senal.params || '{}') : (senal.params || {}); v = valoresDe(senal.def, ps) } catch (_) {}
    // §394: con las velas de la estrategia, llevadas a las del Replay (proyectaSeries).
    // §477: el intervalo está en los parámetros guardados; valoresDe solo devuelve los de la lista (salía siempre «diario»).
    const ivE = ps.intervalo === 'semanal' ? 'semanal' : 'diario'
    if (intervalo && ivE !== intervalo) {
      if (ivE === 'semanal') {
        const sem = semanalesDesdeDiarias(cerradas(b))
        const refs = Object.fromEntries(Object.entries(referencias || {}).map(([t, x]) => [t, semanalesDesdeDiarias(cerradas(x))]))
        return proyectaSeries(graficoIndicadores(senal.def, sem, v, { referencias: refs }), sem.map(x => x.date), b.map(x => x.date), 'semanal')
      }
      const dias = cerradas(diarias)
      if (!dias.length) return null
      return proyectaSeries(graficoIndicadores(senal.def, dias, v, { referencias }), dias.map(x => x.date), b.map(x => x.date), 'diario')
    }
    return graficoIndicadores(senal.def, b, v, { referencias })
  }
  return null
}
// §394: las series de una estrategia calculadas con SUS velas (fechas «de»), puestas en las velas del Replay (fechas «a»), sin mirar al
// futuro. De semanales a diarias: cada día lleva lo de la última semana CERRADA (el último día de una semana ya lleva su propia semana;
// el último día visible, la anterior, porque su semana aún no ha cerrado). De diarias a semanales: cada semana lleva lo del último
// día de esa semana.
export function proyectaSeries(g, de, a, desde) {
  if (!g) return null
  const pos = []
  if (desde === 'semanal') {
    const idx = new Map(de.map((f, k) => [f, k]))
    for (let i = 0; i < a.length; i++) {
      const w = idx.get(lunesDeSemana(a[i])), cierra = i + 1 < a.length && lunesDeSemana(a[i + 1]) !== lunesDeSemana(a[i])
      pos.push(w == null ? null : cierra ? w : w - 1)
    }
  } else {
    const ultimo = new Map()
    de.forEach((f, k) => ultimo.set(lunesDeSemana(f), k))
    for (const f of a) pos.push(ultimo.has(f) ? ultimo.get(f) : null)
  }
  const lleva = (vs) => pos.map(k => (k == null || k < 0 ? null : (vs[k] ?? null)))
  const series = (g.series || []).map(s => (Array.isArray(s.valores) ? { ...s, valores: lleva(s.valores) } : s))
  return { ...g, series }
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
