// lib/condiciones/bandera.js — §359: el setup «Bandera alcista» (o banderín), afinado con Sergi el 09/12 (capturas en
// bocetos/capturas-patrones/, prototipo en bocetos/galeria-setups-fuente/bandera.js). Puro. Como la base ajustada y la taza
// (lib/condiciones/baseAjustada.js, lib/condiciones/setups.js): todo con datos hasta el cierre de t (la ruptura usa la apertura y el
// máximo de t), sin dato antes de la vela 60.
//
// La BANDERA son las n velas que acaban en `fa` (fa = t si está «formada»; fa = t − 1 si rompe en t). Se mira así:
//   · PICO P = el máximo más alto entre fa − banderaMax y fa; la bandera son las velas de P + 1 a fa: de `banderaMin` a `banderaMax`;
//   · MÁSTIL: desde el mínimo más bajo de las `mastilVelas` velas antes de P hasta el pico; sube al menos un `mastil` %;
//   · la bandera devuelve como mucho la MITAD del mástil (pico − mínimo de la bandera ≤ ½ × (pico − arranque del mástil));
//   · LÍNEAS APOYADAS EN LAS MECHAS (la regla común de los patrones con líneas, decidida con Sergi el 09/12): la de ARRIBA sale del
//     pico y pasa por otro máximo de la bandera (con al menos 3 velas entre los dos) sin que ninguna mecha la pase en más de un 0,5 %;
//     de las que valen, la más baja al final (la más ceñida). La de ABAJO une dos mínimos de la bandera (al menos 3 velas entre ellos)
//     sin ninguna mecha por debajo (0,5 %); la más alta al final;
//   · la de arriba baja o va plana (sube como mucho un 0,1 % del precio por vela); la de abajo no baja más deprisa que la de arriba:
//     paralelas = BANDERA, juntándose = BANDERÍN (los dos valen);
//   · CANAL CLARO: su alto (a mitad de la bandera) es como mucho la mitad del mástil; las velas se ciñen a él (la distancia media de los
//     máximos a la línea de arriba y de los mínimos a la de abajo, como mucho un 35 % del alto) y lo TOCAN al menos 2 veces arriba (el
//     pico cuenta) y 2 abajo (a menos de un 15 % del alto);
//   · el cierre de fa está sobre su EMA de `ema` velas y no por encima de la línea de arriba.
// «Formada» al cierre de t: la orden para mañana va en la línea de arriba llevada a la vela siguiente (baja cada día con la línea).
// «Rompe» en t: el máximo de t supera la línea llevada a t; entrada = la línea (o la apertura, si abre por encima), stop = el mínimo de
// la bandera, riesgo (entrada − stop) ÷ entrada como mucho `riesgo` %; el volumen de t al menos `volumen` veces su media de 50 velas
// (con 0, no se mira); la primera vez en 10 velas. Objetivo (solo para dibujar) = entrada + la altura del mástil.
// Ejemplo: sube de 80 a 100 en 10 velas (+25 %); 8 velas de bandera entre 100 y 94, con la línea de arriba de 100 a 97,9 y la de abajo
// de 95 a 94; al día siguiente la línea está en 97,6 y el precio llega a 98,5: rompe, entrada 97,6, stop 94, riesgo 3,6 ÷ 97,6 = 3,7 %.
import { precios, memo, media } from './indicadores'

export const BANDERA_DEFECTO = Object.freeze({ mastil: 20, mastilVelas: 15, banderaMin: 7, banderaMax: 20, ema: 50, riesgo: 8, volumen: 0 })
export const PRIMERA_VELA = 60, VELAS_ENFRIA = 10, VELAS_VOLUMEN = 50
const DEVUELVE = 0.5, TOLERANCIA = 0.005, CINE = 0.35, TOQUE = 0.15, SUBE_MAX = 0.001, ABRE_MAX = 0.002, APOYOS = 3
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = BANDERA_DEFECTO
  return { mastil: num(p.mastil, d.mastil) / 100, mastilVelas: num(p.mastilVelas, d.mastilVelas), banderaMin: num(p.banderaMin, d.banderaMin), banderaMax: num(p.banderaMax, d.banderaMax),
    ema: num(p.ema, d.ema), riesgo: num(p.riesgo, d.riesgo) / 100, volumen: num(p.volumen, d.volumen) } }

// La recta más ceñida apoyada en dos puntos de ys (índices i < j, j − i ≥ 3) que deja TODOS los puntos por debajo (arriba = true) o por
// encima, con la tolerancia; soloDesde0: el primer apoyo es el punto 0 (la línea de arriba sale del pico). null si no hay ninguna.
function apoyada(ys, arriba, soloDesde0) {
  let mejor = null
  const ult = ys.length - 1
  for (let i = 0; i <= (soloDesde0 ? 0 : ult); i++) for (let j = i + APOYOS; j <= ult; j++) {
    const b = (ys[j] - ys[i]) / (j - i), a = ys[i] - b * i
    let ok = true
    for (let k = 0; k <= ult; k++) { const y = a + b * k; if (arriba ? ys[k] > y * (1 + TOLERANCIA) : ys[k] < y * (1 - TOLERANCIA)) { ok = false; break } }
    if (!ok) continue
    const fin = a + b * ult
    if (!mejor || (arriba ? fin < mejor.fin : fin > mejor.fin)) mejor = { a, b, i, j, fin }
  }
  return mejor
}

// La bandera cuya última vela es `fa`. hMax = el máximo de la vela de la ruptura, que tiene que SUPERAR la línea (formada: Infinity);
// abre = la apertura de esa vela, que fija la entrada (formada: null). null si no hay bandera.
function buscaBandera(h, l, c, m, q, fa, hMax, abre) {
  let p = -1
  for (let k = fa; k >= Math.max(0, fa - q.banderaMax); k--) { if (h[k] == null) return null; if (p < 0 || h[k] > h[p]) p = k }
  const n = fa - p
  if (p < 0 || n < q.banderaMin || n > q.banderaMax) return null
  const H = h[p]
  let s = -1
  for (let k = Math.max(0, p - q.mastilVelas); k < p; k++) { if (l[k] == null) return null; if (s < 0 || l[k] < l[s]) s = k }
  if (s < 0) return null
  const L = l[s], altoM = H - L
  if (!(H / L - 1 >= q.mastil - EPS)) return null
  const hs = h.slice(p, fa + 1), ls = l.slice(p + 1, fa + 1)
  if (ls.some(x => x == null)) return null
  const FL = Math.min(...ls)
  if ((H - FL) / altoM > DEVUELVE + EPS) return null
  const up = apoyada(hs, true, true), lo = apoyada(ls, false, false)
  if (!up || !lo) return null
  // Las dos rectas en índices de la bandera (k = 0 es la vela P + 1): arriba y(k) = au + bu·k, abajo y(k) = al + bl·k.
  const au = up.a + up.b, bu = up.b, al = lo.a, bl = lo.b
  const ref = c[p + 1]
  if (ref == null || bu / ref > SUBE_MAX + EPS) return null
  if (bl < bu - ABRE_MAX * ref - EPS) return null
  const mid = (n - 1) / 2, alto = (au + bu * mid) - (al + bl * mid)
  if (!(alto > 0) || alto > altoM / 2 + EPS) return null
  let dh = 0, dl = 0, th = 0, tl = 0
  for (let k = 0; k < n; k++) {
    const eh = Math.abs(h[p + 1 + k] - (au + bu * k)), el = Math.abs(l[p + 1 + k] - (al + bl * k))
    dh += eh; dl += el; if (eh <= alto * TOQUE) th++; if (el <= alto * TOQUE) tl++
  }
  if (Math.abs(H - (au - bu)) <= alto * TOQUE) th++   // el pico también es un toque de la línea de arriba
  if ((dh + dl) / (2 * n) / alto > CINE + EPS || th < 2 || tl < 2) return null
  if (!(c[fa] != null && m[fa] != null && c[fa] > m[fa])) return null
  if (!(c[fa] <= au + bu * (n - 1) + 1e-9)) return null
  const linea = au + bu * n   // la línea de arriba en la vela siguiente a la bandera
  const entrada = abre != null ? Math.max(abre, linea) : linea, riesgo = (entrada - FL) / entrada
  if (!(riesgo > 0) || riesgo > q.riesgo + EPS || !(hMax > linea * (1 + 1e-9))) return null   // tocar la línea justo no es romperla
  return { n, p, s, pico: H, arranque: L, sube: H / L - 1, suelo: FL, linea, entrada, riesgo, hueco: abre != null && abre > linea,
    arriba: { y0: au - bu, y1: au + bu * n }, abajo: { y0: al, y1: al + bl * n }, banderin: bl > bu + SUBE_MAX * ref, objetivo: entrada + altoM }
}

const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// { formada, rompe, serieF, serieR }: formada[t] y rompe[t] = el detalle de buscaBandera (o null); las series, true / false / null.
// En rompe, además volRel (el volumen de t ÷ su media de 50 velas; null sin datos).
export function detalleBandera(velas, p) {
  const q = lee(p)
  return memo(velas, `bandera|${q.mastil}|${q.mastilVelas}|${q.banderaMin}|${q.banderaMax}|${q.ema}|${q.riesgo}|${q.volumen}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const m = media(velas, 'EMA', q.ema)
    const formada = new Array(n).fill(null), serieF = new Array(n).fill(null), rompe = new Array(n).fill(null), serieR = new Array(n).fill(null)
    for (let t = PRIMERA_VELA - 1; t < n; t++) {
      if (c[t] == null || m[t] == null) continue
      const x = buscaBandera(h, l, c, m, q, t, Infinity, null)
      serieF[t] = !!x; if (x) formada[t] = x
    }
    let ultima = -Infinity
    for (let t = PRIMERA_VELA; t < n; t++) {
      if (h[t] == null || o[t] == null || c[t - 1] == null || m[t - 1] == null) continue
      let x = buscaBandera(h, l, c, m, q, t - 1, h[t], o[t])
      if (x) { const mv = volMedioPrevio(vo, t); x = { ...x, volRel: mv > 0 && vo[t] != null ? vo[t] / mv : null }; if (q.volumen > 0 && !(x.volRel >= q.volumen - EPS)) x = null }
      const primera = t - ultima > VELAS_ENFRIA
      if (x) ultima = t
      serieR[t] = !!x && primera
      if (x && primera) rompe[t] = x
    }
    return { formada, rompe, serieF, serieR }
  })
}
export const serieBanderaFormada = (velas, p) => detalleBandera(velas, p).serieF.slice()
export const serieRupturaBandera = (velas, p) => detalleBandera(velas, p).serieR.slice()
