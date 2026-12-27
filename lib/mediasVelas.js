// lib/mediasVelas.js — medias móviles con SU PROPIA temporalidad (docs/builder.md §458). Puro: sin red ni React.
//
// Una media puede ir «en las velas del gráfico» (como siempre) o en una temporalidad fija: 15m, 1h, 4h, D, W o M. Sobre velas más
// PEQUEÑAS que las suyas, en cada vela del gráfico vale lo que se sabía EN ESE MOMENTO: las velas grandes ya cerradas más el cierre de
// la vela pequeña como cierre provisional de la grande (nunca el cierre futuro). Al acabar la vela grande coincide con la media del
// gráfico de esa temporalidad. Sobre velas más GRANDES que las suyas no se dibuja.
import { calcEMA } from './backtester'
import { lunesDeSemana } from './velasSemanales'

export const TEMPORALIDADES = [['', 'Gráfico'], ['15m', '15m'], ['1h', '1h'], ['4h', '4h'], ['diario', 'D'], ['semanal', 'W'], ['mensual', 'M']]
const ORDEN = { '15m': 1, '1h': 2, '4h': 3, diario: 4, semanal: 5, mensual: 6 }
const DURA = { '15m': 900, '1h': 3600, '4h': 14400 }
export const etiquetaTemporalidad = (tf) => (TEMPORALIDADES.find(t => t[0] === tf)?.[1] && tf ? TEMPORALIDADES.find(t => t[0] === tf)[1] : '')

// Las velas que se ven: con hora (número de segundos) → la menor separación; con fecha → la separación mediana en días.
export function temporalidadDe(data) {
  const n = data?.length || 0
  if (n < 2) return 'diario'
  const ult = data.slice(-60), difs = []
  const conHora = typeof data[n - 1].date === 'number'
  for (let i = 1; i < ult.length; i++) {
    const d = conHora ? ult[i].date - ult[i - 1].date : (Date.parse(String(ult[i].date).slice(0, 10)) - Date.parse(String(ult[i - 1].date).slice(0, 10))) / 864e5
    if (d > 0) difs.push(d)
  }
  if (!difs.length) return 'diario'
  difs.sort((a, b) => a - b)
  if (conHora) return difs[0] <= 900 ? '15m' : difs[0] <= 3600 ? '1h' : '4h'
  const m = difs[difs.length >> 1]
  return m >= 20 ? 'mensual' : m >= 5 ? 'semanal' : 'diario'
}

// 'igual' = se calcula con las velas del gráfico; 'otra' = hace falta su temporalidad; 'no' = no se dibuja (el gráfico es más grande).
export function modoDeMedia(tf, ivGrafico) {
  if (!tf || tf === ivGrafico) return 'igual'
  return ORDEN[tf] > ORDEN[ivGrafico] ? 'otra' : 'no'
}

const diaDe = (date) => (typeof date === 'number' ? new Date(date * 1000).toISOString().slice(0, 10) : String(date).slice(0, 10))
const claveDia = (date, tf) => (tf === 'semanal' ? lunesDeSemana(diaDe(date)) : tf === 'mensual' ? diaDe(date).slice(0, 7) : diaDe(date))

// data = las velas del gráfico; velasTF = las de la temporalidad de la media ([{ date, close }], ordenadas; en las de horas, date en
// segundos con la misma hora que las del gráfico). → un valor (o null) por cada vela del gráfico.
export function mediaEnOtrasVelas(data, velasTF, tf, tipoMA, periodo) {
  const out = new Array(data?.length || 0).fill(null)
  const vs = (velasTF || []).filter(v => Number.isFinite(v?.close))
  if (!vs.length || !(periodo >= 1)) return out
  const dura = DURA[tf]
  const claves = dura ? vs.map(v => v.date + dura) : vs.map(v => claveDia(v.date, tf))   // de horas: cuándo se cierra cada una
  const cierres = vs.map(v => v.close)
  const ema = tipoMA === 'sma' ? null : calcEMA(cierres, periodo)
  const suma = [0]
  for (const c of cierres) suma.push(suma[suma.length - 1] + c)
  const k = 2 / (periodo + 1)
  let n = 0   // velas grandes ya cerradas antes de la vela del gráfico
  for (let i = 0; i < data.length; i++) {
    const c = data[i].close
    if (!Number.isFinite(c)) continue
    if (dura) { while (n < claves.length && claves[n] <= data[i].date) n++ }
    else { const q = claveDia(data[i].date, tf); while (n < claves.length && claves[n] < q) n++ }
    if (n < periodo - 1) continue
    if (ema && n >= periodo) out[i] = c * k + ema[n - 1] * (1 - k)
    else out[i] = (suma[n] - suma[n - periodo + 1] + c) / periodo   // la SMA, y la primera EMA (que arranca como SMA)
  }
  return out
}

// Las temporalidades que hay que pedir aparte para estos indicadores sobre estas velas.
export function temporalidadesQueFaltan(indicadores, data) {
  const iv = temporalidadDe(data), out = new Set()
  for (const ind of indicadores || []) {
    if (ind?.tipo !== 'medias' || ind.visible === false) continue
    for (const m of ind.medias || []) if (m?.activa && modoDeMedia(m.velas, iv) === 'otra') out.add(m.velas)
  }
  return [...out].sort()
}
