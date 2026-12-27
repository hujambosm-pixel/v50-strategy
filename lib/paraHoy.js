// lib/paraHoy.js — «Para hoy», en la Watchlist (docs/builder.md §427; boceto bocetos/oportunidades-hoy.html). Lógica PURA.
//
// planDe: qué haría una estrategia de tarjetas con un valor en la PRÓXIMA sesión, con el MISMO motor del paso 1 (lib/editor/interprete.js):
//   · se le añade al final una vela inventada que toca cualquier orden de compra. Si con ella compra, hay una orden puesta (o compra a la
//     apertura): el precio de entrada y el stop son los que pone el motor, sin copiar aquí ninguna regla.
//   · si no, y compró hace poco (y no toca vender ya) (3 sesiones; con velas semanales, la última semana), ya ha entrado.
// Con velas semanales se usan semanas CERRADAS (corteSemanal); si la orden ya se ha tocado en los días de esta semana, «ya ha entrado».
// LA SALIDA: el stop que pone la estrategia. Si no pone ninguno al comprar (las «23»), la media bajo la que sale, y se avisa; si no hay ni
// eso, el mínimo de las 10 últimas velas. El riesgo = (entrada − salida) ÷ entrada.
// Ejemplo: orden a 100 y stop a 95 → riesgo 5 %; para arriesgar 100, 100 ÷ 5 = 20 acciones, 2.000.
import { interpreta } from './editor/interprete'
import { resuelve, valoresDe } from './editor/definicion'
import { media } from './condiciones/indicadores'
import { calentamientoDe } from './builder/senales'
import { semanalesDesdeDiarias, lunesDeSemana } from './velasSemanales'
import { enSuDia } from './planes/estrategia'
import { corteSemanal, ORDENES_NIVEL } from './screener/senales'
import { evaluaVista } from './screener/filtros'
import { normalizaVista } from './screener/vista'

export const RECIENTES = 3            // sesiones: «ya ha entrado» solo si fue hace poco
export const CERCA_NIVEL = 3          // %: las órdenes que están siempre puestas (rupturas, swings…) salen solo si el precio está así de cerca
const masDias = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
const pasado = (xs, f) => (xs || []).filter(b => b && b.date && b.date <= f)

// La media bajo la que vende: la de la condición «el precio está por debajo de su media» de un stop que sube o de una salida.
export function mediasDeSalida(def, v) {
  const out = [], mira = (x) => {
    if (Array.isArray(x)) return x.forEach(mira)
    if (!x || typeof x !== 'object') return
    if (x.c === 'precioVsMedia') { const p = resuelve(x.p || {}, v); if (p.lado === 'debajo' && Number.isInteger(p.periodo)) out.push({ tipo: p.tipo, periodo: p.periodo }) }
    for (const [k, y] of Object.entries(x)) if (k !== 'p') mira(y)
  }
  mira((def.stops || []).map(s => s.si)); mira((def.salidas || []).map(s => s.si))
  return out
}
function salidaDe({ def, v, bars, entrada, stop }) {
  if (stop != null && stop < entrada) return { salida: stop, por: 'stop' }
  const L = bars.length - 1, ms = mediasDeSalida(def, v).map(m => ({ x: media(bars, m.tipo, m.periodo)[L], m })).filter(o => o.x != null && o.x < entrada).sort((a, b) => b.x - a.x)
  if (ms.length) return { salida: ms[0].x, por: 'media', media: `${ms[0].m.tipo} ${ms[0].m.periodo}` }
  const min = Math.min(...bars.slice(-10).map(b => b.low))
  return min < entrada ? { salida: min, por: 'minimo' } : { salida: null, por: null }
}

// velas y referencias: DIARIAS cerradas. Devuelve null (nada) o { estado: 'pendiente' | 'entro', orden: 'toca' | 'apertura', senal (fecha),
// entrada, entro (fecha) | null, salida, por: 'stop' | 'media' | 'minimo', media?, riesgo (%), semanal, ultima }; { error } si faltan velas.
export function planDe({ def, params = {}, velas, referencias = {}, intervalo = 'diario' }) {
  const semanal = intervalo === 'semanal', d = (velas || []).filter(b => b && b.date)
  if (!d.length) return { error: 'sin velas' }
  const corte = semanal ? corteSemanal(d) : d[d.length - 1].date
  if (!corte) return { error: 'aún no ha cerrado ninguna semana' }
  const sem = (xs) => semanal ? semanalesDesdeDiarias(pasado(xs, corte)) : pasado(xs, corte)
  const bars = sem(d), resto = d.filter(b => b.date > corte), n = bars.length, v = valoresDe(def, params)
  if (n < calentamientoDe(def, v, semanal ? 'semanal' : 'diario') + 20) return { error: 'pocas velas' }
  const ctx = { referencias: Object.fromEntries(Object.entries(referencias).map(([k, xs]) => [k, sem(xs)])) }
  const u = bars[n - 1], tipo = def.entrada?.orden?.tipo, limite = tipo === 'limite', fin = (o) => ({ ...o, riesgo: o.salida == null ? null : (o.entrada - o.salida) / o.entrada * 100, semanal, ultima: d[d.length - 1].date })
  const sig = { date: masDias(semanal ? lunesDeSemana(u.date) : u.date, semanal ? 7 : 1), open: u.close, close: u.close, high: limite ? u.close : u.close * 10, low: limite ? u.close / 10 : u.close, volume: u.volume }
  const con = interpreta(def, [...bars, sig], v, ctx), fecha = tipo === 'cierre' ? u.date : sig.date
  const op = [con.openPosition, con.trades[con.trades.length - 1]].find(o => o && o.entryDate === fecha)
  if (op) {
    if (ORDENES_NIVEL.includes(tipo) && (op.entryPrice / u.close - 1) * 100 > CERCA_NIVEL) return null
    const g = (con.grafico?.ordenes || []).find(o => o.entryDate === fecha)
    const s = salidaDe({ def, v, bars, entrada: op.entryPrice, stop: op.stopHistory?.[0]?.stopPx ?? op.stopPx })
    const orden = tipo === 'apertura' || tipo === 'cierre' ? 'apertura' : 'toca', senal = g?.niveles?.[0]?.decididaEn || u.date
    // Los días de esta semana (solo con semanales): ¿ya se ha tocado la orden?
    const k = orden === 'apertura' ? (resto.length ? 0 : -1) : resto.findIndex(b => (limite ? b.low <= op.entryPrice : b.high >= op.entryPrice))
    if (k < 0) return fin({ estado: 'pendiente', orden, senal, entrada: op.entryPrice, entro: null, ...s })
    const b = resto[k], precio = orden === 'apertura' ? b.open : limite ? Math.min(b.open, op.entryPrice) : Math.max(b.open, op.entryPrice)
    if (s.por === 'stop' && resto.slice(k + 1).some(x => x.low <= s.salida)) return null   // entró y ya ha saltado su stop
    return fin({ estado: 'entro', orden, senal, entrada: precio, entro: b.date, ...s })
  }
  const pos = interpreta(def, bars, v, ctx).openPosition, e = pos ? bars.findIndex(b => b.date === pos.entryDate) : -1
  if (e < 0 || n - 1 - e >= (semanal ? 1 : RECIENTES)) return null
  // La salida VIGENTE para la próxima sesión (el stop puede haber subido con la última vela): la de una vela plana al último cierre. Si con
  // ella ya vende, no hay nada que hacer aquí. Y si esta semana (semanales) ya ha saltado ese stop, tampoco.
  const sigue = interpreta(def, [...bars, { ...sig, high: u.close, low: u.close }], v, ctx).openPosition
  if (!sigue || sigue.entryDate !== pos.entryDate) return null
  if (sigue.stopPx != null && resto.some(b => b.low <= sigue.stopPx)) return null
  // Con semanales, el día de verdad: el primero de esa semana que tocó el precio.
  const dias = semanal ? d.filter(b => lunesDeSemana(b.date) === lunesDeSemana(pos.entryDate)) : []
  const dia = (tipo === 'apertura' ? dias[0] : dias.find(b => b.high >= pos.entryPrice && b.low <= pos.entryPrice)) || dias[0]
  return fin({ estado: 'entro', orden: tipo === 'apertura' || tipo === 'cierre' ? 'apertura' : 'toca', senal: bars[Math.max(0, e - 1)].date, entrada: pos.entryPrice, entro: dia?.date || pos.entryDate, ...salidaDe({ def, v, bars, entrada: pos.entryPrice, stop: sigue.stopPx }) })
}

// «Cómo fue cada estrategia en este valor»: desde `desde`, empezando sin nada (§433), cada operación con todo el dinero, sin comisiones; lo abierto, al
// último cierre. Con semanales, cada operación en su día (como en los planes).
export function historiaDe({ def, params = {}, velas, referencias = {}, intervalo = 'diario', desde }) {
  const semanal = intervalo === 'semanal', a = (xs) => semanal ? semanalesDesdeDiarias(xs || []) : (xs || []), bars = a(velas), v = valoresDe(def, params)
  if (!bars.length) return null
  const r = interpreta(def, bars, v, { referencias: Object.fromEntries(Object.entries(referencias).map(([k, xs]) => [k, a(xs)])), desde })
  const ops = [...r.trades, ...(r.openPosition ? [{ ...r.openPosition, exitDate: null, exitPrice: null }] : [])].filter(t => t.entryDate >= desde)
  return { ...medidasDe(semanal ? enSuDia(ops, velas, def.entrada?.orden?.tipo === 'cierre') : ops, velas, desde), ops: ops.length }
}
// { r, cagr, caida } (en %; caida ≥ 0, con los cierres de cada día) de esas operaciones, una detrás de otra, entre `desde` y la última vela.
export function medidasDe(ops, velas, desde) {
  const dias = velas.filter(b => b.date >= desde), ult = dias[dias.length - 1]
  if (!ult) return null
  let dinero = 1, tope = 1, peor = 0, k = 0
  const mira = (x) => { if (x > tope) tope = x; peor = Math.max(peor, 1 - x / tope) }
  for (const t of ops) {
    while (k < dias.length && dias[k].date < t.entryDate) k++
    while (k < dias.length && (t.exitDate == null || dias[k].date < t.exitDate)) { mira(dinero * dias[k].close / t.entryPrice); k++ }
    dinero *= (t.exitDate == null ? ult.close : t.exitPrice) / t.entryPrice; mira(dinero)
  }
  const anios = (Date.parse(ult.date) - Date.parse(desde)) / (365.25 * 864e5)
  return { r: (dinero - 1) * 100, cagr: anios > 0 && dinero > 0 ? (Math.pow(dinero, 1 / anios) - 1) * 100 : null, caida: peor * 100 }
}

// ── Qué valores mira cada combinación encendida, HOY ──
// fila: { listaId } de «Mejores combinaciones». empresas: las del screener (conTecnico). Devuelve [símbolos], o null si la lista ya no existe.
export function valoresDeLista(listaId, { empresas = [], vistas = [], watchlist = [] }) {
  if (listaId === 'ndx_todo') return empresas.filter(e => e.en_ndx).map(e => e.simbolo)
  if (listaId === 'sp500_todo') return empresas.filter(e => e.en_sp500).map(e => e.simbolo)   // §463
  const [clase, id] = [listaId.slice(0, listaId.indexOf(':')), listaId.slice(listaId.indexOf(':') + 1)]
  if (clase === 'vista') { const x = vistas.find(y => String(y.id) === id); return x ? evaluaVista(empresas, normalizaVista(x.vista)).f2.map(e => e.simbolo) : null }
  if (clase === 'lista') return [...new Set(watchlist.filter(w => (w.list_ids || []).map(String).includes(id)).map(w => String(w.symbol).toUpperCase()))]
  return null
}
// Lo que sale en «Para hoy»: [{ simbolo, nombre, fr, motivos: [{ combinacion, plan }] }], un valor por fila. El primer motivo manda: antes una
// orden pendiente que una ya entrada y, a igualdad, la combinación que más gana frente al azar. Orden: pendientes primero y, dentro, los más fuertes.
export function juntaParaHoy({ combinaciones, valores, resultados, empresas = [], watchlist = [], ventaja = () => null }) {
  const por = new Map(), info = new Map(empresas.map(e => [e.simbolo, e])), wl = new Map(watchlist.map(w => [String(w.symbol).toUpperCase(), w.name]))
  for (const c of combinaciones) for (const s of valores[c.clave] || []) {
    const plan = resultados[s]?.planes?.[c.estrategiaId]
    if (!plan || plan.error) continue
    if (!por.has(s)) por.set(s, { simbolo: s, nombre: info.get(s)?.nombre || wl.get(s) || '', fr: info.get(s)?.t?.frPct ?? null, motivos: [] })
    por.get(s).motivos.push({ combinacion: c, plan })
  }
  const pend = (m) => m.plan.estado === 'pendiente' ? 0 : 1
  const xs = [...por.values()]
  for (const x of xs) x.motivos.sort((a, b) => pend(a) - pend(b) || (ventaja(b.combinacion) ?? -99) - (ventaja(a.combinacion) ?? -99))
  return xs.sort((a, b) => pend(a.motivos[0]) - pend(b.motivos[0]) || (b.fr ?? -1) - (a.fr ?? -1) || (a.simbolo < b.simbolo ? -1 : 1))
}
// Cuántas acciones para arriesgar `dinero` (en la moneda del valor): { acciones, importe } o null.
export function accionesPara(plan, dinero) {
  if (!(dinero > 0) || plan?.salida == null || !(plan.entrada > plan.salida)) return null
  const acciones = Math.floor(dinero / (plan.entrada - plan.salida))
  return { acciones, importe: acciones * plan.entrada }
}
