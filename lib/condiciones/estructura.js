// lib/condiciones/estructura.js — «Cambio de estructura alcista» (en inglés, «change of character»), afinado con Sergi el 16/12 (prototipo
// bocetos/galeria-setups-fuente/estructura.js; sus casos: COO con compra el 19/10/2026 y ODFL el 26/03/2026; swings de 3 velas y sin filtro
// de EMA, decisiones suyas). Puro. Todo con datos hasta el cierre de cada vela.
//
// Los SWINGS: un máximo de swing en k es una vela cuyo máximo es más alto que el de las R anteriores y al menos igual que el de las R
// siguientes (al revés, el mínimo); se CONOCE al cierre de k + R (la regla del retraso).
// Al cierre de t, con los swings conocidos al cierre de t − 1:
//   · BAJADA antes: el último máximo de swing B es MÁS BAJO que el anterior A; entre A y B, el mínimo de swing más bajo X es más bajo que
//     el último mínimo de swing antes de A (un mínimo más bajo) y de A a X cae al menos un `caida` %;
//   · GIRO: después de B, el último mínimo de swing Y es MÁS ALTO que X (el mínimo creciente);
//   · SEÑAL: la vela t CIERRA por encima del máximo de B, la primera vez desde B (si ya cerró antes por encima, ese B no vale), y su mínimo
//     queda por encima del de Y. Cada B da una señal como mucho.
// ORDEN (la de Sergi en sus triángulos): una orden STOP de compra en el MÁXIMO de t; cada vela que no la toca la BAJA a su máximo si es
// más bajo. Compra el día en que el máximo llega a la orden (a la orden, o a la apertura si abre por encima). Se CANCELA si el mínimo toca
// el stop. No caduca. Mientras la orden vive no se busca otra señal en el valor.
// STOP = el mínimo de Y. «Rompe» = el día en que salta la orden: riesgo (entrada − stop) ÷ entrada como mucho `riesgo` %; volumen ese día
// al menos `volumen` veces su media de 50 velas (con 0, no se mira). «Formada» = la señal está dada y la orden sigue viva al cierre.
// Ejemplo: máximo A 110 €; cae a X 92 € (el mínimo anterior era 96 €): −16,4 %; rebota a un máximo más bajo B de 100 € y baja a Y 95 €
// (más alto que 92 €). Hoy la vela cierra a 100,80 € (sobre 100 €) con máximo 101,50 €: orden en 101,50 €. Mañana su máximo es 101,10 €:
// la orden baja a 101,10 €. Pasado llega a 102 €: compra a 101,10 €, stop 95 €, riesgo 6,10 ÷ 101,10 = 6,0 %.
import { precios, memo } from './indicadores'

export const ESTRUCTURA_DEFECTO = Object.freeze({ swing: 3, caida: 8, riesgo: 8, volumen: 0 })
export const PRIMERA_VELA = 30, VELAS_VOLUMEN = 50
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = ESTRUCTURA_DEFECTO
  return { swing: Math.max(1, Math.round(num(p.swing, d.swing))), caida: num(p.caida, d.caida) / 100, riesgo: num(p.riesgo, d.riesgo) / 100, volumen: num(p.volumen, d.volumen) } }

// Los swings: alto / bajo = índices de los máximos / mínimos de swing, en orden.
export function swingsDe(h, l, R) {
  const alto = [], bajo = []
  for (let k = R; k < h.length - R; k++) {
    if (h[k] == null || l[k] == null) continue
    let a = true, b = true
    for (let j = k - R; j <= k + R && (a || b); j++) { if (j === k) continue
      if (h[j] == null || l[j] == null) { a = b = false; break }
      if (h[j] > h[k] || (j < k && h[j] === h[k])) a = false
      if (l[j] < l[k] || (j < k && l[j] === l[k])) b = false }
    if (a) alto.push(k); if (b) bajo.push(k)
  }
  return { alto, bajo }
}

const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// { senal, formada, rompe, serieF, serieR }: como en lib/condiciones/triangulo.js. Cada detalle lleva A, X, B, Y (índices), techoA,
// sueloX, nivel (el máximo de B), stop (el mínimo de Y), caida, t (la vela de la señal) y orden (el máximo de t).
export function detalleEstructura(velas, p) {
  const q = lee(p)
  return memo(velas, `estructura|${q.swing}|${q.caida}|${q.riesgo}|${q.volumen}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const { alto, bajo } = swingsDe(h, l, q.swing)
    const senal = new Array(n).fill(null), formada = new Array(n).fill(null), rompe = new Array(n).fill(null)
    const serieF = new Array(n).fill(null), serieR = new Array(n).fill(null), usadas = new Set()
    for (let t = PRIMERA_VELA; t < n; t++) if (c[t] != null) { serieF[t] = false; serieR[t] = false }
    let ia = -1, ib = -1
    for (let t = PRIMERA_VELA; t < n; t++) {
      while (ia + 1 < alto.length && alto[ia + 1] + q.swing <= t - 1) ia++
      while (ib + 1 < bajo.length && bajo[ib + 1] + q.swing <= t - 1) ib++
      if (ia < 1 || ib < 2 || c[t] == null || l[t] == null || h[t] == null) continue
      const B = alto[ia], A = alto[ia - 1]
      if (usadas.has(B) || !(h[A] > h[B])) continue
      let X = -1, antes = -1, Y = -1
      for (let j = ib; j >= 0; j--) { const k = bajo[j]
        if (k > B) { if (Y < 0) Y = k }
        else if (k > A) { if (X < 0 || l[k] < l[X]) X = k }
        else { antes = k; break } }
      if (X < 0 || antes < 0 || Y < 0) continue
      if (!(l[X] < l[antes]) || (h[A] - l[X]) / h[A] < q.caida - EPS || !(l[Y] > l[X])) continue
      if (!(c[t] > h[B])) continue
      let ya = false; for (let k = B + 1; k < t; k++) if (c[k] != null && c[k] > h[B]) { ya = true; break }
      usadas.add(B)
      if (ya || l[t] <= l[Y]) continue
      const s = { A, X, B, Y, t, techoA: h[A], sueloX: l[X], nivel: h[B], stop: l[Y], caida: (h[A] - l[X]) / h[A], orden: h[t] }
      senal[t] = s
      let orden = h[t], fin = n - 1
      const pasos = []
      const vivaAlCierre = (k) => { const r = (orden - s.stop) / orden; if (r > 0 && r <= q.riesgo + EPS && !formada[k]) formada[k] = { ...s, entrada: orden, riesgo: r, pasos: pasos.slice() } }
      vivaAlCierre(t)
      for (let k = t + 1; k < n; k++) {
        if (h[k] == null || l[k] == null || o[k] == null) { fin = k; break }
        if (h[k] >= orden) {
          const entrada = o[k] > orden ? o[k] : orden, riesgo = (entrada - s.stop) / entrada
          const mv = volMedioPrevio(vo, k), volRel = mv > 0 && vo[k] != null ? vo[k] / mv : null
          if (riesgo > 0 && riesgo <= q.riesgo + EPS && !(q.volumen > 0 && !(volRel >= q.volumen - EPS)))
            rompe[k] = { ...s, entrada, riesgo, hueco: o[k] > orden, espera: k - t, volRel, pasos: pasos.slice() }
          fin = k; break
        }
        if (l[k] <= s.stop) { fin = k; break }
        if (h[k] < orden) { orden = h[k]; pasos.push({ k, orden }) }
        vivaAlCierre(k)
      }
      t = fin
      while (ia + 1 < alto.length && alto[ia + 1] + q.swing <= t - 1) ia++
      while (ib + 1 < bajo.length && bajo[ib + 1] + q.swing <= t - 1) ib++
    }
    for (let t = 0; t < n; t++) { if (serieF[t] === null) continue; serieF[t] = !!formada[t]; serieR[t] = !!rompe[t] }
    return { senal, formada, rompe, serieF, serieR }
  })
}
export const serieEstructuraFormada = (velas, p) => detalleEstructura(velas, p).serieF.slice()
export const serieRupturaEstructura = (velas, p) => detalleEstructura(velas, p).serieR.slice()
