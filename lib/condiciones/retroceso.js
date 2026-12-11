// lib/condiciones/retroceso.js — «Rompe el retroceso», afinado con Sergi el 11/12 (prototipo bocetos/galeria-setups-fuente/retroceso.js,
// versión 2; sus casos: TGT 25/03/2026 y CRL 23/09/2026). Puro. La LÍNEA AGRESIVA de la directriz (dibujo de Sergi sobre NXPI), pero
// solo en los RETROCESOS de una tendencia alcista. Todo con datos hasta el cierre de t; sin dato antes de la vela 252.
//
// Al cierre de t (la vela de la SEÑAL):
//   · TECHO P = el máximo más alto de las 40 velas anteriores (sin contar t), entre 5 y 40 velas antes de t;
//   · TENDENCIA en P: el cierre de P sobre su EMA 200, la EMA 50 subiendo (más alta que 10 velas antes) y P a menos de un `cerca` % del
//     máximo de 52 semanas;
//   · RETROCESO: desde P hasta el mínimo más bajo de P a t, entre un `retMin` % y un `retMax` %, y ese mínimo llega al menos `velasMin`
//     velas después de P (un retroceso de verdad, no una vela suelta); en t el cierre sigue sobre la EMA 200;
//   · LÍNEA: sale del último máximo más bajo Q (un máximo de swing, 2 velas a cada lado, más bajo que el swing anterior) desde P y se
//     apoya en otro máximo (al menos 2 velas después) sin que ninguna mecha entre Q y t − 1 la pase en más de un 0,5 %; de las que valen,
//     la más baja en t (la más inclinada). Si no hay un máximo más bajo después de P, no hay línea;
//   · SEÑAL: la vela de t es VERDE y cierra sobre la línea, y la línea en t está en o por encima de la EMA 50 (una rotura por debajo de
//     la EMA 50 no vale: decisión de Sergi del 11/12). Cada Q da una señal como mucho.
// ORDEN: al día siguiente, compra en el MÁXIMO de la vela de la señal; vive 5 velas; se cancela si el precio pierde el mínimo del
// retroceso. STOP: el mínimo de la vela de la señal. «Rompe» = el día en que salta la orden: entrada = el máximo de la señal (o la
// apertura, si abre por encima); riesgo (entrada − stop) ÷ entrada como mucho `riesgo` %; volumen ese día al menos `volumen` veces su
// media de 50 velas (con 0, no se mira). «Formada» = la señal está dada y la orden sigue viva al cierre de t (la orden va mañana).
// Ejemplo: techo 120 €; retrocede 10 velas hasta 102 € (−15 %); máximos más bajos 118, 114, 111: la línea baja de 114 € a 108 € en
// t; la vela de t abre a 106, cierra a 109,50 € (sobre la línea y sobre la EMA 50 de 105) con máximo 110 € y mínimo 105,60 €. Mañana
// llega a 111 €: rompe, entrada 110 €, stop 105,60 €, riesgo 4,40 ÷ 110 = 4 %.
import { precios, memo, media } from './indicadores'

export const RETROCESO_DEFECTO = Object.freeze({ retMin: 8, retMax: 25, velasMin: 8, cerca: 3, riesgo: 12, volumen: 0 })
export const PRIMERA_VELA = 252, VELAS_TECHO = 40, MIN_TECHO = 5, VIVA = 5, R_SWING = 2, APOYO = 2, TOLERANCIA = 0.005, VELAS_VOLUMEN = 50
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = RETROCESO_DEFECTO
  return { retMin: num(p.retMin, d.retMin) / 100, retMax: num(p.retMax, d.retMax) / 100, velasMin: num(p.velasMin, d.velasMin), cerca: num(p.cerca, d.cerca) / 100,
    riesgo: num(p.riesgo, d.riesgo) / 100, volumen: num(p.volumen, d.volumen) } }

// Los máximos de swing (R velas a cada lado): estrictamente más alto que los de la izquierda, al menos igual que los de la derecha.
function swingsMax(h, R) {
  const s = []
  for (let k = R; k < h.length - R; k++) {
    let ok = h[k] != null
    for (let j = k - R; j <= k + R && ok; j++) if (j !== k && (h[j] == null || h[j] > h[k] || (j < k && h[j] === h[k]))) ok = false
    if (ok) s.push(k)
  }
  return s
}
// La línea más baja en t desde Q, apoyada en un máximo j ∈ [Q + 2, t − 1] (bajando), sin mechas por encima en (Q, t − 1]. null si no hay.
export function lineaDesde(h, Q, t) {
  let mejor = null
  for (let j = Q + APOYO; j <= t - 1; j++) {
    const b = (h[j] - h[Q]) / (j - Q); if (!(b < 0)) continue
    let ok = true; for (let k = Q + 1; k <= t - 1 && ok; k++) if (h[k] == null || h[k] > (h[Q] + b * (k - Q)) * (1 + TOLERANCIA)) ok = false
    if (!ok) continue
    const fin = h[Q] + b * (t - Q); if (!mejor || fin < mejor.fin) mejor = { j, b, fin }
  }
  return mejor
}

const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// { senal, formada, rompe, serieF, serieR }: senal[t] = la señal dada al cierre de t (o null); formada[t] = la señal cuya orden sigue
// viva al cierre de t; rompe[t] = la señal cuya orden salta en t, con entrada, riesgo, hueco y volRel. Cada detalle lleva P, Q, j, t
// (la vela de la señal), b (pendiente de la línea), linea (la línea en t), iLow, suelo (el mínimo del retroceso), stop, orden (el máximo
// de la señal), techo y ret. Las series, true / false / null.
export function detalleRetroceso(velas, p) {
  const q = lee(p)
  return memo(velas, `retroceso|${q.retMin}|${q.retMax}|${q.velasMin}|${q.cerca}|${q.riesgo}|${q.volumen}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const e200 = media(velas, 'EMA', 200), e50 = media(velas, 'EMA', 50), sw = swingsMax(h, R_SWING)
    const senal = new Array(n).fill(null), formada = new Array(n).fill(null), rompe = new Array(n).fill(null)
    const serieF = new Array(n).fill(null), serieR = new Array(n).fill(null), usadas = new Set()
    let ip = -1
    for (let t = PRIMERA_VELA; t < n; t++) {
      while (ip + 1 < sw.length && sw[ip + 1] + R_SWING <= t - 1) ip++   // confirmado al cierre de t − 1
      if (c[t] == null || e200[t] == null) continue
      serieF[t] = false; serieR[t] = false
      if (ip < 1 || !(c[t] > e200[t])) continue
      let iP = -1, falta = false
      for (let k = t - VELAS_TECHO; k <= t - 1; k++) { if (h[k] == null) { falta = true; break } if (iP < 0 || h[k] > h[iP]) iP = k }
      if (falta || t - iP < MIN_TECHO) continue
      if (!(c[iP] != null && e200[iP] != null && c[iP] > e200[iP] && e50[iP] != null && e50[iP - 10] != null && e50[iP] > e50[iP - 10])) continue
      let m52 = 0; for (let k = iP - 251; k <= iP; k++) if (h[k] != null) m52 = Math.max(m52, h[k])
      if (h[iP] < m52 * (1 - q.cerca) - EPS) continue
      let low = Infinity, iLow = -1
      for (let k = iP; k <= t; k++) { if (l[k] == null) { falta = true; break } if (l[k] < low) { low = l[k]; iLow = k } }
      if (falta) continue
      const ret = 1 - low / h[iP]
      if (ret < q.retMin - EPS || ret > q.retMax + EPS) continue
      let Q = iP
      for (let i = ip; i >= 1 && sw[i] > iP; i--) if (h[sw[i]] < h[sw[i - 1]]) { Q = sw[i]; break }
      if (Q === iP || iLow - iP < q.velasMin || usadas.has(Q)) continue
      const ln = lineaDesde(h, Q, t); if (!ln) continue
      if (!(o[t] != null && c[t] > ln.fin && c[t] > o[t])) continue
      if (!(e50[t] != null && ln.fin >= e50[t])) continue
      usadas.add(Q)
      senal[t] = { P: iP, Q, j: ln.j, t, b: ln.b, linea: ln.fin, iLow, suelo: low, stop: l[t], orden: h[t], techo: h[iP], ret }
    }
    // Las órdenes: cada señal vive 5 velas; se cancela si pierde el mínimo del retroceso; si salta, «rompe» ese día.
    for (let s = 0; s < n; s++) {
      const x = senal[s]; if (!x) continue
      const riesgoOrden = (x.orden - x.stop) / x.orden
      for (let k = s + 1; k < n && k <= s + VIVA; k++) {
        if (h[k] == null || l[k] == null || o[k] == null) break
        if (h[k] > x.orden) {
          const entrada = Math.max(o[k], x.orden), riesgo = (entrada - x.stop) / entrada
          const mv = volMedioPrevio(vo, k), volRel = mv > 0 && vo[k] != null ? vo[k] / mv : null
          if (riesgo > 0 && riesgo <= q.riesgo + EPS && !rompe[k] && !(q.volumen > 0 && !(volRel >= q.volumen - EPS)))
            rompe[k] = { ...x, entrada, riesgo, hueco: o[k] > x.orden, espera: k - s, volRel }
          break
        }
        if (l[k] < x.suelo) break
      }
      // Viva al cierre de s (y de las siguientes mientras no salte ni se cancele): «formada», con la orden para mañana.
      if (riesgoOrden > 0 && riesgoOrden <= q.riesgo + EPS) {
        for (let k = s; k < n && k <= s + VIVA - 1; k++) {
          if (k > s && (h[k] == null || l[k] == null || h[k] > x.orden || l[k] < x.suelo)) break
          if (!formada[k]) formada[k] = { ...x, entrada: x.orden, riesgo: riesgoOrden }
        }
      }
    }
    for (let t = 0; t < n; t++) { if (serieF[t] === null) continue; serieF[t] = !!formada[t]; serieR[t] = !!rompe[t] }
    return { senal, formada, rompe, serieF, serieR }
  })
}
export const serieRetrocesoFormada = (velas, p) => detalleRetroceso(velas, p).serieF.slice()
export const serieRupturaRetroceso = (velas, p) => detalleRetroceso(velas, p).serieR.slice()
