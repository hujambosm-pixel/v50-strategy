// lib/condiciones/setups.js — §349: dos setups del asesor de entradas (boceto bocetos/asesor-setups.html, aceptado el 08/12), con la
// regla del prototipo del boceto tal cual. Puro. Como la base ajustada (lib/condiciones/baseAjustada.js): todo con datos hasta el cierre
// de t (la ruptura usa la apertura y el máximo de t), sin dato antes de la vela 60.
//
// TAZA CON ASA. El ASA = las n velas seguidas que acaban en t (formada) o en t − 1 (ruptura), n de asaMin a asaMax (se prueba de la más
// larga a la más corta y vale la primera que cumple TODO), con ancho (techo − suelo) ÷ techo como mucho `anchoAsa` %. Antes del asa, la
// TAZA: el BORDE IZQUIERDO es el pico más reciente (máximo más alto que las 5 velas de cada lado) entre 25 y 160 velas antes del asa, a la
// altura del techo del asa (±10 %) y sin ningún máximo más de un 2 % por encima hasta el asa; el FONDO, el mínimo más bajo entre el borde
// y el asa. Tiene que: caer entre `profMin` y `profMax` % (1 − fondo ÷ borde); bajar al menos 8 velas y subir al menos 8 hasta el asa;
// el techo del asa entre el 90 % y el 108 % del borde; el suelo del asa en la mitad alta de la taza (≥ fondo + ½ × (borde − fondo));
// el cierre (de t, o de t − 1 en la ruptura) sobre su SMA de `sma` velas; y el riesgo (entrada − suelo del asa) ÷ entrada como mucho
// `riesgo` %. «Formada» al cierre de t: entrada = techo del asa. «Rompe» en t: el máximo de t supera el techo del asa, entrada = techo
// (o la apertura si abre por encima), stop = suelo del asa, y la primera vez en 10 velas (como la base ajustada).
// Ejemplo: borde 100, fondo 70 (cae un 30 %), vuelve a 98 y hace un asa de 6 velas entre 92 y 98 (6,1 % de ancho; 92 ≥ 70 + 15 = 85,
// mitad alta). Al día siguiente llega a 99: rompe, entrada 98, stop 92, riesgo 6 ÷ 98 = 6,1 %.
//
// PIVOTE EPISÓDICO (una noticia). En t: abre con un hueco de al menos `hueco` % sobre el cierre de ayer, el volumen es al menos `volumen`
// veces la media de las 50 velas anteriores y cierra a menos de `cerca` % del máximo de las 252 velas anteriores (52 semanas). Entrada =
// el cierre de t, stop = el mínimo de t. Ejemplo: ayer cerró a 100; hoy abre a 104 (hueco 4 %), negocia 3 veces lo normal y cierra a 109
// con el máximo de 52 semanas en 110 (109 ≥ 110 × 0,98 = 107,8): salta; entrada 109, stop el mínimo del día, 103 → riesgo 5,5 %.
import { precios, memo } from './indicadores'
import { calcSMAEstricta } from '../indicadores'

export const PRIMERA_VELA = 60, VELAS_ENFRIA = 10, VELAS_VOLUMEN = 50, VELAS_52_SEMANAS = 252
export const TAZA_DEFECTO = Object.freeze({ asaMin: 4, asaMax: 20, anchoAsa: 10, profMin: 12, profMax: 45, sma: 50, riesgo: 8 })
export const PIVOTE_DEFECTO = Object.freeze({ hueco: 3, volumen: 2.5, cerca: 2 })
const PICO = 5, BORDE_DESDE = 25, BORDE_HASTA = 160, BORDE_ALTURA = 0.10, BORDE_SUPERA = 1.02, VELAS_LADO = 8, TECHO_MIN = 0.90, TECHO_MAX = 1.08
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
// La media del volumen de las 50 velas anteriores a t (null si falta alguna o no hay 50).
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// ── Taza con asa ──
const leeTaza = (p = {}) => { const d = TAZA_DEFECTO
  return { asaMin: num(p.asaMin, d.asaMin), asaMax: num(p.asaMax, d.asaMax), anchoAsa: num(p.anchoAsa, d.anchoAsa) / 100, profMin: num(p.profMin, d.profMin) / 100,
    profMax: num(p.profMax, d.profMax) / 100, sma: num(p.sma, d.sma), riesgo: num(p.riesgo, d.riesgo) / 100 } }

// La taza cuyo asa acaba en la vela `fa` (incluida), con el máximo `hMax` que el techo tiene que NO alcanzar (la ruptura: el máximo de la
// vela siguiente; formada: Infinity) y la apertura `abre` que fija la entrada (formada: null). null si no hay ninguna.
function buscaTaza(h, l, c, m, q, fa, hMax, abre) {
  for (let n = q.asaMax; n >= q.asaMin; n--) {
    const ini = fa - n + 1
    if (ini < 0) continue
    let hi = -Infinity, lo = Infinity, falta = false
    for (let k = ini; k <= fa; k++) { if (h[k] == null || l[k] == null) { falta = true; break } if (h[k] > hi) hi = h[k]; if (l[k] < lo) lo = l[k] }
    if (falta || (hi - lo) / hi > q.anchoAsa + EPS || !(hMax > hi)) continue
    const fin = ini   // la primera vela del asa: la taza acaba justo antes
    let iz = -1
    for (let k = fin - BORDE_DESDE; k >= Math.max(PICO, fin - BORDE_HASTA); k--) {
      if (h[k] == null) continue
      let pico = true; for (let j = k - PICO; j <= k + PICO; j++) if (h[j] == null || h[j] > h[k]) { pico = false; break }
      if (!pico || Math.abs(hi / h[k] - 1) > BORDE_ALTURA + EPS) continue
      let limpio = true; for (let j = k + 1; j < fin; j++) if (h[j] == null || h[j] > h[k] * BORDE_SUPERA) { limpio = false; break }
      if (limpio) { iz = k; break }
    }
    if (iz < 0) continue
    let fo = iz; for (let k = iz; k < fin; k++) if (l[k] == null) { fo = -1; break } else if (l[k] < l[fo]) fo = k
    if (fo < 0) continue
    const borde = h[iz], fondo = l[fo], prof = 1 - fondo / borde
    if (!(prof >= q.profMin - EPS && prof <= q.profMax + EPS && fo - iz >= VELAS_LADO && fin - fo >= VELAS_LADO && hi >= borde * TECHO_MIN - EPS && hi <= borde * TECHO_MAX + EPS
      && lo >= fondo + 0.5 * (borde - fondo) - EPS && c[fa] != null && m[fa] != null && c[fa] > m[fa])) continue
    const entrada = abre != null ? Math.max(abre, hi) : hi, riesgo = (entrada - lo) / entrada
    if (riesgo > q.riesgo + EPS) continue
    return { n, techo: hi, suelo: lo, borde, fondo, iz, fo, prof, entrada, riesgo, hueco: abre != null && abre > hi }
  }
  return null
}

export function detalleTaza(velas, p) {
  const q = leeTaza(p)
  return memo(velas, `taza|${q.asaMin}|${q.asaMax}|${q.anchoAsa}|${q.profMin}|${q.profMax}|${q.sma}|${q.riesgo}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open')
    const m = calcSMAEstricta(c, q.sma)
    const formada = new Array(n).fill(null), serieF = new Array(n).fill(null), rompe = new Array(n).fill(null), serieR = new Array(n).fill(null)
    for (let t = PRIMERA_VELA - 1; t < n; t++) {
      if (c[t] == null || m[t] == null) continue
      const x = buscaTaza(h, l, c, m, q, t, Infinity, null)
      serieF[t] = !!x; if (x) formada[t] = x
    }
    let ultima = -Infinity
    for (let t = PRIMERA_VELA; t < n; t++) {
      if (h[t] == null || o[t] == null || c[t - 1] == null || m[t - 1] == null) continue
      const x = buscaTaza(h, l, c, m, q, t - 1, h[t], o[t])
      const primera = t - ultima > VELAS_ENFRIA
      if (x) ultima = t
      serieR[t] = !!x && primera
      if (x && primera) rompe[t] = x
    }
    return { formada, rompe, serieF, serieR }
  })
}
export const serieTazaFormada = (velas, p) => detalleTaza(velas, p).serieF.slice()
export const serieRupturaTaza = (velas, p) => detalleTaza(velas, p).serieR.slice()

// ── Pivote episódico ──
export function detallePivote(velas, p = {}) {
  const d = PIVOTE_DEFECTO, q = { hueco: num(p.hueco, d.hueco) / 100, volumen: num(p.volumen, d.volumen), cerca: num(p.cerca, d.cerca) / 100 }
  return memo(velas, `pivote|${q.hueco}|${q.volumen}|${q.cerca}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const salta = new Array(n).fill(null), serie = new Array(n).fill(null)
    for (let t = PRIMERA_VELA; t < n; t++) {
      if (o[t] == null || c[t] == null || l[t] == null || c[t - 1] == null || vo[t] == null) continue
      const media = volMedioPrevio(vo, t)
      if (media == null) continue
      let max52 = -Infinity; for (let j = Math.max(0, t - VELAS_52_SEMANAS); j < t; j++) if (h[j] != null && h[j] > max52) max52 = h[j]
      const hueco = o[t] / c[t - 1] - 1, volRel = vo[t] / media
      const ok = hueco >= q.hueco - EPS && volRel >= q.volumen - EPS && c[t] >= max52 * (1 - q.cerca) - EPS
      serie[t] = ok
      if (ok) salta[t] = { hueco, volRel, max52, entrada: c[t], stop: l[t], riesgo: (c[t] - l[t]) / c[t] }
    }
    return { salta, serie }
  })
}
export const seriePivote = (velas, p) => detallePivote(velas, p).serie.slice()
