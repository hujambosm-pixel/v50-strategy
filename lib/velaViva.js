// lib/velaViva.js — encajar la VELA EN CURSO en las velas del gráfico grande (docs/builder.md §415). Puro: sin red ni React.
//
// Cada minuto, con la bolsa abierta, el gráfico pide /api/vela-viva y con lo que llega pone al día SOLO la última vela (y añade la
// siguiente si ya ha empezado). Lo de antes no se toca. Las medias e indicadores que dibuja el gráfico salen de las velas, así que se
// mueven con ella; las medias que trae la estrategia en cada vela (emaR, emaL) se ponen al día con la cuenta de la EMA:
//   EMA de hoy = EMA de ayer + 2 / (N + 1) × (cierre de hoy − EMA de ayer).   Ej.: EMA 10 de ayer 100, cierre 111 → 100 + 2/11 × 11 = 102.
// Las señales y operaciones de la estrategia NO se recalculan (se calculan al abrir el valor o cambiar de velas).
import { velasParaVer, juntar4h } from './velasHoras'
import { lunesDeSemana } from './velasSemanales'

const iguales = (a, b) => a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && (a.volume || 0) === (b.volume || 0)

// Junta diarias en una vela (open de la primera, máximo, mínimo, cierre de la última, volumen sumado).
function juntaDias(dias, date) {
  return { date, open: dias[0].open, high: Math.max(...dias.map(d => d.high)), low: Math.min(...dias.map(d => d.low)), close: dias[dias.length - 1].close, volume: dias.reduce((s, d) => s + (d.volume || 0), 0) }
}
// Las velas que llegan, en el formato del gráfico y con la clave con que se comparan con las suyas.
function nuevasDe(resp, intervalo) {
  const v = resp?.velas || []
  if (intervalo === '15m' || intervalo === '1h') return velasParaVer(v, intervalo)
  if (intervalo === '4h') return velasParaVer(juntar4h(v, resp?.zona || null), '4h')
  const dias = v.filter(d => d && typeof d.date === 'string' && Number.isFinite(d.close))
  if (intervalo === 'diario') return dias
  const grupos = new Map()
  for (const d of dias) {
    const k = intervalo === 'semanal' ? lunesDeSemana(d.date) : d.date.slice(0, 7)
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(d)
  }
  return [...grupos.entries()].map(([k, ds]) => juntaDias(ds, intervalo === 'semanal' ? k : ds[0].date))
}
const claveDe = (date, intervalo) => (intervalo === 'mensual' ? String(date).slice(0, 7) : date)

// data = las velas que ve el gráfico; resp = la respuesta de /api/vela-viva; intervalo = '15m' | '1h' | '4h' | 'diario' | 'semanal' |
// 'mensual'; opciones { emaRPeriod, emaLPeriod }. → las velas nuevas, o null si no cambia nada.
export function fundeVelaViva(data, resp, intervalo, opciones = {}) {
  if (!Array.isArray(data) || !data.length) return null
  const nuevas = nuevasDe(resp, intervalo)
  if (!nuevas.length) return null
  const out = data.slice()
  let cambia = false
  for (const n of nuevas) {
    const ult = out[out.length - 1], kn = claveDe(n.date, intervalo), ku = claveDe(ult.date, intervalo)
    if (kn < ku) continue
    const ohlcv = { open: n.open, high: n.high, low: n.low, close: n.close, volume: n.volume || 0 }
    if (kn === ku) {
      if (iguales(ult, ohlcv)) continue
      out[out.length - 1] = { ...ult, ...ohlcv }
    } else out.push({ date: n.date, ...ohlcv })
    cambia = true
    const i = out.length - 1, prev = out[i - 1]
    for (const [campo, p] of [['emaR', opciones.emaRPeriod], ['emaL', opciones.emaLPeriod]]) {
      if (prev && prev[campo] != null && Number(p) > 0) out[i] = { ...out[i], [campo]: prev[campo] + 2 / (Number(p) + 1) * (out[i].close - prev[campo]) }
    }
  }
  return cambia ? out : null
}

// ¿Hay que preguntar ahora? Con la bolsa abierta, cada minuto; cerrada, cada 10 (para ver cuándo abre).
export const ESPERA_ABIERTA_MS = 60000
export const ESPERA_CERRADA_MS = 600000
// Hora corta de España para la línea «vela en curso · al día a las 18:42».
export const horaCorta = (ms) => new Date(ms).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' })
