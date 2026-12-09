// lib/screener/oportunidades.js — §351: la pestaña «Oportunidades» del screener (asesor de entradas, paso 4; bocetos
// bocetos/asesor-entradas.html y bocetos/asesor-setups.html, aceptados el 08/12). Lógica PURA, sin pantalla.
//
// oportunidadesDe(velas) mira la ÚLTIMA vela cerrada de un valor con los cuatro setups del catálogo (§359: también la bandera alcista), con sus números por defecto
// (los mismos de las condiciones: lib/condiciones/baseAjustada.js y lib/condiciones/setups.js):
//   · «A punto (pon la orden para mañana)»: la base ajustada o la taza con asa están FORMADAS al cierre de esa vela. La orden de
//     compra va en el techo (de la caja o del asa) y el stop en su suelo; riesgo = (techo − suelo) ÷ techo.
//   · «Han roto hoy»: en esa vela rompe la base ajustada o el asa de la taza (entrada = techo, o la apertura si abrió por encima;
//     stop = suelo), o salta un pivote episódico (entrada = el cierre, stop = el mínimo del día).
// Un valor puede salir en varias a la vez (p. ej. base formada y taza formada): cada una es una fila. Pero si un setup ROMPE hoy, ese
// mismo setup no sale además «A punto» (la vela de la ruptura puede formar una caja o un asa nueva; visto con datos reales el 08/12).
// QUITADOS: con un riesgo de MENOS del 3 % (RIESGO_MINIMO) la fila sale marcada `quitado: 'riesgo'`. Casi siempre es una empresa
// que va a ser comprada (OPA): el precio se queda quieto junto al de la oferta y la «caja» es estrechísima. No se borra: la
// pantalla la enseña aparte, con su motivo. Ejemplo: caja entre 49,60 y 50,00 → riesgo 0,40 ÷ 50 = 0,8 % < 3 %: quitada.
// §354 · VOLUMEN (pedido por Sergi el 08/12: los profesionales valoran la calidad del patrón por su volumen). Cada fila lleva
// vol = { ruptura, sequia, ud }:
//   · ruptura: en «Han roto hoy», el volumen del día ÷ la media de las 50 velas anteriores (en «A punto», null: aún no ha roto);
//   · sequia: en la base y la taza, el volumen medio de la caja (o del asa) ÷ la media de las 50 velas anteriores a la caja; por debajo
//     de 1, el volumen se ha secado mientras el precio se estrechaba (lo que busca Minervini); en el pivote, null;
//   · ud: el volumen de los días que suben (cierre > cierre de ayer) ÷ el de los días que bajan, en las 50 velas hasta hoy (el «U/D
//     ratio»); null si no hay días que bajan.
// Ejemplo: media de 50 velas 1 millón; caja de 10 velas con 600.000 de media → sequía 0,6; el día de la ruptura 1,8 millones → ×1,8.
import { detalleBase } from '../condiciones/baseAjustada'
import { detalleTaza, detallePivote } from '../condiciones/setups'
import { detalleBandera } from '../condiciones/bandera'

export const RIESGO_MINIMO = 0.03
export const SETUPS = Object.freeze({ base: 'Base ajustada', taza: 'Taza con asa', bandera: 'Bandera alcista', pivote: 'Pivote episódico' })
export const LISTAS = Object.freeze({ aPunto: 'A punto (pon la orden)', rompe: 'Han roto hoy' })
export const MOTIVOS = Object.freeze({ riesgo: 'riesgo de menos del 3 % (casi siempre, una OPA: el precio no se mueve)' })

const fecha = (velas, k) => (k != null && velas[k]) ? velas[k].date : null
export const VELAS_VOL = 50
const volumenes = (v) => v.map(b => Number.isFinite(b?.volume) && b.volume > 0 ? b.volume : null)
const mediaVol = (vo, desde, hasta) => {   // media de vo[desde..hasta] (incluidos); null si falta alguno o el tramo no existe
  if (desde < 0 || hasta < desde) return null
  let s = 0; for (let j = desde; j <= hasta; j++) { if (vo[j] == null) return null; s += vo[j] } return s / (hasta - desde + 1)
}
// El volumen de una fila: t = la última vela; cajaFin y cajaN, la caja o el asa (sin caja, null); rompe: si ha roto hoy.
export function volumenDe(v, t, { cajaFin = null, cajaN = null, rompe = false } = {}) {
  const vo = volumenes(v), c = v.map(b => b.close)
  const m50 = mediaVol(vo, t - VELAS_VOL, t - 1)
  const ruptura = rompe && m50 > 0 && vo[t] != null ? vo[t] / m50 : null
  let sequia = null
  if (cajaFin != null && cajaN > 0) { const ini = cajaFin - cajaN + 1, mc = mediaVol(vo, ini, cajaFin), mp = mediaVol(vo, ini - VELAS_VOL, ini - 1); if (mc != null && mp > 0) sequia = mc / mp }
  let sube = 0, baja = 0, ok = t - VELAS_VOL + 1 >= 1
  for (let j = Math.max(1, t - VELAS_VOL + 1); ok && j <= t; j++) { if (vo[j] == null || c[j] == null || c[j - 1] == null) { ok = false; break } if (c[j] > c[j - 1]) sube += vo[j]; else if (c[j] < c[j - 1]) baja += vo[j] }
  return { ruptura, sequia, ud: ok && baja > 0 ? sube / baja : null }
}
const fila = (setup, lista, x) => ({ setup, lista, ...x, quitado: x.riesgo < RIESGO_MINIMO ? 'riesgo' : null })

// { ultima, velas, oportunidades: [{ setup, lista, entrada, stop, riesgo, quitado, … }] } (oportunidades vacía si no hay nada).
// Cada fila lleva lo que hace falta para dibujarla: `caja` { n, desde, hasta, techo, suelo } (la caja o el asa) y, en la taza,
// `taza` { borde, fondo, fechaBorde, fechaFondo }; en las rupturas, `hueco` (abrió por encima del techo) y `volRel`.
export function oportunidadesDe(velas) {
  const v = (velas || []).filter(b => b && b.date)
  const n = v.length
  if (!n) return null
  const t = n - 1, out = []
  const caja = (b, fin) => ({ n: b.n, desde: fecha(v, fin - b.n + 1), hasta: fecha(v, fin), techo: b.techo, suelo: b.suelo })
  const db = detalleBase(v, {})
  const bf = db.formada[t], br = db.rompe[t]
  if (bf && !br) out.push(fila('base', 'aPunto', { entrada: bf.techo, stop: bf.suelo, riesgo: bf.riesgo, caja: caja(bf, t), vol: volumenDe(v, t, { cajaFin: t, cajaN: bf.n }) }))
  if (br) out.push(fila('base', 'rompe', { entrada: br.entrada, stop: br.suelo, riesgo: br.riesgo, hueco: br.hueco, volRel: br.volRel, caja: caja(br, t - 1), vol: volumenDe(v, t, { cajaFin: t - 1, cajaN: br.n, rompe: true }) }))
  const dt = detalleTaza(v, {})
  const taza = (x) => ({ borde: x.borde, fondo: x.fondo, fechaBorde: fecha(v, x.iz), fechaFondo: fecha(v, x.fo) })
  const tf = dt.formada[t], tr = dt.rompe[t]
  if (tf && !tr) out.push(fila('taza', 'aPunto', { entrada: tf.entrada, stop: tf.suelo, riesgo: tf.riesgo, caja: caja(tf, t), taza: taza(tf), vol: volumenDe(v, t, { cajaFin: t, cajaN: tf.n }) }))
  if (tr) { const vol = volumenDe(v, t, { cajaFin: t - 1, cajaN: tr.n, rompe: true }); out.push(fila('taza', 'rompe', { entrada: tr.entrada, stop: tr.suelo, riesgo: tr.riesgo, hueco: tr.hueco, volRel: vol.ruptura, caja: caja(tr, t - 1), taza: taza(tr), vol })) }
  // §359: la bandera alcista. «A punto»: la orden va en la línea de arriba llevada a mañana. La fila lleva `bandera` con el mástil y las
  // dos líneas del canal (desde la vela del pico hasta la de la ruptura, o hasta mañana si está a punto) para dibujarlas, y `caja` con la
  // bandera (n, desde, hasta) para el volumen y el número de velas que enseñar.
  const dg = detalleBandera(v, {})
  const band = (x, fin) => ({ fechaArranque: fecha(v, x.s), arranque: x.arranque, fechaPico: fecha(v, x.p), fechaAbajo: fecha(v, x.p + 1), pico: x.pico, hasta: fecha(v, Math.min(fin + 1, t)), arriba: x.arriba, abajo: x.abajo,
    banderin: x.banderin, objetivo: x.objetivo, enHoy: fin + 1 <= t })
  const cajaB = (x, fin) => ({ n: x.n, desde: fecha(v, fin - x.n + 1), hasta: fecha(v, fin), techo: x.linea, suelo: x.suelo })
  const gf = dg.formada[t], gr = dg.rompe[t]
  if (gf && !gr) out.push(fila('bandera', 'aPunto', { entrada: gf.entrada, stop: gf.suelo, riesgo: gf.riesgo, caja: cajaB(gf, t), bandera: band(gf, t), vol: volumenDe(v, t, { cajaFin: t, cajaN: gf.n }) }))
  if (gr) { const vol = volumenDe(v, t, { cajaFin: t - 1, cajaN: gr.n, rompe: true }); out.push(fila('bandera', 'rompe', { entrada: gr.entrada, stop: gr.suelo, riesgo: gr.riesgo, hueco: gr.hueco, volRel: vol.ruptura, caja: cajaB(gr, t - 1), bandera: band(gr, t - 1), vol })) }
  const pv = detallePivote(v, {}).salta[t]
  if (pv) out.push(fila('pivote', 'rompe', { entrada: pv.entrada, stop: pv.stop, riesgo: pv.riesgo, hueco: pv.hueco, volRel: pv.volRel, vol: volumenDe(v, t, { rompe: true }) }))
  return { ultima: v[t].date, velas: n, oportunidades: out }
}

// §354: la casilla «solo con volumen ≥ ×1,5» de «Han roto hoy»: ¿pasa esta fila? (las de «A punto» pasan siempre: aún no hay ruptura).
export const VOLUMEN_FUERTE = 1.5
export const pasaVolumen = (o, min = VOLUMEN_FUERTE) => o.lista !== 'rompe' || (o.vol?.ruptura != null && o.vol.ruptura >= min - 1e-12)

// El orden de cada lista: primero la fuerza relativa en percentil (de mayor a menor; sin dato, al final) y, con la misma, el menor
// riesgo. Recibe filas con `frPct` (la pantalla se lo pone de la empresa) y devuelve otra lista.
export function ordenaOportunidades(filas) {
  const fr = (x) => Number.isFinite(x?.frPct) ? x.frPct : -Infinity
  return [...(filas || [])].sort((a, b) => fr(b) - fr(a) || a.riesgo - b.riesgo || String(a.simbolo || '').localeCompare(String(b.simbolo || '')))
}
