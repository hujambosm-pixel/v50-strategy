// lib/senales/watchlist.js — «Señales de la Watchlist» (§367; boceto bocetos/senales-watchlist.html). Lógica PURA.
//
// Una SEÑAL es { nombre, color, fuente, velas, parpadea, listas, avisar }:
//   fuente  { filas: [...] }  filas del catálogo como las de las alertas y los filtros del plan ({ quien, velas, si, union }; quien
//                             'valor' = el valor de cada fila de la Watchlist; los patrones de Oportunidades también son filas)
//           { estrategia: { definition, params } }  la señal de compra de una estrategia de tarjetas (lib/screener/senales.js), con las
//                             velas de «velas» (§399: también semanales, con semanas cerradas: senalConVelas)
//   velas   en qué velas se cuenta «hace N velas»: 'diarias' | 'semanales'. Es TEXTO a propósito: cuando lleguen las velas pequeñas
//           (4 h, 1 h, 15 min) será otro valor más, sin cambiar lo guardado.
//   parpadea  N: el punto parpadea si empezó hace N velas o menos.  listas: null = todas, o [ids].  avisar: true/false (parte 3).
//
// «Hace N velas» (haceDe): 0 = la última vela cerrada.
//   · Señal «de estado» (la condición dura varias velas: cierre sobre su EMA 200): si hoy se cumple, cuántas velas lleva la racha
//     (0 = empezó hoy); si hoy no se cumple, no hay punto.
//   · Señal «de un momento» (la condición solo vale la vela en que pasa: un cruce, una ruptura): las velas desde la última vez que
//     pasó, si fue hace TOPE_MOMENTO velas o menos; si no, no hay punto.
//   Cuál es cuál lo dice la propia serie: si en toda la historia del valor nunca se cumple dos velas seguidas, es «de un momento».
import { serieFilas, validaFilas } from '../planes/pesos'
import { semanalesDesdeDiarias, lunesDeSemana } from '../velasSemanales'
import { senalConVelas } from '../screener/senales'
import { esDefinicionEditor } from '../editor/fuente'
import { validaDefinicion } from '../editor/definicion'
import { tickersDe } from '../fotoEstrategia'

export const VELAS_SENAL = ['diarias', 'semanales']   // cuando lleguen las pequeñas: '4h', '1h', '15m'
export const TOPE_MOMENTO = 20
export const MAX_SENALES = 12
const COLOR = /^#[0-9a-fA-F]{6}$/

export function validaSenal(s) {
  const e = []
  if (!s || typeof s !== 'object') return ['La señal no es válida.']
  if (!String(s.nombre || '').trim()) e.push('Ponle un nombre.')
  if (s.color != null && !COLOR.test(s.color)) e.push('El color no es válido.')
  if (!VELAS_SENAL.includes(s.velas)) e.push('Las velas: diarias o semanales.')
  if (!(Number.isInteger(s.parpadea) && s.parpadea >= 0 && s.parpadea <= 50)) e.push('«Parpadea si empezó hace…»: de 0 a 50 velas.')
  if (s.listas != null && !(Array.isArray(s.listas) && s.listas.length)) e.push('Elige al menos una lista (o «Todas»).')
  const f = s.fuente || {}
  if (Array.isArray(f.filas)) e.push(...validaFilas(f.filas.map(x => (x?.quien === 'valor' ? { ...x, quien: 'VALOR' } : x)), 'La señal'))
  else if (f.estrategia) {
    if (!esDefinicionEditor(f.estrategia.definition)) e.push('La estrategia tiene que ser una de tarjetas.')
    else { const er = validaDefinicion(f.estrategia.definition); if (er.length) e.push(`La estrategia no es válida: ${er[0]}`) }
  } else e.push('Falta qué da la señal: condiciones del catálogo o una estrategia.')
  return e
}

// Los símbolos (además del de cada valor) cuyas velas hacen falta.
export function simbolosSenal(s) {
  const f = s?.fuente || {}
  if (Array.isArray(f.filas)) return [...new Set(f.filas.map(x => x?.quien).filter(q => q && q !== 'valor'))]
  if (f.estrategia) { try { return tickersDe(f.estrategia.definition) } catch (_) { return [] } }
  return []
}

// «Hace N velas» de una serie (true / false / null por vela, la última = la vela cerrada más reciente).
export function haceDe(serie, tope = TOPE_MOMENTO) {
  const n = serie?.length || 0
  if (!n) return null
  let racha = 0, maxRacha = 0
  for (const x of serie) { racha = x === true ? racha + 1 : 0; if (racha > maxRacha) maxRacha = racha }
  if (!maxRacha) return null
  if (maxRacha > 1) {   // de estado
    if (serie[n - 1] !== true) return null
    let i = n - 1
    while (i > 0 && serie[i - 1] === true) i--
    return { hace: n - 1 - i, k: i, tipo: 'estado' }
  }
  for (let i = n - 1; i >= Math.max(0, n - 1 - tope); i--) if (serie[i] === true) return { hace: n - 1 - i, k: i, tipo: 'momento' }
  return null
}

// Las fechas en que se cuenta: las de las velas diarias del valor, o (semanales) la última sesión de cada semana.
export function fechasConteo(velas, intervalo) {
  const d = (velas || []).filter(v => v && v.date)
  if (intervalo !== 'semanales') return d.map(v => v.date)
  const ultima = new Map()
  for (const v of d) ultima.set(lunesDeSemana(v.date), v.date)
  return semanalesDesdeDiarias(d).map(w => ultima.get(w.date) ?? w.date)
}

// La señal en un valor. velasDe(símbolo) → velas diarias cerradas ({ date, open, high, low, close, volume }).
// Devuelve { hace, fecha, tipo } o null (sin punto); { error } si no se puede calcular.
export function senalEnValor(s, simbolo, velasDe) {
  const velas = velasDe(simbolo)
  if (!velas?.length) return { error: 'sin velas' }
  const f = s.fuente || {}
  if (f.estrategia) {
    const p = typeof f.estrategia.params === 'string' ? JSON.parse(f.estrategia.params || '{}') : (f.estrategia.params || {})
    const referencias = Object.fromEntries(simbolosSenal(s).map(t => [t, velasDe(t) || []]))
    const r = senalConVelas({ def: f.estrategia.definition, params: p, velas, referencias, intervalo: s.velas === 'semanales' ? 'semanal' : 'diario' })
    if (!r) return { error: 'sin velas' }
    if (r.error) return { error: r.error }
    return r.hace == null ? null : { hace: r.hace, fecha: r.fecha, tipo: 'momento' }
  }
  const filas = f.filas.map(x => (x.quien === 'valor' ? { ...x, quien: simbolo } : x))
  for (const q of simbolosSenal(s)) if (!velasDe(q)?.length) return { error: `sin precios de ${q}` }
  const fechas = fechasConteo(velas, s.velas)
  const h = haceDe(serieFilas(filas, velasDe, fechas))
  return h ? { hace: h.hace, fecha: fechas[h.k], tipo: h.tipo } : null
}

// ¿Vale esta señal en esta lista? (listas null = en todas).
export const valeEnLista = (s, listaId) => !s?.listas || s.listas.map(String).includes(String(listaId))

// ── Lo de hoy: las condiciones de la tabla «conditions» (4 tipos propios) pasadas a una señal del catálogo ──
// Mismo «se cumple» que el antiguo pages/api/status.js (retirado en §372): los cruces de hoy ya contaban desde el cruce mientras la media rápida siga encima
// (= «la rápida está encima», de estado); el RSI que cruza, igual con el nivel. Devuelve null si no tiene equivalente.
const ent = (v, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 1 ? n : d }
export function senalDesdeCondicion(c) {
  const p = c?.params || {}, t = c?.type
  const fila = (si) => ({ quien: 'valor', velas: 'diarias', si })
  let si = null
  if (t === 'ema_cross_up' || t === 'ema_cross_down')
    si = { c: 'mediaVsMedia', p: { tipoRapida: 'EMA', periodoRapida: ent(p.ma_fast, 10), tipoLenta: 'EMA', periodoLenta: ent(p.ma_slow, 11), lado: t.endsWith('up') ? 'encima' : 'debajo' } }
  else if (/^(price|close)_(above|below)_(ma|ema)$/.test(t || '')) {
    const tipo = String(p.ma_type || '').toUpperCase()
    if (tipo && tipo !== 'SMA' && tipo !== 'EMA') return null   // p. ej. «MAX»: sin equivalente en el catálogo
    si = { c: 'precioVsMedia', p: { tipo: tipo === 'SMA' ? 'SMA' : 'EMA', periodo: ent(p.ma_period, ent(p.ma_fast, 10)), lado: t.includes('above') ? 'encima' : 'debajo' } }
  } else if (/^rsi_(above|below|cross_up|cross_down)$/.test(t || ''))
    si = { c: 'rsiNivel', p: { periodo: ent(p.period, 14), umbral: Number.isFinite(Number(p.level)) ? Number(p.level) : 50, lado: /above|up/.test(t) ? 'encima' : 'debajo' } }
  else if (t === 'macd_cross_up' || t === 'macd_cross_down')
    si = { c: 'macdSenal', p: { rapida: ent(p.fast, 12), lenta: ent(p.slow, 26), senal: ent(p.signal, 9), lado: t.endsWith('up') ? 'encima' : 'debajo' } }
  if (!si) return null
  return { nombre: c.name || 'Señal', color: COLOR.test(p.color || '') ? p.color : null, fuente: { filas: [fila(si)] }, velas: 'diarias',
    parpadea: Number.isInteger(p.blinkCandles) ? p.blinkCandles : 3, listas: null, avisar: false }
}
