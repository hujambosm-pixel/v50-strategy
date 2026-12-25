// lib/buscadorServidor.js — la fila de «Buscar» (docs/builder.md §424), a partir de lo que /api/multibacktest YA ha calculado: las operaciones
// de cada valor (assetResults) y el reparto de la cartera (curves). Añade las cifras por periodo, las del S&P 500 y el QQQ y, si la
// cartera gana al S&P 500, las COPIAS AL AZAR: compran en días al azar con la misma frecuencia que la estrategia en cada valor (solo en
// los días en que ese valor estaba en la lista) y venden con SUS MISMAS reglas y stops (interpreta con ctx.entradasForzadas, como
// docs/builder.md §43); se reparten con las mismas funciones (lib/asignaCartera.js, lib/prioridadCartera.js) y comisiones.
import { interpreta } from './editor/interprete'
import { asignaCartera, metricasCartera } from './asignaCartera'
import { candidatoDe, creaPuntuador } from './prioridadCartera'
import { generador, semillaDe } from './azar'
import { cifrasDe, curvaCorta } from './buscador'
import { mantieneLista } from './mantenerLista'

const mediana = (v) => { const x = [...v].sort((a, b) => a - b); return x.length ? x[x.length >> 1] : null }
const redondea = (v) => v.map(x => x == null ? null : +x.toFixed(4))
const respira = () => new Promise(r => setImmediate(r))   // el servidor sigue atendiendo a la app mientras calcula

// Las del índice, siempre de principio a fin del periodo pedido (iguales en todas las filas, también en las de velas semanales).
export function cifrasDeIndice(velas, desde, hasta) {
  const c = (velas || []).filter(v => v.date >= desde && v.date <= hasta).map(v => ({ date: v.date, value: v.close }))
  if (c.length < 2) return null
  const { r, d } = cifrasDe(c)
  return { r: redondea(r), d: redondea(d), c: curvaCorta(c) }
}

// Lo que hace falta de cada valor para inventar compras: las velas en que se podía comprar y con qué probabilidad hacerlo.
// tasa = compras de la estrategia ÷ velas en que podía comprar y no tenía ese valor (la vela de compra cuenta como libre).
export function valoresParaCopias(assetResults, puede) {
  const out = []
  for (const ar of assetResults) {
    const bars = ar.dataCal ?? ar.data, ix = new Map(bars.map((b, i) => [b.date, i])), ocupada = new Uint8Array(bars.length)
    const trades = (ar.trades || []).filter(t => ix.has(t.entryDate))
    if (!trades.length) continue
    for (const t of trades) for (let i = ix.get(t.entryDate) + 1, x = ix.get(t.exitDate) ?? bars.length - 1; i <= x; i++) ocupada[i] = 1
    const velas = []
    let libres = 0
    for (let i = 1; i < bars.length; i++) if (bars[i].date >= ar.startDate && puede(ar.symbol, bars[i].date)) { velas.push(i); if (!ocupada[i]) libres++ }
    if (velas.length) out.push({ ar, bars, velas, tasa: Math.min(1, trades.length / Math.max(libres, trades.length)) })
  }
  return out
}
// Las operaciones de UNA copia en un valor, con la forma de las de la estrategia; lo abierto, al último cierre.
export function operacionesAlAzar(v, definicion, params, referencias, rnd) {
  const forz = new Set()
  for (const i of v.velas) if (rnd() < v.tasa) forz.add(i)
  if (!forz.size) return []
  const r = interpreta(definicion, v.bars, params, { referencias, entradasForzadas: forz }), ult = v.bars[v.bars.length - 1]
  const ops = r.trades.map(t => ({ ...t }))
  if (r.openPosition) ops.push({ entryDate: r.openPosition.entryDate, entryPrice: r.openPosition.entryPrice, stopPx: r.openPosition.stopPx, exitDate: ult.date, exitPrice: ult.close, _virtualClose: true })
  return ops.filter(t => t.entryPrice > 0 && t.exitPrice > 0).map(t => ({ ...t, pnlPct: (t.exitPrice / t.entryPrice - 1) * 100 }))
}

// §437: la fila de «Buy&Hold de la lista»: la misma forma, sin copias al azar ni orden de compra.
export function filaDeMantener({ assetResults, fechas, desde, hasta, capitalIni, comisiones, mascara = null, sp500Data, qqqData }) {
  if (!fechas?.length) return { error: 'sin velas en el periodo' }
  // mayor: el valor que más pesa al final y lo que habría dado la lista sin él (una sola empresa puede explicar casi todo).
  const con = (activos) => mantieneLista({ activos, fechas, mascara, capitalIni, comisiones }), m = con(assetResults), top = m.pesos[0]
  const mayor = top && assetResults.length > 1 ? { s: top[0], peso: +top[1].toFixed(1), sin: redondea([cifrasDe(con(assetResults.filter(a => a.symbol !== top[0])).curva, { base: capitalIni }).r[2]])[0] } : null
  const c = cifrasDe(m.curva, { base: capitalIni })
  return { r: redondea(c.r), d: redondea(c.d), final: m.curva[m.curva.length - 1].value, ops: m.ops, invertido: +m.invertido.toFixed(1), desde: fechas[0], hasta: fechas[fechas.length - 1], valores: assetResults.length,
    c: curvaCorta(m.curva, capitalIni), sp: cifrasDeIndice(sp500Data, desde, hasta), qqq: cifrasDeIndice(qqqData, desde, hasta), azar: null, orden: null, mayor }
}

export async function filaDelBuscador({ assetResults, executedTrades, fechas, desde, hasta, capitalIni, comisiones, sizeRules, calculoPrioridad, sp500Data, sp500DataTf, qqqData,
  definicion = null, params = {}, referencias = {}, puede = () => true, copias = 0, ordenes = 0, semilla = 'buscador', siempre = false }) {
  if (!fechas?.length) return { error: 'sin velas en el periodo' }
  const precios = {}, dateIdxMap = {}
  for (const ar of assetResults) { precios[ar.symbol] = ar.data; const m = {}; ar.data.forEach((d, i) => { m[d.date] = i }); dateIdxMap[ar.symbol] = m }
  const met = metricasCartera(executedTrades, precios, fechas, capitalIni)
  const mias = cifrasDe(met.curva, { base: capitalIni }), sp = cifrasDeIndice(sp500Data, desde, hasta), qqq = cifrasDeIndice(qqqData, desde, hasta)
  const fila = { r: redondea(mias.r), d: redondea(mias.d), final: met.curva[met.curva.length - 1].value, ops: executedTrades.length, invertido: +met.capInvPct.toFixed(1),
    desde: fechas[0], hasta: fechas[fechas.length - 1], valores: assetResults.length, c: curvaCorta(met.curva, capitalIni), sp, qqq, azar: null, orden: null }
  if (!sp || (!siempre && !(mias.r[2] > sp.r[2]))) return fila
  const n = assetResults.length, rnd = generador(semillaDe(String(semilla)))
  const opciones = { modo: 'concentrado', capitalIni, n, comisiones, maxPosiciones: sizeRules.maxPosiciones ?? 5, prioridad: sizeRules.prioridad ?? 'alfabetico',
    criterioUso: sizeRules.criterioUso ?? 'desempate', rsGateThr: sizeRules.rsGateThr ?? 0, momGateThr: sizeRules.momGateThr ?? 10, proxGateThr: sizeRules.proxGateThr ?? 10 }
  const puntua = creaPuntuador({ prioridad: opciones.prioridad, momentumN: sizeRules.momentumN ?? 20, rsWindow: sizeRules.rsWindow ?? 63, scoreMap: sizeRules.scoreMap ?? null,
    symbolsList: assetResults.map(a => a.symbol), sp500Data: sp500DataTf, dataMap: precios, dateIdxMap, calculoPrioridad })
  const cartera = (cands) => { const x = asignaCartera(cands, opciones); return cifrasDe(metricasCartera(x.ejecutadas, precios, fechas, capitalIni).curva, { base: capitalIni }).r }
  // El orden de compra: las mismas operaciones de la estrategia, repartidas al azar entre las que dan señal el mismo día.
  if (ordenes > 0) {
    const base = assetResults.flatMap(ar => (ar.trades || []).map(t => candidatoDe(ar, t))), v = []
    for (let k = 0; k < ordenes; k++) {
      const x = asignaCartera(base.map(c => ({ ...c, _ps: rnd() })), { ...opciones, prioridad: 'azar', criterioUso: 'desempate' })
      v.push(cifrasDe(metricasCartera(x.ejecutadas, precios, fechas, capitalIni).curva, { base: capitalIni }).r[2]); await respira()
    }
    v.sort((a, b) => a - b)
    fila.orden = redondea([v[Math.floor(v.length * 0.05)], v[Math.ceil(v.length * 0.95) - 1]])
  }
  if (copias > 0 && definicion) {
    const vals = valoresParaCopias(assetResults, puede), R = [[], [], []]
    let ops = 0
    for (let c = 0; c < copias; c++) {
      const cands = []
      let t0 = Date.now()
      for (const v of vals) {
        for (const t of operacionesAlAzar(v, definicion, params, referencias, rnd)) { const x = candidatoDe(v.ar, t); x._ps = puntua(x); cands.push(x) }
        if (Date.now() - t0 > 40) { await respira(); t0 = Date.now() }
      }
      ops += cands.length
      cartera(cands).forEach((x, k) => R[k].push(x)); await respira()
    }
    const pct = R.map((v, k) => fila.r[k] == null ? null : +(v.filter(x => x != null && x < fila.r[k]).length / v.length * 100).toFixed(1))
    fila.azar = { n: copias, pct, mediana: redondea(R.map(mediana)), senales: Math.round(ops / copias), mias: assetResults.reduce((s, a) => s + (a.trades || []).length, 0) }
  }
  return fila
}
