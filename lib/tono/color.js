// lib/tono/color.js — del tono OSCURO al CLARO, color a color (docs/builder.md §435). PURO: ni navegador ni React.
//
// La app está escrita con unos 400 colores pensados para fondo oscuro. En vez de cambiarlos uno a uno, aquí se calcula su pareja clara con la
// misma idea para todos: lo oscuro (fondos) pasa a claro y lo claro (letras) a oscuro, con los grises cálidos de «Papel gris» (lib/temas.js);
// los colores con significado (verde, rojo, amarillo…) conservan su color, pero más oscuros para que se lean. Los más usados llevan su
// pareja fijada a mano (FIJOS), igual a la del screener.
import { PALETAS } from '../temas'
const P = PALETAS.claro
// Los grises del oscuro del screener escritos a mano en otras pantallas (el Replay…): su pareja ya está decidida en lib/temas.js.
const DEL_SCREENER = Object.fromEntries(['texto', 'secundario', 'apagado', 'cabecera', 'borde', 'hover', 'boton', 'fondo'].map(k => [PALETAS.oscuro[k], P[k]]))
export const FIJOS = Object.freeze({
  ...DEL_SCREENER, [PALETAS.oscuro.rayado]: P.tarjeta, '#3a3f4d': P.borde,
  '#080c14': P.fondo, '#0d1520': P.tarjeta, '#111d2e': P.caja, '#1a2d45': P.borde, '#243d5c': '#9b958a', '#e2eaf5': P.texto, '#7a9bc0': P.secundario, '#6a8aa8': '#6b665d', '#8aa4c2': P.secundario,
  '#00d4ff': '#0b6a8a', '#00e5a0': P.verde, '#ff4d6d': '#a8322f', '#ffd166': '#7d5a00', '#ff9a3c': '#9c4f00', '#9b72ff': P.cMorado, '#ffffff': P.titulo, '#0099cc': '#0f6f95',
  '#2a2e35': '#ebe8e1', '#363b44': P.tarjeta, '#4a505a': P.borde, '#3a3424': '#ecdcae',   // la hoja de escribir de Tesis (HOJA, lib/tesis.js)
  '#c44dff': '#8f00d6', '#ff8a00': '#d24e00',   // §483: las señales de compra y venta del Replay, vivas también en claro
})

const lin = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4, gam = (c) => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
const hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')
export function aOklch([r, g, b]) {
  const [R, G, B] = [r, g, b].map(x => lin(x / 255))
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, D = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, D), h: (Math.atan2(D, A) * 180 / Math.PI + 360) % 360 }
}
export function deOklch({ L, C, h }) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return rgb.map(x => Math.max(0, Math.min(255, gam(Math.max(0, x)) * 255)))
}
// '#abc', '#aabbcc', '#aabbccdd', 'rgb(1,2,3)', 'rgba(1,2,3,.5)' → [r, g, b, a] o null.
export function lee(c) {
  const t = String(c).trim().toLowerCase()
  let m = /^#([0-9a-f]{3,8})$/.exec(t)
  if (m) { let h = m[1]; if (h.length === 3 || h.length === 4) h = [...h].map(x => x + x).join(''); if (h.length !== 6 && h.length !== 8) return null
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(h.length === 8 ? Math.round(parseInt(h.slice(6), 16) / 2.55) / 100 : 1) }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(t)
  return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]] : null
}
const tramo = (x, pts) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, A] = pts[i - 1], [b, B] = pts[i]; return A + (x - a) / (b - a || 1) * (B - A) } return pts[pts.length - 1][1] }
// Luminosidad de un gris (o azul marino apagado, que en esta app hace de gris): fondos muy oscuros → papel; bordes → gris medio; letras → oscuro.
const GRISES = [[0, 0.93], [0.15, 0.865], [0.2, 0.89], [0.255, 0.875], [0.29, 0.765], [0.36, 0.7], [0.44, 0.56], [0.52, 0.52], [0.6, 0.48], [0.7, 0.45], [0.82, 0.4], [0.94, 0.31], [1, 0.23]]
export function aClaro(c) {
  const v = lee(c); if (!v) return c
  const [r, g, b, a] = v, base = '#' + [r, g, b].map(hex2).join('')
  const pon = (rgb, al) => { const h = '#' + rgb.map(hex2).join(''); return al >= 1 ? h : h + hex2(al * 255) }
  if (a === 0) return c
  if (a < 1 && r + g + b < 12) return `rgba(${r},${g},${b},${+(a * 0.45).toFixed(3)})`   // sombras y velos negros: siguen negros, más suaves
  // Un velo de color sobre papel se nota menos que sobre negro: un poco más fuerte.
  const al = a < 1 && a <= 0.35 ? Math.min(0.5, a * 1.35) : a
  if (FIJOS[base]) return pon(lee(FIJOS[base]).slice(0, 3), al)
  const { L, C, h } = aOklch([r, g, b])
  if (C < (h > 200 && h < 285 ? 0.085 : 0.035)) return pon(deOklch({ L: tramo(L, GRISES), C: 0.012, h: 85 }), al)
  if (L < 0.5) return pon(deOklch({ L: tramo(L, [[0, 0.88], [0.3, 0.85], [0.5, 0.76]]), C: Math.min(C * 0.55, 0.075), h }), al)   // fondos de aviso o de botón: tinte claro
  return pon(deOklch({ L: tramo(L, [[0.5, 0.4], [0.7, 0.44], [1, 0.44]]), C: Math.min(C, h > 60 && h < 130 ? 0.1 : 0.14), h }), al)   // letras y líneas de color
}
export const contraste = (x, y) => { const Y = (c) => { const [r, g, b] = lee(c).map(z => lin(z / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }; const [a, b] = [Y(x), Y(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05) }
