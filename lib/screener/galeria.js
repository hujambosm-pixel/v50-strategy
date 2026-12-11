// lib/screener/galeria.js — §358: la «Galería de setups» de la pestaña «Oportunidades» del screener (boceto bocetos/galeria-setups.html,
// aceptado por Sergi el 09/12). Lógica PURA, sin pantalla.
//
// Cada patrón tiene un EJEMPLO DE LIBRO con velas INVENTADAS (siempre las mismas: salen de una semilla fija) y un ejemplo que NO DEBE SALIR,
// y la lista de CASOS REALES de las capturas de Sergi (los mismos que vigilan base-ajustada.js y taza-pivote.js). Las velas inventadas se
// hacen como un valor real: cada día el cierre se mueve al azar (desviación `vol` % al día) alrededor de un camino que pasa por unos puntos
// fijos (subida, caja, taza…); el ruido se corrige poco a poco para llegar a cada punto («puente browniano»). La regla que las marca es la
// de la app (lib/screener/oportunidades.js): la galería NO dibuja a mano dónde está la caja, se lo pregunta a la regla. Si un día la regla
// deja de ver su propio ejemplo, lo dice la comprobación scripts/comprobaciones/galeria-setups.js.
//
// ejemploDe(patron, 'si' | 'no') → { velas, dia } (dia = la vela de la ruptura o de la noticia). En la base y la taza, la víspera (dia − 1)
// sale «A punto» y el día `dia`, «Han roto hoy»; en el pivote, solo el día de la noticia. Los «no» son el mismo dibujo con UNA cosa mal:
// base con la caja demasiado ancha (más del 8 %), taza demasiado honda (cae más del 45 %), pivote sin volumen (menos de ×2,5), bandera
// que devuelve más de la mitad del mástil (§359; su canal se dibuja vela a vela, para que las líneas se apoyen en las mechas).
import { oportunidadesDe } from './oportunidades'

export const PATRONES = Object.freeze({
  base: { nombre: 'Base ajustada', queEs: 'Tras una subida, el precio se para unas semanas en una caja estrecha cerca de sus máximos, con poco volumen (los vendedores se han cansado). Se compra cuando rompe el techo de la caja, mejor con mucho volumen. El stop va en el suelo de la caja: si vuelve abajo, la idea ha fallado.',
    no: 'La pausa es demasiado ancha para ser una base ajustada (más de un 8 % entre el techo y el suelo): el stop quedaría lejísimos.', conVispera: true },
  taza: { nombre: 'Taza con asa', queEs: 'El precio cae desde un máximo (el borde), hace un fondo redondeado y vuelve casi al borde: la «taza». Luego se para o retrocede un poco en un tramo corto y estrecho: el «asa». Se compra cuando rompe el techo del asa; el stop va en el suelo del asa.',
    no: 'La caída es tan honda (más de un 45 %) que ya no es una taza: es un hundimiento y una recuperación, con mucha gente atrapada arriba esperando para vender.', conVispera: true },
  bandera: { nombre: 'Bandera alcista', queEs: 'Tras una subida fuerte y rápida (el mástil), el precio descansa unas velas en un canal estrecho, plano o algo hacia abajo (la bandera), con poco volumen. Las dos líneas del canal se apoyan en las mechas. Se compra cuando el precio supera la línea de arriba, mejor con mucho volumen; el stop va en el mínimo de la bandera. Si las líneas se juntan es un banderín: vale igual.',
    no: 'La pausa cae tanto que devuelve más de la mitad del mástil: ya no es un descanso, es que la subida se ha dado la vuelta.', conVispera: true },
  retroceso: { nombre: 'Rompe el retroceso', queEs: 'Un valor en tendencia alcista hace techo cerca de sus máximos y retrocede (entre un 8 % y un 25 %) con máximos cada vez más bajos. La línea sale del último máximo más bajo, apoyada en las mechas. La señal es la vela verde que cierra sobre esa línea, con la línea a la altura de la EMA 50 o por encima. Se compra al día siguiente si supera el máximo de esa vela (la orden vive 5 velas); el stop va en el mínimo de la vela de la señal.',
    no: 'La vela verde cierra sobre la línea, pero la línea está por debajo de la EMA 50: el precio aún está flojo y la rotura no vale (regla de Sergi del 11/12).', conVispera: true },
  pivote: { nombre: 'Pivote episódico', queEs: 'Una noticia (resultados, un contrato…) hace que el precio abra con un hueco hacia arriba, con muchísimo volumen, y cierre cerca de sus máximos de un año. Se compra al cierre de ese día; el stop va en el mínimo del día.',
    no: 'El hueco y el cierre son los mismos, pero casi nadie compra (menos de 2,5 veces el volumen normal): sin volumen, la noticia no mueve de verdad al valor.', conVispera: false },
})
// Los patrones que vendrán (en gris en la galería), en el orden decidido el 08/12.
export const LLEGARAN = Object.freeze([['Bandera bajista', 'para cortos'], ['VCP', 'contracciones cada vez más pequeñas'],
  ['Swing roto / cambio de estructura', 'máximos y mínimos crecientes'], ['Base plana larga', 'techo plano muchos meses'], ['Base semanal', '6 semanas o más sobre la SMA 20 semanal'],
  ['Directriz bajista rota', 'con mínimo creciente'], ['Rebote en directriz alcista', ''], ['Cuña / triángulo', '']])
// Los casos reales: símbolo, fecha, si debe salir ese día y, si no, por qué. Son los mismos de las comprobaciones de cada setup
// (base-ajustada.js y taza-pivote.js), que ya vigilan que la regla los vea.
const caso = (simbolo, fecha, sale, porQue = null) => Object.freeze({ simbolo, fecha, sale, porQue })
export const CASOS_REALES = Object.freeze({
  base: [caso('VCEL', '2026-11-24', true), caso('HTHT', '2026-11-06', true), caso('USFD', '2026-11-27', true), caso('ONC', '2026-11-27', true),
    caso('HTHT', '2026-11-16', false, 'Vuelve a romper solo 6 velas después de la ruptura del 06/11: la regla cuenta solo la primera ruptura en 10 velas.'),
    caso('KARO', '2026-12-02', false, 'Rompe una directriz bajista por debajo de su SMA 50: es otro patrón, no una base cerca de máximos.')],
  taza: [caso('HTHT', '2026-11-05', true), caso('USFD', '2026-11-04', true), caso('USFD', '2026-11-24', true),
    caso('HTHT', '2026-11-16', false, 'Vuelve a romper a menos de 10 velas de la ruptura del 05/11: solo cuenta la primera.'),
    caso('USFD', '2026-11-27', false, 'Solo 3 velas después de la ruptura del 24/11: solo cuenta la primera en 10 velas.')],
  bandera: [caso('RCL', '2026-10-16', true)],   // §359: la primera que Sergi dio por buena (09/12)
  retroceso: [caso('TGT', '2026-03-25', true), caso('CRL', '2026-09-23', true)],   // §382: las dos que Sergi dio por buenas (11/12)
  pivote: [caso('HAS', '2026-10-20', true), caso('VCEL', '2026-11-05', true), caso('ONC', '2026-11-05', true),
    caso('HTHT', '2026-11-16', false, 'Ese día no hay una noticia: le falta el hueco o el volumen.')],
})

const r2 = (x) => Math.round(x * 100) / 100
function azar(semilla) {   // Park–Miller: siempre la misma serie con la misma semilla
  let s = semilla % 2147483647; if (s <= 0) s += 2147483646
  const u = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
  return { u, z: () => { let a = 0; for (let k = 0; k < 6; k++) a += u(); return (a - 3) * Math.SQRT2 } }   // ~normal(0, 1)
}
// Días de bolsa (lunes a viernes) desde el 06/01/2025.
function fechas(n) {
  const out = [], d = new Date(Date.UTC(2025, 0, 6))
  while (out.length < n) { const w = d.getUTCDay(); if (w > 0 && w < 6) out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1) }
  return out
}
// Cierres que pasan por los puntos [[vela, precio], …] con un movimiento diario de `vol` (en tanto por uno) de desviación.
function camino(A, puntos, vol) {
  const c = []
  for (let k = 0; k < puntos.length - 1; k++) {
    const [t0, p0] = puntos[k], [t1, p1] = puntos[k + 1], n = t1 - t0
    const paso = [0]; for (let j = 1; j <= n; j++) paso.push(paso[j - 1] + vol * A.z())
    for (let j = 0; j < n; j++) c[t0 + j] = p0 * Math.exp(Math.log(p1 / p0) * j / n + paso[j] - paso[n] * j / n)
  }
  const [tf, pf] = puntos[puntos.length - 1]; c[tf] = pf
  return c
}
// Velas a partir de los cierres; aj[t] = { abre, vol (veces lo normal), mecha (en tanto por uno) }.
function velas(A, c, aj = {}, mechaBase = 0.008) {
  const f = fechas(c.length), out = []
  for (let t = 0; t < c.length; t++) {
    const a = aj[t] || {}, prev = t ? out[t - 1].close : c[0]
    const o = a.abre ?? prev * (1 + 0.004 * A.z()), m = a.mecha ?? mechaBase
    const hi = Math.max(o, c[t]) * (1 + m * A.u()), lo = Math.min(o, c[t]) * (1 - m * A.u())
    out.push({ date: f[t], open: r2(o), high: r2(hi), low: r2(lo), close: r2(c[t]), volume: Math.round(1e6 * (a.vol ?? 1) * (0.75 + 0.5 * A.u())) })
  }
  return out
}

function base(no) {
  const A = azar(1234), dia = 130
  const c = camino(A, [[0, 48], [35, 66], [50, 60], [80, 88], [90, 82], [102, 99], [103, 99]], 0.017)
  const aj = {}
  for (let t = 103; t < dia; t++) { c[t] = no ? 99 + 13 * (A.u() - 0.75) : 99 + 3.4 * (A.u() - 0.6); aj[t] = { vol: 0.6, mecha: no ? 0.02 : 0.006 } }
  c[dia] = 105.4; aj[dia] = { abre: 100.6, vol: 2.4, mecha: 0.005 }
  const resto = camino(A, [[dia, 105.4], [dia + 12, 112]], 0.015); for (let t = dia + 1; t <= dia + 12; t++) { c[t] = resto[t]; aj[t] = { vol: 1.3 } }
  return { velas: velas(A, c, aj), dia }
}
function taza(no) {
  const A = azar(4321), dia = 205
  const fondo = no ? 47 : 72
  const c = camino(A, [[0, 45], [40, 66], [55, 60], [118, 96], [125, 100], [150, (100 + fondo) / 2], [160, fondo], [172, fondo + 0.3 * (100 - fondo)], [189, 97], [190, 97]], 0.014)
  const aj = {}
  for (let t = 190; t < dia; t++) { c[t] = 97 - 3.2 * (t - 190) / 14 + 1.2 * (A.u() - 0.5); aj[t] = { vol: 0.6, mecha: 0.006 } }
  c[dia] = 101.6; aj[dia] = { abre: 98.4, vol: 2.2, mecha: 0.005 }
  const resto = camino(A, [[dia, 101.6], [dia + 12, 108]], 0.013); for (let t = dia + 1; t <= dia + 12; t++) { c[t] = resto[t]; aj[t] = { vol: 1.3 } }
  return { velas: velas(A, c, aj), dia }
}
function pivote(no) {
  const A = azar(777), dia = 125
  const c = camino(A, [[0, 62], [60, 88], [90, 99], [124, 97.2]], 0.015)
  const aj = { [dia]: { abre: 101.6, vol: no ? 1.4 : 3.6, mecha: 0.004 } }
  c[dia] = 104.2
  const resto = camino(A, [[dia, 104.2], [dia + 12, 110]], 0.016); for (let t = dia + 1; t <= dia + 12; t++) { c[t] = resto[t]; aj[t] = { vol: 1.5 } }
  const v = velas(A, c, aj)
  v[dia] = { ...v[dia], low: 100.6, high: Math.max(v[dia].high, 104.7) }   // abre a 101,6, baja como mucho a 100,6 y cierra arriba
  return { velas: v, dia }
}
// §359: subida tranquila, MÁSTIL de 77 a 100 (+30 %) en 10 velas y una BANDERA de 10 velas dibujada a mano: canal de 7 de alto que baja
// 0,45 por vela; las velas pares tocan justo la línea de arriba y las impares la de abajo. Rompe el día 112 con 2,4 veces el volumen. En el «no»,
// el canal baja 1,4 por vela: al final devuelve más de la mitad del mástil.
function bandera(no) {
  const A = azar(2468), dia = 112, pico = 101, baja = no ? 1.4 : 0.45
  const c = camino(A, [[0, 58], [60, 74], [91, 77], [101, 99.4]], 0.012)
  const aj = {}; for (let t = 92; t <= pico; t++) aj[t] = { vol: 1.8 }
  for (let t = pico + 1; t <= dia + 12; t++) c[t] = 100
  const v = velas(A, c, aj)
  v[pico] = { ...v[pico], high: 100, close: Math.min(v[pico].close, 99.4) }
  const arriba = (k) => 100 - baja * k, abajo = (k) => 93 - baja * k
  for (let k = 1; k < dia - pico; k++) {
    const u = arriba(k), d = abajo(k), alto = (k % 2) === 0
    const hi = alto ? u : u - 2.2 - A.u(), lo = alto ? d + 2.4 + A.u() : d   // los toques, justo en las líneas
    const o = alto ? lo + 0.8 : hi - 0.8, cl = alto ? hi - 0.6 : lo + 0.6
    v[pico + k] = { ...v[pico + k], open: r2(o), high: r2(hi), low: r2(lo), close: r2(cl), volume: Math.round(1e6 * (0.55 + 0.2 * A.u())) }
  }
  const lin = arriba(dia - pico), sigue = camino(A, [[dia, lin + 2.2], [dia + 12, lin + 14]], 0.013)
  v[dia] = { ...v[dia], open: r2(lin - 0.6), low: r2(lin - 1.1), high: r2(lin + 2.6), close: r2(lin + 2.2), volume: 2400000 }
  for (let t = dia + 1; t <= dia + 12; t++) { const p = sigue[t], o = v[t - 1].close; v[t] = { ...v[t], open: o, close: r2(p), high: r2(Math.max(o, p) * 1.006), low: r2(Math.min(o, p) * 0.994), volume: 1300000 } }
  return { velas: v, dia }
}
// §382: subida larga (de 55 a 90 en 220 velas y a 120 en 60 más: la EMA 50 queda unos 10 por debajo), TECHO de 120,5 en la vela 280 y
// un retroceso dibujado a mano: baja 10 velas hasta 108 (−10 %), rebota a un máximo más bajo de 115,5 (vela 294, la Q de la línea),
// afloja y la vela 298 abre a 111,5 y cierra VERDE a 114,8, sobre la línea (111,3) y sobre la EMA 50: la señal, con la orden en su
// máximo 115,2 y el stop en su mínimo 111,2. El 299 llega a 116,5: rompe (riesgo 4 ÷ 115,2 = 3,5 %). En el «no», todo el retroceso
// va 6 más abajo: la línea queda bajo la EMA 50 y la vela verde ya no vale (y el día siguiente es rojo: no hay otra señal).
function retroceso(no) {
  const A = azar(1357), dia = 299, d = no ? 6 : 0
  const c = camino(A, [[0, 55], [220, 90], [280, 119.6]], 0.009)
  for (let t = 281; t <= dia + 12; t++) c[t] = 110
  const v = velas(A, c)
  v[280] = { ...v[280], high: 120.5, close: 119.6, low: Math.min(v[280].low, 118.8) }
  const hecha = (t, o, hi, lo, cl, vol = 0.7) => { v[t] = { ...v[t], open: r2(o - d), high: r2(hi - d), low: r2(lo - d), close: r2(cl - d), volume: Math.round(1e6 * vol) } }
  // 281–290: baja de 119 a 108,6 sin máximos de swing (cada máximo más bajo que el anterior).
  for (let k = 1; k <= 10; k++) { const cl = 119.6 - 1.1 * k, o = cl + 0.7; hecha(280 + k, o, o + 0.3, cl - (k === 10 ? 0.6 : 0.4), cl) }
  hecha(291, 108.7, 110.0, 108.3, 109.6); hecha(292, 109.6, 111.4, 109.2, 111.0); hecha(293, 111.0, 113.6, 110.6, 113.2)
  hecha(294, 113.2, 115.5, 112.6, 114.4); hecha(295, 114.4, 114.6, 112.8, 113.1); hecha(296, 113.1, 113.4, 111.6, 111.9)
  hecha(297, 111.9, 112.6, 110.5, 111.4); hecha(298, 111.5, 115.2, 111.2, 114.8, 1.2)
  if (no) hecha(dia, 115.0, 115.1, 113.4, 113.8, 1.1); else hecha(dia, 115.0, 116.5, 114.6, 116.2, 1.8)   // en el «no», el día siguiente es rojo
  const sigue = camino(A, [[dia, 116.2 - d], [dia + 12, 124 - d]], 0.012)
  for (let t = dia + 1; t <= dia + 12; t++) { const p = sigue[t], o = v[t - 1].close; v[t] = { ...v[t], open: o, close: r2(p), high: r2(Math.max(o, p) * 1.006), low: r2(Math.min(o, p) * 0.994), volume: 1300000 } }
  return { velas: v, dia }
}
const HACE = { base, taza, bandera, retroceso, pivote }
const memo = new Map()
export function ejemploDe(patron, caso = 'si') {
  const k = patron + '|' + caso
  if (!memo.has(k)) memo.set(k, HACE[patron](caso === 'no'))
  return memo.get(k)
}
// Lo que dice la regla de la app con las velas cortadas en `t` (incluida): las filas de ese patrón (pueden ser 0).
export function loQueVeLaRegla(velas, t, patron) {
  const r = oportunidadesDe(velas.slice(0, t + 1))
  return (r?.oportunidades || []).filter(o => o.setup === patron).map(o => ({ ...o, ultima: r.ultima }))
}
// El caso real cortado en su fecha: { velas, t, filas } (t = -1 si no hay vela ese día).
export function casoReal(velasValor, fecha, patron) {
  const v = (velasValor || []).filter(b => b && b.date && b.date <= fecha)
  const t = v.length - 1
  if (t < 0 || v[t].date !== fecha) return { velas: v, t: -1, filas: [] }
  return { velas: v, t, filas: loQueVeLaRegla(v, t, patron) }
}
