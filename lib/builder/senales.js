// lib/builder/senales.js — «Señales en el gráfico» del paso 1 (V9.1050; docs/builder.md, §16). Puro: recibe la definición, sus
// valores y las velas (del valor y del índice del filtro), y devuelve lo que se dibuja. Sin dinero: ni ganancias, ni curva, ni % de
// aciertos.
// LAS SEÑALES SALEN DEL MISMO MOTOR QUE EL BACKTEST Y EL PASO 2: el mismo calentamiento (lib/periodo.js velasCalentamiento con
// las ventanas declaradas, más lib/editor/historia.js conHistoria, como lib/backtestActivo.js), el mismo recorte del periodo y el
// mismo intérprete (lib/editor/interprete.js). Compras: las operaciones con la entrada dentro del periodo (y la posición abierta al
// final); ventas: sus salidas (no la venta virtual del último día que hace el backtest para cerrar las cuentas).
import { interpreta, serieCond, swingsDe, supertrendsDe } from '../editor/interprete'
import { esquemaDe, valoresDe, CONDICIONES_EDITOR } from '../editor/definicion'
import { velasCalentamiento, recortaConCalentamiento } from '../periodo'
import { ventanasDeclaradas } from '../parametrosEstrategia'
import { conHistoria } from '../editor/historia'
import { media, rsi, rsiMedia, atr, macd, impulseMacd, precios, maximoPrevio, minimoPrevio, maximoHasta, bollinger, swings, ordenSwing, lineasSwing, supertrend, lineaBajista, minimoBajoMedia, mediaVolumenPrevia, volatilidadAnualizada, memo } from '../condiciones/indicadores'
import { enReferencia, CONDICIONES_SWING, CONDICIONES_SUPERTREND, caidaDesdeMaximoPrep, caidaDesdeMaximoHistoricoPrep } from '../condiciones/catalogo'
import { patronesDelGrafico, SETUP_DE_CONDICION, CORTOS_PATRON, COLORES_PATRON } from '../patronesGrafico'
import { Y } from '../condiciones/nucleo'
import { semanalesDesdeDiarias } from '../velasSemanales'
import { soloCerradas } from '../sesion'
import { leeFiltro, leeCompra, leeVenta, leeOrden, envuelve, fraseFila, nombreCond } from './tarjetas'

// Las velas previas que pide el motor para esta definición (las mismas de lib/backtestActivo.js).
export function calentamientoDe(def, valores, intervalo = 'diario') {
  let esquema = null; try { esquema = esquemaDe(def) } catch (_) {}
  const base = velasCalentamiento(valores, [], intervalo, esquema ? ventanasDeclaradas(esquema, valores) : null)
  return conHistoria(base, def, valores)
}

// Las condiciones del catálogo que aparecen en la definición (para las medias y los osciladores).
function hojas(x, out = []) {
  if (Array.isArray(x)) x.forEach(y => hojas(y, out))
  else if (x && typeof x === 'object') { if (CONDICIONES_EDITOR[x.c] && x.p) out.push(x); for (const [k, y] of Object.entries(x)) if (k !== 'p') hojas(y, out) }
  return out
}
const COLORES_MEDIA = ['#f2cc60', '#79c0ff', '#ff9bce', '#7ee787', '#d2a8ff', '#ffa657']
// Las medias que usa la regla (en el precio) y los osciladores (cada uno en su panel), con los valores ya resueltos.
// V9.1054: y los canales, también sobre el precio: el máximo y el mínimo de N velas (en escalera, con las mismas funciones que
// las condiciones) y las bandas de Bollinger.
export const COLOR_MAXIMO = '#3fb950', COLOR_MINIMO = '#f0883e', COLOR_BOLLINGER = '#d2a8ff'
// §486: y lo que faltaba: el volumen con su media y su listón, la volatilidad anualizada, la fuerza relativa, el margen de una media, la
// caída desde el máximo (de N velas o histórico) y el límite de «cerca del máximo». Cada indicador, UN panel, con un nivel por cada
// regla que lo mira: niveles [{ valor, uso: 'compra' | 'venta' }] (antes, el ROC de la compra y el de la venta salían en dos paneles).
const pctTxt = (x) => `${String(x).replace('.', ',')} %`
export function lineasDeCanal(bars, k) {   // las líneas de los canales nuevos: [{ nombre, valores, discontinua? }]; la misma cuenta que su condición
  const c = precios(bars, 'close'), por = (xs, f) => xs.map(x => x == null ? null : x * f)
  if (k.tipo === 'margenMedia') { const m = media(bars, k.media, k.periodo); return [{ nombre: `${k.nombre} · arriba`, valores: por(m, 1 + k.pct / 100), discontinua: true }, { nombre: `${k.nombre} · abajo`, valores: por(m, 1 - k.pct / 100), discontinua: true }] }
  if (k.tipo === 'limiteMaximo') return [{ nombre: k.nombre, valores: por(maximoHasta(bars, k.n), 1 - k.pct / 100), discontinua: true }]
  const M = k.tipo === 'caida' ? memo(bars, `caida|${k.ventana}|${k.pct}`, () => caidaDesdeMaximoPrep(c, k)).M : memo(bars, `caidaHist|${k.pct}`, () => caidaDesdeMaximoHistoricoPrep(c, k)).M
  return [{ nombre: k.nombre, valores: M }, ...(k.pct > 0 ? [{ nombre: `${pctTxt(k.pct)} por debajo`, valores: por(M, 1 - k.pct / 100), color: COLOR_MINIMO, discontinua: true }] : [])]
}
export const CANALES_NUEVOS = Object.freeze(['margenMedia', 'limiteMaximo', 'caida', 'caidaHistorica'])
export function indicadoresDe(def, v) {
  const medias = new Map(), osc = new Map(), canales = new Map(), mediasRsi = []
  const conds = [...hojas({ senal: def.entrada?.senal, cancelar: def.entrada?.cancelar }).map(c => ({ ...c, uso: 'compra' })), ...hojas({ salidas: def.salidas, ordenVenta: def.ordenVenta, stops: def.stops }).map(c => ({ ...c, uso: 'venta' }))].map(c => ({ c: c.c, uso: c.uso, p: Object.fromEntries(Object.entries(c.p).map(([k, x]) => [k, typeof x === 'string' && x.startsWith('$') ? v[x.slice(1)] : x])) }))
  const pon = (tipo, periodo) => { if (['EMA', 'SMA'].includes(tipo) && Number.isInteger(periodo) && periodo > 0) medias.set(`${tipo}|${periodo}`, { tipo, periodo }) }
  // Un oscilador, una sola vez; cada regla que lo mira añade su nivel (o su «k veces la media», en el volumen).
  const panel = (clave, o, nivel, uso) => {
    const x = osc.get(clave) || { ...o, nivel, niveles: [] }
    if (nivel != null && !x.niveles.some(y => y.valor === nivel && y.uso === uso)) x.niveles.push({ valor: nivel, uso })
    osc.set(clave, x); return x
  }
  for (const { c, p, uso } of conds) {
    if (c === 'precioVsMedia' || c === 'mediaPendiente' || c === 'distanciaMedia') pon(p.tipo, p.periodo)
    if (c === 'mediaVsMedia') { pon(p.tipoRapida, p.periodoRapida); pon(p.tipoLenta, p.periodoLenta) }
    if (c === 'rsiNivel') panel(`rsi|${p.periodo}`, { tipo: 'rsi', periodo: p.periodo, nombre: `RSI (${p.periodo})` }, p.umbral, uso)
    if ((c === 'rsiMedia' || c === 'rsiCercaMedia') && Number.isInteger(p.n)) mediasRsi.push({ periodo: p.periodo, n: p.n })   // §300
    if (c === 'macdSenal' || c === 'macdCero' || c === 'macdHistograma' || c === 'macdPendiente') osc.set(`macd|${p.rapida}|${p.lenta}|${p.senal ?? 9}`, { tipo: 'macd', rapida: p.rapida, lenta: p.lenta, senal: p.senal ?? 9, nombre: `MACD (${p.rapida}, ${p.lenta}, ${p.senal ?? 9})` })
    if (c === 'impulse') osc.set(`impulse|${p.n}|${p.senal}`, { tipo: 'impulse', n: p.n, senal: p.senal, nombre: `Impulse MACD (${p.n}, ${p.senal})` })   // §443
    if (c === 'rocNivel' || c === 'cambioPrecio') panel(`roc|${p.n}`, { tipo: 'roc', n: p.n, unidad: ' %', nombre: `Cambio en ${p.n} velas (%)` }, c === 'rocNivel' ? p.umbral : 0, uso)
    if (c === 'volatilidadAnual') panel(`volat|${p.periodo}`, { tipo: 'volatilidad', periodo: p.periodo, unidad: ' %', nombre: `Volatilidad anualizada (${p.periodo})` }, p.umbral, uso)
    if (c === 'fuerzaRelativaPercentil') panel('fuerza', { tipo: 'fuerza', nombre: 'Fuerza relativa (percentil)' }, p.umbral, uso)
    if ((c === 'volumenAlto' || c === 'volumenBajo') && Number.isInteger(p.n)) { const x = panel(`volumen|${p.n}`, { tipo: 'volumen', n: p.n, unidad: ` × su media de ${p.n}`, nombre: 'Volumen' }, p.k, uso); if (!x.lado) x.lado = c === 'volumenBajo' ? 'debajo' : 'encima' }
    if (c === 'distanciaMedia' && typeof p.pct === 'number') canales.set(`margen|${p.tipo}|${p.periodo}|${p.pct}`, { tipo: 'margenMedia', media: p.tipo, periodo: p.periodo, pct: p.pct, nombre: `margen ±${pctTxt(p.pct)} de la ${p.tipo} ${p.periodo}` })
    if (c === 'caidaDesdeMaximo' && Number.isInteger(p.ventana)) canales.set(`caida|${p.ventana}|${p.pct}`, { tipo: 'caida', ventana: p.ventana, pct: p.pct, nombre: `cierre máximo de ${p.ventana} velas`, color: COLOR_MAXIMO, escalera: true })
    if (c === 'caidaDesdeMaximoHistorico' || c === 'enMaximoHistorico') { const pct = Number(c === 'enMaximoHistorico' ? p.margen : p.pct) || 0; canales.set(`caidaH|${pct}`, { tipo: 'caidaHistorica', pct, nombre: 'cierre máximo histórico', color: COLOR_MAXIMO, escalera: true }) }
    if (c === 'nuevoMaximo' && Number.isInteger(p.n)) canales.set(`max|${p.n}`, { tipo: 'maxPrevio', n: p.n, nombre: `máximo de ${p.n} velas`, color: COLOR_MAXIMO, escalera: true })
    if (c === 'nuevoMinimo' && Number.isInteger(p.n)) canales.set(`min|${p.n}`, { tipo: 'minPrevio', n: p.n, nombre: `mínimo de ${p.n} velas`, color: COLOR_MINIMO, escalera: true })
    if (c === 'cercaMaximo' && Number.isInteger(p.n)) canales.set(`maxH|${p.n}`, { tipo: 'maxHasta', n: p.n, nombre: `máximo de las ${p.n} últimas velas`, color: COLOR_MAXIMO, escalera: true, discontinua: true })
    if (c === 'cercaMaximo' && Number.isInteger(p.n) && typeof p.pct === 'number') canales.set(`limH|${p.n}|${p.pct}`, { tipo: 'limiteMaximo', n: p.n, pct: p.pct, nombre: `${pctTxt(p.pct)} bajo el máximo de ${p.n}`, color: COLOR_MINIMO, escalera: true })
    if (c === 'bollingerBanda' && Number.isInteger(p.periodo) && typeof p.desviaciones === 'number') canales.set(`bb|${p.periodo}|${p.desviaciones}`, { tipo: 'bollinger', periodo: p.periodo, desviaciones: p.desviaciones, nombre: `Bollinger (${p.periodo}, ${String(p.desviaciones).replace('.', ',')})`, color: COLOR_BOLLINGER, discontinua: true })
    if (c === 'atrPct') panel(`atr|${p.periodo}`, { tipo: 'atr', periodo: p.periodo, unidad: ' %', nombre: `ATR (${p.periodo}) en % del precio` }, p.umbral, uso)
  }
  for (const s of def.stops || []) for (const e of s.de || []) if (e.media) pon(e.media.tipo, typeof e.media.periodo === 'string' ? v[e.media.periodo.slice(1)] : e.media.periodo)
  // V9.1077: la EMA del stop en el mínimo de la vela que cierra bajo ella.
  for (const s of def.stops || []) if (s?.tipo === 'emaMinimo') pon('EMA', typeof s.periodo === 'string' ? v[s.periodo.slice(1)] : s.periodo)
  // V9.1055: el canal de compra de la orden en el nivel de ruptura (verde) y el mínimo de los stops que suben con él (naranja).
  const ord = def.entrada?.orden, nR = ord?.tipo === 'ruptura' ? (typeof ord.nivel?.velas === 'string' ? v[ord.nivel.velas.slice(1)] : ord.nivel?.velas) : null
  if (Number.isInteger(nR)) canales.set(`max|${nR}`, { tipo: 'maxPrevio', n: nR, nombre: `máximo de ${nR} velas`, color: COLOR_MAXIMO, escalera: true })
  // V9.1059: el nivel de cada swing que usa la regla. V9.1062: en tramos horizontales (lib/condiciones/indicadores.js lineasSwing):
  // punteado y tenue de la vela del swing a la confirmación, sólido desde la vela siguiente hasta la rotura o el swing siguiente.
  for (const { lado, L, R } of swingsDe(def, v)) canales.set(`swing|${lado}|${L}|${R}`, { tipo: 'swing', lado, L, R, nombre: `${lado === 'max' ? 'máximo' : 'mínimo'} de swing (${L}/${R})`, color: lado === 'max' ? COLOR_MAXIMO : COLOR_MINIMO })
  // V9.1064: la línea del SuperTrend de la regla (sus condiciones y el stop en su línea).
  for (const { N, M } of supertrendsDe(def, v)) canales.set(`supertrend|${N}|${M}`, { tipo: 'supertrend', N, M, nombre: `SuperTrend (${N}, ${String(M).replace('.', ',')})` })
  for (const s of def.stops || []) if (s.tipo === 'minimoMovil') { const n = typeof s.n === 'string' ? v[s.n.slice(1)] : s.n; if (Number.isInteger(n)) canales.set(`min|${n}`, { tipo: 'minPrevio', n, nombre: `mínimo de ${n} velas`, color: COLOR_MINIMO, escalera: true }) }
  // §300: la media del RSI va en el panel de su RSI (el mismo periodo); si no hay panel de ese RSI, uno nuevo sin nivel.
  for (const mr of mediasRsi) {
    const o = [...osc.values()].find(x => x.tipo === 'rsi' && x.periodo === mr.periodo)
    if (o) { if (o.media == null) o.media = mr.n } else osc.set(`rsi|${mr.periodo}|m`, { tipo: 'rsi', periodo: mr.periodo, media: mr.n, nombre: `RSI (${mr.periodo})` })
  }
  const meds = [...medias.values()].map((m, k) => ({ ...m, nombre: `${m.tipo} ${m.periodo}`, color: COLORES_MEDIA[k % COLORES_MEDIA.length], discontinua: m.tipo === 'SMA' }))
  // §486: el margen de una media, de su color.
  const cans = [...canales.values()].map(k => k.tipo === 'margenMedia' ? { ...k, color: meds.find(m => m.tipo === k.media && m.periodo === k.periodo)?.color || COLORES_MEDIA[0] } : k)
  return { medias: meds, osciladores: [...osc.values()], canales: cans }
}

// V9.1077: las líneas de tendencia bajista que usa la regla, sin repetir: [{ L, R, N, invalidar, orden, varias }] (las filas «Rompe la
// línea de tendencia bajista» de la compra y del filtro del valor, y la orden en la línea; orden: si la usa la orden).
export function lineasBajistasDe(def, v) {
  const out = new Map(), num = (x) => typeof x === 'string' && x.startsWith('$') ? v[x.slice(1)] : x
  const pon = (p, orden) => { const L = num(p.izquierda), R = num(p.derecha), N = num(p.velas), inv = num(p.siSube) === 'invalidar'; if (![L, R, N].every(Number.isInteger)) return; const k = `${L}|${R}|${N}|${inv}`, x = out.get(k) || { L, R, N, invalidar: inv, orden: false }; if (orden) x.orden = true; out.set(k, x) }
  for (const c of hojas({ senal: def.entrada?.senal })) if (c.c === 'rompeLineaBajista') pon(c.p, false)
  const o = def.entrada?.orden; if (o?.tipo === 'lineaBajista' && o.nivel) pon(o.nivel, true)
  const xs = [...out.values()]; return xs.map(x => ({ ...x, varias: xs.length > 1 }))
}

// §486: los patrones de la regla (base ajustada, taza con asa, VCP…) con SUS números, con el dibujo de «Oportunidades»
// (lib/patronesGrafico.js), como canales hechos de tramos de dos puntos: la figura de su color, la entrada en verde y el stop en rojo.
function patronesDe(def, v, bars, i0) {
  const out = [], vistos = new Set()
  for (const { c, p } of hojas({ senal: def.entrada?.senal, salidas: def.salidas })) {
    const setup = SETUP_DE_CONDICION[c]; if (!setup) continue
    const q = Object.fromEntries(Object.entries(p).map(([k, x]) => [k, typeof x === 'string' && x.startsWith('$') ? v[x.slice(1)] : x])), id = JSON.stringify([c, q])
    if (vistos.has(id)) continue
    vistos.add(id)
    const pos = new Map(bars.map((b, k) => [b.date, k])), grupos = new Map()
    const { segmentos } = patronesDelGrafico(bars, { ...Object.fromEntries(Object.values(SETUP_DE_CONDICION).map(k => [k, k === setup])), numeros: q, formadas: q.momento === 'formada', desde: bars[i0].date })
    for (const g of segmentos) {
      const a = pos.get(g.desde), b = pos.get(g.hasta); if (a < i0) continue
      const k = `${g.color}|${g.discontinuo}`; if (!grupos.has(k)) grupos.set(k, { color: g.color, discontinua: g.discontinuo, tramos: [] })
      grupos.get(k).tramos.push([[a - i0, g.y0], [b - i0, g.y1]])
    }
    const nombre = CORTOS_PATRON[setup]
    for (const g of [...grupos.values()].sort((a, b) => (b.color === COLORES_PATRON[setup]) - (a.color === COLORES_PATRON[setup]))) out.push({ tipo: 'patron', grupo: nombre, nombre: g.color === COLORES_PATRON[setup] ? nombre : g.color === '#3fb950' ? 'su entrada' : 'su stop', valores: [], ...g })
  }
  return out
}

// Todo lo que se dibuja, del periodo [desde, hasta]:
//   velas, medias [{ nombre, color, discontinua, valores }], osciladores [{ nombre, lineas: [{ nombre, valores }], nivel }],
//   franjas [{ tarjeta: 'filtro' | 'compra' | 'venta' | 'pieza', nombre, color?, cumple: [true | false | null] }], puntosSwing [{ date, lado,
//   precio, confirmado }] (V9.1059), puntosLinea [{ date, precio }] y roturasLinea [{ date, high, low }] (V9.1077: los máximos de la
//   línea bajista y sus velas de rotura), bloqueado [bool] (el filtro no deja comprar),
//   compras [{ date, precio }], ventas [{ date, precio, motivo }], operaciones [{ entryDate, entryPrice, exitDate, exitPrice, pnlPct,
//   abierta? }] (V9.1063), avisos [texto], calentamiento (velas previas pedidas y recibidas).
// velas y referencias: DIARIAS (las de los precios guardados). Con velas semanales (V9.1053) se construyen aquí las semanas, como
// hace el backtest (pages/api/datos.js, lib/velasSemanales.js), para el valor y para el índice del filtro.
// V9.1071: semanasAbiertas ({ símbolo: lunes }, de pages/api/velas.js): la semana aún abierta de cada valor va en curso, como en
// fetchAVDetalle; el valor es la clave '' (sin símbolo). Las velas en curso (la de hoy con la sesión abierta, o esa semana) se
// dibujan, pero la regla no decide con ellas (soloCerradas, como el núcleo).
export function calculaSenales({ def, valores = {}, velas: diarias, referencias: refDiarias = {}, desde, hasta = null, intervalo = 'diario', semanasAbiertas = {}, simbolo = '' }) {
  const semanal = intervalo === 'semanal'
  const semanas = (s) => ({ semanaEnCurso: (l) => !!semanasAbiertas?.[s] && semanasAbiertas[s] === l })
  const velas = semanal ? semanalesDesdeDiarias(diarias, semanas(simbolo)) : diarias
  const referencias = semanal ? Object.fromEntries(Object.entries(refDiarias).map(([k, xs]) => [k, semanalesDesdeDiarias(xs || [], semanas(k))])) : refDiarias
  const v = valoresDe(def, valores)
  const nCal = calentamientoDe(def, v, intervalo)
  const corte = recortaConCalentamiento(velas, desde, hasta, nCal)
  const avisos = []
  if (!corte.periodo.length) return { velas: [], medias: [], canales: [], osciladores: [], franjas: [], bloqueado: [], compras: [], ventas: [], avisos: ['No hay velas de este valor en esas fechas.'], calentamiento: { pedidas: nCal, recibidas: 0 } }
  const bars = corte.conCalentamiento, i0 = corte.iDesde, d0 = corte.periodo[0].date, d1 = corte.periodo[corte.periodo.length - 1].date
  if (corte.calentamientoReal < nCal) avisos.push(`Solo hay ${corte.calentamientoReal} de las ${nCal} velas previas que necesita la regla: al principio del periodo puede no decidir.`)
  const r = interpreta(def, soloCerradas(bars), v, { referencias, historialAbierta: true, desde: d0 })   // V9.1066: con el historial del stop de la abierta
  const enPeriodo = (d) => d >= d0 && d <= d1
  const compras = r.trades.filter(t => enPeriodo(t.entryDate)).map(t => ({ date: t.entryDate, precio: t.entryPrice }))
  if (r.openPosition && enPeriodo(r.openPosition.entryDate)) compras.push({ date: r.openPosition.entryDate, precio: r.openPosition.entryPrice, abierta: true })
  if (!compras.length) avisos.unshift('La regla no compra ninguna vez en estas fechas.')
  const ventas = r.trades.filter(t => enPeriodo(t.entryDate) && enPeriodo(t.exitDate)).map(t => ({ date: t.exitDate, precio: t.exitPrice, motivo: t.exitReason }))
  // V9.1063: cada operación, de la entrada a la salida (como en «Backtest de un valor»): las de las flechas y la abierta, hasta el
  // cierre de la última vela. pnlPct, sin comisión: solo decide el color (gana o pierde).
  const ultima = corte.periodo[corte.periodo.length - 1]
  // V9.1067: la vela de la SEÑAL de cada compra y de cada venta (un punto), aparte de la vela en que se compra o se vende (la flecha).
  // Compra: la última «señal» del motor hasta la vela de la compra (con «apertura siguiente», la vela de antes; con una orden en un
  // nivel, la vela en que se puso o en que el precio lo tocó). Venta: con una salida por condición o por tiempo a la apertura, la vela
  // anterior (se supo al cierre); con un stop o un objetivo (dentro de la vela), la misma. §470: con la orden de venta, la vela que la puso.
  const iBar = new Map(bars.map((b, k) => [b.date, k])), senalesM = (r.grafico?.eventos || []).filter(e => e.tipo === 'senal').map(e => e.date)
  const ordenVentaDe = new Map((r.grafico?.ordenes || []).filter(o => o.lado === 'venta' && o.fin === 'ejecutada').map(o => [o.finDate, o.niveles[0].decididaEn]))
  const alCierre = new Set((def.salidas || []).filter(s => s?.tipo === 'condicion' || s?.tipo === 'tope').map(s => s.motivo))
  const puntoEn = (date, lado) => { const b = bars[iBar.get(date)]; return b ? { date, lado, precio: b.close } : null }
  const senalCompra = (t) => { let d = null; for (const x of senalesM) if (x <= t.entryDate) d = x; return d }
  const puntosSenal = [...compras.map(c => { const d = senalCompra({ entryDate: c.date }); return d && d >= d0 ? puntoEn(d, 'compra') : null }),
    ...r.trades.filter(t => enPeriodo(t.entryDate) && enPeriodo(t.exitDate)).map(t => { const k = iBar.get(t.exitDate); const prev = alCierre.has(t.exitReason) && k >= 1 && t.exitPrice === bars[k].open; const d = ordenVentaDe.get(t.exitDate) ?? (prev ? bars[k - 1].date : t.exitDate); return d >= d0 ? puntoEn(d, 'venta') : null })].filter(Boolean)
  const operaciones = [...r.trades.filter(t => enPeriodo(t.entryDate) && enPeriodo(t.exitDate)).map(t => ({ entryDate: t.entryDate, entryPrice: t.entryPrice, exitDate: t.exitDate, exitPrice: t.exitPrice })),
    ...(r.openPosition && enPeriodo(r.openPosition.entryDate) && ultima.date > r.openPosition.entryDate ? [{ entryDate: r.openPosition.entryDate, entryPrice: r.openPosition.entryPrice, exitDate: ultima.date, exitPrice: ultima.close, abierta: true }] : [])]
    .map(t => ({ ...t, pnlPct: (t.exitPrice / t.entryPrice - 1) * 100 }))
  const recorta = (s) => s.slice(i0)
  const { medias, osciladores, canales } = indicadoresDe(def, v)
  const mediasS = medias.map(m => ({ ...m, valores: recorta(media(bars, m.tipo, m.periodo)) }))
  // Los canales: cada uno, una o dos líneas ({ nombre, color, discontinua, escalera, valores }).
  const canalesS = canales.flatMap(k => {
    if (k.tipo === 'bollinger') { const b = bollinger(bars, k.periodo, k.desviaciones); return [{ ...k, nombre: `${k.nombre} · superior`, valores: recorta(b.superior) }, { ...k, nombre: `${k.nombre} · inferior`, valores: recorta(b.inferior) }] }
    // V9.1064: verde (la banda inferior) en tendencia alcista y roja (la superior) en bajista, cortada en cada cambio.
    if (k.tipo === 'supertrend') { const st = supertrend(bars, k.N, k.M); return [{ ...k, nombre: `${k.nombre} alcista`, color: '#3fb950', segmentos: true, seguidos: true, valores: recorta(st.linea.map((x, t) => st.tendencia[t] === 1 ? x : null)) }, { ...k, nombre: `${k.nombre} bajista`, color: '#f85149', segmentos: true, seguidos: true, valores: recorta(st.linea.map((x, t) => st.tendencia[t] === -1 ? x : null)) }] }
    if (k.tipo === 'swing') { const l = lineasSwing(bars, k.lado, k.L, k.R); return [{ ...k, nombre: `${k.nombre}, sin confirmar`, color: k.lado === 'max' ? 'rgba(63,185,80,0.55)' : 'rgba(240,136,62,0.55)', punteada: true, segmentos: true, valores: recorta(l.punteada) }, { ...k, nombre: `${k.nombre}, en vigor`, segmentos: true, valores: recorta(l.solida) }] }
    if (CANALES_NUEVOS.includes(k.tipo)) return lineasDeCanal(bars, k).map(l => ({ ...k, ...l, grupo: k.nombre, valores: recorta(l.valores) }))   // §486
    return [{ ...k, valores: recorta(k.tipo === 'maxPrevio' ? maximoPrevio(bars, k.n) : k.tipo === 'minPrevio' ? minimoPrevio(bars, k.n) : maximoHasta(bars, k.n)) }]
  })
  canalesS.push(...patronesDe(def, v, bars, i0))   // §486
  // V9.1077: la línea de tendencia bajista de la regla (lib/condiciones/indicadores.js lineaBajista), con lineasBajistasDe (abajo):
  // AMARILLA la vigente en la última vela y cada una que se rompe, de Q a la última vela o a la de la rotura; GRIS y discontinua las que
  // se rehacen o se invalidan sin romperse, de Q a su última vela vigente. Un punto ámbar en sus dos máximos de swing y un recuadro
  // ámbar en cada vela de rotura (con la orden en la línea, la primera cuyo máximo la supera; si no, la primera que cierra por encima).
  // Cada línea es un tramo de dos puntos (una recta en la escala de las velas). Solo lo que cae en el periodo.
  const puntosLinea = [], roturasLinea = []
  for (const u of lineasBajistasDe(def, v)) {
    const lb = lineaBajista(bars, u.L, u.R, u.N, u.invalidar), ult = bars.length - 1, vig = lb.porVela[ult], amarillas = [], grises = []
    const recta = (ln, t) => { const Q = lb.lista[ln.q], P = lb.lista[ln.p]; return Q.precio + (P.precio - Q.precio) * (t - Q.v) / (P.v - Q.v) }
    const sufijo = u.varias ? ` (${u.L}/${u.R}, ${u.N})` : ''
    for (const ln of lb.lineas) {
      const rot = u.orden ? ln.roturaOrden : ln.rotura, esVigente = vig && vig.q === ln.q && vig.p === ln.p
      const fin = rot != null ? rot : esVigente ? ult : ln.hasta, ini = Math.max(lb.lista[ln.q].v, i0)
      if (fin < i0) continue
      ;(rot != null || esVigente ? amarillas : grises).push([[ini - i0, recta(ln, ini)], [fin - i0, recta(ln, fin)]])
      for (const s of [lb.lista[ln.q], lb.lista[ln.p]]) if (s.v >= i0) puntosLinea.push({ date: bars[s.v].date, precio: s.precio })
      if (rot != null && rot >= i0) roturasLinea.push({ date: bars[rot].date, high: bars[rot].high, low: bars[rot].low })
    }
    if (grises.length) canalesS.push({ tipo: 'lineaBajista', nombre: `líneas bajistas anteriores${sufijo}`, color: '#8b98a8', discontinua: true, valores: [], tramos: grises })
    if (amarillas.length) canalesS.push({ tipo: 'lineaBajista', nombre: `línea bajista vigente o rota${sufijo}`, color: '#f2cc60', valores: [], tramos: amarillas })
  }
  // V9.1077: el stop en el mínimo de la vela que cierra bajo la EMA, solo el suyo (el activo, con «manda el más alto», es el mayor de
  // todos y va aparte): rojo punteado y en escalera, por operación, con la misma cuenta que el motor (cada cierre bajo la EMA con la
  // operación abierta sube el stop, desde la vela siguiente, al mínimo de esa vela; nunca baja).
  for (const s of (def.stops || []).filter(x => x?.tipo === 'emaMinimo')) {
    const n = typeof s.periodo === 'string' ? v[s.periodo.slice(1)] : s.periodo
    if (!Number.isInteger(n)) continue
    const cand = minimoBajoMedia(bars, 'EMA', n), tramos = []
    const ops = [...r.trades.filter(t => enPeriodo(t.entryDate)).map(t => [t.entryDate, t.exitDate]), ...(r.openPosition && enPeriodo(r.openPosition.entryDate) ? [[r.openPosition.entryDate, bars[bars.length - 1].date]] : [])]
    for (const [a, b] of ops) {
      const e = iBar.get(a), x = iBar.get(b), tramo = []
      let lvl = null
      for (let i = e + 1; i <= x; i++) { if (cand[i] != null && (lvl == null || cand[i] > lvl)) lvl = cand[i]; if (lvl != null && i >= i0) tramo.push([i - i0, lvl]) }
      if (tramo.length) tramos.push(tramo)
    }
    if (tramos.length) canalesS.push({ tipo: 'stopEma', nombre: `stop EMA (${n})`, color: '#f85149', escalera: true, punteada: true, valores: [], tramos })
  }
  // V9.1059: un punto en la vela de cada swing confirmado del periodo (los máximos arriba, los mínimos abajo).
  const puntosSwing = canales.filter(k => k.tipo === 'swing').flatMap(k => swings(bars, k.lado, k.L, k.R).lista.filter(s => s.v >= i0).map(s => ({ date: bars[s.v].date, lado: k.lado, precio: s.precio, confirmado: bars[s.conf].date })))
  // V9.1055: el stop activo (rojo), solo mientras hay operación abierta: el de su historial (stopHistory), en escalera.
  // V9.1057: y un tramo por operación ([[índice, nivel], …]): el gráfico dibuja cada uno con su propia línea, porque
  // lightweight-charts une los puntos de una serie por encima de los huecos (y dos operaciones seguidas no deben unirse). Solo las
  // operaciones que empiezan en el periodo, como las flechas (una que viene del calentamiento no está en la lista).
  // V9.1074: el stop activo va SIEMPRE, rojo punteado y por encima de la línea del SuperTrend (se revierte el ocultado de V9.1066:
  // la línea casi pegada y una vela por detrás es el stop de verdad). stopFinal: el stop de la operación que sigue abierta en la
  // última vela (su etiqueta en el eje de precios), o null.
  let stopFinal = null
  if ((def.stops || []).length) {
    const fechas = corte.periodo.map(x => x.date), st = fechas.map(() => null), tramos = []
    const pinta = (desde, hasta, hist, fijo) => { const h = (hist || []).filter(x => x.stopPx != null).sort((a, b) => a.date.localeCompare(b.date)), tramo = []; fechas.forEach((d, k) => { if (d < desde || d > hasta) return; let x = h.length ? h[0].stopPx : fijo; for (const y of h) if (y.date <= d) x = y.stopPx; st[k] = x ?? null; if (x != null) tramo.push([k, x]) }); if (tramo.length) tramos.push(tramo) }
    for (const t of r.trades) if (enPeriodo(t.entryDate)) pinta(t.entryDate, t.exitDate, t.stopHistory, t.stopPx)
    // V9.1066: la abierta, con su historial (antes, toda con el nivel del último día: una línea plana por encima del precio).
    if (r.openPosition && enPeriodo(r.openPosition.entryDate)) pinta(r.openPosition.entryDate, fechas[fechas.length - 1], r.openPosition.stopHistory, r.openPosition.stopPx)
    if (r.openPosition && enPeriodo(r.openPosition.entryDate)) stopFinal = st[st.length - 1] ?? null
    if (st.some(x => x != null)) canalesS.push({ tipo: 'stop', nombre: 'stop activo', color: '#ff7b72', escalera: true, punteada: true, valores: st, tramos })
    // V9.1062: donde el stop activo coincide con el mínimo de swing en vigor, solo el rojo (no dos líneas una encima de otra).
    for (const k of canalesS) if (k.tipo === 'swing' && k.lado === 'min' && !k.punteada) k.valores = k.valores.map((x, j) => x != null && st[j] === x ? null : x)
  }
  const c = precios(bars, 'close')
  // §486: la fuerza relativa solo la tiene el servidor (los avisos lo dicen): sin su dato, sin panel.
  const oscS = osciladores.filter(o => o.tipo !== 'fuerza' || bars.some(b => Number.isFinite(b.rsPercentil))).map(o => {
    if (o.tipo === 'fuerza') return { ...o, lineas: [{ nombre: o.nombre, valores: recorta(bars.map(b => Number.isFinite(b.rsPercentil) ? b.rsPercentil : null)) }] }
    if (o.tipo === 'volatilidad') return { ...o, lineas: [{ nombre: o.nombre, valores: recorta(volatilidadAnualizada(bars, o.periodo)) }] }
    if (o.tipo === 'volumen') { const mv = recorta(mediaVolumenPrevia(bars, o.n)); return { ...o, barras: recorta(precios(bars, 'volume')), lineas: [{ nombre: `su media de ${o.n}`, valores: mv }, ...o.niveles.map(y => ({ nombre: `listón de ${y.uso}`, liston: true, uso: y.uso, valores: mv.map(x => x == null ? null : x * y.valor) }))] } }
    if (o.tipo === 'rsi') return { ...o, lineas: [{ nombre: o.nombre, valores: recorta(rsi(bars, o.periodo)) }, ...(o.media ? [{ nombre: `Su media de ${o.media}`, valores: recorta(rsiMedia(bars, o.periodo, o.media)) }] : [])] }
    if (o.tipo === 'macd') { const m = macd(bars, o.rapida, o.lenta, o.senal); return { ...o, nivel: 0, lineas: [{ nombre: 'MACD', valores: recorta(m.linea) }, { nombre: 'Señal', valores: recorta(m.senal) }] } }
    if (o.tipo === 'impulse') { const m = impulseMacd(bars, o.n, o.senal); return { ...o, nivel: 0, lineas: [{ nombre: 'Impulse MACD', valores: recorta(m.linea) }, { nombre: 'Señal', valores: recorta(m.senal) }] } }   // §443
    if (o.tipo === 'roc') return { ...o, lineas: [{ nombre: o.nombre, valores: recorta(c.map((x, t) => t >= o.n && x != null && c[t - o.n] != null ? (x / c[t - o.n] - 1) * 100 : null)) }] }
    const a = atr(bars, o.periodo)
    return { ...o, lineas: [{ nombre: o.nombre, valores: recorta(a.map((x, t) => x != null && c[t] != null ? x / c[t] * 100 : null)) }] }
  })
  // Las franjas: cada fila del filtro (las del índice, en sus velas) y de la compra, con lo que hace la fila (con NO o «cruza»).
  const franjas = [], filtro = leeFiltro(def), compra = leeCompra(def)
  const serieFila = (f, quien) => quien && quien !== 'valor'
    ? enReferencia({ id: `senales|${JSON.stringify(envuelve(f))}`, serie: (vs) => serieCond(envuelve(f), vs, v) }, bars, referencias[quien] || [], {})
    : serieCond(envuelve(f), bars, v, {})
  const etiqueta = (f, quien) => `${quien && quien !== 'valor' ? `${quien}: ` : ''}${nombreCond(f.cond.c)}`
  const filtroS = []
  if (filtro.ok) for (const f of filtro.filas) { const s = serieFila(f, f.quien); filtroS.push(s); franjas.push({ tarjeta: 'filtro', nombre: etiqueta(f, f.quien), frase: fraseFila(f, v, {}, f.quien), cumple: recorta(s) }) }
  if (compra.ok) for (const f of compra.filas) franjas.push({ tarjeta: 'compra', nombre: etiqueta(f), frase: fraseFila(f, v), cumple: recorta(serieFila(f)) })
  // V9.1057: y las piezas (docs/builder.md, §23). «Supera el máximo de N velas»: el máximo de la vela supera el de las N anteriores,
  // como la orden en el nivel de ruptura del motor. «Toca el stop»: la vela en que el motor vende por un stop (las salidas por stop
  // son las que traen su nivel, stopPx). «Con operación abierta»: de la compra a la venta, las dos incluidas, como la línea roja.
  // Como las flechas, solo las operaciones que empiezan en el periodo.
  const ord = def.entrada?.orden, conStops = (def.stops || []).length > 0
  if (ord?.tipo === 'ruptura') {
    const n = typeof ord.nivel?.velas === 'string' ? v[ord.nivel.velas.slice(1)] : ord.nivel?.velas
    if (Number.isInteger(n) && n > 0) { const mp = maximoPrevio(bars, n); franjas.push({ tarjeta: 'pieza', nombre: `Supera el máximo de ${n} velas`, frase: `El máximo de la vela supera el máximo de las ${n} velas anteriores (sin contar la actual): ahí compra la orden en el nivel de ruptura si no hay operación abierta.`, cumple: recorta(bars.map((b, k) => mp[k] == null || b.high == null ? null : b.high > mp[k])) }) }
  }
  // V9.1059: la orden en el último máximo de swing («Supera el último máximo de swing»: el máximo de la vela supera el nivel de la
  // orden, el último swing confirmado aún sin superar) y las filas de «Vendo cuando…» con una condición de swing.
  if (ord?.tipo === 'swing') {
    const L = typeof ord.nivel?.izquierda === 'string' ? v[ord.nivel.izquierda.slice(1)] : ord.nivel?.izquierda, R = typeof ord.nivel?.derecha === 'string' ? v[ord.nivel.derecha.slice(1)] : ord.nivel?.derecha
    if (Number.isInteger(L) && Number.isInteger(R)) { const lv = ordenSwing(bars, L, R); franjas.push({ tarjeta: 'pieza', nombre: `Supera el último máximo de swing (${L}/${R})`, frase: 'El máximo de la vela supera el último máximo de swing confirmado que aún no se había superado: ahí compra la orden si no hay operación abierta. Cada swing, una sola vez.', cumple: recorta(bars.map((b, k) => lv[k] != null && b.high != null && b.high > lv[k])) }) }
  }
  // V9.1077: la orden en la línea de tendencia bajista («Supera la línea bajista»: el máximo de la vela supera el nivel de la orden).
  if (ord?.tipo === 'lineaBajista') {
    const u = lineasBajistasDe(def, v).find(x => x.orden)
    if (u) { const lv = lineaBajista(bars, u.L, u.R, u.N, u.invalidar).orden; franjas.push({ tarjeta: 'pieza', nombre: `Supera la línea bajista (${u.L}/${u.R}, ${u.N})`, frase: 'El máximo de la vela supera la línea de tendencia bajista vigente al cierre de la anterior, si aún no se había superado: ahí compra la orden si no hay operación abierta. Cada línea, una sola vez.', cumple: recorta(bars.map((b, k) => lv[k] != null && b.high != null && b.high > lv[k])) }) }
  }
  const venta = leeVenta(def)
  if (venta.ok) for (const f of venta.filas) if (CONDICIONES_SWING.includes(f.cond.c) || CONDICIONES_SUPERTREND.includes(f.cond.c)) franjas.push({ tarjeta: 'venta', color: '#f0883e', nombre: etiqueta(f), frase: fraseFila(f, v), cumple: recorta(serieFila(f)) })
  if (ord?.tipo === 'ruptura' || ord?.tipo === 'swing' || conStops) {
    const fechasP = corte.periodo.map(x => x.date)
    const ops = r.trades.filter(t => enPeriodo(t.entryDate))
    if (conStops) { const toques = new Set(ops.filter(t => t.stopPx != null).map(t => t.exitDate)); franjas.push({ tarjeta: 'pieza', color: '#ff7b72', nombre: 'Toca el stop', frase: 'La vela en que el precio toca el stop activo y el motor vende.', cumple: fechasP.map(d => toques.has(d)) }) }
    const abiertas = [...ops.map(t => [t.entryDate, t.exitDate]), ...(r.openPosition && enPeriodo(r.openPosition.entryDate) ? [[r.openPosition.entryDate, fechasP[fechasP.length - 1]]] : [])]
    franjas.push({ tarjeta: 'pieza', color: '#3fb950', nombre: 'Con operación abierta', frase: 'De la vela de la compra a la de la venta, las dos incluidas.', cumple: fechasP.map(d => abiertas.some(([a, b]) => d >= a && d <= b)) })
  }
  const bloqueado = filtroS.length ? recorta(Y(...filtroS)).map(x => x !== true) : corte.periodo.map(() => false)
  if (filtro.ok && filtro.filas.some(f => f.quien !== 'valor' && !(referencias[f.quien] || []).length)) avisos.push(`No hay velas de ${filtro.filas.find(f => f.quien !== 'valor').quien}: el filtro no deja comprar nunca.`)
  if (hojas(def).some(x => x.c === 'fuerzaRelativaPercentil')) avisos.push('La fuerza relativa no se puede calcular aquí (necesita todo el Nasdaq-100, que solo tiene el servidor): sus filas salen sin dato y no compra con ellas. En el gráfico de la Watchlist sí se calcula.')
  return { velas: corte.periodo, medias: mediasS, canales: canalesS, puntosSwing, puntosLinea, roturasLinea, puntosSenal, osciladores: oscS, franjas, bloqueado, compras, ventas, operaciones, stopFinal, avisos, calentamiento: { pedidas: nCal, recibidas: corte.calentamientoReal },
    ordenEnMaximo: leeOrden(def).modo === 'maximo', ventasCondicion: leeVenta(def).filas.length }
}
