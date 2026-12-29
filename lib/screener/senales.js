// lib/screener/senales.js — «Da señal de compra con…» del screener (parte 2, fase 2b; docs/screener.md §11). Lógica PURA.
//
// senalDe({ def, params, velas, referencias }) mira en qué vela, de las últimas VELAS_SENAL, la estrategia de tarjetas «da señal
// de compra», con el MISMO motor que el paso 1 (lib/editor/interprete.js), sobre velas DIARIAS CERRADAS (la vela en curso ya quitada):
//   · Órdenes que se deciden al cierre (a la apertura siguiente, al cierre, stop o límite): la vela k da señal si al cierre de k se
//     cumplen la señal de compra y el filtro de mercado (interpreta con ctx.senalCompra) y la estrategia NO tiene la operación
//     abierta en k. Con la orden a la apertura, la compra sería en la vela siguiente: si k es la última, MAÑANA.
//     «Abierta en k»: comprada en k o antes (con la orden al cierre, antes de k: compra al cierre de esa misma vela) y aún no
//     vendida al terminar k (una venta en k la deja fuera en k).
//   · Órdenes en un nivel dentro de la vela (ruptura del máximo de N velas, último máximo de swing, línea del SuperTrend, línea
//     bajista): sin la vela de mañana no se sabe si se tocará el nivel, así que la señal es la vela en que la estrategia COMPRÓ
//     (tocó el nivel). Es la misma vela que marca el gráfico del paso 1.
// Devuelve { hace, fecha, tipo, precio, ultima, velas } o, sin señal en esas velas, { hace: null, ultima, velas }:
//   hace: 0 = la última vela cerrada, 1 = la anterior…; fecha: la de esa vela; tipo: 'cierre' | 'nivel'; precio: el de compra en
//   las de nivel (null en las otras: aún no se ha comprado); ultima: la fecha de la última vela usada; velas: cuántas.
// §422: con conSalida, además salida: { tipo: 'cierre' (la venta se ha decidido al cierre de la última vela: vendería a la apertura siguiente)
//   | 'orden' (§470: al cierre de la última vela hay que poner la orden de venta en precio) | 'nivel' (vendió dentro de la última vela: stop u objetivo), precio (null en las de cierre), motivo } o null. Una venta a la apertura de la
//   última vela que ya se decidió al cierre de la anterior no cuenta: su aviso fue el de la anterior.
import { interpreta } from '../editor/interprete'
import { valoresDe } from '../editor/definicion'
import { calentamientoDe } from '../builder/senales'
import { semanalesDesdeDiarias, lunesDeSemana } from '../velasSemanales'

export const VELAS_SENAL = 20             // el N más alto que se puede pedir («en las últimas N velas»)
export const ORDENES_NIVEL = ['ruptura', 'swing', 'supertrend', 'lineaBajista', 'patron']   // §402: y en la entrada del patrón

export function senalDe({ def, params = {}, velas, referencias = {}, intervalo = 'diario', conSalida = false }) {
  const bars = (velas || []).filter(b => b && b.date)
  const n = bars.length
  if (!n) return null
  const v = valoresDe(def, params)
  const ultima = bars[n - 1].date
  const nCal = calentamientoDe(def, v, intervalo === 'semanal' ? 'semanal' : 'diario')
  if (n < nCal + VELAS_SENAL) return { hace: null, ultima, velas: n, error: `pocas velas (${n}; la regla pide ${nCal} de calentamiento)` }
  const refs = Object.fromEntries(Object.entries(referencias).map(([k, xs]) => [k, (xs || []).filter(b => b.date <= ultima)]))
  const r = interpreta(def, bars, v, { referencias: refs, senalCompra: true, ...(conSalida ? { senalVenta: true } : {}) })
  const fin = (o) => (conSalida ? { ...o, salida: r.senalVenta || null } : o)
  const idx = new Map(bars.map((b, k) => [b.date, k]))
  const ops = [...r.trades, ...(r.openPosition ? [r.openPosition] : [])]
  const tipoOrden = def?.entrada?.orden?.tipo
  const desde = n - VELAS_SENAL
  if (ORDENES_NIVEL.includes(tipoOrden)) {
    let mejor = null
    for (const t of ops) { const k = idx.get(t.entryDate); if (k != null && k >= desde && (!mejor || k > mejor.k)) mejor = { k, precio: t.entryPrice } }
    return fin(mejor ? { hace: n - 1 - mejor.k, fecha: bars[mejor.k].date, tipo: 'nivel', precio: mejor.precio, ultima, velas: n } : { hace: null, ultima, velas: n })
  }
  const s = r.senalCompra || []
  const alCierre = tipoOrden === 'cierre'
  const tramos = ops.map(t => [idx.get(t.entryDate), t.exitDate ? idx.get(t.exitDate) : Infinity]).filter(([e]) => e != null)
  const dentro = (k) => tramos.some(([e, x]) => (alCierre ? e < k : e <= k) && x > k)
  for (let k = n - 1; k >= desde; k--) if (s[k] === true && !dentro(k)) return fin({ hace: n - 1 - k, fecha: bars[k].date, tipo: 'cierre', precio: null, ultima, velas: n })
  return fin({ hace: null, ultima, velas: n })
}

// ¿Pasa con «en las últimas N velas»? (N ≥ 1; 1 = solo la última).
export const pasaSenal = (hace, N) => hace != null && hace < N
// El texto de la celda: «la última», «hace 1 vela», «hace 3 velas».
export const textoHace = (hace) => hace == null ? '—' : hace === 0 ? 'la última' : `hace ${hace} vela${hace === 1 ? '' : 's'}`

// §399: la MISMA señal con las velas que se elijan (alertas «Señal de una estrategia», Señales de la Watchlist y el filtro del screener).
// velas y referencias = diarias CERRADAS. intervalo 'diario' = senalDe tal cual. 'semanal' = con SEMANAS CERRADAS hechas con las diarias
// (semanalesDesdeDiarias, como el paso 1 y los planes): la última semana cuenta si su última sesión es un viernes; si no (semana a medio
// hacer, o viernes festivo), hasta que llegue una sesión de la semana siguiente se usa la anterior. «hace» cuenta semanas y la fecha es la
// ÚLTIMA SESIÓN de esa semana (la de su cierre), no el lunes.
const diaSemana = (f) => new Date(f + 'T00:00:00Z').getUTCDay()
export function corteSemanal(diarias) {
  const d = (diarias || []).filter(v => v && v.date), n = d.length
  if (!n) return null
  const ult = d[n - 1].date
  if (diaSemana(ult) === 5) return ult
  const lunes = lunesDeSemana(ult)
  for (let k = n - 2; k >= 0; k--) if (lunesDeSemana(d[k].date) !== lunes) return d[k].date
  return null
}
// ultimaCerrada: quien llama ya sabe que la última vela cierra la semana (el comprobador de alertas, con cierreSemanal).
export function senalConVelas({ def, params = {}, velas, referencias = {}, intervalo = 'diario', ultimaCerrada = false, conSalida = false }) {
  if (intervalo !== 'semanal') return senalDe({ def, params, velas, referencias, conSalida })
  const d = (velas || []).filter(v => v && v.date)
  if (!d.length) return null
  const corte = ultimaCerrada ? d[d.length - 1].date : corteSemanal(d)
  if (!corte) return { hace: null, ultima: d[d.length - 1].date, velas: 0, error: 'aún no ha cerrado ninguna semana' }
  const hasta = (xs) => (xs || []).filter(v => v && v.date && v.date <= corte)
  const dd = hasta(d), cierreDe = new Map()
  for (const v of dd) cierreDe.set(lunesDeSemana(v.date), v.date)
  const sem = (xs) => semanalesDesdeDiarias(hasta(xs))
  const r = senalDe({ def, params, velas: sem(dd), referencias: Object.fromEntries(Object.entries(referencias).map(([k, xs]) => [k, sem(xs)])), intervalo: 'semanal', conSalida })
  if (!r) return r
  const aCierre = (f) => (f ? cierreDe.get(lunesDeSemana(f)) || f : f)
  return { ...r, ...(r.fecha ? { fecha: aCierre(r.fecha) } : {}), ultima: aCierre(r.ultima), semanal: true }
}
