// lib/builder/entraSale.js — §341: CÓMO ENTRA Y SALE una estrategia dentro de un plan, en una línea (y el detalle en el tooltip). Una
// parte «Con una estrategia» opera con las ÓRDENES de su estrategia (lib/planes/plan.js operaEstrategia): entra al precio de su orden
// (a la apertura, al romper un máximo…) y sale con sus stops en cuanto el precio los toca y con sus ventas a la apertura siguiente. Las
// REGLAS de la cartera, en cambio, se miran al cierre y lo que hacen se hace a la apertura de la vela siguiente. Puro.
import { leeOrden, leeVenta, leeProteccion, fraseCompra, fraseStopTarjeta, vendeConOrden, fraseOrdenVenta } from './tarjetas'
import { valoresDe } from '../editor/definicion'

const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : x)
const params = (p) => { try { return typeof p === 'string' ? JSON.parse(p || '{}') : (p || {}) } catch (_) { return {} } }

export const FRASE_REGLAS = 'Las reglas se miran al cierre y lo que hacen se hace a la apertura de la vela siguiente.'

// ¿La estrategia compra con una orden DENTRO del día (rotura, stop, al cierre…) y no a la apertura de la vela siguiente?
export const entraDentroDelDia = (def) => { const o = def?.entrada?.orden; return !!o?.tipo && o.tipo !== 'apertura' }

// Cómo entra, en pocas palabras.
export function comoEntra(def, valores = {}) {
  const r = leeOrden(def), v = (x) => num(typeof x === 'string' && x.startsWith('$') ? valores[x.slice(1)] : x)
  if (r.modo === 'apertura') return 'a la apertura de la vela siguiente a la señal'
  if (r.modo === 'maximo') return Number(v(r.velas)) > 1 ? `al superar el máximo de las ${v(r.velas)} últimas velas` : 'al superar el máximo de la vela de la señal'
  if (r.modo === 'ruptura') return `al superar el máximo de las ${v(r.velas)} velas anteriores`
  if (r.modo === 'swing') return 'al superar el último máximo de swing'
  if (r.modo === 'lineaBajista') return 'al romper la línea de tendencia bajista'
  if (r.modo === 'supertrend') return 'al tocar la línea del SuperTrend'
  if (r.modo === 'patron') return 'en la entrada del patrón'   // §403
  if (def?.entrada?.orden?.tipo === 'cierre') return 'al cierre de la vela de la señal'
  return 'con una orden dentro del día'
}

// { corta, larga } de una estrategia (su foto: { definition, params }). corta = la línea a la vista; larga = el tooltip.
export function entraSale(estrategia) {
  const def = estrategia?.definition
  if (!def) return null
  let valores = {}
  try { valores = valoresDe(def, params(estrategia.params)) } catch (_) {}
  const p = leeProteccion(def), ventas = leeVenta(def).filas.length > 0 || (def.salidas || []).some(s => s?.tipo === 'condicion')
  const sale = []
  if (p.stops.length) sale.push('sus stops (en cuanto el precio los toca)')
  if (p.objetivo.estado !== 'ninguno') sale.push('su objetivo (en cuanto lo toca)')
  if (ventas) sale.push(vendeConOrden(def) ? 'sus ventas (con una orden en el mínimo de la vela de la señal)' : 'sus ventas (a la apertura de la vela siguiente)')
  if (p.tiempo.estado !== 'ninguno') sale.push('su tope de velas')
  const corta = `Entra ${comoEntra(def, valores)} · sale con ${sale.length ? sale.join(', ') : 'nada (sin stops ni ventas: hasta el final)'}`
  let larga = ''
  try { larga = [fraseCompra(def, valores), fraseOrdenVenta(def, valores)].filter(Boolean).join(' ') } catch (_) {}
  const st = p.stops.map(({ s }) => { try { return fraseStopTarjeta(s, valores) } catch (_) { return 'un stop' } })
  if (st.length) larga += ` Con ${st.join(' y ')}.`
  return { corta, larga: `Opera con las órdenes de su estrategia, al precio de cada orden. ${larga}`.trim() }
}
