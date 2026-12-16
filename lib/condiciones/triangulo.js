// lib/condiciones/triangulo.js — «Triángulo o cuña alcista», afinado con Sergi el 16/12 (prototipo bocetos/galeria-setups-fuente/triangulo.js,
// versión 3; sus casos: ULTA 08/10/2026, TDY 03/08/2026, COO 03/08/2026, EBAY 24/06/2026, MSFT 25/09/2026, PH 03/08/2026, KEYS 15/01/2026,
// FFIV 03/03/2026 y CSCO 09/07/2026, las fechas de la SEÑAL). Puro. Con la REGLA COMÚN DE LÍNEAS (apoyadas en las mechas, margen 0,5 %,
// al menos 3 velas entre los dos apoyos). Todo con datos hasta el cierre de cada vela.
//
// La FIGURA, mirada al cierre de fa (la víspera de la señal):
//   · TECHO P = el máximo más alto entre `velasMax` y `velasMin` velas antes de fa; de P a fa ninguna mecha lo pasa en más de un 0,5 %;
//   · LÍNEA DE ARRIBA: sale de P y pasa por otro máximo (≥ 3 velas después) sin que ninguna mecha la pase; de las que valen, la más baja al
//     final. LÍNEA DE ABAJO: une dos mínimos de la figura (≥ 3 velas entre ellos) sin ninguna mecha por debajo; la más alta al final;
//   · TIPO por la pendiente (en % del precio por vela, umbral 0,1 %): ASCENDENTE = arriba plana y abajo sube · SIMÉTRICO = arriba baja y
//     abajo sube · CUÑA DESCENDENTE = las dos bajan y la de abajo más despacio (se juntan). Los demás (descendente, cuña ascendente,
//     canal), no;
//   · SE JUNTAN: el alto al final, como mucho el 60 % del alto al principio; el alto al principio entre un `altoMin` % y un 25 % del techo;
//   · CEÑIDAS: la distancia media de los máximos a la línea de arriba y de los mínimos a la de abajo, como mucho el 35 % del alto medio;
//     al menos 2 TOQUES arriba (el techo cuenta) y 2 abajo (a menos del 15 % del alto de esa vela);
//   · TENDENCIA: el cierre de fa sobre su EMA 50, la EMA 50 subiendo (más alta que 20 velas antes) y el cierre de fa sin pasar la línea.
// SEÑAL (decisión de Sergi del 16/12): la vela t CIERRA por encima de la línea de arriba llevada a t (un pinchazo con la mecha no vale).
// ORDEN: al cierre de t, una orden STOP de compra en el MÁXIMO de t; cada vela que no la toca la BAJA a su máximo si es más bajo. Compra el
// día en que el máximo llega a la orden (a la orden, o a la apertura si abre por encima). Se CANCELA si una vela cierra bajo su EMA 50 o
// si el mínimo toca el stop. No caduca. Mientras la orden vive no se busca otra señal en el valor.
// STOP = el mínimo del último apoyo de la línea de abajo. «Rompe» = el día en que salta la orden: riesgo (entrada − stop) ÷ entrada como
// mucho `riesgo` %; volumen ese día al menos `volumen` veces su media de 50 velas (con 0, no se mira). «Formada» = la señal está dada y la
// orden sigue viva al cierre (entrada = el nivel de la orden para mañana). Objetivo (solo dibujo) = la entrada + el alto al principio.
// Ejemplo: techo 110 €; la línea de arriba baja a 106 € y la de abajo sube de 98 € a 102 € (triángulo simétrico; stop 102 €). Hoy la
// vela cierra a 107 € (sobre la línea) con máximo 108 €: orden en 108 €. Mañana su máximo es 107,40 €: la orden baja a 107,40 €. Pasado
// llega a 108,20 €: compra a 107,40 €, riesgo (107,40 − 102) ÷ 107,40 = 5,0 %.
import { precios, memo, media } from './indicadores'

export const TRIANGULO_DEFECTO = Object.freeze({ tipo: 'todos', velasMin: 15, velasMax: 60, altoMin: 5, riesgo: 8, volumen: 0 })
export const TIPOS_TRIANGULO = Object.freeze({ todos: 'cualquiera', ascendente: 'triángulo ascendente', simetrico: 'triángulo simétrico', cuna: 'cuña descendente' })
export const PRIMERA_VELA = 70, VELAS_VOLUMEN = 50
const TOLERANCIA = 0.005, APOYOS = 3, UMBRAL = 0.001, CINE = 0.35, TOQUE = 0.15, JUNTA = 0.6, ALTO_MAX = 0.25, SUBE = 20
const EPS = 1e-12
const num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d
const lee = (p = {}) => { const d = TRIANGULO_DEFECTO
  return { tipo: TIPOS_TRIANGULO[p.tipo] ? p.tipo : d.tipo, velasMin: Math.max(APOYOS + 1, num(p.velasMin, d.velasMin)), velasMax: num(p.velasMax, d.velasMax),
    altoMin: num(p.altoMin, d.altoMin) / 100, riesgo: num(p.riesgo, d.riesgo) / 100, volumen: num(p.volumen, d.volumen) } }

// La recta apoyada en las mechas de ys (arriba: ninguna la pasa; abajo: ninguna queda por debajo), con ≥ APOYOS velas entre los dos
// apoyos; la más baja al final (arriba) o la más alta (abajo). soloDesde0: el primer apoyo es la vela 0 (el techo).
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

// La figura al cierre de fa, o null. Índices de las líneas en la figura: 0 = P.
export function buscaFigura(h, l, c, m, q, fa) {
  let p = -1
  for (let k = fa - q.velasMin; k >= Math.max(0, fa - q.velasMax); k--) { if (h[k] == null) return null; if (p < 0 || h[k] > h[p]) p = k }
  if (p < 0) return null
  const H = h[p]
  for (let k = p + 1; k <= fa; k++) if (h[k] == null || l[k] == null || h[k] > H * (1 + TOLERANCIA)) return null
  const hs = h.slice(p, fa + 1), ls = l.slice(p, fa + 1), n = hs.length - 1
  const up = apoyada(hs, true, true); if (!up) return null
  const dn = apoyada(ls.slice(1), false, false); if (!dn) return null
  const al = dn.a - dn.b, bl = dn.b
  const ref = c[fa], bu = up.b / ref, bd = bl / ref
  const tipo = Math.abs(bu) <= UMBRAL && bd > UMBRAL ? 'ascendente' : bu < -UMBRAL && bd > UMBRAL ? 'simetrico' : bu < -UMBRAL && bd < 0 && bd > bu ? 'cuna' : null
  if (!tipo || (q.tipo !== 'todos' && q.tipo !== tipo)) return null
  const altoIni = up.a - al, altoFin = (up.a + up.b * n) - (al + bl * n)
  if (!(altoFin > 0 && altoIni > 0 && altoFin <= JUNTA * altoIni + EPS && altoIni <= ALTO_MAX * H + EPS && altoIni >= q.altoMin * H - EPS)) return null
  let dH = 0, dL = 0, tH = 0, tL = 0
  for (let k = 0; k <= n; k++) {
    const yu = up.a + up.b * k, yl = al + bl * k, alto = yu - yl
    dH += Math.max(0, yu - hs[k]); if (k > 0) dL += Math.max(0, ls[k] - yl)
    if (yu - hs[k] <= TOQUE * alto) tH++
    if (k > 0 && ls[k] - yl <= TOQUE * alto) tL++
  }
  const altoMedio = (altoIni + altoFin) / 2
  if (dH / (n + 1) > CINE * altoMedio || dL / n > CINE * altoMedio || tH < 2 || tL < 2) return null
  if (!(m[fa] != null && m[fa - SUBE] != null && c[fa] > m[fa] && m[fa] > m[fa - SUBE])) return null
  if (c[fa] > up.a + up.b * n) return null
  const iStop = p + dn.j + 1
  return { P: p, n, tipo, techo: H, au: up.a, bu: up.b, al, bl, altoIni, altoFin, stop: l[iStop], iStop, toquesArriba: tH, toquesAbajo: tL }
}

const volumenes = (velas) => memo(velas, 'volumenValido', () => velas.map(v => Number.isFinite(v?.volume) && v.volume > 0 ? v.volume : null))
const volMedioPrevio = (vo, t) => { if (t < VELAS_VOLUMEN) return null; let s = 0; for (let j = t - VELAS_VOLUMEN; j < t; j++) { if (vo[j] == null) return null; s += vo[j] } return s / VELAS_VOLUMEN }

// { senal, formada, rompe, serieF, serieR }: senal[t] = la señal dada al cierre de t; formada[k] = la señal cuya orden sigue viva al
// cierre de k (entrada = el nivel de la orden para mañana); rompe[k] = la señal cuya orden salta en k (entrada, riesgo, hueco, volRel,
// espera, pasos). Cada detalle lleva la figura (P, n, tipo, techo, au, bu, al, bl, altoIni, altoFin, stop, iStop, toques), t (la vela de
// la señal), linea (la línea de arriba en t), orden (el máximo de t) y objetivo. Las series, true / false / null.
export function detalleTriangulo(velas, p) {
  const q = lee(p)
  return memo(velas, `triangulo|${q.tipo}|${q.velasMin}|${q.velasMax}|${q.altoMin}|${q.riesgo}|${q.volumen}`, () => {
    const n = velas.length, h = precios(velas, 'high'), l = precios(velas, 'low'), c = precios(velas, 'close'), o = precios(velas, 'open'), vo = volumenes(velas)
    const m = media(velas, 'EMA', 50)
    const senal = new Array(n).fill(null), formada = new Array(n).fill(null), rompe = new Array(n).fill(null)
    const serieF = new Array(n).fill(null), serieR = new Array(n).fill(null)
    for (let t = PRIMERA_VELA; t < n; t++) if (c[t] != null && m[t] != null) { serieF[t] = false; serieR[t] = false }
    for (let t = PRIMERA_VELA; t < n; t++) {
      if (c[t] == null || h[t] == null || l[t] == null) continue
      const x = buscaFigura(h, l, c, m, q, t - 1); if (!x) continue
      const linea = x.au + x.bu * (x.n + 1)
      if (!(c[t] > linea) || l[t] <= x.stop) continue
      const s = { ...x, t, linea, orden: h[t] }
      senal[t] = s
      let orden = h[t], fin = n - 1
      const pasos = []
      const vivaAlCierre = (k) => { const r = (orden - x.stop) / orden; if (r > 0 && r <= q.riesgo + EPS && !formada[k]) formada[k] = { ...s, entrada: orden, riesgo: r, pasos: pasos.slice() } }
      vivaAlCierre(t)
      for (let k = t + 1; k < n; k++) {
        if (h[k] == null || l[k] == null || o[k] == null || c[k] == null) { fin = k; break }
        if (h[k] >= orden) {
          const entrada = o[k] > orden ? o[k] : orden, riesgo = (entrada - x.stop) / entrada
          const mv = volMedioPrevio(vo, k), volRel = mv > 0 && vo[k] != null ? vo[k] / mv : null
          if (riesgo > 0 && riesgo <= q.riesgo + EPS && !(q.volumen > 0 && !(volRel >= q.volumen - EPS)))
            rompe[k] = { ...s, entrada, riesgo, hueco: o[k] > orden, espera: k - t, volRel, pasos: pasos.slice(), objetivo: entrada + x.altoIni }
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
export const serieTrianguloFormado = (velas, p) => detalleTriangulo(velas, p).serieF.slice()
export const serieRupturaTriangulo = (velas, p) => detalleTriangulo(velas, p).serieR.slice()
