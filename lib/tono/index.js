// lib/tono/index.js — el TONO de toda la app (docs/builder.md §435). Todo color escrito en un componente pasa por aquí:
//   T('1px solid #1a2d45') → '1px solid var(--k-1a2d45, #1a2d45)'
// En oscuro nadie define esas variables y vale el color de siempre: el oscuro NO puede cambiar. En claro se define cada una con su pareja
// (lib/tono/color.js). Lo que ya va en variables (var(--bd-…), var(--sc-…)) no se toca.
//   · Los elementos de pantalla: solos, por lib/tono/jsx-runtime.js (jsconfig.json).
//   · Lo que se pone a mano (el.style.color = …, setAttribute, innerHTML): con T(…) o THtml(…).
//   · Los gráficos en lienzo (lightweight-charts): lib/tono/graficos.js; en un lienzo propio, tinta(…), que da el color real.
import { aClaro, lee } from './color'
import { PALETAS } from '../temas'
const VAR = 'var\\((?:[^()]|\\([^()]*\\))*\\)', HEX = '#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\\w-])', RGB = 'rgba?\\([^()]*\\)'
const TODO = new RegExp(`${VAR}|${HEX}|${RGB}`, 'g'), LARGO = new RegExp(`${VAR}|#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6})(?![\\w-])|${RGB}`, 'g')
const NAV = typeof window !== 'undefined' && typeof document !== 'undefined' && !!document.documentElement?.dataset
const NOMBRES = new Map()   // color → nombre de su variable
let claro = false, hoja = null
const oyentes = new Set()

const nombreDe = (c) => {
  const t = c.toLowerCase().replace(/\s+/g, '')
  let n = NOMBRES.get(t)
  if (!n) { n = '--k-' + t.replace(/^#/, '').replace(/\./g, '_').replace(/[^a-z0-9_]+/g, '-').replace(/-+$/, ''); NOMBRES.set(t, n); if (claro) define(t, n) }
  return n
}
const define = (c, n) => { try { hoja.cssRules[0].style.setProperty(n, aClaro(c)) } catch (_) {} }
const cambia = (re) => { const memo = new Map(); return (s) => {
  if (typeof s !== 'string' || (s.indexOf('#') < 0 && s.indexOf('rgb') < 0) || s.startsWith('url(')) return s
  let r = memo.get(s)
  if (r === undefined) { r = s.replace(re, m => m.startsWith('var(') || !lee(m) ? m : `var(${nombreDe(m)}, ${m})`); if (memo.size > 5000) memo.clear(); memo.set(s, r) }
  return r } }
export const T = cambia(TODO)          // un valor de estilo
export const THtml = cambia(LARGO)     // un trozo de HTML o de CSS: sin colores de 3 cifras («#102» es una operación)
export const esClaro = () => claro
export const tinta = (c) => claro && typeof c === 'string' ? aClaro(c) : c   // el color real de ahora (lienzos)
export const alCambiarTono = (f) => { oyentes.add(f); return () => oyentes.delete(f) }

export function ponTono(t) {
  const c = t === 'claro'
  if (!NAV || c === claro) return
  claro = c
  if (c && !hoja) { const s = document.createElement('style'); s.setAttribute('data-tono-variables', ''); s.textContent = ':root[data-tono="claro"]{--k-letra-clara:#fbf8f2;--k-letra-oscura:#1f1c18}'; document.head.appendChild(s); hoja = s.sheet
    // Las piezas del Builder y del screener que se usan fuera de sus pantallas (los «?», la fila de velas, Tesis…): sus variables, en claro.
    const P = { ...PALETAS.claro, botonVerdeTexto: PALETAS.claro.sobreVerde }; for (const k in P) for (const f of ['--bd-', '--sc-']) hoja.cssRules[0].style.setProperty(f + k, P[k]) }
  if (c) { for (const [k, n] of NOMBRES) define(k, n); document.documentElement.dataset.tono = 'claro' } else delete document.documentElement.dataset.tono
  for (const f of [...oyentes]) { try { f(c) } catch (e) { console.error('tono', e) } }
}
// Al cargar, el tono guardado, antes de pintar: sin destello oscuro.
if (NAV) { try { if (window.localStorage.getItem('app.tema') === 'claro') ponTono('claro') } catch (_) {} }
