// lib/tono/graficos.js — lightweight-charts con el TONO de la app (docs/builder.md §435). Pinta en un lienzo y no entiende variables CSS, así que
// aquí se le dan los colores reales. En oscuro no cambia nada de lo que recibe; al pasar a claro (o volver) repinta los gráficos abiertos con lo
// último que se les dio, sin rehacerlos: no se pierde el zoom.
//   import('lightweight-charts')  →  cargaGraficos()
import { alCambiarTono, esClaro, tinta } from './index'
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\()/i
export function pinta(x) {
  if (!esClaro()) return x
  if (typeof x === 'string') return COLOR.test(x) ? tinta(x) : x
  if (Array.isArray(x)) return x.map(pinta)
  if (!x || typeof x !== 'object' || Object.getPrototypeOf(x) !== Object.prototype) return x
  const r = {}; for (const k in x) r[k] = pinta(x[k]); return r
}
const plano = (x) => x && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype
export const junta = (a, b) => { const r = { ...a }; for (const k in b || {}) if (b[k] !== undefined) r[k] = plano(b[k]) && plano(r[k]) ? junta(r[k], b[k]) : b[k]; return r }
const conColor = (d) => Array.isArray(d) && d.some(p => p && (p.color !== undefined || p.borderColor !== undefined || p.wickColor !== undefined || p.topColor !== undefined))
const VIVOS = new Set()

function serieConTono(s, opts) {
  const e = { opts: opts || {}, datos: null, marcas: null, lineas: new Set() }
  const o = { apply: s.applyOptions.bind(s), data: s.setData.bind(s), upd: s.update.bind(s), marcas: s.setMarkers?.bind(s), linea: s.createPriceLine?.bind(s), quita: s.removePriceLine?.bind(s) }
  s.applyOptions = (x) => { e.opts = junta(e.opts, x); return o.apply(pinta(x)) }
  s.setData = (d) => { e.datos = conColor(d) ? d : null; return o.data(e.datos ? pinta(d) : d) }
  s.update = (p) => { if (e.datos && p) { const u = e.datos[e.datos.length - 1]; e.datos = u && u.time === p.time ? [...e.datos.slice(0, -1), p] : [...e.datos, p] } return o.upd(pinta(p)) }
  if (o.marcas) s.setMarkers = (m) => { e.marcas = m; return o.marcas(pinta(m)) }
  if (o.linea) s.createPriceLine = (x) => {
    const l = o.linea(pinta(x)), k = { l, opts: x, apply: l.applyOptions.bind(l) }
    l.applyOptions = (y) => { k.opts = junta(k.opts, y); return k.apply(pinta(y)) }
    e.lineas.add(k); return l
  }
  if (o.quita) s.removePriceLine = (l) => { for (const k of e.lineas) if (k.l === l) e.lineas.delete(k); return o.quita(l) }
  e.repinta = () => { o.apply(pinta(e.opts)); if (e.datos) o.data(pinta(e.datos)); if (e.marcas) o.marcas(pinta(e.marcas)); for (const k of e.lineas) k.apply(pinta(k.opts)) }
  return e
}
export function graficoConTono(ch, opts) {
  const e = { opts: opts || {}, series: new Map() }, apply = ch.applyOptions.bind(ch), remove = ch.remove.bind(ch), quita = ch.removeSeries.bind(ch)
  ch.applyOptions = (x) => { e.opts = junta(e.opts, x); return apply(pinta(x)) }
  for (const m of ['addCandlestickSeries', 'addLineSeries', 'addAreaSeries', 'addHistogramSeries', 'addBarSeries', 'addBaselineSeries']) {
    if (!ch[m]) continue
    const f = ch[m].bind(ch); ch[m] = (x) => { const s = f(pinta(x)); e.series.set(s, serieConTono(s, x)); return s }
  }
  ch.removeSeries = (s) => { e.series.delete(s); return quita(s) }
  ch.remove = () => { VIVOS.delete(e); return remove() }
  e.repinta = () => { apply(pinta(e.opts)); for (const s of e.series.values()) s.repinta() }
  VIVOS.add(e); return ch
}
alCambiarTono(() => { for (const e of [...VIVOS]) { try { e.repinta() } catch (x) { console.error('tono del gráfico', x) } } })
export const cargaGraficos = () => import('lightweight-charts').then(m => Object.create(m, { createChart: { value: (el, o) => graficoConTono(m.createChart(el, pinta(o)), o) } }))
