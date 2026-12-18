// lib/screener/oportunidades.js — §351: la pestaña «Oportunidades» del screener (asesor de entradas, paso 4; bocetos
// bocetos/asesor-entradas.html y bocetos/asesor-setups.html, aceptados el 08/12). Lógica PURA, sin pantalla.
//
// oportunidadesDe(velas) mira la ÚLTIMA vela cerrada de un valor con los setups del catálogo (§359: también la bandera alcista; §382: «Rompe el retroceso»; §404: el triángulo o cuña alcista; §406: el cambio de estructura; §407: la base plana larga; §409: el VCP), con sus números por defecto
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
import { detalleRetroceso } from '../condiciones/retroceso'
import { detalleTriangulo, TIPOS_TRIANGULO } from '../condiciones/triangulo'
import { detalleEstructura } from '../condiciones/estructura'
import { detalleBasePlana } from '../condiciones/baseplana'
import { detalleVcp } from '../condiciones/vcp'

export const RIESGO_MINIMO = 0.03
export const SETUPS = Object.freeze({ base: 'Base ajustada', taza: 'Taza con asa', bandera: 'Bandera alcista', retroceso: 'Rompe el retroceso', triangulo: 'Triángulo o cuña', estructura: 'Cambio de estructura', plana: 'Base plana larga', vcp: 'VCP', pivote: 'Pivote episódico' })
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
// §382: en «Rompe el retroceso» el stop es el mínimo de UNA vela (la de la señal): un riesgo pequeño es lo normal (la mitad de las
// entradas, por debajo del 3 %) y una OPA no dibuja un retroceso del 8 al 25 %: ahí no se quita nada por riesgo bajo. §404: tampoco en el
// triángulo (su figura mide al principio al menos un 5 % del precio: una OPA no la dibuja).
const SIN_OPA = new Set(['retroceso', 'triangulo', 'estructura', 'plana', 'vcp'])   // §406: tampoco tras una bajada de al menos un 8 %; §407: ni en una base de un 8 % de hondo o más
const fila = (setup, lista, x) => ({ setup, lista, ...x, quitado: !SIN_OPA.has(setup) && x.riesgo < RIESGO_MINIMO ? 'riesgo' : null })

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
  // §382: «Rompe el retroceso». «A punto»: la señal está dada y la orden (en el máximo de la vela de la señal) sigue viva para mañana;
  // «Han roto hoy»: hoy ha saltado. La fila lleva `retroceso` con el techo, el mínimo del retroceso y la línea (de Q a la vela de la
  // señal) para dibujarlos; sin caja (no hay volumen «dentro»).
  const dr = detalleRetroceso(v, {})
  const retro = (x) => ({ fechaTecho: fecha(v, x.P), techo: x.techo, fechaSuelo: fecha(v, x.iLow), suelo: x.suelo, ret: x.ret, fechaQ: fecha(v, x.Q), q: x.linea - x.b * (x.t - x.Q),
    fechaSenal: fecha(v, x.t), linea: x.linea, haceVelas: t - x.t })
  const rf = dr.formada[t], rr = dr.rompe[t]
  if (rf && !rr) out.push(fila('retroceso', 'aPunto', { entrada: rf.entrada, stop: rf.stop, riesgo: rf.riesgo, retroceso: retro(rf), vol: volumenDe(v, t) }))
  if (rr) { const vol = volumenDe(v, t, { rompe: true }); out.push(fila('retroceso', 'rompe', { entrada: rr.entrada, stop: rr.stop, riesgo: rr.riesgo, hueco: rr.hueco, volRel: vol.ruptura, retroceso: retro(rr), vol })) }
  // §404: el triángulo o cuña alcista. «A punto»: la vela cerró sobre la línea de arriba y la orden (en su máximo, bajando con cada
  // vela de máximo más bajo) sigue viva para mañana; «Han roto hoy»: hoy ha saltado. La fila lleva `triangulo` con las dos líneas (del
  // techo a la vela de la señal) para dibujarlas; el volumen «dentro» es el de la figura.
  const dtr = detalleTriangulo(v, {})
  const tri = (x) => ({ tipo: x.tipo, nombre: TIPOS_TRIANGULO[x.tipo], n: x.n + 1, fechaTecho: fecha(v, x.P), techo: x.techo, fechaAbajo: fecha(v, x.P + 1), fechaSenal: fecha(v, x.t),
    arriba: { y0: x.au, y1: x.linea }, abajo: { y0: x.al + x.bl, y1: x.al + x.bl * (x.t - x.P) }, orden: x.orden, haceVelas: t - x.t, bajadas: (x.pasos || []).length, objetivo: x.entrada + x.altoIni })
  const xf = dtr.formada[t], xr = dtr.rompe[t]
  if (xf && !xr) out.push(fila('triangulo', 'aPunto', { entrada: xf.entrada, stop: xf.stop, riesgo: xf.riesgo, triangulo: tri(xf), vol: volumenDe(v, t, { cajaFin: xf.t - 1, cajaN: xf.n + 1 }) }))
  if (xr) { const vol = volumenDe(v, t, { cajaFin: xr.t - 1, cajaN: xr.n + 1, rompe: true }); out.push(fila('triangulo', 'rompe', { entrada: xr.entrada, stop: xr.stop, riesgo: xr.riesgo, hueco: xr.hueco, volRel: vol.ruptura, triangulo: tri(xr), vol })) }
  // §406: el cambio de estructura alcista. Como el triángulo; la fila lleva `estructura` con sus cuatro swings y el nivel que rompe.
  const des = detalleEstructura(v, {})
  const est = (x) => ({ fechaA: fecha(v, x.A), techoA: x.techoA, fechaX: fecha(v, x.X), sueloX: x.sueloX, fechaB: fecha(v, x.B), nivel: x.nivel, fechaY: fecha(v, x.Y), sueloY: x.stop,
    fechaSenal: fecha(v, x.t), caida: x.caida, haceVelas: t - x.t, bajadas: (x.pasos || []).length })
  const ef = des.formada[t], er = des.rompe[t]
  if (ef && !er) out.push(fila('estructura', 'aPunto', { entrada: ef.entrada, stop: ef.stop, riesgo: ef.riesgo, estructura: est(ef), vol: volumenDe(v, t) }))
  if (er) { const vol = volumenDe(v, t, { rompe: true }); out.push(fila('estructura', 'rompe', { entrada: er.entrada, stop: er.stop, riesgo: er.riesgo, hueco: er.hueco, volRel: vol.ruptura, estructura: est(er), vol })) }
  // §407: la base plana larga. Como el triángulo; la fila lleva `caja` (la base entera: se dibuja como la de la base ajustada, con su
  // volumen «dentro») y `plana` con los toques, el hondo y la vela de la señal.
  const dbp = detalleBasePlana(v, {})
  const cajaP = (x) => ({ n: x.n, desde: fecha(v, x.s), hasta: fecha(v, x.f), techo: x.techo, suelo: x.suelo })
  const pla = (x) => ({ toques: x.toques.length, hondo: x.hondo, fechaSenal: fecha(v, x.t), haceVelas: t - x.t, bajadas: (x.pasos || []).length })
  const pf = dbp.formada[t], pr = dbp.rompe[t]
  if (pf && !pr) out.push(fila('plana', 'aPunto', { entrada: pf.entrada, stop: pf.stop, riesgo: pf.riesgo, caja: cajaP(pf), plana: pla(pf), vol: volumenDe(v, t, { cajaFin: pf.f, cajaN: pf.n }) }))
  if (pr) { const vol = volumenDe(v, t, { cajaFin: pr.f, cajaN: pr.n, rompe: true }); out.push(fila('plana', 'rompe', { entrada: pr.entrada, stop: pr.stop, riesgo: pr.riesgo, hueco: pr.hueco, volRel: vol.ruptura, caja: cajaP(pr), plana: pla(pr), vol })) }
  // §409: el VCP. Como la base plana; la fila lleva `vcp` con sus contracciones (para dibujar el zigzag), el pivote y la vela de la
  // señal; su volumen «dentro» es el de la base entera.
  const dvc = detalleVcp(v, {})
  const vc = (x) => ({ n: x.n, fechaP: fecha(v, x.p), subida: x.P / x.antes - 1, pivote: x.pivote, volSenal: x.volSenal,
    contracciones: x.C.map(c => ({ fechaH: fecha(v, c.h), alto: v[c.h].high, fechaL: fecha(v, c.l), bajo: v[c.l].low, hondo: c.hondo })),
    fechaSenal: fecha(v, x.t), haceVelas: t - x.t, bajadas: (x.pasos || []).length })
  const vf = dvc.formada[t], vr = dvc.rompe[t]
  if (vf && !vr) out.push(fila('vcp', 'aPunto', { entrada: vf.entrada, stop: vf.stop, riesgo: vf.riesgo, vcp: vc(vf), vol: volumenDe(v, t, { cajaFin: vf.f, cajaN: vf.n }) }))
  if (vr) { const vol = volumenDe(v, t, { cajaFin: vr.f, cajaN: vr.n, rompe: true }); out.push(fila('vcp', 'rompe', { entrada: vr.entrada, stop: vr.stop, riesgo: vr.riesgo, hueco: vr.hueco, volRel: vol.ruptura, vcp: vc(vr), vol })) }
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

// §360 · FILTROS POR PATRÓN (pedido por Sergi el 09/12; boceto bocetos/oportunidades-filtros.html, opción A con todas las ★): cada
// setup tiene sus propios filtros, guardados con la VISTA del screener (vista.oportunidades; null = todos apagados = se ve todo, como
// antes). Una fila que no pasa alguno no desaparece: va a «quitados» con cada motivo. Los seis filtros:
//   · vol:   el volumen del día de la ruptura, al menos ×v (solo «Han roto hoy»: los «A punto» aún no han roto y pasan; no en el
//            pivote, cuya regla ya exige ×2,5);
//   · seca:  el volumen dentro de la caja, el asa o la bandera, como mucho ×v de lo normal (no en el pivote: no tiene caja);
//   · merc:  el mercado a favor: el SPY por encima de su EMA 200;
//   · fr:    la fuerza relativa en percentil, al menos v;
//   · ries:  el riesgo entre a % y b %;
//   · cerca: a menos de v % del máximo de 52 semanas.
// Un dato que falta no pasa (como en el resto del screener) y el motivo lo dice («sin dato»).
// Ejemplo: bandera que rompe con ×1,2 y filtro «vol ≥ ×1,5» → quitada: «volumen al romper ×1,2 (pides ×1,5 o más)».
export const FILTROS_OPOR = Object.freeze(['vol', 'seca', 'merc', 'fr', 'ries', 'cerca'])
export const NOMBRES_FILTRO_OPOR = Object.freeze({ vol: 'sin volumen al romper', seca: 'sin volumen seco dentro', merc: 'con el mercado en contra', fr: 'con poca fuerza relativa', ries: 'con el riesgo fuera de tu margen', cerca: 'lejos de máximos', riesgo: 'posible OPA' })
const DEF_FILTROS = () => ({ vol: { on: false, v: 1.5 }, seca: { on: false, v: 1 }, merc: { on: false }, fr: { on: false, v: 70 }, ries: { on: false, a: 3, b: 8 }, cerca: { on: false, v: 10 } })
// ¿Este filtro existe en este setup?
export const filtroValeEn = (setup, k) => !(setup === 'pivote' && (k === 'vol' || k === 'seca')) && !((setup === 'retroceso' || setup === 'estructura') && k === 'seca')   // §382: sin caja, no hay volumen «dentro»
const num = (x, d) => (x != null && x !== '' && Number.isFinite(Number(x))) ? Number(x) : d
// Los filtros de un setup, completos (lo guardado encima de los de por defecto).
export function filtrosDeSetup(guardado) {
  const d = DEF_FILTROS(), g = guardado || {}
  for (const k of FILTROS_OPOR) { const x = g[k] || {}; d[k] = { ...d[k], on: !!x.on, ...('v' in d[k] ? { v: num(x.v, d[k].v) } : {}), ...('a' in d[k] ? { a: num(x.a, d[k].a), b: num(x.b, d[k].b) } : {}) } }
  return d
}
// Lo que se guarda en la vista: null si todo está apagado y con sus cifras de por defecto (así una vista vieja no sale «con cambios»);
// si no, { setup: { filtro: {...} } } de los cuatro setups.
export function normalizaFiltrosOpor(x) {
  if (!x || typeof x !== 'object') return null
  const out = {}; let alguno = false
  const def = JSON.stringify(DEF_FILTROS())
  for (const s of Object.keys(SETUPS)) { out[s] = filtrosDeSetup(x[s]); if (JSON.stringify(out[s]) !== def) alguno = true }
  return alguno ? out : null
}
// Los recomendados de un setup (boceto, ★3): volumen ×1,5 (no en el pivote), mercado a favor y fuerza relativa ≥ 70.
export function recomendadosOpor(setup) {
  const d = DEF_FILTROS(); if (filtroValeEn(setup, 'vol')) d.vol.on = true; d.merc.on = true; d.fr.on = true; return d
}
const f1 = (x, d = 1) => Number(x).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
// Los motivos por los que una fila no pasa sus filtros: [{ k, texto }] (vacía si pasa). ctx = { mercado (% del SPY sobre su EMA 200),
// frPct, dist52 (% bajo el máximo de 52 semanas) }.
export function motivosFiltro(o, filtrosVista, ctx = {}) {
  const fs = filtrosVista?.[o.setup]
  if (!fs) return []
  const f = filtrosDeSetup(fs), m = [], on = (k) => f[k].on && filtroValeEn(o.setup, k)
  if (on('vol') && o.lista === 'rompe') { const r = o.vol?.ruptura; if (!(r != null && r >= f.vol.v - 1e-12)) m.push({ k: 'vol', texto: r == null ? 'volumen al romper sin dato' : `volumen al romper ×${f1(r)} (pides ×${f1(f.vol.v)} o más)` }) }
  if (on('seca')) { const s = o.vol?.sequia; if (!(s != null && s <= f.seca.v + 1e-12)) m.push({ k: 'seca', texto: s == null ? 'volumen dentro sin dato' : `volumen dentro ×${f1(s, 2)} (pides ×${f1(f.seca.v)} o menos)` }) }
  if (on('merc')) { const x = ctx.mercado; if (!(x != null && x >= 0)) m.push({ k: 'merc', texto: x == null ? 'sin dato del SPY' : `mercado en contra (SPY ${f1(Math.abs(x))} % bajo su EMA 200)` }) }
  if (on('fr')) { const x = ctx.frPct; if (!(x != null && x >= f.fr.v - 1e-12)) m.push({ k: 'fr', texto: x == null ? 'fuerza relativa sin dato' : `fuerza relativa ${f1(x, 0)} (pides ${f1(f.fr.v, 0)} o más)` }) }
  if (on('ries')) { const r = o.riesgo * 100; if (!(r >= f.ries.a - 1e-9 && r <= f.ries.b + 1e-9)) m.push({ k: 'ries', texto: `riesgo ${f1(r)} % (pides de ${f1(f.ries.a, 0)} a ${f1(f.ries.b, 0)} %)` }) }
  if (on('cerca')) { const x = ctx.dist52; if (!(x != null && x <= f.cerca.v + 1e-9)) m.push({ k: 'cerca', texto: x == null ? 'máximo de 52 semanas sin dato' : `a ${f1(x)} % del máximo (pides ${f1(f.cerca.v, 0)} % o menos)` }) }
  return m
}
// Cuántos filtros tiene encendidos un setup (para el «⚙ 2» de su botón).
export const cuantosFiltrosOpor = (filtrosVista, setup) => { const f = filtrosVista?.[setup]; return f ? FILTROS_OPOR.filter(k => f[k]?.on && filtroValeEn(setup, k)).length : 0 }
