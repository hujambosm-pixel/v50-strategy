// lib/screener/oportunidades.js — §351: la pestaña «Oportunidades» del screener (asesor de entradas, paso 4; bocetos
// bocetos/asesor-entradas.html y bocetos/asesor-setups.html, aceptados el 08/12). Lógica PURA, sin pantalla.
//
// oportunidadesDe(velas) mira la ÚLTIMA vela cerrada de un valor con los tres setups del catálogo, con sus números por defecto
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
import { detalleBase } from '../condiciones/baseAjustada'
import { detalleTaza, detallePivote } from '../condiciones/setups'

export const RIESGO_MINIMO = 0.03
export const SETUPS = Object.freeze({ base: 'Base ajustada', taza: 'Taza con asa', pivote: 'Pivote episódico' })
export const LISTAS = Object.freeze({ aPunto: 'A punto (pon la orden)', rompe: 'Han roto hoy' })
export const MOTIVOS = Object.freeze({ riesgo: 'riesgo de menos del 3 % (casi siempre, una OPA: el precio no se mueve)' })

const fecha = (velas, k) => (k != null && velas[k]) ? velas[k].date : null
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
  if (bf && !br) out.push(fila('base', 'aPunto', { entrada: bf.techo, stop: bf.suelo, riesgo: bf.riesgo, caja: caja(bf, t) }))
  if (br) out.push(fila('base', 'rompe', { entrada: br.entrada, stop: br.suelo, riesgo: br.riesgo, hueco: br.hueco, volRel: br.volRel, caja: caja(br, t - 1) }))
  const dt = detalleTaza(v, {})
  const taza = (x) => ({ borde: x.borde, fondo: x.fondo, fechaBorde: fecha(v, x.iz), fechaFondo: fecha(v, x.fo) })
  const tf = dt.formada[t], tr = dt.rompe[t]
  if (tf && !tr) out.push(fila('taza', 'aPunto', { entrada: tf.entrada, stop: tf.suelo, riesgo: tf.riesgo, caja: caja(tf, t), taza: taza(tf) }))
  if (tr) out.push(fila('taza', 'rompe', { entrada: tr.entrada, stop: tr.suelo, riesgo: tr.riesgo, hueco: tr.hueco, caja: caja(tr, t - 1), taza: taza(tr) }))
  const pv = detallePivote(v, {}).salta[t]
  if (pv) out.push(fila('pivote', 'rompe', { entrada: pv.entrada, stop: pv.stop, riesgo: pv.riesgo, hueco: pv.hueco, volRel: pv.volRel }))
  return { ultima: v[t].date, velas: n, oportunidades: out }
}

// El orden de cada lista: primero la fuerza relativa en percentil (de mayor a menor; sin dato, al final) y, con la misma, el menor
// riesgo. Recibe filas con `frPct` (la pantalla se lo pone de la empresa) y devuelve otra lista.
export function ordenaOportunidades(filas) {
  const fr = (x) => Number.isFinite(x?.frPct) ? x.frPct : -Infinity
  return [...(filas || [])].sort((a, b) => fr(b) - fr(a) || a.riesgo - b.riesgo || String(a.simbolo || '').localeCompare(String(b.simbolo || '')))
}
