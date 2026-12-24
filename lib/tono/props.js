// lib/tono/props.js — los colores de un elemento de React pasados por T (lib/tono/index.js). Devuelve los MISMOS props si no hay nada que cambiar.
import { T, THtml } from './index'
import { aClaro, contraste, lee } from './color'
import { PALETAS } from '../temas'
const memoEstilo = new WeakMap(), memoSobre = new Map()
// Letra sobre un fondo de color liso (un botón, una etiqueta): si las dos parejas claras se parecen demasiado, la letra pasa a clara u oscura,
// lo que más se lea. En oscuro vale la de siempre.
const VALOR = { 'var(--accent)': '#00d4ff', 'var(--green)': '#00e5a0', 'var(--red)': '#ff4d6d', 'var(--yellow)': '#ffd166', 'var(--orange)': '#ff9a3c', 'var(--purple)': '#9b72ff', 'var(--bg)': '#080c14', 'var(--bg2)': '#0d1520', 'var(--bg3)': '#111d2e', 'var(--text)': '#e2eaf5', 'var(--text2)': '#7a9bc0', 'var(--text3)': '#6a8aa8' }
// La pareja clara de un color de estilo: escrito, var(--text) o una variable del Builder o del screener (var(--bd-enlace, …)).
const parejaDe = (c) => { const m = /^var\(--(?:bd|sc)-(\w+)/.exec(c); if (m) return lee(PALETAS.claro[m[1]]) ? PALETAS.claro[m[1]] : null; const v = lee(VALOR[c] || c); return v && v[3] >= 0.9 ? aClaro(VALOR[c] || c) : null }
const sobre = (o) => {
  const f = o.background || o.backgroundColor, l = o.color
  if (typeof f !== 'string' || typeof l !== 'string') return null
  const k = f + '|' + l; if (memoSobre.has(k)) return memoSobre.get(k)
  const x = parejaDe(f), y = parejaDe(l); let r = null
  if (x && y) { if (contraste(x, y) < (/^var\(--(bd|sc)-/.test(l) ? 3 : 4)) r = contraste(x, '#fbf8f2') >= contraste(x, '#1f1c18') ? `var(--k-letra-clara, ${l})` : `var(--k-letra-oscura, ${l})` }
  memoSobre.set(k, r); return r
}
const estilo = (o) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o
  const y = memoEstilo.get(o); if (y && Object.isFrozen(o)) return y
  let r = o
  for (const k in o) { const v = o[k]; if (typeof v !== 'string' || k.startsWith('--')) continue   // las variables (--sc-…, --bd-…) ya traen el color de su tono
    const n = T(v); if (n !== v) { if (r === o) r = { ...o }; r[k] = n } }
  const s = sobre(o); if (s) { if (r === o) r = { ...o }; r.color = s }
  if (Object.isFrozen(o)) memoEstilo.set(o, r)
  return r
}
const ATRIBUTOS = ['fill', 'stroke', 'stopColor', 'floodColor'], OBJETOS = ['tick', 'contentStyle', 'itemStyle', 'labelStyle', 'wrapperStyle', 'cursor', 'axisLine']   // los segundos, de recharts
export function conTono(type, props) {
  if (!props) return props
  let p = props
  const pon = (k, v) => { if (v !== props[k]) { if (p === props) p = { ...props }; p[k] = v } }
  if (props.style) pon('style', estilo(props.style))
  for (const k of ATRIBUTOS) if (typeof props[k] === 'string') pon(k, T(props[k]))
  if (typeof type !== 'string') { for (const k of OBJETOS) if (props[k] && typeof props[k] === 'object' && !props[k].$$typeof) pon(k, estilo(props[k])) }
  else if (type === 'style' && typeof props.children === 'string' && !props.children.includes('[style')) pon('children', THtml(props.children))
  return p
}
