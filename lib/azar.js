// lib/azar.js — las piezas de las pruebas contra el azar (Backtesting, «Mejores combinaciones», rotación): generador con semilla, operaciones al azar
// con las mismas duraciones, percentil del resultado real y su veredicto. Puro. La prueba valor a valor de la Optimización antigua se retiró (§450).
import { cagrSimple } from './metricasRanking'
import { netoDeOperacion } from './comisiones'
import { mediana, percentil as cuantil } from './estadistica'

// ── Umbrales y límites (PROVISIONALES) ──────────────────────────────────────────────────────────────────────────
export const AZAR = {
  simulaciones: 1000,   // por defecto
  minSimulaciones: 100,
  maxSimulaciones: 5000,
  supera: 95,           // percentil ≥ 95 → «Supera al azar»
  algoMejor: 75,        // 75–95 → «Algo mejor que el azar, no concluyente»
  algoPeor: 25,         // 25–75 → «No se distingue del azar»; 5–25 → «Algo peor que el azar, no concluyente»
  peor: 5,              // < 5 → «Peor que el azar» (los mismos cinco tramos para la caída)
  minOperaciones: 3,    // activos con menos operaciones reales: se muestran, sin veredicto propio
}

// Semilla de 32 bits a partir de un texto (FNV-1a) y generador determinista (mulberry32) en [0, 1).
export function semillaDe(texto) {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}
export function generador(semilla) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const entero = (rnd, n) => Math.floor(rnd() * n)   // 0 … n − 1

// Las duraciones en velas de las operaciones reales: índice de la vela de salida − índice de la de entrada (mínimo 1),
// con las fechas de las velas del periodo. Una fecha que no esté entre las velas cae en la primera vela posterior.
export function duracionesEnVelas(trades, fechas) {
  const n = fechas.length, idx = new Map(fechas.map((f, i) => [String(f).slice(0, 10), i]))
  const posicion = (f) => {
    const k = String(f).slice(0, 10)
    if (idx.has(k)) return idx.get(k)
    let lo = 0, hi = n   // primera vela con fecha ≥ f
    while (lo < hi) { const m = (lo + hi) >> 1; if (String(fechas[m]).slice(0, 10) < k) lo = m + 1; else hi = m }
    return Math.min(lo, n - 1)
  }
  return (trades || []).filter(t => t.entryDate && t.exitDate).map(t => Math.max(1, posicion(t.exitDate) - posicion(t.entryDate)))
}

// Coloca al azar k operaciones con esas duraciones (barajadas) en n velas, sin solaparse. Devuelve [{ inicio, d }] en
// orden de tiempo: la operación ocupa las velas inicio … inicio + d − 1 y sale en la apertura de inicio + d (= n:
// cierre de la última vela). null si no caben (suma de duraciones > n).
export function colocaAlAzar(n, duraciones, rnd) {
  const k = duraciones.length, total = duraciones.reduce((s, d) => s + d, 0), libres = n - total
  if (libres < 0) return null
  const ds = [...duraciones]
  for (let i = k - 1; i > 0; i--) { const j = entero(rnd, i + 1); [ds[i], ds[j]] = [ds[j], ds[i]] }   // Fisher–Yates
  // Barras y estrellas: k posiciones distintas entre libres + k (algoritmo de Floyd), ordenadas; los huecos son las
  // estrellas entre barras consecutivas.
  const m = libres + k, elegidas = new Set()
  for (let j = m - k; j < m; j++) { const t = entero(rnd, j + 1); elegidas.add(elegidas.has(t) ? j : t) }
  const barras = [...elegidas].sort((a, b) => a - b)
  const out = []
  let vela = 0, previa = -1
  for (let i = 0; i < k; i++) {
    vela += barras[i] - previa - 1   // las estrellas (velas libres) antes de esta operación
    out.push({ inicio: vela, d: ds[i] })
    vela += ds[i]; previa = barras[i]
  }
  return out
}

// El % de una operación al azar: apertura de la vela de entrada → apertura de la de salida (o cierre de la última).
export const pctAlAzar = (abre, cierra, inicio, d) => {
  const n = abre.length, entrada = abre[inicio], salida = inicio + d < n ? abre[inicio + d] : cierra[n - 1]
  return (salida / entrada - 1) * 100
}

// Percentil del real en la distribución: % de simulaciones con resultado menor (los empates cuentan la mitad).
export function percentilDe(sims, real) {
  if (real == null || !sims?.length) return null
  let menor = 0, igual = 0
  for (const x of sims) { if (x < real) menor++; else if (x === real) igual++ }
  return (menor + igual / 2) / sims.length * 100
}
// Cinco tramos simétricos: ≥ 95 supera · 75–95 algo mejor · 25–75 igual · 5–25 algo peor · < 5 peor.
export const veredictoAzar = (p) => p == null ? null : p >= AZAR.supera ? 'supera' : p >= AZAR.algoMejor ? 'algo' : p >= AZAR.algoPeor ? 'igual' : p >= AZAR.peor ? 'algoPeor' : 'peor'
export const TEXTO_VEREDICTO = { supera: 'Supera al azar', algo: 'Algo mejor que el azar, no concluyente', igual: 'No se distingue del azar',
  algoPeor: 'Algo peor que el azar, no concluyente', peor: 'Peor que el azar' }
// La caída: percentil = % de simulaciones que caen MÁS que la real (empates, la mitad); alto = cae menos que el azar.
export function percentilCaida(sims, real) { return real == null || !sims?.length ? null : percentilDe(Array.from(sims, x => -x), -real) }
export const TEXTO_VEREDICTO_CAIDA = { supera: 'Cae menos que el azar', algo: 'Cae algo menos, no concluyente', igual: 'Cae como el azar',
  algoPeor: 'Cae algo más, no concluyente', peor: 'Cae más que el azar' }
export function resumenCaida(sims, real) {
  const v = sims ? Array.from(sims) : []
  const p = percentilCaida(v, real)
  return { real, mediana: mediana(v), p5: cuantil(v, 0.05), p95: cuantil(v, 0.95), percentil: p, veredicto: veredictoAzar(p), cuenta: cuentaFrente(v, real) }
}
// Cuántas simulaciones quedan por debajo, iguales y por encima del real (para poder comprobar el percentil a mano).
export function cuentaFrente(v, real) {
  if (real == null) return null
  let debajo = 0, iguales = 0, encima = 0
  for (const x of v) { if (x < real) debajo++; else if (x === real) iguales++; else encima++ }
  return { debajo, iguales, encima }
}
// Resumen de una distribución frente al real: mediana, P5–P95, percentil y veredicto.
export function resumenAzar(sims, real) {
  const v = sims ? Array.from(sims) : []
  const p = percentilDe(v, real)
  return { real, mediana: mediana(v), p5: cuantil(v, 0.05), p95: cuantil(v, 0.95), percentil: p, veredicto: veredictoAzar(p), cuenta: cuentaFrente(v, real) }
}

// La semilla de cada activo sale de la base y su símbolo (así el orden de cálculo no importa).
export function semillaDeActivo(base, sym) { return semillaDe(`${base}|${sym}`) }

