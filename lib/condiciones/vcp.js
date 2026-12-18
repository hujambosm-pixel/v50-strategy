// lib/condiciones/vcp.js — «VCP» (Volatility Contraction Pattern, Minervini), afinado con Sergi el 18/12 (prototipo
// bocetos/galeria-setups-fuente/vcp.js, versión 4, con las normas de su vídeo: subida fuerte antes, media de 200 sesiones subiendo, caídas
// que se reducen más o menos a la mitad, pivote con volumen). Sus casos, fechas de la COMPRA: RMD 10/06/2021, APH 25/10/2024 y
// MA 24/02/2021. Puro. Todo con datos hasta el cierre de cada vela.
//
// La BASE, mirada al cierre de f = t − 1 (la víspera de la señal): su principio P es un máximo de swing (2 velas a cada lado) entre
// `velasMin` y `velasMax` velas antes de f (se queda la base MÁS CORTA que cumpla, la más cercana), y de P a f ninguna mecha lo pasa en más
// de un 1 %. LAS CONTRACCIONES, de izquierda a derecha (zigzag): desde P, un suelo cuenta cuando el precio rebota al menos un 2,5 % desde él,
// y un techo cuando cae al menos un 2,5 %; la última caída puede seguir abierta. Luego se juntan: si un suelo queda más bajo que el anterior,
// ese rebote estaba dentro de la caída y las dos se juntan en una; una contracción del medio más pequeña que la siguiente y con el techo más
// bajo era una pausa en la subida y se quita. Hondo de cada una = (su techo − su suelo) ÷ su techo. Tiene que cumplir:
//   · al menos `contracciones` contracciones, cada una de al menos 5 velas (de su techo al techo siguiente) y con su techo un máximo de swing;
//   · la primera, de un 12 % a un 40 %; cada una entre 0,25 y 0,7 veces la anterior; la última, como mucho un 8 %;
//   · ningún techo a más de un 10 % por debajo de P (los techos casi al mismo nivel);
//   · SUBIDA ANTES: P al menos un 30 % por encima del mínimo de las 120 velas anteriores; P a menos de un 10 % del máximo de 52 semanas;
//   · TENDENCIA: el cierre de f sobre su EMA 50 y sobre su SMA 200, y la SMA 200 más alta que 20 velas antes.
// PIVOTE = el techo de la última contracción. SEÑAL: la vela t CIERRA por encima del pivote (la víspera no), por encima de su EMA 50, su
// mínimo queda sobre el stop y su volumen es al menos `volumen` veces su media de 50 velas (con 0, no se mira).
// ORDEN (la de los triángulos y las bases de Sergi): al cierre de t, una orden STOP de compra en el MÁXIMO de t; cada vela que no la toca la
// BAJA a su máximo si es más bajo. Compra el día en que el máximo llega a la orden (a la orden, o a la apertura si abre por encima). Se CANCELA
// si una vela cierra bajo su EMA 50 o si el mínimo toca el stop. No caduca. Mientras la orden vive no se busca otra señal en el valor.
// CADA BASE ROMPE UNA VEZ: cuando la orden salta, la base siguiente tiene que empezar después de la vela de esa señal.
// STOP = el suelo de la última contracción. «Rompe» = el día en que salta la orden, con riesgo (entrada − stop) ÷ entrada como mucho `riesgo` %.
// «Formada» = la señal está dada y la orden sigue viva al cierre (entrada = el nivel de la orden para mañana).
// Ejemplo: tras subir de 60 € a 100 €, caídas de 100 € a 80 € (−20 %), de 98 € a 88,20 € (−10 %) y de 97 € a 92,15 € (−5 %): pivote 97 €,
// stop 92,15 €. Hoy la vela cierra a 97,50 € con el doble de volumen y máximo 98 €: orden en 98 €. Mañana llega a 98,40 €: compra a 98 €,
// riesgo (98 − 92,15) ÷ 98 = 6,0 %.
import { precios, memo, media } from './indicadores'

export const VCP_DEFECTO = Object.freeze({ contracciones: 2, volumen: 1.3, riesgo: 8 })
export const PRIMERA_VELA = 135, VELAS_VOLUMEN = 50
const VELAS_MIN = 20, VELAS_MAX = 120, GIRO = 0.025, DURA = 5, R = 2, H1_MIN = 0.12, H1_MAX = 0.40, ENCOGE = 0.7, ENC_MIN = 0.25,
  ULT_MAX = 0.08, NIVEL = 0.10, SUBIDA = 0.30, ANTES = 120, CERCA = 0.10, PASA = 1.01
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = VCP_DEFECTO
  return { contracciones: Math.max(1, Math.round(num(p.contracciones, d.contracciones))), volumen: Math.max(0, num(p.volumen, d.volumen)),
    riesgo: num(p.riesgo, d.riesgo) / 100 } }

// ¿Es k un máximo de swing (R velas a cada lado; un igual a la izquierda lo anula)? Solo se mira hasta f.
function swingAlto(h, k, f) {
  for (let j = k - R; j <= k + R; j++) { if (j === k || j < 0 || j > f) continue
    if (h[j] > h[k] || (j < k && h[j] === h[k])) return false }
  return true
}

// Contracciones de p a f por zigzag (giro ≥ GIRO) y luego juntadas. [{ h, l, hondo }].
export function contraccionesVcp(h, l, p, f) {
  const piv = [{ k: p, t: 'H' }]; let modo = 'baja', c = p + 1 <= f ? p + 1 : p
  for (let k = p + 1; k <= f; k++) {
    if (modo === 'baja') { if (l[k] < l[c]) c = k; else if (h[k] >= l[c] * (1 + GIRO) && k > c) { piv.push({ k: c, t: 'L' }); modo = 'sube'; c = k } }
    else { if (h[k] > h[c]) c = k; else if (l[k] <= h[c] * (1 - GIRO) && k > c) { piv.push({ k: c, t: 'H' }); modo = 'baja'; c = k } }
  }
  if (modo === 'baja' && c > piv[piv.length - 1].k) piv.push({ k: c, t: 'L' })
  const C = []; for (let i = 0; i + 1 < piv.length; i += 2) if (piv[i].t === 'H' && piv[i + 1].t === 'L') C.push({ h: piv[i].k, l: piv[i + 1].k })
  const hd = (x) => (h[x.h] - l[x.l]) / h[x.h]
  let cambia = true
  while (cambia) { cambia = false
    for (let i = 0; i + 1 < C.length; i++) if (l[C[i + 1].l] <= l[C[i].l]) {
      C.splice(i, 2, { h: h[C[i + 1].h] > h[C[i].h] ? C[i + 1].h : C[i].h, l: C[i + 1].l }); cambia = true; break }
    if (cambia) continue
    for (let i = 1; i + 1 < C.length; i++) if (hd(C[i]) < hd(C[i + 1]) && h[C[i].h] < h[C[i + 1].h]) { C.splice(i, 1); cambia = true; break }
  }
  return C.map(x => ({ ...x, hondo: hd(x) }))
}

// La base que acaba en f y empieza en «desde» o después, o null. { p, f, n, P, C, pivote, stop, antes }.
export function buscaVcp(h, l, c, m, s200, q, f, desde = 0) {
  for (let p = f - VELAS_MIN; p >= Math.max(130, f - VELAS_MAX, desde); p--) {
    if (h[p] == null || !swingAlto(h, p, f)) continue
    const P = h[p]; let mal = false
    for (let k = p + 1; k <= f; k++) if (h[k] == null || l[k] == null || h[k] > P * PASA) { mal = true; break }
    if (mal) continue
    const C = contraccionesVcp(h, l, p, f)
    if (C.length < q.contracciones) continue
    if (C.some((x, i) => ((i + 1 < C.length ? C[i + 1].h : f + 1) - x.h) < DURA)) continue
    if (!C.every((x, i) => i === 0 || swingAlto(h, x.h, f))) continue
    const d = C.map(x => x.hondo)
    if (d[0] < H1_MIN || d[0] > H1_MAX) continue
    let ok = true; for (let i = 1; i < d.length; i++) if (d[i] > d[i - 1] * ENCOGE || d[i] < d[i - 1] * ENC_MIN) { ok = false; break }
    if (!ok || d[d.length - 1] > ULT_MAX) continue
    if (C.some(x => h[x.h] < P * (1 - NIVEL))) continue
    let antes = Infinity; for (let k = p - ANTES; k < p; k++) { if (l[k] == null) { antes = null; break } antes = Math.min(antes, l[k]) }
    if (antes == null || P < antes * (1 + SUBIDA)) continue
    let max52 = -Infinity; for (let k = Math.max(0, f - 251); k <= f; k++) if (h[k] != null) max52 = Math.max(max52, h[k])
    if (P < max52 * (1 - CERCA)) continue
    if (!(m[f] != null && c[f] > m[f])) continue
    if (!(s200[f] != null && s200[f - 20] != null && c[f] > s200[f] && s200[f] > s200[f - 20])) continue
    const ult = C[C.length - 1]
    return { p, f, n: f - p + 1, P, C, pivote: h[ult.h], stop: l[ult.l], antes }
  }
  return null
}

const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// { senal, formada, rompe, serieF, serieR }: como en lib/condiciones/baseplana.js. Cada detalle lleva la base (p, f, n, P, C, pivote, stop),
// t (la vela de la señal), orden (el máximo de t) y volSenal (el volumen de t ÷ su media de 50).
export function detalleVcp(velas, p) {
  const q = lee(p)
  return memo(velas, `vcp|${q.contracciones}|${q.volumen}|${q.riesgo}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const m = media(velas, 'EMA', 50), s200 = media(velas, 'SMA', 200)
    const senal = new Array(n).fill(null), formada = new Array(n).fill(null), rompe = new Array(n).fill(null)
    const serieF = new Array(n).fill(null), serieR = new Array(n).fill(null)
    let desde = 0
    for (let t = PRIMERA_VELA; t < n; t++) if (c[t] != null && m[t] != null) { serieF[t] = false; serieR[t] = false }
    for (let t = PRIMERA_VELA; t < n; t++) {
      if (c[t] == null || h[t] == null || l[t] == null || c[t - 1] == null) continue
      const x = buscaVcp(h, l, c, m, s200, q, t - 1, desde); if (!x) continue
      if (!(c[t] > x.pivote) || c[t - 1] > x.pivote) continue
      if (!(m[t] != null && c[t] > m[t]) || l[t] <= x.stop) continue
      const mv = volMedioPrevio(vo, t), volSenal = mv > 0 && vo[t] != null ? vo[t] / mv : null
      if (q.volumen > 0 && !(volSenal >= q.volumen - EPS)) continue
      const s = { ...x, t, orden: h[t], volSenal }
      senal[t] = s
      let orden = h[t], fin = n - 1
      const pasos = []
      const vivaAlCierre = (k) => { const r = (orden - x.stop) / orden; if (r > 0 && r <= q.riesgo + EPS && !formada[k]) formada[k] = { ...s, entrada: orden, riesgo: r, pasos: pasos.slice() } }
      vivaAlCierre(t)
      for (let k = t + 1; k < n; k++) {
        if (h[k] == null || l[k] == null || o[k] == null || c[k] == null) { fin = k; break }
        if (h[k] >= orden) {
          desde = t + 1   // la orden ha saltado: esta base ya está usada
          const entrada = o[k] > orden ? o[k] : orden, riesgo = (entrada - x.stop) / entrada
          const mk = volMedioPrevio(vo, k), volRel = mk > 0 && vo[k] != null ? vo[k] / mk : null
          if (riesgo > 0 && riesgo <= q.riesgo + EPS) rompe[k] = { ...s, entrada, riesgo, hueco: o[k] > orden, espera: k - t, volRel, pasos: pasos.slice() }
          fin = k; break
        }
        if (l[k] <= x.stop || (m[k] != null && c[k] < m[k])) { fin = k; break }
        if (h[k] < orden) { orden = h[k]; pasos.push({ k, orden }) }
        vivaAlCierre(k)
      }
      t = fin
    }
    for (let t = 0; t < n; t++) { if (serieF[t] === null) continue; serieF[t] = !!formada[t]; serieR[t] = !!rompe[t] }
    return { senal, formada, rompe, serieF, serieR }
  })
}
export const serieVcpFormada = (velas, p) => detalleVcp(velas, p).serieF.slice()
export const serieRupturaVcp = (velas, p) => detalleVcp(velas, p).serieR.slice()
