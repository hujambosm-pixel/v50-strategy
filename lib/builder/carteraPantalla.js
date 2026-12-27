// lib/builder/carteraPantalla.js — LA CARTERA ÚNICA EN LA PANTALLA DEL PLAN (docs/builder.md §331; boceto bocetos/plan-parte-unica.html,
// aceptado por Sergi el 06/12: «sí, a todas»). Puro: lo que guarda la pantalla de una cartera y el plan (formato 2, lib/planes/cartera.js)
// que sale de ella, y al revés: un plan guardado (formato 1 con partes, o ya formato 2) → la pantalla. De momento NADA lo usa en pantalla
// (llega en el commit siguiente); ninguna cifra cambia.
//
// La cartera en los ajustes de la pantalla (a.cartera), con los % en % (como el resto de la pantalla):
//   { piezas: [pieza], aportaciones: 'ahora' | 'partida' | 'atras' | 'liquidez', normas: [norma de la pantalla (lib/builder/normasPesos.js)], id? }
//   pieza activo:     { id, tipo: 'activo', simbolo, peso }
//   pieza estrategia: { id, tipo: 'estrategia', peso, estId, foto, activo, donde: 'accion' | 'lista', lista, velas, filtros, ocioso,
//                       ociosoRegla, aportacionDentro, apalancamiento, abierta? }
//       ocioso = dónde espera SU dinero sin señal (LIQUIDEZ, un símbolo); ociosoRegla = { filas, siNo } (lib/builder/ociosoReglaPantalla.js).
// El resto del plan (dinero, periodo, impuestos, comisión) sigue en los campos de siempre de los ajustes (planPantalla.js).
import { fotoDe } from '../fotoEstrategia'
import { LISTA_DEFECTO, mergeLista } from '../planes/lista'
import { carteraDesdePlan, esPlanCartera, FORMATO_CARTERA, MAX_PIEZAS_CARTERA } from '../planes/cartera'
import { ociosoReglaDelPlan } from './ociosoReglaPantalla'
import { normasMotor, normasDePieza, lineasNormas } from './normasPesos'
import { AJUSTES_PLAN, PERIODOS_PLAN, SUBIDA_DEFECTO, costesDe, fechasDe, filtrosDelPlan, velasDelPlan, velasDeEstrategia, estrategiaBloque } from './planPantalla'

export { MAX_PIEZAS_CARTERA }
const pctDe = (peso) => Math.round(peso * 100 * 1e6) / 1e6
const mayus = (s) => String(s || '').trim().toUpperCase()
export const redondeaPct = (x) => Math.round((Number(x) || 0) * 1e6) / 1e6

// ── Piezas nuevas ──
export const piezaActivoNueva = (id, peso, simbolo = '') => ({ id, tipo: 'activo', simbolo, peso })
export const piezaEstrategiaNueva = (id, peso, estId = '', activo = '') => ({ id, tipo: 'estrategia', peso, estId: String(estId ?? ''), foto: null, activo, donde: 'accion', lista: LISTA_DEFECTO,
  velas: null, filtros: null, ocioso: 'LIQUIDEZ', ociosoRegla: null, aportacionDentro: 'espera', apalancamiento: 1 })
export const carteraVacia = () => ({ piezas: [], aportaciones: 'ahora', normas: [] })
// El id de una pieza nueva: el símbolo no sirve (aún no está elegido); 'a1', 'a2'… para activos y 'e1', 'e2'… para estrategias.
export function idPiezaNueva(c, tipo) {
  const hay = new Set((c?.piezas || []).map(p => String(p.id))), pre = tipo === 'estrategia' ? 'e' : 'a'
  let k = 1; while (hay.has(`${pre}${k}`)) k++
  return `${pre}${k}`
}
export const sumaCartera = (c) => redondeaPct((c?.piezas || []).reduce((t, p) => t + (Number(p.peso) || 0), 0))
// «＋ Añadir»: la pieza nueva con lo que falta para 100 % (o, si ya suman 100, con la mitad de la más grande, que la cede).
export function anadePieza(c0, tipo, extra = {}) {
  const c = c0 || carteraVacia(), ps = c.piezas || []
  if (ps.length >= MAX_PIEZAS_CARTERA) return c
  const id = idPiezaNueva(c, tipo), falta = redondeaPct(100 - sumaCartera(c))
  let piezas = ps, peso = falta
  if (!(falta > 0)) {
    const k = ps.reduce((m, p, i) => (Number(p.peso) || 0) > (Number(ps[m]?.peso) || 0) ? i : m, 0), mitad = redondeaPct((Number(ps[k]?.peso) || 0) / 2)
    piezas = ps.map((p, i) => i === k ? { ...p, peso: redondeaPct((Number(p.peso) || 0) - mitad) } : p); peso = mitad
  }
  const nueva = tipo === 'estrategia' ? { ...piezaEstrategiaNueva(id, peso), ...extra } : { ...piezaActivoNueva(id, peso), ...extra }
  return { ...c, piezas: [...piezas, nueva] }
}
export const quitaPieza = (c, id) => ({ ...c, piezas: (c?.piezas || []).filter(p => p.id !== id) })
export const cambiaPieza = (c, id, f) => ({ ...c, piezas: (c?.piezas || []).map(p => p.id === id ? (typeof f === 'function' ? f(p) : { ...p, ...f }) : p) })
// «Repartir el resto»: lo que falta (o sobra) para 100 % va a la última pieza (si así queda en (0, 100]).
export function repartirRestoCartera(c) {
  const ps = c?.piezas || [], d = redondeaPct(100 - sumaCartera(c))
  if (!ps.length || !d) return c
  const u = ps[ps.length - 1], v = redondeaPct((Number(u.peso) || 0) + d)
  return v > 0 && v <= 100 ? cambiaPieza(c, u.id, { peso: v }) : c
}
// La CLAVE con la que las reglas nombran una pieza (como claveDe de lib/planes/cartera.js): el símbolo o '@' + id.
export const clavePieza = (p) => p?.tipo === 'estrategia' ? `@${p.id}` : mayus(p?.simbolo)
// La pieza «pesos» que ve el editor de reglas (components/NormasPesos.js): cada pieza con su clave y su %.
export const pesosParaReglas = (c) => ({ pesos: (c?.piezas || []).map(p => ({ simbolo: clavePieza(p), peso: Number(p.peso) || 0 })) })

// ── Pantalla → plan (formato 2) ──
// estrategiaDe(id): la estrategia de ahora (para las piezas cuya foto guardada ya no es la elegida).
export function piezaMotor(p, estrategiaDe = null) {
  const peso = (Number(p.peso) || 0) / 100
  if (p.tipo === 'activo') return { id: p.id, tipo: 'activo', simbolo: mayus(p.simbolo) || '', peso }
  const est = estrategiaBloque(p, estrategiaDe), regla = ociosoReglaDelPlan(p)
  return { id: p.id, tipo: 'estrategia', estrategia: est ? fotoDe(est) : null, activo: p.activo, peso, ocioso: p.ocioso || 'LIQUIDEZ',
    aportacionDentro: p.aportacionDentro || 'espera', apalancamiento: p.apalancamiento || 1, velas: velasDelPlan(p, est),
    ...(p.donde === 'lista' ? { donde: 'lista', lista: mergeLista(p.lista) } : {}), ...(filtrosDelPlan(p) ? { filtros: filtrosDelPlan(p) } : {}), ...(regla ? { ociosoRegla: regla } : {}) }
}
export function planDeCartera(a, nombre = null, estrategiaDe = null) {
  const c = a.cartera || carteraVacia()
  return {
    tipo: 'plan', formato: FORMATO_CARTERA, calculo: 1, ...(nombre ? { nombre } : {}),
    dinero: { capitalInicial: Number(a.capital) || 0, aportaciones: Number(a.aportacion) > 0 ? { importe: Number(a.aportacion), frecuencia: 'mensual', crecimientoAnual: a.sube ? Number(a.subePct) || 0 : 0 } : { frecuencia: 'ninguna' }, extraordinarias: [] },
    cartera: { piezas: (c.piezas || []).map(p => piezaMotor(p, estrategiaDe)), aportaciones: c.aportaciones || 'ahora', normas: normasMotor(c.normas || []), ...(c.id ? { id: c.id } : {}) },
    impuestos: { regimen: a.impuestos, reglaDosMeses: true },
    costes: costesDe(a),
    periodo: fechasDe(a),
  }
}

// ── Plan guardado → pantalla ──
const comisionDe = (c) => !c ? { comisionTipo: 'pct', comision: 0 } : !(c.comisionPct > 0) && c.comisionMinEur > 0 ? { comisionTipo: 'fija', comision: AJUSTES_PLAN.comision, comisionFija: c.comisionMinEur }
  : c.comisionMinEur > 0 ? { comisionTipo: 'pctMin', comision: c.comisionPct, comisionMin: c.comisionMinEur } : { comisionTipo: 'pct', comision: c.comisionPct }
const velasDeAjuste = (x) => { const v = x.velas === 'semanales' ? 'semanales' : 'diarias'; return v === velasDeEstrategia(x.estrategia) ? null : v }
export function piezaPantalla(p) {
  if (p.tipo === 'activo') return { id: p.id, tipo: 'activo', simbolo: p.simbolo, peso: pctDe(p.peso) }
  return { id: p.id, tipo: 'estrategia', peso: pctDe(p.peso), estId: String(p.estrategia?.id ?? ''), foto: p.estrategia || null, activo: p.activo,
    donde: p.donde === 'lista' ? 'lista' : 'accion', lista: p.donde === 'lista' ? mergeLista(p.lista) : LISTA_DEFECTO, velas: velasDeAjuste(p),
    filtros: filtrosDelPlan({ filtros: p.filtros }), ocioso: p.ocioso || 'LIQUIDEZ', ociosoRegla: p.ociosoRegla ? { filas: p.ociosoRegla.filas, siNo: p.ociosoRegla.siNo } : null,
    aportacionDentro: p.aportacionDentro || 'espera', apalancamiento: p.apalancamiento || 1 }
}
// Los ajustes de la pantalla de un plan guardado: { a, avisos }. Uno de formato 1 se abre convertido (carteraDesdePlan; sus avisos dicen
// qué puede cambiar). a = null si no se puede convertir (un tipo de parte antiguo).
export function ajustesDeCartera(plan0) {
  const { plan, avisos } = carteraDesdePlan(plan0)
  if (!plan) return { a: null, avisos }
  const ap = plan.dinero.aportaciones || {}, f = plan.periodo, c = plan.cartera, p = PERIODOS_PLAN.find(q => q.desde === f.desde && q.hasta === f.hasta)
  const a = { ...AJUSTES_PLAN, periodo: p ? p.id : 'otras', desde: f.desde, hasta: f.hasta, capital: plan.dinero.capitalInicial, aportacion: ap.frecuencia === 'mensual' ? ap.importe : 0,
    sube: ap.crecimientoAnual > 0, subePct: ap.crecimientoAnual > 0 ? ap.crecimientoAnual : SUBIDA_DEFECTO, impuestos: plan.impuestos.regimen, ...comisionDe(plan.costes),
    cartera: { piezas: (c.piezas || []).map(piezaPantalla), aportaciones: c.aportaciones || 'ahora', normas: normasDePieza({ normas: c.normas || [] }), ...(c.id ? { id: c.id } : {}) } }
  return { a, avisos }
}
export const esAjustesCartera = (a) => !!a?.cartera
export { esPlanCartera }

// ── Para el editor de la cartera (components/CarteraPlan.js, §332) ──
export const LIQUIDEZ = 'LIQUIDEZ'
export const esLiquidez = (p) => p?.tipo === 'activo' && mayus(p.simbolo) === LIQUIDEZ
export const hayLiquidez = (c) => (c?.piezas || []).some(esLiquidez)
// El nombre de la estrategia de una pieza: la de ahora (por su id) o, si ya no está entre las tuyas, la de la foto guardada.
export const nombreEstrategiaPieza = (p, estrategias = []) => estrategias.find(s => String(s.id) === String(p?.estId))?.name || p?.foto?.name || null
// Dónde opera una pieza de estrategia, en pocas palabras: «AAPL», «3 valores», «el Nasdaq-100», «la vista «X»». nombreVista(universo) → su nombre.
export function dondePieza(p, nombreVista = null) {
  if (p?.donde !== 'lista') return p?.activo || '¿?'
  const l = p.lista || {}, u = l.universo, m = l.simbolos || []
  if (u && String(u).startsWith('vista:')) return `la vista «${nombreVista ? nombreVista(u) : u}»`
  if (u === 'ndx_todo') return 'el Nasdaq-100 entero'   // §453
  if (u === 'sp500_todo') return 'el S&P 500 entero'   // §463
  if (u && u !== 'manual') return 'el Nasdaq-100'
  return m.length === 1 ? m[0] : m.length ? `${m.length} valores` : '¿?'
}
const textoEspera = (p) => (p?.ocioso || LIQUIDEZ) === LIQUIDEZ ? 'en liquidez' : p.ociosoRegla ? `en ${p.ocioso} cuando lo dice su regla` : `en ${p.ocioso}`
// Cómo se ve una pieza: activo → su símbolo («Liquidez» para la liquidez); estrategia → su nombre y dónde.
export function nombrePieza(p, estrategias = [], nombreVista = null) {
  if (p?.tipo !== 'estrategia') return esLiquidez(p) ? 'Liquidez' : (mayus(p?.simbolo) || '¿?')
  const n = nombreEstrategiaPieza(p, estrategias)
  return n ? `${n} (en ${dondePieza(p, nombreVista)})` : 'Estrategia sin elegir'
}
// Lo que ven las reglas en lugar de «@e1»: { '@e1': 'EMA20 (en AAPL)' }.
export const etiquetasCartera = (c, estrategias = [], nombreVista = null) => Object.fromEntries((c?.piezas || []).filter(p => p.tipo === 'estrategia').map(p => [clavePieza(p), nombrePieza(p, estrategias, nombreVista)]))
// Los valores que ofrecen los buscadores de las reglas: la liquidez, las estrategias de la cartera (por su clave) y los de precios guardados.
export function valoresReglasCartera(c, estrategias = [], valores = [], nombreVista = null) {
  const et = etiquetasCartera(c, estrategias, nombreVista)
  return [{ simbolo: LIQUIDEZ, nombre: 'Liquidez de la cartera · efectivo que no rinde' }, ...Object.entries(et).map(([k, n]) => ({ simbolo: k, nombre: `⚙ ${n} · estrategia de tu cartera` })), ...valores.filter(v => v.simbolo !== LIQUIDEZ)]
}
// Lo que enseñan los buscadores de las reglas en lugar de la clave: «⚙ EMA20 (en AAPL)».
export const muestraClave = (et = {}) => (s) => et[s] ? `⚙ ${et[s]}` : s
// Cambia las claves «@e1» de un texto por el nombre de su estrategia, entre comillas.
export const conNombres = (t, et = {}) => String(t).replace(/@[A-Za-z0-9_-]+/g, k => et[k] ? `«${et[k]}»` : k)
const LLEGA_CARTERA = { ahora: 'según los pesos de ese momento', partida: 'según los pesos de partida', atras: 'a la pieza que más se ha quedado atrás', liquidez: 'a la liquidez' }
const num = (x) => String(redondeaPct(x)).replace('.', ',')
// «Así se lee» de la cartera: la partida (con dónde espera el dinero de cada estrategia), el dinero nuevo (solo con aportaciones) y las reglas.
export function lineasCartera(c, estrategias = [], { conAportaciones = false, nombreVista = null } = {}) {
  const ps = c?.piezas || [], ns = Array.isArray(c?.normas) ? c.normas : [], et = etiquetasCartera(c, estrategias, nombreVista)
  if (!ps.length) return ['La cartera está vacía: añade un activo, una estrategia o la liquidez.']
  const partes = ps.map(p => p.tipo !== 'estrategia' ? `${num(p.peso)} % ${nombrePieza(p)}` : `${num(p.peso)} % con «${nombrePieza(p, estrategias, nombreVista)}» (sin señal, su dinero espera ${textoEspera(p)})`)
  const L = [`La cartera empieza con ${partes.join(' + ')}.`]
  if (conAportaciones) L.push(`Tus aportaciones van ${LLEGA_CARTERA[c.aportaciones] || LLEGA_CARTERA.ahora}.`)
  return [...L, ...lineasNormas({ pesos: pesosParaReglas(c).pesos, aportaciones: c.aportaciones, normas: ns }).slice(1).map(t => conNombres(t, et))]
}
// «Cargar un ejemplo» (los de las reglas, lib/builder/normasPesos.js EJEMPLOS_NORMAS): sus pesos pasan a ser activos de la cartera.
export function carteraDeEjemplo(e, estrategias = []) {
  const b = e.bloque(estrategias)
  return { piezas: (b.pesos || []).map((p, k) => piezaActivoNueva(`a${k + 1}`, redondeaPct(p.peso), mayus(p.simbolo))), aportaciones: b.aportaciones || 'ahora', normas: b.normas || [] }
}
// §335: una cartera GUARDADA (formato 2) en una línea, para la portada de Planes y «Comparar planes»:
// «60 % SPY + 40 % «Cruce de medias 50/200» en AAPL · 2 reglas».
export function resumenCarteraGuardada(plan) {
  const ps = plan?.cartera?.piezas || [], n = (plan?.cartera?.normas || []).length
  if (!ps.length) return 'cartera vacía'
  const t = ps.map(p => `${num((Number(p.peso) || 0) * 100)} % ${p.tipo === 'estrategia' ? `«${p.estrategia?.name || 'Estrategia'}» en ${dondePieza(p)}` : mayus(p.simbolo) === LIQUIDEZ ? 'liquidez' : p.simbolo}`).join(' + ')
  return t + (n ? ` · ${n === 1 ? '1 regla' : `${n} reglas`}` : '')
}
// §335: ¿alguna estrategia de la cartera va con varios valores? (esas cifras se calculan al abrir el plan)
export const carteraConLista = (plan) => (plan?.cartera?.piezas || []).some(p => p.tipo === 'estrategia' && p.donde === 'lista')
export const carteraEnBlanco = (c) => !(c?.piezas || []).length && !(c?.normas || []).length
export const AYUDA_CARTERA = Object.freeze({
  cartera: 'Tu cartera: en qué se invierte el dinero del plan. Cada pieza lleva su %, y entre todas suman 100 %. Una pieza puede ser un activo (lo compras y lo mantienes), una estrategia (compra y vende con sus señales) o la liquidez (efectivo que no rinde). Ejemplo con 10.000 €: 60 % SPY = 6.000 € en SPY; 40 % con una estrategia = 4.000 € que la estrategia usa en sus compras.',
  anadir: 'Añade una pieza a la cartera. Se pone con lo que falta para el 100 %; si ya suman 100 %, coge la mitad de la pieza más grande. Ejemplo: 60 % SPY + 40 % estrategia → añadir un activo: 60 % pasa a 30 % SPY y el nuevo coge el otro 30 %.',
  espera: 'Dónde espera el dinero de ESTA estrategia mientras no tiene ninguna operación abierta: en liquidez (quieto) o en otro activo (se compra al vender y se vende al volver a comprar). Ejemplo: 4.000 € con la estrategia y espera en oro: sin señal, los 4.000 € están en oro; con señal, se vende el oro y se compra la acción.',
  aportaciones: 'A dónde va cada aportación mensual. «Según los pesos de ahora»: se reparte como esté la cartera ese día. «Según los de partida»: como al empezar. «A la que más se ha quedado atrás»: entera a la pieza más por debajo de su %. «A la liquidez»: se queda en efectivo (útil si una regla la usa después). Ejemplo: 300 € con 60/40 «según los de partida» = 180 € y 120 €.',
  reglas: 'Reglas «cuando pase esto, haz esto» sobre TODA la cartera: pueden cambiar el % de un activo o de una estrategia. Bajar el % de una estrategia con una operación abierta solo quita el dinero que tiene esperando: la operación no se vende. Ejemplo: «cuando SPY ha caído un 20 %, pasa a 40 % SPY + 60 % «Cruce de medias 50/200»».',
})
