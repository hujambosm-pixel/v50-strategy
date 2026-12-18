// lib/condiciones/baseplana.js — «Base plana larga» (techo plano varios meses que rompe, como la de Kinross de las capturas de Sergi),
// afinada con Sergi el 18/12 (prototipo bocetos/galeria-setups-fuente/baseplana.js con toques 5 y arriba 55 %; sus casos, fechas de la
// COMPRA: CASY 09/01/2026, MS 21/05/2026, PNW 26/06/2026, AIZ 30/10/2026, HAS 17/12/2025, ECL 27/01/2026, GS 22/05/2026 y NSC 13/07/2026;
// no valen MCO 06/01/2026, GL 19/05/2026, OMC 27/08/2026 ni DIS 29/10/2026: toques poco claros o base en el fondo). Puro. Todo con datos
// hasta el cierre de cada vela.
//
// La BASE, mirada al cierre de f = t − 1 (la víspera de la señal): de `velasMax` a `velasMin` velas que acaban en f, se queda la MÁS LARGA
// que cumpla:
//   · TECHO = el máximo más alto de la base; la base EMPIEZA en un máximo a menos de un 3 % del techo (el primer toque);
//   · al menos `toques` máximos de swing (2 velas a cada lado, ya conocidos en f) a menos de un 3 % del techo, contando el del principio y
//     separados al menos 5 velas;
//   · PROFUNDIDAD (techo − mínimo de la base) ÷ techo entre `hondoMin` % y `hondoMax` %;
//   · al menos un 55 % de los cierres de la base en su MITAD DE ARRIBA (la base vive cerca del techo, no en el fondo);
//   · SUBIDA ANTES: el techo, al menos un 20 % por encima del mínimo de las 120 velas anteriores a la base;
//   · CERCA DE MÁXIMOS: el techo, a menos de un 5 % del máximo de las 252 velas hasta f;
//   · SE APRIETA AL FINAL: el mínimo de las últimas 10 velas de la base está en su mitad de arriba.
// SEÑAL: la vela t CIERRA por encima del techo (la víspera aún no) y por encima de su EMA 50, y su mínimo queda sobre el stop.
// CADA BASE ROMPE UNA VEZ (decisión de Sergi del 18/12, opción A): cuando la orden de una señal SALTA, la base siguiente tiene que EMPEZAR
// después de la vela de esa señal (al menos «velasMin» velas nuevas con sus toques). Si no, al día siguiente de la ruptura la misma caja, con la vela de la
// ruptura como techo nuevo, volvía a dar señal (pasaba en 158 de 905 compras). Si la orden se CANCELA, la base sigue viva (NSC: señal cancelada el 27/05/2026 y
// ruptura buena el 10/07).
// ORDEN (la de los triángulos de Sergi): al cierre de t, una orden STOP de compra en el MÁXIMO de t; cada vela que no la toca la BAJA a su
// máximo si es más bajo. Compra el día en que el máximo llega a la orden (a la orden, o a la apertura si abre por encima). Se CANCELA si una
// vela cierra bajo su EMA 50 o si el mínimo toca el stop. No caduca. Mientras la orden vive no se busca otra señal en el valor.
// STOP = el mínimo de las últimas 10 velas de la base (la parte apretada). «Rompe» = el día en que salta la orden: riesgo
// (entrada − stop) ÷ entrada como mucho `riesgo` %; volumen ese día al menos `volumen` veces su media de 50 velas (con 0, no se mira).
// «Formada» = la señal está dada y la orden sigue viva al cierre (entrada = el nivel de la orden para mañana).
// Ejemplo: base de 80 velas con techo en 100 € y mínimo en 88 € (12 % de hondo; 6 toques entre 97 € y 100 €); las 10 últimas no bajan de
// 95 € (el stop). Hoy la vela cierra a 101 € (sobre 100 € y sobre su EMA 50) con máximo 101,80 €: orden en 101,80 €. Mañana su máximo es
// 101,40 €: la orden baja a 101,40 €. Pasado llega a 102 €: compra a 101,40 €, riesgo (101,40 − 95) ÷ 101,40 = 6,3 %.
import { precios, memo, media } from './indicadores'

export const BASE_PLANA_DEFECTO = Object.freeze({ velasMin: 30, velasMax: 120, toques: 5, hondoMin: 8, hondoMax: 25, riesgo: 8, volumen: 0 })
export const PRIMERA_VELA = 131, VELAS_VOLUMEN = 50
const TOQUE = 0.03, SEPARA = 5, ARRIBA = 0.55, SUBIDA = 0.2, ANTES = 120, CERCA = 0.05, FINAL = 10, R = 2
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = BASE_PLANA_DEFECTO
  const velasMin = Math.max(FINAL + 2, Math.round(num(p.velasMin, d.velasMin)))
  return { velasMin, velasMax: Math.max(velasMin, Math.round(num(p.velasMax, d.velasMax))), toques: Math.max(1, Math.round(num(p.toques, d.toques))),
    hondoMin: num(p.hondoMin, d.hondoMin) / 100, hondoMax: num(p.hondoMax, d.hondoMax) / 100, riesgo: num(p.riesgo, d.riesgo) / 100, volumen: num(p.volumen, d.volumen) } }

// ¿Es k un máximo de swing (R velas a cada lado; un igual a la izquierda lo anula)? Solo se mira hasta f.
function swingAlto(h, k, f) {
  for (let j = k - R; j <= k + R; j++) { if (j === k || j < 0 || j > f) continue
    if (h[j] == null || h[j] > h[k] || (j < k && h[j] === h[k])) return false }
  return true
}

// La base que acaba en f y empieza en «desde» o después (§407: cada base rompe una vez), o null. { s, f, n, techo, suelo, hondo, toques: [índices], stop }.
export function buscaBase(h, l, c, q, f, desde = 0) {
  for (let n = q.velasMax; n >= q.velasMin; n--) {
    const s = f - n + 1; if (s < ANTES + 10 || s < desde) continue
    let techo = -Infinity, suelo = Infinity, mal = false
    for (let k = s; k <= f; k++) { if (h[k] == null || l[k] == null || c[k] == null) { mal = true; break } if (h[k] > techo) techo = h[k]; if (l[k] < suelo) suelo = l[k] }
    if (mal) continue
    if (h[s] < techo * (1 - TOQUE)) continue
    const hondo = (techo - suelo) / techo; if (hondo < q.hondoMin - EPS || hondo > q.hondoMax + EPS) continue
    const toques = [s]
    for (let k = s + 1; k <= f - R; k++) if (h[k] >= techo * (1 - TOQUE) && k - toques[toques.length - 1] >= SEPARA && swingAlto(h, k, f)) toques.push(k)
    if (toques.length < q.toques) continue
    let antes = Infinity; for (let k = s - ANTES; k < s; k++) { if (l[k] == null) { antes = null; break } antes = Math.min(antes, l[k]) }
    if (antes == null || techo < antes * (1 + SUBIDA)) continue
    let max52 = -Infinity; for (let k = Math.max(0, f - 251); k <= f; k++) if (h[k] != null) max52 = Math.max(max52, h[k])
    if (techo < max52 * (1 - CERCA)) continue
    const mitad = suelo + (techo - suelo) / 2
    let stop = Infinity; for (let k = f - FINAL + 1; k <= f; k++) stop = Math.min(stop, l[k])
    if (stop < mitad) continue
    let arr = 0; for (let k = s; k <= f; k++) if (c[k] >= mitad) arr++
    if (arr / n < ARRIBA) continue
    return { s, f, n, techo, suelo, hondo, toques, stop }
  }
  return null
}

const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// { senal, formada, rompe, serieF, serieR }: como en lib/condiciones/triangulo.js. Cada detalle lleva la base (s, f, n, techo, suelo, hondo,
// toques, stop), t (la vela de la señal) y orden (el máximo de t).
export function detalleBasePlana(velas, p) {
  const q = lee(p)
  return memo(velas, `basePlana|${q.velasMin}|${q.velasMax}|${q.toques}|${q.hondoMin}|${q.hondoMax}|${q.riesgo}|${q.volumen}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const m = media(velas, 'EMA', 50)
    const senal = new Array(n).fill(null), formada = new Array(n).fill(null), rompe = new Array(n).fill(null)
    const serieF = new Array(n).fill(null), serieR = new Array(n).fill(null)
    let desde = 0   // tras una orden que salta, la base siguiente empieza después de la vela de su señal
    for (let t = PRIMERA_VELA; t < n; t++) if (c[t] != null && m[t] != null) { serieF[t] = false; serieR[t] = false }
    for (let t = PRIMERA_VELA; t < n; t++) {
      if (c[t] == null || h[t] == null || l[t] == null || c[t - 1] == null) continue
      let hMin = -Infinity; for (let k = t - q.velasMin; k < t; k++) if (h[k] != null && h[k] > hMin) hMin = h[k]
      if (!(c[t] > hMin)) continue   // rápido: sin cerrar sobre lo más alto de las últimas velasMin no hay ruptura posible
      const x = buscaBase(h, l, c, q, t - 1, desde); if (!x) continue
      if (!(c[t] > x.techo) || c[t - 1] > x.techo) continue
      if (!(m[t] != null && c[t] > m[t]) || l[t] <= x.stop) continue
      const s = { ...x, t, orden: h[t] }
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
          const mv = volMedioPrevio(vo, k), volRel = mv > 0 && vo[k] != null ? vo[k] / mv : null
          if (riesgo > 0 && riesgo <= q.riesgo + EPS && !(q.volumen > 0 && !(volRel >= q.volumen - EPS)))
            rompe[k] = { ...s, entrada, riesgo, hueco: o[k] > orden, espera: k - t, volRel, pasos: pasos.slice() }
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
export const serieBasePlanaFormada = (velas, p) => detalleBasePlana(velas, p).serieF.slice()
export const serieRupturaBasePlana = (velas, p) => detalleBasePlana(velas, p).serieR.slice()
