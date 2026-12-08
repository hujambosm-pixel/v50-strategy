// lib/condiciones/baseAjustada.js — §348: el setup «Ruptura de base ajustada» (boceto bocetos/asesor-entradas.html, aceptado el 08/12).
// Puro. Una CAJA = las n velas seguidas que acaban en t (n de velasMin a velasMax; se busca la MÁS LARGA que valga) cuyo ancho
// (techo − suelo) ÷ techo es como mucho `ancho` %; techo = el máximo más alto de esas velas, suelo = el mínimo más bajo.
//
// BASE FORMADA al cierre de t (la lista «A punto: pon la orden para mañana»):
//   · hay caja acabando en t;
//   · su techo está a menos de `cerca` % del máximo de las 252 velas hasta t (52 semanas; con menos historia, las que haya);
//   · el cierre de t está por encima de su SMA de `sma` velas;
//   · el riesgo, si se comprara en el techo con el stop en el suelo, (techo − suelo) ÷ techo, es como mucho `riesgo` %.
// RUPTURA en t (la lista «Han roto hoy»): la base estaba formada al cierre de t − 1 y el máximo de t SUPERA su techo; la entrada es el
//   techo (o la apertura de t si abre ya por encima: hueco), el stop el suelo y el riesgo (entrada − suelo) ÷ entrada, como mucho
//   `riesgo` %; el volumen de t es al menos `volumen` veces la media de las 50 velas anteriores (con 0, el volumen no se mira); y es
//   la PRIMERA vez en 10 velas (si en alguna de las 10 velas anteriores ya hubo una ruptura válida, esta no cuenta).
// Todo con datos hasta el cierre de t (la ruptura usa la apertura y el máximo de t: se saben al cierre). Antes de la vela 60, o sin la
// SMA, sin dato (null). Ejemplo: caja de 10 velas entre 100 y 108 (ancho 8 ÷ 108 = 7,4 %), máximo de 52 semanas 112 (108 ≥ 112 × 0,9
// = 100,8), cierre 107 sobre su SMA 50 de 101: formada. Al día siguiente abre a 107,5 y llega a 110: rompe, entrada 108, stop 100,
// riesgo 8 ÷ 108 = 7,4 %. Si hubiese abierto a 109: entrada 109, riesgo 9 ÷ 109 = 8,3 % > 8 %: no cuenta.
import { precios, memo } from './indicadores'
import { calcSMAEstricta } from '../indicadores'

export const BASE_DEFECTO = Object.freeze({ velasMin: 5, velasMax: 25, ancho: 8, cerca: 10, sma: 50, riesgo: 8, volumen: 0 })
export const VELAS_52_SEMANAS = 252, VELAS_ENFRIA = 10, VELAS_VOLUMEN = 50, PRIMERA_VELA = 60
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = BASE_DEFECTO
  return { velasMin: num(p.velasMin, d.velasMin), velasMax: num(p.velasMax, d.velasMax), ancho: num(p.ancho, d.ancho) / 100, cerca: num(p.cerca, d.cerca) / 100,
    sma: num(p.sma, d.sma), riesgo: num(p.riesgo, d.riesgo) / 100, volumen: num(p.volumen, d.volumen) } }
const claveDe = (q) => `baseAjustada|${q.velasMin}|${q.velasMax}|${q.ancho}|${q.cerca}|${q.sma}|${q.riesgo}|${q.volumen}`

// El detalle vela a vela: [{ formada: null | { n, techo, suelo, riesgo }, rompe: null | { n, techo, suelo, entrada, riesgo, hueco,
// volRel } }] (null en los dos = no hay nada ese día) y las series de las dos condiciones (true / false / null).
export function detalleBase(velas, p) {
  const q = lee(p)
  return memo(velas, claveDe(q), () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open')
    const vo = velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null)
    const m = calcSMAEstricta(c, q.sma)
    const caja = (t) => {   // la caja más larga que acaba en t
      for (let k = q.velasMax; k >= q.velasMin; k--) {
        if (t - k + 1 < 0) continue
        let hi = -Infinity, lo = Infinity, ok = true
        for (let j = t - k + 1; j <= t; j++) { if (h[j] == null || l[j] == null) { ok = false; break } if (h[j] > hi) hi = h[j]; if (l[j] < lo) lo = l[j] }
        if (ok && (hi - lo) / hi <= q.ancho + 1e-12) return { n: k, techo: hi, suelo: lo }
      }
      return null
    }
    const formada = new Array(n).fill(null), serieF = new Array(n).fill(null)
    for (let t = 0; t < n; t++) {
      if (t < PRIMERA_VELA - 1 || c[t] == null || m[t] == null) continue
      const b = caja(t)
      if (!b) { serieF[t] = false; continue }
      let max52 = -Infinity; for (let j = Math.max(0, t - VELAS_52_SEMANAS + 1); j <= t; j++) if (h[j] != null && h[j] > max52) max52 = h[j]
      const riesgo = (b.techo - b.suelo) / b.techo
      const ok = b.techo >= max52 * (1 - q.cerca) - 1e-12 && c[t] > m[t] && riesgo <= q.riesgo + 1e-12
      serieF[t] = ok
      if (ok) formada[t] = { ...b, riesgo }
    }
    const rompe = new Array(n).fill(null), serieR = new Array(n).fill(null)
    let ultima = -Infinity
    for (let t = 1; t < n; t++) {
      if (serieF[t - 1] == null || h[t] == null || o[t] == null) continue
      const b = formada[t - 1]
      if (!b || !(h[t] > b.techo)) { serieR[t] = false; continue }
      const entrada = Math.max(o[t], b.techo), riesgo = (entrada - b.suelo) / entrada
      let volRel = null
      if (t >= VELAS_VOLUMEN && vo[t] != null) { let s = 0, ok = true; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) { ok = false; break } s += vo[j] } if (ok) volRel = vo[t] / (s / VELAS_VOLUMEN) }
      const okVol = q.volumen <= 0 || (volRel != null && volRel >= q.volumen)
      const valida = riesgo <= q.riesgo + 1e-12 && okVol
      const primera = t - ultima > VELAS_ENFRIA
      if (valida) ultima = t
      serieR[t] = valida && primera
      if (valida && primera) rompe[t] = { n: b.n, techo: b.techo, suelo: b.suelo, entrada, riesgo, hueco: o[t] > b.techo, volRel }
    }
    return { formada, rompe, serieF, serieR }
  })
}
export const serieBaseFormada = (velas, p) => detalleBase(velas, p).serieF.slice()
export const serieRupturaBase = (velas, p) => detalleBase(velas, p).serieR.slice()
