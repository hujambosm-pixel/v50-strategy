// lib/estadistica.js — mediana, media y percentil (docs/builder.md §450: estaban en lib/optimizacion.js y lib/robustez.js). Puro.
export const mediana = (v) => {
  const o = v.filter(x => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b)
  if (!o.length) return null
  const m = o.length >> 1
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2
}
export const media = (v) => {
  const o = v.filter(x => typeof x === 'number' && Number.isFinite(x))
  return o.length ? o.reduce((s, x) => s + x, 0) / o.length : null
}
// Percentil q (0–1) con interpolación lineal entre los valores ordenados (el método habitual: posición (n−1)·q).
export function percentil(v, q) {
  const o = v.filter(x => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b)
  if (!o.length) return null
  const pos = (o.length - 1) * q, i = Math.floor(pos), f = pos - i
  return i + 1 < o.length ? o[i] + (o[i + 1] - o[i]) * f : o[i]
}
